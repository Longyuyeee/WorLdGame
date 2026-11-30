import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { backgroundEffectError, backgroundEffectParameters, DEFAULT_BACKGROUND_EFFECT as effect, validBackgroundEffect } from "@world-studio/story-core";
import { parseStory, insertDirectiveAfter } from "@world-studio/story-language";
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { activeSourceSession, createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";
import { backgroundApplication, backgroundContext, backgroundPreview, readBackgroundPresets, reuseBackground, writeBackgroundPresets } from "./background-authoring";
function fixture() { const base = createProjectTemplate("背景", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = base.manifest.entrySceneId; return { ...base, assets: { ...base.assets, assets: [{ assetId: "day", kind: "background", displayName: "白天" }, { assetId: "night", kind: "cg", displayName: "夜晚" }, { assetId: "actor", kind: "character" }] }, scripts: { [sceneId]: { schemaVersion: 1 as const, sceneId, statements: [
  { id: "bg", kind: "direction", command: "background", summary: "asset=day transition=fade duration=400ms" },
  { id: "before", kind: "narration", textId: "before_words", text: "白天。" },
  { id: "actor", kind: "direction", command: "show", summary: "asset=actor slot=main x=35 motion=breathe motionLoop=true" },
  { id: "camera", kind: "direction", command: "camera", summary: "action=move zoom=1.3 rotation=5 duration=900ms" },
  { id: "line", kind: "narration", textId: "words", text: "夜幕落下。" }, { id: "end", kind: "end", endingName: "完成" }
] } } }; }
it("writes one independent background cue, preserves other objects, reopens across adjacent camera and updates with one undo", () => {
  const p = fixture(), session = createStudioSessionFromCanonical(p), scene = session.project.scenes[0]!, value = { assetId: "night", effect: { ...effect, kind: "wipe" as const, direction: "down" as const, duration: 1300 } };
  const operations = backgroundApplication(p, scene.statements, "line", scene.id, value, () => "background_cue_new");
  const edited = reduceStudioSession(session, { type: "p0-batch", commandId: "bg", operations }); expect(edited.notice.tone).not.toBe("error");
  expect(activeSourceSession(edited).committedSource).toContain("transition=wipe duration=1300ms"); expect(edited.project.scenes[0]!.statements.slice(0, 4)).toEqual(scene.statements.slice(0, 4));
  const rows = edited.project.scenes[0]!.statements, reopened = backgroundContext(rows, "line")!; expect(reopened.settings).toEqual(value); expect(reopened.fromAssetId).toBe("day");
  const withCamera = [...rows.slice(0, -2), { ...scene.statements[3]!, id: "camera_cue_extra" }, ...rows.slice(-2)]; expect(backgroundApplication(p, withCamera, "line", scene.id, { ...value, effect: { ...value.effect, duration: 1600 } }, () => "unused")[0]).toMatchObject({ kind: "update", statementId: "background_cue_new" });
  expect(reduceStudioSession(edited, { type: "undo" }).project).toEqual(session.project);
  expect(backgroundApplication(p, rows, "line", scene.id, value, () => "unused")).toEqual([]);
  expect(backgroundContext(scene.statements, "end")).toBeNull();
});
it("compiles and executes each extended background transition through the canonical runtime, including clear", () => {
  const p = fixture(), session = createStudioSessionFromCanonical(p), scene = session.project.scenes[0]!;
  for (const kind of ["none", "fade", "dissolve", "slide", "wipe", "iris"] as const) {
    const value = { assetId: kind === "iris" ? null : "night", effect: { ...effect, kind, color: "#223344", duration: 700 } };
    const changed = reduceStudioSession(session, { type: "p0-batch", commandId: `bg_${kind}`, operations: backgroundApplication(p, scene.statements, "line", scene.id, value, () => `background_cue_${kind}`) });
    const saved = loadProject(saveProject(projectCanonicalWithStory(p, changed.project))); expect(compileProject(saved).diagnostics.filter(d => d.severity === "error")).toEqual([]);
    let state = dispatchPlayerCoreIntentV1(createPlayerCore(saved), saved, { kind: "primary" }); state = dispatchPlayerCoreIntentV1(state, saved, { kind: "primary" });
    const snapshot = createPlayerCoreSnapshotV1(state); expect(snapshot.effects.active.find(e => e.kind.startsWith("background."))?.payload).toMatchObject({ action: value.assetId ? "set" : "clear", duration: "700ms", easing: "ease-in-out", ...(kind === "none" ? {} : { transition: kind }) });
    expect(backgroundContext(changed.project.scenes[0]!.statements, "line")!.settings).toEqual(value);
  }
});
it("saves independent background schemes, borrows selected dimensions and permits effects from a missing image", () => {
  const p = fixture(), preset = { name: "夜晚揭幕", background: { assetId: "night", effect: { ...effect, kind: "wipe" as const, duration: 1800 } } }, current = { assetId: "day", effect: { ...effect, kind: "slide" as const, direction: "left" as const, duration: 600 } };
  const saved = writeBackgroundPresets(p, [preset]); expect(readBackgroundPresets(loadProject(saveProject(saved)))).toEqual([preset]); expect(saved.scripts).toBe(p.scripts);
  expect(reuseBackground(p, current, preset, "effect")).toEqual({ assetId: "day", effect: preset.background.effect });
  expect(reuseBackground(p, current, preset, "timing")).toEqual({ ...current, effect: { ...current.effect, duration: 1800 } });
  expect(reuseBackground(p, current, preset, "image")).toEqual({ ...current, assetId: "night" });
  const missing = { ...preset, background: { ...preset.background, assetId: "missing" } }; expect(reuseBackground(p, current, missing, "effect").assetId).toBe("day"); expect(() => reuseBackground(p, current, missing, "all")).toThrow(/缺失/);
  for (const bad of [{ ...preset, extra: 1 }, { ...preset, background: { assetId: "night", effect: { ...effect, duration: NaN } } }, { ...preset, background: { assetId: "night", effect: { ...effect, color: "red" } } }]) expect(() => writeBackgroundPresets(p, [bad as typeof preset])).toThrow();
  expect(() => writeBackgroundPresets(p, [preset, preset])).toThrow();
});
it("uses a two-background static reference with the actual camera and actor without copying running motions or sound", () => {
  const p = fixture(), rows = createStudioSessionFromCanonical(p).project.scenes[0]!.statements, sceneId = p.manifest.entrySceneId;
  const preview = backgroundPreview(p, rows, "line", { assetId: "night", effect: { ...effect, kind: "dissolve" } })!;
  expect(compileProject(preview).diagnostics.filter(d => d.severity === "error")).toEqual([]);
  const source = JSON.stringify(preview.scripts[sceneId]); expect(source).toContain("asset=day"); expect(source).toContain("asset=night"); expect(source).toContain("zoom=1.3"); expect(source).toContain("motion=none"); expect(source).not.toContain("breathe"); expect(source).not.toContain('"audio"');
});
it("validates script directions, distances, colors and transition vocabularies without broadening character transitions", () => {
  const source = 'scene "背景" @id(scene_bg)\nend "完成" @id(end_bg)', document = parseStory(source);
  const insert = (parameters: Record<string, string>, command: "background" | "show" = "background") => insertDirectiveAfter(source, document, { afterId: "scene_bg", statementId: "cue", command, parameters });
  expect(insert({ asset: "night", ...backgroundEffectParameters({ ...effect, kind: "iris" }) }).ok).toBe(true);
  for (const parameters of [{ asset: "night", transition: "wipe", transitionDirection: "diagonal" }, { asset: "night", transitionDistance: "101" }, { asset: "night", transitionColor: "red" }, { asset: "night", easing: "bounce" }]) expect(insert(parameters).ok).toBe(false);
  expect(insert({ asset: "actor", transition: "wipe" }, "show").ok).toBe(false);
  expect(backgroundEffectError({ transition: "unknown" })).toBeTruthy(); expect(validBackgroundEffect({ ...effect, easing: undefined })).toBe(false);
});

it("round-trips custom masks on set/clear, validates missing masks and borrows texture/edge settings separately", () => {
  const p = fixture(), session = createStudioSessionFromCanonical(p), scene = session.project.scenes[0]!;
  const custom = { ...effect, kind: "mask" as const, maskAssetId: "day", maskSoftness: 43, maskInverted: true };
  for (const assetId of ["night", null]) {
    const value = { assetId, effect: custom }, changed = reduceStudioSession(session, { type: "p0-batch", commandId: `mask_${assetId}`, operations: backgroundApplication(p, scene.statements, "line", scene.id, value, () => "background_cue_mask") });
    expect(changed.notice.tone).not.toBe("error");
    const canonical = loadProject(saveProject(projectCanonicalWithStory(p, changed.project)));
    expect(compileProject(canonical).diagnostics.filter(d => d.severity === "error")).toEqual([]);
    expect(backgroundContext(changed.project.scenes[0]!.statements, "line")!.settings).toEqual(value);
    let state = dispatchPlayerCoreIntentV1(createPlayerCore(canonical), canonical, { kind: "primary" }); state = dispatchPlayerCoreIntentV1(state, canonical, { kind: "primary" });
    expect(createPlayerCoreSnapshotV1(state).effects.active.find(e => e.kind.startsWith("background."))?.payload).toMatchObject({ transition: "mask", transitionAsset: "day", transitionMaskSoftness: "43", transitionMaskInvert: "true" });
  }
  const preset = { name: "自制遮罩", background: { assetId: "night", effect: custom } }, current = { assetId: "day", effect: { ...effect, kind: "wipe" as const, duration: 800, maskSoftness: 12, maskInverted: false } };
  expect(reuseBackground(p, current, preset, "mask")).toEqual({ ...current, effect: { ...current.effect, kind: "mask", maskAssetId: "day" } });
  expect(reuseBackground(p, current, preset, "maskStyle")).toEqual({ ...current, effect: { ...current.effect, maskSoftness: 43, maskInverted: true } });
  const missing = { ...preset, background: { ...preset.background, effect: { ...custom, maskAssetId: "lost" } } };
  expect(() => reuseBackground(p, current, missing, "effect")).toThrow(/遮罩图片已缺失/);
  expect(reuseBackground(p, current, missing, "timing").assetId).toBe("day");
  expect(reuseBackground(p, current, missing, "maskStyle").effect.maskSoftness).toBe(43);
  expect(() => backgroundApplication(p, scene.statements, "line", scene.id, missing.background, () => "cue")).toThrow(/遮罩/);
  for (const params of [{ transition: "mask" }, { transitionMaskSoftness: "101" }, { transitionMaskSoftness: "" }, { transitionMaskInvert: "yes" }]) expect(backgroundEffectError(params)).toBeTruthy();
});
