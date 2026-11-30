import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent, type WebLayoutComponentMotion } from "@world-studio/project-domain";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ layoutEditor }: { layoutEditor?: { emphasisPreview?: number; exitPreview?: number; visualState?: string; triggerTest?: boolean } }) => <aside data-testid="trigger-preview">{JSON.stringify({ emphasisPreview: layoutEditor?.emphasisPreview, exitPreview: layoutEditor?.exitPreview, state: layoutEditor?.visualState, triggerTest: layoutEditor?.triggerTest })}</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "触发入口", kind: "button", text: "玩家设置", action: "preferences", assetId: "", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 12 }, mobile: null, appearance: { normal: { font: "serif", color: "#123456" } } };
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edits trigger policies, prunes contradictory options and retains timing and unrelated feedback", () => {
  let saved: WebLayoutComponentMotion | undefined;
  function Host() {
    const [component, setComponent] = useState<WebLayoutComponent>({ ...row, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), duration: 1300, repeats: 4 }, click: defaultWebLayoutMotionCue("click", "press") } });
    return <LayoutComponentMotionSettings component={component} onChange={motion => { saved = motion; const next = { ...component }; if (motion) next.motion = motion; else delete next.motion; setComponent(next); }} />;
  }
  render(<Host />); fireEvent.click(screen.getByLabelText("强调 · 已设置")); choose("强调开始条件", "hover"); expect(screen.getByLabelText("强调停止条件")).toHaveValue("leave"); choose("强调停止条件", "click"); choose("强调开始条件", "click");
  expect(screen.getByLabelText("强调停止条件")).toHaveValue("none"); expect(saved!.emphasis).not.toHaveProperty("stopOn"); choose("强调重复触发", "toggle"); choose("组件动效预设", "float"); expect(saved!.emphasis).toMatchObject({ trigger: "click", retrigger: "toggle", duration: 1300, repeats: 4, preset: "float" });
  choose("强调开始条件", "appear"); expect(saved!.emphasis).not.toHaveProperty("retrigger"); expect(saved!.emphasis).not.toHaveProperty("trigger");
  fireEvent.click(screen.getByLabelText("点击 · 已设置")); choose("点击重复反馈", "ignore"); expect(saved!.click).toMatchObject({ preset: "press", retrigger: "ignore" }); expect(saved!.emphasis!.duration).toBe(1300);
});
it("switches between isolated emphasis and real triggers and saves only the authored configuration", () => {
  const change = vi.fn(), base = createProjectTemplate("触发创作", "018f08d8-71a1-7bc2-a627-2f4a843ee481"), initial = { ...row, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), loop: true } } };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [{ id: "component_1", name: "原模板", surface: "title", component: initial }], layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [initial] } } } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  fireEvent.click(screen.getByLabelText("选择组件：触发入口")); fireEvent.click(screen.getByText("动效与触发", { selector: "button" })); fireEvent.click(screen.getByLabelText("强调 · 已设置"));
  expect(JSON.parse(screen.getByTestId("trigger-preview").textContent!).emphasisPreview).toBe(1); choose("强调开始条件", "click"); choose("强调重复触发", "toggle");
  fireEvent.click(screen.getByText("试播强调效果", { selector: "button" })); expect(JSON.parse(screen.getByTestId("trigger-preview").textContent!).emphasisPreview).toBe(2);
  fireEvent.click(screen.getByText("在本页测试触发", { selector: "button" })); expect(JSON.parse(screen.getByTestId("trigger-preview").textContent!).emphasisPreview).toBeUndefined(); expect(JSON.parse(screen.getByTestId("trigger-preview").textContent!).triggerTest).toBe(true);
  fireEvent.click(screen.getByText("恢复按钮操作", { selector: "button" })); expect(JSON.parse(screen.getByTestId("trigger-preview").textContent!).triggerTest).toBe(false);
  fireEvent.click(screen.getByLabelText("应用玩家外观")); const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.layout!.title.components[0]).toEqual({ ...initial, motion: { ...initial.motion, emphasis: { ...initial.motion.emphasis, trigger: "click", retrigger: "toggle" } } }); expect(skin.componentTemplates![0]!.component).toEqual(initial); expect(saved.scripts).toEqual(project.scripts); expect(JSON.stringify(saved)).not.toContain("emphasisPreview"); expect(JSON.stringify(saved)).not.toContain("triggerTest");
});
