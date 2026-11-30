import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent } from "@world-studio/project-domain";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音实际预览另行核对</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "自定入口", kind: "button", text: "打开设置", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "serif" } }, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), click: { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" } } };
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByText(name, { selector: "button" }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edits independent endpoints, swaps values and removes tracks while preserving timing and actions", () => {
  const change = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <LayoutComponentMotionSettings component={component} onChange={motion => { change(motion); setComponent({ ...component, motion: motion! }); }} />; }
  render(<Host />); input("组件动效预设", "custom"); expect(screen.queryByLabelText("组件动效强度")).toBeNull(); click("添加水平位移"); input("水平位移起点", "-10"); input("水平位移终点", "8"); click("交换起止值"); expect(screen.getByLabelText("水平位移起点")).toHaveValue(8);
  click("添加旋转"); input("旋转终点", "12"); click("添加缩放"); input("缩放终点", "120"); input("自定运动方式", "roundtrip"); input("效果结束方式", "hold"); input("组件动效缓动", "cubic-bezier(0.34,1.56,0.64,1)");
  expect(change.mock.lastCall![0].entrance).toMatchObject({ duration: 550, finish: "hold", custom: { path: "roundtrip", tracks: { x: { from: 8, to: -10 }, rotate: { from: 0, to: 12 }, scale: { from: 100, to: 120 } } } }); expect(change.mock.lastCall![0].click).toEqual(row.motion!.click);
  click("移除所选属性"); expect(change.mock.lastCall![0].entrance.custom.tracks).not.toHaveProperty("scale"); input("组件动效预设", "rise"); expect(change.mock.lastCall![0].entrance).not.toHaveProperty("custom"); expect(change.mock.lastCall![0].entrance.finish).toBe("hold"); click("使用阶段默认结束方式"); expect(change.mock.lastCall![0].entrance).not.toHaveProperty("finish");
});
it("copies custom effect values independently and drops stale fields when removing the first effect", () => {
  const change = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <LayoutComponentMotionSettings component={component} onChange={motion => { change(motion); setComponent({ ...component, motion: motion! }); }} />; }
  render(<Host />); input("组件动效预设", "custom"); input("透明度终点", "80"); input("效果结束方式", "hold"); click("组合多个效果"); click("编辑效果 1：自定属性"); click("复制所选效果"); input("透明度终点", "40"); expect(change.mock.lastCall![0].entrance.custom.tracks.opacity.to).toBe(80); expect(change.mock.lastCall![0].entrance.effects[0].custom.tracks.opacity.to).toBe(40);
  input("所选动效预设", "rise"); click("上移所选效果"); expect(change.mock.lastCall![0].entrance).not.toHaveProperty("custom"); expect(change.mock.lastCall![0].entrance.effects[0].custom.tracks.opacity.to).toBe(80);
});
it("saves custom values as a reusable visual preset and retains them through project save and undo", () => {
  const base = createProjectTemplate("属性编辑", "018f08d8-71a1-7bc2-a627-2f4a843ee501"), change = vi.fn(), project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />); click("选择组件：自定入口"); click("动效与触发"); input("组件动效预设", "custom"); click("添加水平位移"); input("水平位移终点", "8"); input("效果结束方式", "hold");
  click("动效预设 · 保存与复用"); click("保存当前阶段"); input("动效预设名称", "入场停靠"); click("保存为工程动效预设"); click("关闭动效预设库"); click("撤销外观调整"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!, component = skin.layout!.title.components[0]!;
  expect(component.motion!.entrance).toMatchObject({ preset: "custom", finish: "hold", custom: { tracks: { x: { from: 0, to: 8 } } } }); expect(skin.motionPresets![0]!.cue).toEqual(component.motion!.entrance); expect(component.appearance).toEqual(row.appearance); expect(component.action).toBe(row.action); expect(component.desktop).toEqual(row.desktop); expect(component.motion!.click).toEqual(row.motion!.click); expect(saved.scripts).toEqual(project.scripts);
});
