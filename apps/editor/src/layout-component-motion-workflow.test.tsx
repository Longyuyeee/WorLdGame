import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { applyLayoutTemplateMotion, applyLayoutTemplateStyle, insertLayoutTemplate } from "./layout-component-templates";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>正式播放器另行确认</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "创作入口", text: "开始阅读", kind: "button", action: "start", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { background: "#334455", font: "serif" } } };
function fixture(component = row) {
  const base = createProjectTemplate("组件动效", "018f08d8-71a1-7bc2-a627-2f4a843ee445");
  return applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } } });
}
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const select = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
it("authors three stages, saves a template and keeps actions/fonts/layout through a project round trip", () => {
  const project = fixture(), change = vi.fn(); render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("选择组件：创作入口"); click("动效与触发"); select("组件动效预设", "rise"); fireEvent.change(screen.getByLabelText("组件动效时长"), { target: { value: "700" } }); select("组件动效缓动", "linear");
  click("强调"); select("组件动效预设", "pulse"); fireEvent.change(screen.getByLabelText("组件动效次数"), { target: { value: "3" } }); click("悬停／聚焦"); select("组件动效预设", "glow");
  click("将所选组件存为模板"); click("保存为工程模板"); click("关闭组件库"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!, current = skin.layout!.title.components[0]!;
  expect(current.motion).toMatchObject({ entrance: { preset: "rise", duration: 700, easing: "linear" }, emphasis: { preset: "pulse", repeats: 3 }, hover: { preset: "glow" } });
  const { motion, ...unchanged } = current; expect(unchanged).toEqual(row); expect(skin.componentTemplates![0]!.component.motion).toEqual(motion); expect(saved.scripts).toEqual(project.scripts);
});
it("reuses only motion independently from style and preserves existing instances when the template changes", () => {
  const motion = { entrance: defaultWebLayoutMotionCue("entrance", "pop"), hover: defaultWebLayoutMotionCue("hover", "lift") }, template = { id: "component_1", name: "动效模板", surface: "title" as const, component: { ...row, motion } };
  const target = { ...row, text: "阅读菜单", action: "menu" as const, locked: true, appearance: { normal: { background: "#987654" } } }, page = { ...defaultWebPageLayout("reading"), components: [target] };
  const next = applyLayoutTemplateMotion(page, row.id, template); expect(next.components[0]).toEqual({ ...target, motion }); expect(next.components[0]!.motion).not.toBe(motion);
  const styled = applyLayoutTemplateStyle(next, row.id, template); expect(styled.components[0]!.motion).toEqual(motion);
  const inserted = insertLayoutTemplate(page, "reading", template, "menu").page.components[1]!; expect(inserted.motion).toEqual(motion); template.component.motion.entrance = { ...motion.entrance, duration: 1200 }; expect(inserted.motion!.entrance!.duration).toBe(550);
  expect(applyLayoutTemplateMotion(next, row.id, { ...template, component: row }).components[0]).toEqual(target);
});
it("applies template motion with undo/redo, reports invalid parameters and can clear the whole effect", () => {
  const base = fixture(), appearance = readWebPlayerAppearance(base)!, template = { id: "component_1", name: "轻盈按钮", surface: "title" as const, component: { ...row, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } } };
  const project = applyWebPlayerAppearance(base, { ...appearance, skin: { ...appearance.skin!, componentTemplates: [template] } }), change = vi.fn(); render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("选择组件：创作入口"); click("组件库 · 内置与我的工程"); click("仅套用动效"); click("采用局部取用到页面草稿"); click("动效与触发"); expect(screen.getByLabelText("组件动效预设")).toHaveValue("rise");
  click("撤销外观调整"); expect(screen.getByLabelText("组件动效预设")).toHaveValue("none"); click("重做外观调整");
  fireEvent.change(screen.getByLabelText("组件动效时长"), { target: { value: "99" } }); expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeDisabled(); expect(screen.getByRole("alert")).toBeVisible();
  click("撤销外观调整"); click("清除组件全部动效"); expect(screen.getByRole("button", { name: "应用玩家外观" })).toBeDisabled();
  click("撤销外观调整"); click("应用玩家外观"); expect(readWebPlayerAppearance(change.mock.lastCall![0])!.skin!.layout!.title.components[0]).toEqual({ ...row, motion: template.component.motion });
});
it("edits template motion without changing the placed component", () => {
  const base = fixture(), appearance = readWebPlayerAppearance(base)!, template = { id: "component_1", name: "单独模板", surface: "title" as const, component: { ...row, motion: { entrance: defaultWebLayoutMotionCue("entrance", "fade") } } };
  const project = applyWebPlayerAppearance(base, { ...appearance, skin: { ...appearance.skin!, componentTemplates: [template] } }), change = vi.fn(); render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("组件库 · 内置与我的工程"); fireEvent.click(within(screen.getByRole("dialog", { name: "组件模板库" })).getByRole("button", { name: "动效与触发" })); const dialog = within(screen.getByRole("dialog", { name: "组件模板库" }));
  fireEvent.change(dialog.getByLabelText("组件动效预设"), { target: { value: "slide-left" } }); click("保存模板修改"); click("关闭组件库"); click("应用玩家外观");
  const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!; expect(skin.componentTemplates![0]!.component.motion!.entrance!.preset).toBe("slide-left"); expect(skin.layout!.title.components[0]!.motion).toBeUndefined();
});
