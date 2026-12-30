import { expect, it } from "vitest";
import { backgroundAppearanceAt, backgroundAppearanceError, backgroundArtworkStyle, DEFAULT_BACKGROUND_APPEARANCE_MOTION as motion, DEFAULT_BACKGROUND_APPEARANCE as look, DEFAULT_BACKGROUND_EFFECT as effect, readBackgroundEffect, backgroundEffectParameters, validBackgroundAppearance } from "@world-studio/story-core";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { insertDirectiveAfter, parseStory } from "@world-studio/story-language";
import { compileProject } from "@world-studio/project-compiler";
import { backgroundPan, backgroundAppearanceForm, backgroundAppearanceValue } from "./background-appearance-authoring";
import { backgroundApplication, backgroundContext, backgroundEqual, backgroundPreview, readBackgroundPresets, reuseBackground, writeBackgroundPresets } from "./background-authoring";
import { createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";
it("strictly validates and round-trips appearance fields through script editing without changing legacy defaults", () => {
  const value = { ...effect, appearance: { ...look, x: -12.5, scale: 1.4, rotation: 8, brightness: 75, saturation: 80, hue: 15, sepia: 10, blur: 2.5 } };
  const source = 'scene "背景" @id(bg_scene)\nend "完成" @id(bg_end)', document = parseStory(source);
  expect(insertDirectiveAfter(source,document,{ afterId: "bg_scene", statementId: "cue", command: "background", parameters: { asset: "picture", ...backgroundEffectParameters(value) } }).ok).toBe(true);
  expect(readBackgroundEffect(backgroundEffectParameters(value))).toEqual(value);
  expect(readBackgroundEffect({ asset: "picture" }).appearance).toBeUndefined(); expect(validBackgroundAppearance(look)).toBe(true);
  for (const p of [{ backgroundScale: "0" }, { backgroundX: "101" }, { backgroundBlur: "25" }, { backgroundHue: "181" }, { backgroundBrightness: "Infinity" }, { backgroundFit: "stretch" }, { backgroundSepia: "-1" }]) expect(backgroundAppearanceError(p)).toBeTruthy();
  expect(validBackgroundAppearance({ ...look, x: "2" })).toBe(false); expect(validBackgroundAppearance({ ...look, extra: 1 })).toBe(false);
  expect(Number.isNaN(backgroundAppearanceValue({ ...backgroundAppearanceForm(), scale: "" }).scale)).toBe(true);
  expect(backgroundArtworkStyle(value.appearance).filter).toContain("blur(2.5px)");
});
it("frames wide backgrounds through a cut or pan and reopens older centered compositions", () => {
  const { focusX, ...legacy } = look;
  expect(validBackgroundAppearance(legacy)).toBe(true);
  expect(backgroundAppearanceForm(legacy).focusX).toBe("50");
  expect(backgroundAppearanceError({backgroundFocusX: "101"})).toBeTruthy();
  const target = { ...look, fit: "cover" as const, focusX: 0 };
  expect(readBackgroundEffect(backgroundEffectParameters({ ...effect, appearance:target })).appearance).toEqual(target);
  const halfway = backgroundAppearanceAt({ ...motion, enabled:true, composition:{ ...motion.composition, duration:400, easing:"linear" } }, legacy, target, 200);
  expect(backgroundArtworkStyle(halfway).objectPosition).toBe("25% 50%");
  expect(backgroundArtworkStyle({ ...target, fit:"contain" }).objectPosition).toBe("50% 50%");
});
function fixture() { const p = createProjectTemplate("背景外观", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), id = p.manifest.entrySceneId; return { ...p, assets: { ...p.assets, assets: [{ assetId: "day", kind: "background" }] }, scripts: { [id]: { schemaVersion: 1 as const, sceneId: id, statements: [{ id: "before", kind: "direction", command: "background", summary: "asset=day backgroundBrightness=80 backgroundScale=1.15" },{ id: "line", kind: "narration", textId: "words", text: "原图之后" },{ id: "end", kind: "end", endingName: "完成" }] } } }; }
it("inherits the visible background look, applies one undoable cue and retains the old look in the preview reference", () => {
  const p = fixture(), session = createStudioSessionFromCanonical(p), scene = session.project.scenes[0]!, context = backgroundContext(scene.statements,"line")!;
  expect(context.settings.effect.appearance).toMatchObject({ brightness: 80, scale: 1.15 });
  const value = { ...context.settings, effect: { ...context.settings.effect, kind: "dissolve" as const, appearance: { ...look, x: 10, scale: 1.4, brightness: 110 } } };
  const changed = reduceStudioSession(session,{ type: "p0-batch", commandId: "look", operations: backgroundApplication(p,scene.statements,"line",scene.id,value,()=>"background_cue_look") });
  const saved = loadProject(saveProject(projectCanonicalWithStory(p,changed.project))); expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  expect(backgroundContext(changed.project.scenes[0]!.statements,"line")!.settings).toEqual(value); expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(session.project);
  const preview = backgroundPreview(p,scene.statements,"line",value)!;
  const rows = preview.scripts[scene.id]!.statements; expect(String(rows[0]!.summary)).toContain("backgroundBrightness=80"); expect(String(rows[1]!.summary)).toContain("backgroundBrightness=110");
  expect(backgroundEqual({assetId:"day",effect},{assetId:"day",effect:{...effect,appearance:look}})).toBe(true);
});
it("borrows composition and color independently, keeps the current look when borrowing transitions, and accepts old schemes", () => {
  const p = fixture(), current = { assetId:"day",effect:{...effect,kind:"wipe" as const,appearance:{...look,x:12,brightness:120}} }, preset = {name:"旧照",background:{assetId:"day",effect:{...effect,kind:"fade" as const,appearance:{...look,x:-20,scale:1.6,brightness:70,sepia:60}}}};
  const composition = reuseBackground(p,current,preset,"composition"); expect(composition.effect.appearance).toMatchObject({x:-20,scale:1.6,brightness:120,sepia:0}); expect(composition.effect.kind).toBe("wipe");
  const color = reuseBackground(p,current,preset,"color"); expect(color.effect.appearance).toMatchObject({x:12,scale:1,brightness:70,sepia:60});
  expect(reuseBackground(p,current,preset,"effect").effect).toMatchObject({kind:"fade",appearance:current.effect.appearance});
  const old = {name:"旧版方案",background:{assetId:"day",effect}}; expect(readBackgroundPresets(loadProject(saveProject(writeBackgroundPresets(p,[old,preset]))))).toEqual([old,preset]);
  const missing = {...preset,background:{...preset.background,assetId:"missing"}}; expect(reuseBackground(p,current,missing,"color").effect.appearance?.brightness).toBe(70);
});
it("pans in background coordinates through rotated cameras and editor zoom, preserves the untouched axis and clamps safely", () => {
  const stage = {width:1000,height:500,a:0,b:2,c:-2,d:0,viewScale:.5};
  expect(backgroundPan(look,{x:-50,y:100},stage,false)).toMatchObject({x:10,y:10});
  expect(backgroundPan({...look,y:3.1234},{x:40,y:0},{...stage,a:1,b:0,c:0,d:1},true,true)).toMatchObject({x:8,y:3.1234});
  expect(backgroundPan(look,{x:100000,y:0},{...stage,a:1,b:0,c:0,d:1})).toMatchObject({x:100,y:0});
  expect(backgroundPan(look,{x:4,y:5},{...stage,a:0,b:0,c:0,d:0})).toBe(look);
});
