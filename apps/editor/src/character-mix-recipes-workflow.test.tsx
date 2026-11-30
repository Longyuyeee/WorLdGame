import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { MotionPresetDialog } from "./MotionPresetDialog";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";
import { newCharacterMix } from "./character-motion-mixer";
import { exportCharacterMixRecipe, readCharacterMixRecipes, writeCharacterMixRecipes, type CharacterMixRecipe } from "./character-mix-recipes";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: (p: { storyPreview?: { scripts: unknown } }) => <pre data-testid="preview">{JSON.stringify(p.storyPreview?.scripts)}</pre>, skinPreviewProject: (p: unknown) => p }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const field = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const source = (): CharacterMixRecipe => { const settings = newCharacterMix(); return { name: "从容回应配方", base: BUILTIN_MOTION_PRESETS.find(p => p.name === "犹豫后轻声回应")!, settings: { ...settings, phases: { ...settings.phases, idle: { ...settings.phases.idle, speed: 200, amount: 80 }, reaction: { ...settings.phases.reaction, speed: 125, amount: 60 } } } }; };
function setup(recipes: readonly CharacterMixRecipe[] = []) {
  let project = writeCharacterMixRecipes(createProjectTemplate("配方", "018f08d8-71a1-7bc2-a627-2f4a843ee155"), recipes);
  const scripts = project.scripts, apply = vi.fn(), change = vi.fn();
  const rows: readonly StoryStatement[] = [{ id: "actor", kind: "direction", command: "show", summary: "action=show asset=art slot=actor x=40 y=80 scale=0.7 rotation=12 motion=none" }, { id: "line", kind: "narration", textId: "words", text: "你好。" }];
  function Host() { const [, refresh] = useState(0), [open, setOpen] = useState(true); return open ? <MotionPresetDialog project={project} statements={rows} selectedId="line" sceneId={project.manifest.entrySceneId} initialObjectId="character:actor" reader={null} createId={p => p} onApply={apply} onClose={() => setOpen(false)} onDirtyChange={() => {}} onProjectChange={p => { project = p; change(p); refresh(n => n + 1); }}/>:<button onClick={() => { project = loadProject(saveProject(project)); setOpen(true); }}>重开人物效果</button>; }
  render(<Host/>); return { apply, change, project: () => project, scripts };
}
it("saves a recipe, closes and reopens, changes the original dials and saves an independent named variant before adoption", () => {
  const p = setup(); press("犹豫后轻声回应"); press("组合试配"); press("调变体"); field("试配阶段速度", "125"); field("试配阶段幅度", "60");
  press("搭配配方"); field("搭配配方名称", "轻声回应配方"); press("保存搭配配方"); expect(p.apply).not.toHaveBeenCalled(); expect(p.project().scripts).toEqual(p.scripts);
  expect(readCharacterMixRecipes(p.project())[0]!.settings.phases.reaction.speed).toBe(125);
  press("放弃草稿并关闭"); press("重开人物效果"); press("组合试配"); press("搭配配方"); press("选择配方"); press("载入配方继续编辑");
  expect(screen.getByLabelText("试配阶段速度")).toHaveValue(125); expect(screen.getByLabelText("试配阶段幅度")).toHaveValue(60);
  field("试配阶段速度", "150"); press("搭配配方"); press("保存当前"); press("另存配方变体");
  const recipes = readCharacterMixRecipes(p.project()); expect(recipes.map(r => r.settings.phases.reaction.speed)).toEqual([125, 150]);
  expect(screen.getByLabelText("搭配配方名称")).toHaveValue("轻声回应配方 · 变体1");
  expect(screen.queryByRole("button", { name: "采用组合到效果草稿" })).not.toBeInTheDocument();
  press("对照采用"); press("采用组合到效果草稿"); press("应用到当前剧情"); expect(p.apply).toHaveBeenCalledOnce();
  expect(JSON.stringify(p.apply.mock.lastCall![0])).toContain("motionReactionDuration=253ms"); // Original 380ms / 150%, not the prior 304ms.
  expect(JSON.stringify(p.apply.mock.lastCall![0])).toContain("motionEnterDuration=1000ms");
});
it("takes only a saved recipe's idle stage, follows it into the inspector and supports undo, redo and library recovery", () => {
  const p = setup([source()]); press("俏皮探身打招呼"); press("组合试配"); press("搭配配方"); press("选择配方"); press("局部取用");
  fireEvent.click(screen.getByLabelText("配方取用人物反应")); fireEvent.click(screen.getByLabelText("配方取用持续表现")); press("静音试看局部取用");
  expect(screen.getByTestId("preview")).toHaveTextContent("motionDuration=1600ms"); press("取用阶段到试配");
  expect(screen.getByLabelText("试配阶段速度")).toHaveValue(200); expect(screen.getByLabelText("试配阶段幅度")).toHaveValue(80);
  press("撤销试配"); expect(screen.getByLabelText("试配阶段速度")).toHaveValue(100); press("重做试配");
  press("搭配配方"); press("选择配方"); press("管理"); press("移出配方库"); expect(readCharacterMixRecipes(p.project())).toEqual([]); press("撤销移出配方"); expect(readCharacterMixRecipes(p.project())).toHaveLength(1);
  press("对照采用"); press("采用组合到效果草稿"); press("应用到当前剧情"); const ops = JSON.stringify(p.apply.mock.lastCall![0]); expect(ops).toContain("motionDuration=1600ms"); expect(ops).toContain("motionReactionDuration=550ms"); expect(ops).toContain("motionEnterDuration=750ms");
});
it("cancels stale file reads and imports a recipe into the trial without writing or adopting it", async () => {
  const p = setup(); press("组合试配"); press("搭配配方"); press("导入导出");
  let finish!: (text: string) => void; const slow = { size: 100, text: () => new Promise<string>(resolve => { finish = resolve; }) };
  fireEvent.change(screen.getByLabelText("导入搭配配方"), { target: { files: [slow] } }); press("停止读取配方");
  await act(async () => finish(exportCharacterMixRecipe(source()))); expect(p.change).not.toHaveBeenCalled(); expect(screen.getByText("已停止读取配方，原试配保留。")).toBeInTheDocument();
  const file = { size: 1000, text: async () => exportCharacterMixRecipe(source()) };
  fireEvent.change(screen.getByLabelText("导入搭配配方"), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByLabelText("试配阶段速度")).toHaveValue(125)); expect(p.change).not.toHaveBeenCalled(); expect(p.apply).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeDisabled()); press("搭配配方"); press("保存当前"); press("保存搭配配方"); expect(readCharacterMixRecipes(p.project())[0]!.name).toBe("从容回应配方");
});
