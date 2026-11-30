import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { MotionPresetDialog } from "./MotionPresetDialog";
import { readMotionPresets, type MotionPreset } from "./motion-presets";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: (p: { storyPreview?: CanonicalProject }) => <pre data-testid="preview">{JSON.stringify(p.storyPreview?.scripts)}</pre>, skinPreviewProject: (p: CanonicalProject) => p }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const field = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
function setup() {
  let saved = createProjectTemplate("试配故事", "018f08d8-71a1-7bc2-a627-2f4a843ee155");
  const rows: readonly StoryStatement[] = [{ id: "actor", kind: "direction", command: "show", summary: "action=show asset=art slot=actor x=40 y=80 scale=0.7 rotation=12 motion=none" }, { id: "line", kind: "narration", textId: "words", text: "回应。" }];
  const apply = vi.fn();
  function Host() { const [project, setProject] = useState(saved); return <MotionPresetDialog project={project} sceneId={project.manifest.entrySceneId} statements={rows} selectedId="line" initialObjectId="character:actor" reader={null} createId={p => p} onApply={apply} onClose={() => {}} onProjectChange={p => { saved = p; setProject(p); }} onDirtyChange={() => {}}/>; }
  render(<Host/>); return { apply, saved: () => saved };
}
it("stages a mixed variant, invalidates candidate previews, adopts once and saves an editable reusable result", () => {
  const p = setup(); press("犹豫后轻声回应"); press("组合试配");
  field("试配阶段处理", "source"); field("试配阶段来源", screen.getByRole("option", { name: "惊讶后安心微动" }).getAttribute("value")!);
  expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeDisabled(); expect(p.apply).not.toHaveBeenCalled();
  fireEvent.submit(document.getElementById("motion-authoring-form")!); expect(p.apply).not.toHaveBeenCalled();
  press("调变体"); field("试配阶段速度", "125"); field("试配阶段幅度", "60"); press("静音试看组合");
  expect(screen.getByTestId("preview")).toHaveTextContent("motionReactionDuration=336ms");
  field("试配阶段速度", "150"); expect(screen.getByTestId("preview")).not.toHaveTextContent("motionReactionDuration=336ms");
  press("撤销试配"); expect(screen.getByLabelText("试配阶段速度")).toHaveValue(125); press("重做试配");
  press("对照采用"); field("组合变体名称", "犹豫与安心"); press("采用组合到效果草稿");
  expect(p.apply).not.toHaveBeenCalled(); expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeEnabled();
  press("保存复用"); press("保存为工程预设");
  const preset: MotionPreset = readMotionPresets(p.saved())[0]!; expect(preset.name).toBe("犹豫与安心"); expect(preset.motion.composition?.reaction).toMatchObject({ duration: 280, shape: { scale: 1.033 } });
  expect(readMotionPresets(loadProject(saveProject(p.saved())))).toEqual([preset]);
  press("应用到当前剧情"); expect(p.apply).toHaveBeenCalledOnce();
  const ops = JSON.stringify(p.apply.mock.lastCall![0]); expect(ops).toContain("slot=actor"); expect(ops).toContain("rotation=12"); expect(ops).toContain("motionReactionDuration=280ms"); expect(ops).toContain("motionEnterDuration=1000ms");
  press("选效果"); expect(screen.getByLabelText("组合变体名称")).toHaveValue("犹豫与安心");
});
it("blocks malformed trials and lets users discard them without changing the author draft", () => {
  const p = setup(); press("俏皮探身打招呼"); press("组合试配"); press("调变体"); field("试配阶段速度", "");
  expect(screen.getByRole("button", { name: "采用组合到效果草稿" })).toBeDisabled(); expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeDisabled();
  press("放弃当前试配"); expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeEnabled();
  press("应用到当前剧情"); expect(JSON.stringify(p.apply.mock.lastCall![0])).toContain("motionReactionDuration=550ms");
});
