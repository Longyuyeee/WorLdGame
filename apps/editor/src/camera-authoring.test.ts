import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { createStudioSessionFromCanonical, reduceStudioSession, activeSourceSession } from "./studio-session";
import { CAMERA_DEFAULT as base, cameraApplication, cameraContext, cameraGesture, cameraPreview, readCameraPresets, reuseCamera, writeCameraPresets } from "./camera-authoring";
function fixture() {
  const p = createProjectTemplate("镜头创作", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = p.manifest.entrySceneId;
  return { ...p, scripts: { [sceneId]: { schemaVersion: 1 as const, sceneId, statements: [
    { id: "previous_camera", kind: "direction", command: "camera", summary: "action=move x=5 y=-3 zoom=1.1 rotation=2 duration=900ms easing=linear" },
    { id: "before", kind: "narration", textId: "before_words", text: "上一句" },
    { id: "line", kind: "narration", textId: "words", text: "当前一句" }, { id: "end", kind: "end", endingName: "完成" }
  ] } } };
}
it("authors one independent camera cue, preserves earlier composition, reopens and updates it with a single undo", () => {
  const p = fixture(), session = createStudioSessionFromCanonical(p), scene = session.project.scenes[0]!, rows = scene.statements;
  const before = cameraContext(rows, "line")!; expect(before.from).toEqual({ x: 5, y: -3, zoom: 1.1, rotation: 2 });
  const next = { ...before.settings, x: -15, zoom: 1.7, duration: 1800, easing: "ease-out" as const };
  const operations = cameraApplication(rows, "line", scene.id, next, () => "camera_cue_new");
  const edited = reduceStudioSession(session, { type: "p0-batch", commandId: "camera", operations });
  expect(edited.notice.tone).not.toBe("error"); expect(operations).toHaveLength(1);
  expect(activeSourceSession(edited).committedSource).toContain("duration=1800ms easing=ease-out");
  expect(edited.project.scenes[0]!.statements[0]).toEqual(rows[0]);
  const reopened = cameraContext(edited.project.scenes[0]!.statements, "line")!;
  expect(reopened.settings).toEqual(next); expect(reopened.from).toEqual(before.from);
  const updatedRows = edited.project.scenes[0]!.statements;
  const afterBackground = [...updatedRows.slice(0, -2), { id: "background_cue_after", kind: "direction" as const, command: "background" as const, summary: "action=clear" }, ...updatedRows.slice(-2)];
  expect(cameraContext(afterBackground, "line")!.from).toEqual(before.from);
  expect(cameraApplication(afterBackground, "line", scene.id, { ...next, duration: 1500 }, () => "unused")[0]).toMatchObject({ kind: "update", statementId: "camera_cue_new" });
  expect(cameraApplication(edited.project.scenes[0]!.statements, "line", scene.id, { ...next, rotation: 6 }, () => "unused")[0]).toMatchObject({ kind: "update", statementId: "camera_cue_new" });
  expect(reduceStudioSession(edited, { type: "undo" }).project).toEqual(session.project);
  expect(cameraApplication(rows, "line", scene.id, before.settings, () => "unused")).toEqual([]);
  expect(cameraApplication(rows, "previous_camera", scene.id, next, () => "unused")[0]).toMatchObject({ kind: "update", statementId: "previous_camera" });
});
it("compiles a static preview of the local background and all actors without copying audio or running motions", () => {
  const p = fixture(), sceneId = p.manifest.entrySceneId, session = createStudioSessionFromCanonical(p), rows = session.project.scenes[0]!.statements;
  const media = { ...p, assets: { ...p.assets, assets: [{ assetId: "bg", kind: "background" }, { assetId: "a", kind: "character" }] } };
  const directives = createStudioSessionFromCanonical({ ...media, scripts: { [sceneId]: { schemaVersion: 1, sceneId, statements: [
    { id: "bg", kind: "direction", command: "background", summary: "asset=bg" },
    { id: "a", kind: "direction", command: "show", summary: "asset=a slot=left x=20 motion=breathe motionLoop=true" },
    { id: "b", kind: "direction", command: "show", summary: "asset=a slot=right x=80 motion=float motionLoop=true" }, ...p.scripts[sceneId]!.statements
  ] } } }).project.scenes[0]!.statements;
  const preview = cameraPreview(media, directives, "line", { ...base, zoom: 1.4 })!;
  expect(compileProject(preview).diagnostics.filter(d => d.severity === "error")).toEqual([]);
  const source = preview.scripts[sceneId]!.statements;
  expect(source.filter(s => s.command === "show")).toHaveLength(2); expect(source.some(s => s.command === "background")).toBe(true);
  expect(source.some(s => s.command === "audio")).toBe(false); expect(JSON.stringify(source)).not.toContain("motion=breathe");
  expect(cameraContext(rows, "end")).toBeNull();
});
it("saves exact named camera presets, rejects malformed configuration and borrows only selected dimensions", () => {
  const p = fixture(), preset = { name: "缓慢特写", camera: { ...base, x: 15, zoom: 1.8, rotation: 4, duration: 2300 } };
  const saved = writeCameraPresets(p, [preset]); expect(readCameraPresets(loadProject(saveProject(saved)))).toEqual([preset]); expect(saved.scripts).toBe(p.scripts);
  expect(reuseCamera(base, preset, "position")).toEqual({ ...base, x: 15 });
  expect(reuseCamera(base, preset, "lens")).toEqual({ ...base, zoom: 1.8, rotation: 4 });
  expect(reuseCamera(base, preset, "timing")).toEqual({ ...base, duration: 2300 });
  expect(reuseCamera(base, preset, "composition")).toEqual({ ...base, x: 15, zoom: 1.8, rotation: 4 });
  expect(reuseCamera(base, preset, "all")).toEqual(preset.camera);
  for (const camera of [{ ...base, zoom: NaN }, { ...base, x: 101 }, { ...base, duration: -1 }, { ...base, duration: 10001 }, { ...base, extra: 1 }]) expect(() => writeCameraPresets(p, [{ ...preset, camera }])).toThrow();
  expect(() => writeCameraPresets(p, [preset, preset])).toThrow();
  expect(() => readCameraPresets({ ...p, ui: { ...p.ui, preservedFields: { cameraPresets: [{ name: "broken" }] } } })).toThrow();
});
it("translates in viewport axes at any lens angle, clamps gestures and preserves untouched precision", () => {
  const from = { ...base, y: -3.1234, zoom: 1.75, rotation: 20 }, size = { width: 400, height: 200 };
  expect(cameraGesture(from, "pan", { x: 0, y: 0 }, { x: 20, y: 0 }, size, false, false)).toEqual({ ...from, x: 5 });
  expect(cameraGesture(from, "pan", { x: 0, y: 0 }, { x: 1000, y: 1 }, size, true, true)).toEqual({ ...from, x: 100 });
  expect(cameraGesture(from, "zoom", { x: 50, y: 0 }, { x: 100, y: 0 }, size, false, false).zoom).toBe(3);
  expect(cameraGesture(from, "rotation", { x: 50, y: 0 }, { x: 40, y: 20 }, size, false, false).rotation).toBe(30);
});
