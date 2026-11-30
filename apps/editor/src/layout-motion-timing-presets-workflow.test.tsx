import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent, type WebLayoutMotionTemplate } from "@world-studio/project-domain";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音 Player 另行核对</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "时间入口", text: "打开设置", kind: "button", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, appearance: { normal: { font: "serif" } }, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), duration: 800, delay: 100, repeats: 2, mode: "sequence", effectId: "effect_1", effectName: "呼吸", effectEnabled: true, loop: true, stopOn: "click", effects: [{ ...defaultWebLayoutMotionCue("emphasis", "glow"), id: "effect_2", name: "柔光", enabled: true, duration: 500, delay: 200, repeats: 1 }] }, click: { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" } } };
const click = (name: string) => fireEvent.click(screen.queryByLabelText(name) ?? screen.getByRole("button", { name }));
const input = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edits absolute start and duration, aligns sequential items and requests a finite range without replacing other parameters", () => {
  const changed = vi.fn(), preview = vi.fn();
  function Host() { const [value, setValue] = useState(row); return <LayoutComponentMotionSettings component={value} onChange={motion => { changed(motion); setValue({ ...value, motion: motion! }); }} onPreviewMotion={preview} />; }
  render(<Host />); click("强调 · 已设置"); click("时间编排"); click("选择时间项 2：柔光"); expect(screen.getByLabelText("所选效果开始时间")).toHaveValue(1900);
  input("所选效果开始时间", "2000"); expect(changed.mock.lastCall![0].emphasis.effects[0].delay).toBe(300); input("单次时长滑杆", "750"); click("紧接前项播放"); expect(screen.getByLabelText("所选效果开始时间")).toHaveValue(1700);
  expect(changed.mock.lastCall![0].emphasis.effects[0]).toMatchObject({ delay: 0, duration: 750, strength: 40, repeats: 1 }); expect(changed.mock.lastCall![0].click).toEqual(row.motion!.click);
  input("试播范围起点", "effect_2"); click("试播这个范围"); expect(preview.mock.lastCall![0]).toMatchObject({ phase: "emphasis", effectIds: ["effect_2"] });
  input("试播范围终点", "effect_1"); expect(screen.getByText("试播这个范围", { selector: "button" })).toBeDisabled();
});
it("saves a single named effect, reuses it within a group and preserves destination trigger policy", () => {
  const changed = vi.fn(), libraryChange = vi.fn();
  function Host() { const [value, setValue] = useState(row), [library, setLibrary] = useState<readonly WebLayoutMotionTemplate[]>([]); return <LayoutComponentMotionSettings component={value} motionPresets={library} onMotionPresetsChange={rows => { libraryChange(rows); setLibrary(rows); }} onChange={motion => { changed(motion); setValue({ ...value, motion: motion! }); }} />; }
  render(<Host />); click("强调 · 已设置"); click("编辑效果 2：柔光"); click("所选效果 · 保存与复用"); input("动效预设名称", "柔光单项"); click("保存为工程动效预设");
  expect(libraryChange.mock.lastCall![0][0].cue).not.toHaveProperty("loop"); expect(libraryChange.mock.lastCall![0][0].cue.effectName).toBe("柔光"); click("关闭动效预设库");
  input("当前动效", "effect_1"); click("所选效果 · 保存与复用"); click("选择与套用"); input("动效预设套用范围", "selected"); click("套用并试播");
  expect(changed.mock.lastCall![0].emphasis).toMatchObject({ preset: "glow", effectId: "effect_1", loop: true, stopOn: "click", effects: [{ id: "effect_2", preset: "glow" }] });
});
it("saves project presets, reuses a compatible phase with undo and round trips only the intended edits", () => {
  const base = createProjectTemplate("预设复用", "018f08d8-71a1-7bc2-a627-2f4a843ee492"), change = vi.fn(), component = { ...row, motion: { ...row.motion, emphasis: { ...row.motion!.emphasis!, repeats: 1 } } };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("选择组件：时间入口"); click("动效与触发"); click("强调 · 已设置"); click("动效预设 · 保存与复用"); click("保存当前阶段"); input("动效预设名称", "定制两连"); click("保存为工程动效预设"); click("关闭动效预设库");
  click("点击 · 已设置"); click("动效预设 · 保存与复用"); input("搜索动效预设", "两连"); input("动效预设套用范围", "append"); click("套用并试播"); click("撤销外观调整"); expect(screen.getByLabelText("组件动效预设")).toHaveValue("press"); click("重做外观调整"); click("应用玩家外观");
  const saved = loadProject(saveProject(change.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!, next = skin.layout!.title.components[0]!;
  expect(skin.motionPresets).toHaveLength(1); expect(next.motion!.click).toMatchObject({ retrigger: "ignore", mode: "parallel", effects: [{ preset: "pulse" }, { preset: "glow" }] }); expect(next.motion!.emphasis).toEqual(component.motion.emphasis); expect(next.appearance).toEqual(row.appearance); expect(next.desktop).toEqual(row.desktop); expect(next.action).toBe(row.action); expect(saved.scripts).toEqual(project.scripts);
});
it("saves from a component template without activating a native skin or changing the template", () => {
  const base = createProjectTemplate("原生界面预设库", "018f08d8-71a1-7bc2-a627-2f4a843ee493"), change = vi.fn();
  const template = { id: "component_1", name: "时间模板", surface: "title" as const, component: row };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), libraryOnly: "native", componentTemplates: [template] } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  click("组件库 · 内置与我的工程"); click("动效与触发"); click("强调 · 已设置"); click("动效预设 · 保存与复用"); click("保存当前阶段"); input("动效预设名称", "模板中的时间组合"); click("保存为工程动效预设"); click("关闭动效预设库"); click("放弃本次库内编辑"); click("关闭组件库"); click("应用玩家外观");
  const skin = readWebPlayerAppearance(change.mock.lastCall![0])!.skin!; expect(skin.libraryOnly).toBe("native"); expect(skin.componentTemplates).toEqual([template]); expect(skin.motionPresets).toHaveLength(1); expect(skin).not.toHaveProperty("layout");
});
