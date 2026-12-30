import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, loadProject, migrateS0Project, type CanonicalProject, type JsonObject, type S0Project } from "@world-studio/project-domain";
import { canonicalJson } from "./canonical-json";
import { updateAdditionalContentCatalogOverride } from "./catalog-overrides";
import { analyzeProjectIncremental, compileProject, compileProjectIncremental } from "./compiler";

const fixtureNames = ["tiny", "branching", "media", "cjk"] as const;

function loadFixture(name: (typeof fixtureNames)[number]): CanonicalProject {
  const source = JSON.parse(readFileSync(join(process.cwd(), "fixtures", "projects", name, "project.s0.json"), "utf8")) as S0Project;
  const project = loadProject(migrateS0Project(source).files);
  if (name !== "media") return project;
  const media = JSON.parse(readFileSync(join(process.cwd(), "fixtures", "projects", "media", "media-golden.json"), "utf8")) as { assets: JsonObject[] };
  return { ...project, assets: { ...project.assets, assets: media.assets } };
}

function replaceScript(project: CanonicalProject, sceneId: string, statements: readonly JsonObject[]): CanonicalProject {
  return {
    ...project,
    scripts: {
      ...project.scripts,
      [sceneId]: { ...project.scripts[sceneId]!, statements }
    }
  };
}

describe("project compiler N30-E1/E2", () => {
  it("counts a title start as a route to its ending in compilation and incremental analysis", () => {
    const base = replaceScript(loadFixture("branching"), "branch_start", [
      { id: "to_left", kind: "jump", targetLabel: "branch_left" },
    ]);
    const previous = compileProjectIncremental(base);
    if (!previous.ok) throw new Error("Default entry could not be compiled");
    expect(previous.diagnostics).toContainEqual(expect.objectContaining({ code: "UNREACHABLE_SCENE", sceneId: "branch_right" }));
    const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, storyStarts: [
      { sceneId: "branch_right", title: "Right", description: "" },
    ] });
    const result = compileProjectIncremental(project, { previousCache: previous.cache });
    if (!result.ok) throw new Error("Start entry could not be compiled");
    expect(result.artifacts.catalogs.endings).toContainEqual(expect.objectContaining({ endingId: "branch_right_end" }));
    expect(analyzeProjectIncremental(project, { previousCache: result.cache, trustedChangedSceneIds: [] }).diagnostics)
      .not.toContainEqual(expect.objectContaining({ code: "UNREACHABLE_SCENE", sceneId: "branch_right" }));
  });

  it("preserves replay ending order and excludes unreachable scenes in full and incremental analysis", () => {
    let project = replaceScript(loadFixture("branching"), "branch_start", [
      { id: "to_left", kind: "jump", targetLabel: "branch_left" }
    ]);
    project = replaceScript(project, "branch_left", [
      { id: "test_path", kind: "condition", expression: "true", targetLabel: "alternative" },
      { id: "z_ending", kind: "end", endingName: "Z" },
      { id: "alternative_label", kind: "label", name: "alternative" },
      { id: "a_ending", kind: "end", endingName: "A" }
    ]);
    project = updateAdditionalContentCatalogOverride(project, "replay", "branch_left", { title: "两种回想" });
    const full = compileProjectIncremental(project);
    expect(full.ok).toBe(true);
    if (!full.ok) throw new Error("Expected reachable ending compilation");
    expect(full.artifacts.catalogs.replay).toEqual([
      expect.objectContaining({ replayId: "branch_left", title: "两种回想", endingIds: ["a_ending", "z_ending"] })
    ]);
    const analyzed = analyzeProjectIncremental(project, { previousCache: full.cache, trustedChangedSceneIds: [] });
    expect(analyzed.diagnostics).toEqual(full.diagnostics);
    const changed = replaceScript(project, "branch_start", [{ id: "to_right", kind: "jump", targetLabel: "branch_right" }]);
    const rebuilt = compileProjectIncremental(changed, { previousCache: full.cache });
    expect(rebuilt.ok).toBe(false);
    expect(analyzeProjectIncremental(changed, { previousCache: full.cache, trustedChangedSceneIds: ["branch_start"] }).diagnostics).toEqual(rebuilt.diagnostics);
    expect(rebuilt.diagnostics).toContainEqual(expect.objectContaining({ code: "MISSING_CATALOG_ENTRY", entityId: "branch_left" }));
  });
  it('compiles scene control targets, tracks reachability and invalidates removed targets', () => {
    const project = replaceScript(loadFixture('branching'), 'branch_start', [
      {id:'check',kind:'condition',expression:'true',targetLabel:'branch_left'},
      {id:'goto',kind:'jump',targetLabel:'branch_right'}
    ]);
    const result = compileProjectIncremental(project);
    expect(result.ok).toBe(true);
    expect(result.diagnostics.some(item=>item.code==='UNREACHABLE_SCENE' || item.code==='SCENE_NO_EXIT')).toBe(false);
    if (!result.ok) return;
    expect(result.artifacts.story.scenes.find(item=>item.sceneId==='branch_start')?.instructions.map(item=>item.operands)).toEqual([
      {targetSceneId:'branch_left',expressionAst:{kind:'literal',value:true,valueType:'boolean',start:0,end:4}}, {targetSceneId:'branch_right'}
    ]);
    const removed = compileProjectIncremental({...project,scenes:project.scenes.filter(item=>item.id!=='branch_left')}, {previousCache:result.cache});
    expect(removed.ok).toBe(false);
    expect(removed.diagnostics).toContainEqual(expect.objectContaining({code:'MISSING_LABEL',entityId:'branch_left'}));
  });

  it('keeps local labels authoritative when their names match a scene ID', () => {
    const result = compileProject(replaceScript(loadFixture('branching'), 'branch_start', [
      {id:'goto',kind:'jump',targetLabel:'branch_left'},
      {id:'local',kind:'label',name:'branch_left'},
      {id:'done',kind:'end',endingName:'Local'}
    ]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.artifacts.story.scenes.find(item=>item.sceneId==='branch_start')?.instructions[0]?.operands).toEqual({targetLabel:'branch_left'});
  });

  it.each(fixtureNames)("compiles the %s golden project deterministically", (name) => {
    const project = loadFixture(name);
    const first = compileProject(project, "debug");
    const second = compileProject(project, "debug");

    expect(first).toEqual(second);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(Object.keys(first.artifacts.files).sort()).toEqual([
      "asset-manifest.json",
      "catalogs.json",
      "manifest.json",
      "release-inputs.json",
      "source-map.json",
      "story.ir.json"
    ]);
    expect(first.artifacts.manifest.buildId).toMatch(/^[0-9a-f]{64}$/u);
    expect(first.artifacts.story.scenes).toHaveLength(project.scenes.length);
  });

  it("freezes the four golden build identifiers", () => {
    const outputs = Object.fromEntries(fixtureNames.map((name) => {
      const result = compileProject(loadFixture(name), "debug");
      if (!result.ok) throw new Error(`${name} did not compile: ${JSON.stringify(result.diagnostics)}`);
      const evidence = JSON.parse(readFileSync(join(process.cwd(), "fixtures", "projects", name, "evidence.json"), "utf8")) as {
        expectedIrHash: { status: string; targetNode: string; value: string | null };
      };
      expect(evidence.expectedIrHash).toEqual({
        status: "verified",
        targetNode: "N30",
        value: result.artifacts.manifest.artifacts["story.ir.json"]
      });
      return [name, {
        buildId: result.artifacts.manifest.buildId,
        storyIrHash: result.artifacts.manifest.artifacts["story.ir.json"]
      }];
    }));
    expect(outputs).toEqual({
      tiny: { buildId: "3c66723b0b6ff1d2bb9e4e85b81f7ccb187c1ca64dc2f6de5b4a28e11870bec6", storyIrHash: "351ea6466d706a80e18bfe0d15267377f6e3c03071787f4696df2b535af6c4c9" },
      branching: { buildId: "ef4f2eb427a4d382e43ed6148ca8ddcc31a4eb27fa706455c0962e6ce3e15572", storyIrHash: "e28db438d3abf4550dbfbebb4877ef7568805d1b60a3d6ed56e70158b1045a39" },
      media: { buildId: "a3a1eec3e98ae1df35183373c4f387b30207d0a1518dfb9c5af6c867a528ba6a", storyIrHash: "a5ba931984208a11c781abcf9024f5aec8b64cde97a979195bc531b2325b2630" },
      cjk: { buildId: "be5e32c1cf51b94f1250c1c1130f746e832279a2484e736004000dd90c6f9d22", storyIrHash: "7e0e1745b66b2ef0ddadef1c826325980308c015efa135a3d0bfd1de88562589" }
    });
  });

  it("includes formal Gal settings in the build identity without changing story IR", () => {
    const project = loadFixture("tiny");
    const original = compileProject(project, "debug");
    const changed = compileProject({
      ...project,
      settings: {
        ...project.settings,
        project: {
          ...project.settings.project,
          audio: { ...project.settings.project.audio, master: 0.5 }
        }
      }
    }, "debug");

    expect(original.ok).toBe(true);
    expect(changed.ok).toBe(true);
    if (!original.ok || !changed.ok) return;
    expect(changed.artifacts.manifest.sourceHash).not.toBe(original.artifacts.manifest.sourceHash);
    expect(changed.artifacts.manifest.buildId).not.toBe(original.artifacts.manifest.buildId);
    expect(changed.artifacts.manifest.artifacts["story.ir.json"]).toBe(original.artifacts.manifest.artifacts["story.ir.json"]);
  });

  it("keeps unchanged artifacts stable after a one-character script edit", () => {
    const project = loadFixture("tiny");
    const original = compileProject(project);
    const statements = project.scripts.tiny_start!.statements.map((statement) =>
      statement.id === "tiny_line" ? { ...statement, text: "Hello, world!" } : statement
    );
    const changed = compileProject(replaceScript(project, "tiny_start", statements));

    expect(original.ok).toBe(true);
    expect(changed.ok).toBe(true);
    if (!original.ok || !changed.ok) return;
    expect(changed.artifacts.manifest.buildId).not.toBe(original.artifacts.manifest.buildId);
    expect(changed.artifacts.manifest.artifacts["story.ir.json"]).not.toBe(original.artifacts.manifest.artifacts["story.ir.json"]);
    for (const path of ["asset-manifest.json", "catalogs.json", "source-map.json"]) {
      expect(changed.artifacts.manifest.artifacts[path]).toBe(original.artifacts.manifest.artifacts[path]);
    }
  });

  it("lowers labels, variables, typed expressions, waits, and endings", () => {
    const project = loadFixture("tiny");
    const withVariable: CanonicalProject = {
      ...project,
      variables: { ...project.variables, variables: [{ id: "score", type: "number" }] }
    };
    const statements: readonly JsonObject[] = [
      { id: "label_start", kind: "label", name: "start" },
      { id: "set_score", kind: "set", variable: "score", expression: "1 + 2" },
      { id: "condition_score", kind: "condition", expression: "score >= 3", targetLabel: "start" },
      { id: "wait_short", kind: "wait", duration: "250ms" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ];
    const result = compileProject(replaceScript(withVariable, "tiny_start", statements));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.story.scenes[0]?.instructions.map((item) => item.opcode)).toEqual(["label", "set", "condition", "wait", "end"]);
    expect(result.artifacts.story.scenes[0]?.instructions[3]?.operands).toEqual({ durationMilliseconds: 250 });
    expect(result.artifacts.catalogs.endings).toEqual([{ endingId: "ending", name: "Complete", sceneId: "tiny_start", coverAssetId: null, revealBeforeUnlock: false }]);
  });

  it("emits Runtime IR 1.1 and lowers a checkpoint with its stable step ID", () => {
    const result = compileProject(replaceScript(loadFixture("tiny"), "tiny_start", [
      { id: "checkpoint_arrival", kind: "checkpoint" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.story.irVersion).toBe("1.2.0");
    expect(result.artifacts.story.scenes[0]?.instructions[0]).toEqual({
      instructionId: "checkpoint_arrival",
      opcode: "checkpoint",
      operands: { stepId: "checkpoint_arrival" }
    });
    expect(result.artifacts.sourceMap.entries[0]).toMatchObject({ instructionId: "checkpoint_arrival", statementId: "checkpoint_arrival" });
  });

  it("emits a versioned Player playback policy artifact while leaving Runtime IR unchanged", () => {
    const result = compileProject(replaceScript(loadFixture("tiny"), "tiny_start", [
      { id: "stop_line", kind: "narration", textId: "stop_text", text: "Pause here", playerStopPoint: true },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.playerPlaybackPolicy).toEqual({
      schemaVersion: 1,
      policyVersion: 1,
      stopInstructionIds: ["stop_line"]
    });
    expect(JSON.parse(result.artifacts.files["player-playback-policy.json"]!)).toEqual(result.artifacts.playerPlaybackPolicy);
    expect(result.artifacts.story.irVersion).toBe("1.2.0");
    expect(result.artifacts.story.scenes[0]?.instructions[0]).toEqual({
      instructionId: "stop_line",
      opcode: "narration",
      operands: { textId: "stop_text", text: "Pause here" }
    });
  });

  it("keeps an authored video asset in the build manifest and existing awaited background Effect", () => {
    const base = loadFixture("media");
    const scene = base.scripts.media_stage!;
    const background = scene.statements.find((statement) => statement.id === "media_background")!;
    const project: CanonicalProject = {
      ...base,
      assets: { ...base.assets, assets: [...base.assets.assets, { assetId: "media_intro_video", kind: "video", displayName: "Intro", mimeType: "video/webm" }] },
      scripts: { ...base.scripts, media_stage: { ...scene, statements: [
        { ...background, id: "video_effect", summary: "asset=media_intro_video action=set effectPolicy=pure awaitMode=awaited descriptorId=player.media.video.intro" },
        { id: "video_end", kind: "end", endingName: "Done" }
      ] } }
    };
    const result = compileProject(project, "release");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.assetManifest.assets).toContainEqual(expect.objectContaining({ assetId: "media_intro_video", kind: "video", mimeType: "video/webm" }));
    expect(result.artifacts.story.irVersion).toBe("1.2.0");
    expect(result.artifacts.story.scenes[0]?.instructions[0]).toMatchObject({
      instructionId: "video_effect",
      opcode: "direction",
      operands: { command: "background", parameters: { asset: "media_intro_video", awaitMode: "awaited" } }
    });
  });

  it("normalizes authored audio booleans and volume into the formal Runtime contract", () => {
    const result = compileProject(loadFixture("media"), "release");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.story.scenes[0]?.instructions[2]?.operands).toEqual({
      command: "audio",
      parameters: { action: "play", asset: "media_theme", bus: "bgm", fade: "500ms", loop: true, volumePermille: 600 }
    });
  });

  it("fails closed when authored audio volume cannot be represented by the Runtime contract", () => {
    const project = loadFixture("media");
    const script = project.scripts.media_stage!;
    const malformed: CanonicalProject = {
      ...project,
      scripts: { ...project.scripts, media_stage: { ...script, statements: script.statements.map((statement) => statement.id === "media_bgm" ? { ...statement, summary: "asset=media_theme action=play bus=bgm loop=maybe volume=0.1234" } : statement) } }
    };
    const result = compileProject(malformed, "release");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({ code: "INVALID_STATEMENT", statementId: "media_bgm", message: expect.stringContaining("loop must be true or false") })]));
  });

  it("lowers canonical camera cues without inventing an asset dependency", () => {
    const project = loadFixture("tiny");
    const result = compileProject(replaceScript(project, "tiny_start", [
      { id: "camera_move", kind: "direction", command: "camera", summary: "action=move x=18 y=-10 zoom=1.25 rotation=2 duration=600ms easing=ease-out" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.story.scenes[0]?.instructions[0]).toEqual({
      instructionId: "camera_move", opcode: "direction", operands: { command: "camera", parameters: { action: "move", x: "18", y: "-10", zoom: "1.25", rotation: "2", duration: "600ms", easing: "ease-out" } }
    });
    expect(result.artifacts.assetManifest.assets).toEqual([]);
  });

  it("rejects malformed camera geometry before Runtime", () => {
    const result = compileProject(replaceScript(loadFixture("tiny"), "tiny_start", [
      { id: "camera_empty", kind: "direction", command: "camera", summary: "action=move duration=600ms" },
      { id: "camera_zoom", kind: "direction", command: "camera", summary: "action=move zoom=4" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(false);
    expect(result.diagnostics.filter((item) => item.statementId?.startsWith("camera_")).map((item) => item.message)).toEqual([
      "Direction camera_empty camera move requires geometry",
      "Direction camera_zoom has invalid camera zoom"
    ]);
  });

  it("lowers one canonical cubic Bezier Move and rejects incomplete paths", () => {
    const project = loadFixture("tiny");
    const valid = compileProject(replaceScript(project, "tiny_start", [
      { id: "curve", kind: "direction", command: "show", summary: "action=move slot=hero x=80 y=80 curve=bezier control1X=30 control1Y=20 control2X=70 control2Y=20 duration=650ms easing=ease-in-out" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(valid.ok).toBe(true);
    if (valid.ok) expect(valid.artifacts.story.scenes[0]?.instructions[0]).toEqual({
      instructionId: "curve", opcode: "direction", operands: { command: "show", parameters: {
        action: "move", slot: "hero", x: "80", y: "80", curve: "bezier",
        control1X: "30", control1Y: "20", control2X: "70", control2Y: "20",
        duration: "650ms", easing: "ease-in-out"
      } }
    });
    const invalid = compileProject(replaceScript(project, "tiny_start", [
      { id: "bad_curve", kind: "direction", command: "show", summary: "action=move slot=hero x=80 y=80 curve=bezier control1X=30 control1Y=20 control2X=70" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(invalid.ok).toBe(false);
    expect(invalid.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({ statementId: "bad_curve", message: expect.stringContaining("four control") })]));
  });

  it("lowers frozen textbox templates and rejects unknown presentation vocabulary", () => {
    const project = loadFixture("tiny");
    const valid = compileProject(replaceScript(project, "tiny_start", [
      { id: "textbox_nvl", kind: "direction", command: "textbox", summary: "action=set template=nvl" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(valid.ok).toBe(true);
    if (valid.ok) expect(valid.artifacts.story.scenes[0]?.instructions[0]).toEqual({
      instructionId: "textbox_nvl", opcode: "direction", operands: { command: "textbox", parameters: { action: "set", template: "nvl" } }
    });
    const invalid = compileProject(replaceScript(project, "tiny_start", [
      { id: "textbox_bad", kind: "direction", command: "textbox", summary: "action=set template=cinema" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(invalid.ok).toBe(false);
    expect(invalid.diagnostics).toEqual(expect.arrayContaining([expect.objectContaining({ statementId: "textbox_bad", code: "INVALID_STATEMENT" })]));
  });

  it("rejects a Stage transition outside the frozen vocabulary before Runtime", () => {
    const project = loadFixture("tiny");
    const result = compileProject(replaceScript(project, "tiny_start", [
      { id: "bad_transition", kind: "direction", command: "background", summary: "action=set asset=tiny_bg transition=spin duration=450ms" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(false);
    expect(result.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "INVALID_STATEMENT", statementId: "bad_transition", message: "Direction bad_transition has invalid Stage transition: spin" })
    ]));
  });

  it("rejects malformed graph and language references with stable diagnostics", () => {
    const project = loadFixture("tiny");
    const broken = replaceScript(project, "tiny_start", [
      { id: "missing_speaker", kind: "dialogue", speakerId: "nobody", textId: "text", text: "Broken" },
      { id: "missing_scene", kind: "choice", prompt: "Go", options: [{ id: "bad", label: "Bad", targetSceneId: "void" }] },
      { id: "missing_label", kind: "jump", targetLabel: "void" },
      { id: "missing_variable", kind: "set", variable: "score", expression: "unknown + 1" },
      { id: "bad_wait", kind: "wait", duration: "soon" }
    ]);
    const result = compileProject(broken);

    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "INVALID_WAIT_DURATION",
      "MISSING_LABEL",
      "MISSING_SPEAKER",
      "MISSING_TARGET_SCENE",
      "MISSING_VARIABLE",
      "MISSING_VARIABLE",
      "NO_REACHABLE_ENDING",
      "UNREACHABLE_STATEMENT",
      "UNREACHABLE_STATEMENT",
      "UNREACHABLE_STATEMENT"
    ]);
  });

  it("rejects missing assets in typed direction operands", () => {
    const project = loadFixture("tiny");
    const result = compileProject(replaceScript(project, "tiny_start", [
      { id: "background", kind: "direction", command: "background", summary: "action=set asset=missing_bg" },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((item) => item.code)).toEqual(["MISSING_ASSET"]);
  });

  it("rejects a missing entry, unreachable scene, and scene without an exit", () => {
    const project = loadFixture("tiny");
    const invalid: CanonicalProject = {
      ...replaceScript(project, "tiny_start", [{ id: "line", kind: "narration", textId: "line_text", text: "No exit" }]),
      manifest: { ...project.manifest, entrySceneId: "missing_entry" }
    };
    const result = compileProject(invalid);
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "MISSING_ENTRY_SCENE",
      "NO_REACHABLE_ENDING",
      "SCENE_NO_EXIT",
      "UNREACHABLE_SCENE"
    ]);
  });

  it("rejects future opcodes instead of guessing their semantics", () => {
    const project = loadFixture("tiny");
    const result = compileProject(replaceScript(project, "tiny_start", [
      { id: "future", kind: "future-opcode", payload: true },
      { id: "ending", kind: "end", endingName: "Complete" }
    ]));
    expect(result.ok).toBe(false);
    expect(result.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "INVALID_STATEMENT", sceneId: "tiny_start", statementId: "future" })
    ]));
  });

  it("keeps runtime artifacts profile-independent while build IDs remain profile-specific", () => {
    const project = loadFixture("tiny");
    const debug = compileProject(project, "debug");
    const release = compileProject(project, "release");
    expect(debug.ok && release.ok).toBe(true);
    if (!debug.ok || !release.ok) return;
    expect(debug.artifacts.manifest.buildId).not.toBe(release.artifacts.manifest.buildId);
    expect(debug.artifacts.manifest.debugSymbols).toBe(true);
    expect(release.artifacts.manifest.debugSymbols).toBe(false);
    expect(debug.artifacts.files["source-map.json"]).toBeDefined();
    expect(release.artifacts.files["source-map.json"]).toBeUndefined();
    expect(release.artifacts.manifest.artifacts).toEqual(Object.fromEntries(
      Object.entries(debug.artifacts.manifest.artifacts).filter(([path]) => path !== "source-map.json")
    ));
    expect(debug.artifacts.story).toEqual(release.artifacts.story);
  });

  it("rejects a closed non-interactive loop and proves the following ending is unreachable", () => {
    const project = loadFixture("tiny");
    const result = compileProject(replaceScript(project, "tiny_start", [
      { id: "loop_label", kind: "label", name: "loop" },
      { id: "loop_jump", kind: "jump", targetLabel: "loop" },
      { id: "unreachable_end", kind: "end", endingName: "Never" }
    ]));
    expect(result.ok).toBe(false);
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "NON_INTERACTIVE_LOOP",
      "NO_REACHABLE_ENDING",
      "SCENE_NO_EXIT",
      "UNREACHABLE_STATEMENT"
    ]);
    expect(result.diagnostics.at(-1)).toEqual(expect.objectContaining({ statementId: "unreachable_end" }));
  });

  it("accepts a conditional loop that has a reachable ending path", () => {
    const project = loadFixture("tiny");
    const withVariable: CanonicalProject = { ...project, variables: { ...project.variables, variables: [{ id: "done", type: "boolean" }] } };
    const result = compileProject(replaceScript(withVariable, "tiny_start", [
      { id: "loop_label", kind: "label", name: "loop" },
      { id: "loop_condition", kind: "condition", expression: "!done", targetLabel: "loop" },
      { id: "reachable_end", kind: "end", endingName: "Done" }
    ]));
    expect(result.ok).toBe(true);
    expect(result.diagnostics.filter((item) => item.severity === "error")).toEqual([]);
  });

  it("reuses unchanged scene compilation and invalidates only the edited scene", () => {
    const project = loadFixture("branching");
    const first = compileProjectIncremental(project);
    expect(first.ok).toBe(true);
    expect(first.stats.compiledSceneIds).toEqual(["branch_left", "branch_right", "branch_start"]);
    const second = compileProjectIncremental(project, { previousCache: first.cache });
    expect(second.stats).toEqual({
      compiledSceneIds: [],
      reusedSceneIds: ["branch_left", "branch_right", "branch_start"],
      removedSceneIds: [],
      resourceCatalogChanged: false
    });
    const changedStatements = project.scripts.branch_left!.statements.map((statement) => statement.id === "branch_left_line" ? { ...statement, text: "The quiet route!" } : statement);
    const third = compileProjectIncremental(replaceScript(project, "branch_left", changedStatements), { previousCache: second.cache });
    expect(third.stats.compiledSceneIds).toEqual(["branch_left"]);
    expect(third.stats.reusedSceneIds).toEqual(["branch_right", "branch_start"]);
    expect(third.stats.resourceCatalogChanged).toBe(false);
  });

  it("uses a trusted scene-local hint without weakening scene-set fallback", () => {
    const project = loadFixture("branching");
    const baseline = compileProjectIncremental(project);
    const changedStatements = project.scripts.branch_left!.statements.map((statement) => statement.id === "branch_left_line" ? { ...statement, text: "Fast local edit" } : statement);
    const changedProject = replaceScript(project, "branch_left", changedStatements);
    const local = analyzeProjectIncremental(changedProject, { previousCache: baseline.cache, trustedChangedSceneIds: ["branch_left"] });
    expect(local.stats.compiledSceneIds).toEqual(["branch_left"]);
    expect(local.stats.reusedSceneIds).toEqual(["branch_right", "branch_start"]);
    expect(local.diagnostics).toEqual(compileProjectIncremental(changedProject, { previousCache: baseline.cache }).diagnostics);

    const removed: CanonicalProject = {
      ...changedProject,
      scenes: changedProject.scenes.filter((scene) => scene.id !== "branch_right"),
      scripts: Object.fromEntries(Object.entries(changedProject.scripts).filter(([sceneId]) => sceneId !== "branch_right")),
      layouts: Object.fromEntries(Object.entries(changedProject.layouts).filter(([sceneId]) => sceneId !== "branch_right")),
      chapters: changedProject.chapters.map((chapter) => ({ ...chapter, scenePaths: chapter.scenePaths.filter((path) => !path.includes("branch_right")) }))
    };
    const fallback = analyzeProjectIncremental(removed, { previousCache: baseline.cache, trustedChangedSceneIds: ["branch_left"] });
    expect(fallback.stats.compiledSceneIds).toEqual(["branch_left", "branch_start"]);
    expect(fallback.stats.reusedSceneIds).toEqual([]);
    expect(fallback.stats.removedSceneIds).toEqual(["branch_right"]);
  });

  it("invalidates only resource catalogs when unreferenced asset metadata changes", () => {
    const project = loadFixture("media");
    const first = compileProjectIncremental(project);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const assets = project.assets.assets.map((asset) => asset.assetId === "media_sunset" ? { ...asset, displayName: "Renamed Sunset" } : asset);
    const changed = compileProjectIncremental({ ...project, assets: { ...project.assets, assets } }, { previousCache: first.cache });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(changed.stats.compiledSceneIds).toEqual([]);
    expect(changed.stats.reusedSceneIds).toEqual(["media_stage"]);
    expect(changed.stats.resourceCatalogChanged).toBe(true);
    expect(changed.artifacts.manifest.artifacts["story.ir.json"]).toBe(first.artifacts.manifest.artifacts["story.ir.json"]);
    expect(changed.artifacts.manifest.artifacts["asset-manifest.json"]).not.toBe(first.artifacts.manifest.artifacts["asset-manifest.json"]);
  });

  it("rejects a corrupted scene cache entry and recompiles that scene", () => {
    const project = loadFixture("branching");
    const first = compileProjectIncremental(project);
    const original = first.cache.scenes.branch_left!;
    const corrupted = {
      ...first.cache,
      scenes: {
        ...first.cache.scenes,
        branch_left: { ...original, scene: { ...original.scene, instructions: [] } }
      }
    };
    const second = compileProjectIncremental(project, { previousCache: corrupted });
    expect(second.stats.compiledSceneIds).toEqual(["branch_left"]);
    expect(second.stats.reusedSceneIds).toEqual(["branch_right", "branch_start"]);
  });

  it("derives Gallery, Music, Replay, and license/SBOM inputs from real references", () => {
    const project = loadFixture("media");
    const result = compileProject(project);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.catalogs.gallery.map((item) => item.assetId)).toEqual(["media_actor_sprite", "media_sunset"]);
    expect(result.artifacts.catalogs.music.map((item) => item.assetId)).toEqual(["media_theme"]);
    expect(result.artifacts.catalogs.replay).toEqual([{ replayId: "media_stage", title: "Stage", sceneId: "media_stage", endingIds: ["media_end"], coverAssetId: null, revealBeforeUnlock: false }]);
    expect(result.artifacts.releaseInputs.components.map((item) => item.name)).toEqual([
      "@world-studio/project-compiler", "@world-studio/project-domain", "@world-studio/story-language"
    ]);
    expect(result.artifacts.releaseInputs.assetLicenses).toHaveLength(3);
    expect(result.artifacts.files["asset-manifest.json"]).not.toContain("base64");
  });

  it("applies sparse additional-content presentation overrides without replacing generated entries", () => {
    const project = updateAdditionalContentCatalogOverride(
      updateAdditionalContentCatalogOverride(loadFixture("media"), "gallery", "media_sunset", { title: "黄昏收藏", order: -10, coverAssetId: "media_actor_sprite", revealBeforeUnlock: true }),
      "replay", "media_stage", { title: "黄昏回想", coverAssetId: "media_sunset" }
    );
    const result = compileProject(project, "release");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.artifacts.catalogs.gallery[0]).toEqual({ assetId: "media_sunset", displayName: "黄昏收藏", kind: "cg", coverAssetId: "media_actor_sprite", revealBeforeUnlock: true });
    expect(result.artifacts.catalogs.replay[0]).toMatchObject({ replayId: "media_stage", title: "黄昏回想", coverAssetId: "media_sunset" });
    expect(result.artifacts.catalogs.gallery).toHaveLength(2);
  });

  it("fails closed for stale catalog targets and non-image covers", () => {
    const stale = compileProject(updateAdditionalContentCatalogOverride(loadFixture("media"), "replay", "deleted_scene", { title: "Stale" }));
    expect(stale.ok).toBe(false);
    expect(stale.diagnostics).toContainEqual(expect.objectContaining({ code: "MISSING_CATALOG_ENTRY", entityId: "deleted_scene" }));
    const audioCover = compileProject(updateAdditionalContentCatalogOverride(loadFixture("media"), "replay", "media_stage", { coverAssetId: "media_theme" }));
    expect(audioCover.ok).toBe(false);
    expect(audioCover.diagnostics).toContainEqual(expect.objectContaining({ code: "INVALID_CATALOG_OVERRIDE", entityId: "media_theme" }));
  });

  it("reports missing generated thumbnails as non-blocking author diagnostics", () => {
    const result = compileProject(updateAdditionalContentCatalogOverride(loadFixture("media"), "gallery", "media_sunset", { title: "Sunset" }));
    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ severity: "warning", code: "MISSING_CATALOG_COVER", entityId: "media_theme" }),
      expect.objectContaining({ severity: "warning", code: "MISSING_CATALOG_COVER", entityId: "media_stage" }),
      expect.objectContaining({ severity: "warning", code: "MISSING_CATALOG_COVER", entityId: "media_end" })
    ]));
  });

  it("invalidates only the resource catalog cache signal when presentation overrides change", () => {
    const project = loadFixture("media");
    const first = compileProjectIncremental(project);
    const changed = compileProjectIncremental(updateAdditionalContentCatalogOverride(project, "music", "media_theme", { title: "黄昏主题" }), { previousCache: first.cache });
    expect(changed.stats.compiledSceneIds).toEqual([]);
    expect(changed.stats.resourceCatalogChanged).toBe(true);
  });
});

describe("canonical runtime JSON", () => {
  it("sorts keys by Unicode code point and normalizes negative zero", () => {
    expect(canonicalJson({ z: -0, a: true })).toBe('{"a":true,"z":0}');
  });

  it("rejects non-NFC strings and non-finite numbers", () => {
    expect(() => canonicalJson("e\u0301")).toThrow(/NFC/u);
    expect(() => canonicalJson(Number.POSITIVE_INFINITY)).toThrow(/finite/u);
  });
});
