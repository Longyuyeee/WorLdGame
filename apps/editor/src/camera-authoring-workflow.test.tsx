import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { CameraEffectDialog } from "./CameraEffectDialog";
import { MotionEffectEntry } from "./MotionEffectEntry";
import { readCameraPresets } from "./camera-authoring";
import type { CameraStageBinding } from "./CameraStageCanvas";
import { activeSourceSession, createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ stageCamera, storyPathTools }: { stageCamera: CameraStageBinding; storyPathTools: import("react").ReactNode }) => <aside>{storyPathTools}<span>{stageCamera ? `静音镜头 · ${stageCamera.value.zoom}倍` : "参数待修正"}</span></aside> }));
function host() {
  const apply = vi.fn(), save = vi.fn(); let serial = 0;
  function Host() {
    const base = createProjectTemplate("镜头", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), id = base.manifest.entrySceneId;
    const initial = { ...base, scripts: { [id]: { schemaVersion: 1 as const, sceneId: id, statements: [{ id: "line", kind: "narration", textId: "words", text: "镜头停点" }, { id: "end", kind: "end", endingName: "完成" }] } } };
    const [project, setProject] = useState<CanonicalProject>(initial), [session, setSession] = useState(() => createStudioSessionFromCanonical(initial)), [open, setOpen] = useState(false);
    const scene = session.project.scenes[0]!, selected = scene.statements.find(s => s.kind === "narration" || s.kind === "dialogue")!;
    return <><MotionEffectEntry project={project} statements={scene.statements} selectedId={selected.id} disabled={false} onOpen={vi.fn()} onOpenCamera={() => setOpen(true)}/>{open && <CameraEffectDialog project={project} statements={scene.statements} selectedId={selected.id} sceneId={id} reader={null} createId={p => `${p}_${++serial}`} onDirtyChange={vi.fn()} onClose={() => setOpen(false)} onProjectChange={p => { setProject(p); save(p); }} onApply={operations => { apply(operations); const next = reduceStudioSession(session, { type: "p0-batch", commandId: `camera_${++serial}`, operations }); setSession(next); setProject(projectCanonicalWithStory(project, next.project)); }}/>}<pre data-testid="camera-source">{activeSourceSession(session).committedSource}</pre></>;
  }
  render(<Host/>); return { apply, save };
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
it("selects camera directly, edits a draft, rejects empty fields, undoes and applies once then reopens", () => {
  const h = host(); click("编辑舞台镜头"); click("温柔推近"); expect(h.apply).not.toHaveBeenCalled(); expect(screen.getByLabelText("镜头构图倍率")).toHaveValue(1.25);
  fireEvent.change(screen.getByLabelText("镜头横向偏移"), { target: { value: "" } }); expect(screen.getByRole("button", { name: "应用镜头到剧情" })).toBeDisabled();
  click("撤销镜头"); expect(screen.getByLabelText("镜头横向偏移")).toHaveValue(0); click("调运镜"); fireEvent.change(screen.getByLabelText("镜头移动毫秒"), { target: { value: "1800" } }); fireEvent.change(screen.getByLabelText("镜头速度变化"), { target: { value: "ease-out" } });
  click("应用镜头到剧情"); expect(h.apply).toHaveBeenCalledTimes(1); expect(screen.getByTestId("camera-source")).toHaveTextContent("duration=1800ms easing=ease-out"); expect(screen.getByRole("button", { name: "应用镜头到剧情" })).toBeDisabled();
  click("返回故事"); click("编辑舞台镜头"); expect(screen.getByLabelText("镜头构图倍率")).toHaveValue(1.25); click("调运镜"); expect(screen.getByLabelText("镜头移动毫秒")).toHaveValue(1800);
});
it("saves independently, borrows timing and lens separately, updates a named preset and deletes the library item without changing the draft", () => {
  const h = host(); click("编辑舞台镜头"); click("左侧特写"); click("调运镜"); fireEvent.change(screen.getByLabelText("镜头移动毫秒"), { target: { value: "2400" } }); click("保存复用"); fireEvent.change(screen.getByLabelText("镜头方案名称"), { target: { value: "告白镜头" } }); click("保存镜头方案");
  const preset = readCameraPresets(loadProject(saveProject(h.save.mock.calls.at(-1)![0])))[0]!; expect(preset.camera).toMatchObject({ zoom: 1.6, x: 18, duration: 2400 }); expect(h.apply).not.toHaveBeenCalled();
  click("摆构图"); click("恢复标准全景"); click("调运镜"); fireEvent.change(screen.getByLabelText("镜头移动毫秒"), { target: { value: "700" } }); click("保存复用"); fireEvent.change(screen.getByLabelText("镜头方案套用内容"), { target: { value: "timing" } }); click("套用镜头方案：告白镜头"); click("摆构图"); expect(screen.getByLabelText("镜头构图倍率")).toHaveValue(1); expect(screen.getByLabelText("镜头横向偏移")).toHaveValue(0); click("调运镜"); expect(screen.getByLabelText("镜头移动毫秒")).toHaveValue(2400);
  click("保存复用"); fireEvent.change(screen.getByLabelText("镜头方案套用内容"), { target: { value: "lens" } }); click("套用镜头方案：告白镜头"); click("更新同名镜头方案"); click("删除镜头方案：告白镜头"); expect(readCameraPresets(h.save.mock.calls.at(-1)![0])).toEqual([]); click("摆构图"); expect(screen.getByLabelText("镜头构图倍率")).toHaveValue(1.6); expect(h.apply).not.toHaveBeenCalled();
});
