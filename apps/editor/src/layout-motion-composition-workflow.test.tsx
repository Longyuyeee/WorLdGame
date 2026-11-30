import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useState } from "react";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ layoutEditor }: { layoutEditor?: unknown }) => <aside data-testid="preview-config">{JSON.stringify(layoutEditor)}</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "组合入口", text: "打开设置", kind: "button", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "serif", background: "#334455" } }, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), duration: 1200, repeats: 4, loop: true, stopOn: "click" }, click: defaultWebLayoutMotionCue("click", "press") } };
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByText(name, { selector: "button" }));
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function setup() {
  const base = createProjectTemplate("组合创作", "018f08d8-71a1-7bc2-a627-2f4a843ee486"), project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } }), change = vi.fn();
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("选择组件：组合入口"); click("动效与触发"); click("强调 · 已设置"); click("组合多个效果"); return { project, change };
}
it("authors two effects, reorders and disables independently, previews each scope and reuses the complete saved group", () => {
  const change = vi.fn(), preview = vi.fn();
  function Host() { const [component, setComponent] = useState(row); return <LayoutComponentMotionSettings component={component} onPreviewMotion={preview} onChange={motion => { change(motion); const next = { ...component }; if (motion) next.motion = motion; else delete next.motion; setComponent(next); }} />; }
  render(<Host />); click("强调 · 已设置"); click("组合多个效果"); choose("待添加动效", "glow"); click("添加到效果列表"); choose("效果名称", "柔光装饰"); choose("所选效果时长", "1700"); choose("所选效果次数", "1");
  click("只试播所选效果"); expect(preview.mock.lastCall![0]).toMatchObject({ phase: "emphasis", effectId: "effect_2" });
  click("上移所选效果"); expect(screen.getByText("下移所选效果", { selector: "button" })).toBeEnabled();
  click("效果列表与顺序"); choose("组件动效组合方式", "sequence"); fireEvent.click(screen.getByLabelText("启用效果 2：轻轻呼吸")); click("试播整组效果");
  expect(preview.mock.lastCall![0]).toMatchObject({ phase: "emphasis" }); expect(preview.mock.lastCall![0].effectId).toBeUndefined();
  expect(change.mock.lastCall![0].emphasis).toMatchObject({ preset: "glow", effectId: "effect_2", effectName: "柔光装饰", duration: 1700, mode: "sequence", loop: true, stopOn: "click", effects: [{ id: "effect_1", enabled: false, duration: 1200, repeats: 1 }] });
});
it("saves and reuses the whole group in a project without changing story, actions or appearance", () => {
  const { project, change } = setup(); choose("待添加动效", "glow"); click("添加到效果列表"); click("试播整组效果");
  const preview = JSON.parse(screen.getByTestId("preview-config").textContent!); expect(preview.motionPreview).toMatchObject({ phase: "emphasis" }); expect(preview.emphasisPreview).toBeUndefined();
  click("将所选组件存为模板"); click("保存为工程模板"); click("关闭组件库"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!, component = skin.layout!.title.components[0]!;
  expect(component.motion!.emphasis).toMatchObject({ preset: "pulse", effectId: "effect_1", repeats: 1, mode: "parallel", loop: true, effects: [{ id: "effect_2", preset: "glow" }] });
  expect(component.motion!.click).toEqual(row.motion!.click); expect(component.appearance).toEqual(row.appearance); expect(component.action).toBe(row.action); expect(skin.componentTemplates![0]!.component.motion).toEqual(component.motion); expect(saved.scripts).toEqual(project.scripts); expect(JSON.stringify(saved)).not.toContain("motionPreview");
});
it("promotes the next effect when removing the first, preserves independent copies, and supports undo and single-effect conversion", () => {
  const { change } = setup(); choose("待添加动效", "float"); click("添加到效果列表"); choose("所选效果强度", "70"); click("复制所选效果"); choose("所选效果强度", "20");
  choose("当前动效", "effect_1"); click("移除所选效果"); click("编辑效果 1：上下浮动"); expect(screen.getByLabelText("所选效果强度")).toHaveValue(70);
  choose("当前动效", "effect_3"); expect(screen.getByLabelText("所选效果强度")).toHaveValue(20); click("退回单效果（只保留所选）"); expect(screen.getByLabelText("组件动效强度")).toHaveValue(20);
  click("撤销外观调整"); click("编辑效果 1：上下浮动"); expect(screen.getByLabelText("所选效果强度")).toHaveValue(70); click("应用玩家外观");
  const cue = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!.layout!.title.components[0]!.motion!.emphasis!;
  expect(cue.effectId).toBe("effect_2"); expect(cue.effects![0]).toMatchObject({ id: "effect_3", strength: 20 });
});
