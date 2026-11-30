import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { defaultWebLayoutMotionCue, defaultWebPageLayout, type WebLayoutComponent, isWebLayoutComponentMotion, type WebLayoutMotionCue } from "@world-studio/project-domain";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { applyMotionPreset, BUILTIN_MOTION_PRESETS, saveMotionPreset } from "./layout-motion-presets";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: () => <aside>静音预览另行实测</aside> }));
const row: WebLayoutComponent = { id: "layout_1", kind: "button", name: "线索入口", text: "线索", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { emphasis: defaultWebLayoutMotionCue("emphasis", "glow") } };
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("edits typed condition playback, repairs missing rules and keeps policies when composing effects", () => {
  const editConditions = vi.fn(), changed = vi.fn(); function Host() { const [component, setComponent] = useState(row); return <LayoutComponentMotionSettings component={component} onEditConditions={editConditions} onChange={motion => { changed(motion); setComponent({ ...component, motion: motion! }); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("强调 · 已设置")); choose("强调开始条件", "condition"); expect(screen.getByRole("alert")).toHaveTextContent("还没有设置"); fireEvent.click(screen.getByRole("button", { name: "编辑触发使用的条件" })); expect(editConditions).toHaveBeenCalledOnce();
  choose("动效条件用途", "enabled"); choose("条件满足播放方式", "while"); fireEvent.click(screen.getByLabelText("初始条件满足时也播放")); expect(screen.queryByLabelText("组件强调播放方式")).toBeNull(); expect(screen.getByLabelText("强调停止条件")).toHaveValue("unmatch"); expect(screen.queryByLabelText("强调重复触发")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "组合多个效果" })); fireEvent.click(screen.getByRole("button", { name: "播放与触发" })); expect(screen.getByLabelText("条件满足播放方式")).toHaveValue("while"); choose("条件满足播放方式", "each"); choose("强调重复触发", "ignore"); expect(isWebLayoutComponentMotion(changed.mock.lastCall![0], true)).toBe(true);
  choose("强调开始条件", "click"); expect(changed.mock.lastCall![0].emphasis).not.toHaveProperty("condition"); expect(changed.mock.lastCall![0].emphasis).not.toHaveProperty("stopOn");
});
it("offers visibility conditions for text without interactive button triggers", () => {
  function Host() { const [component, setComponent] = useState<WebLayoutComponent>({ ...row, kind: "text" }); return <LayoutComponentMotionSettings component={component} onChange={motion => setComponent({ ...component, motion: motion! })} />; } render(<Host />); fireEvent.click(screen.getByLabelText("强调 · 已设置")); choose("强调开始条件", "condition"); expect(screen.getByLabelText("动效条件用途")).toHaveValue("visible"); expect(screen.getAllByRole("option").some(option => option.textContent === "点击或键盘激活")).toBe(false);
});
it("saves visual presets without conditions and preserves the destination condition policy on replace and append", () => {
  const cue: WebLayoutMotionCue = { ...defaultWebLayoutMotionCue("emphasis", "glow"), trigger: "condition", condition: { target: "selected", mode: "while", initial: false }, stopOn: "unmatch" }, saved = saveMotionPreset([], "emphasis", cue, "解锁柔光", "copy"); expect(saved.preset.cue).not.toHaveProperty("condition"); expect(saved.preset.cue).not.toHaveProperty("trigger");
  const replaced = applyMotionPreset(cue, "emphasis", BUILTIN_MOTION_PRESETS.find(row => row.phase === "emphasis")!, "replace"), appended = applyMotionPreset(cue, "emphasis", saved.preset, "append"); for (const value of [replaced, appended]) { expect(value.condition).toEqual(cue.condition); expect(value.trigger).toBe("condition"); expect(isWebLayoutComponentMotion({ emphasis: value }, true)).toBe(true); }
});
it("opens the exact selected-condition task from the real page motion editor", () => {
  const component: WebLayoutComponent = { ...row, motion: { emphasis: { ...row.motion!.emphasis!, trigger: "condition", condition: { target: "selected", mode: "each", initial: false } } } }, project = applyWebPlayerAppearance(createProjectTemplate("定位条件", "motion-condition-task"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={() => {}} onSave={() => {}} onClose={() => {}} />); fireEvent.click(screen.getByLabelText("选择组件：线索入口")); fireEvent.click(screen.getByRole("button", { name: "动效与触发" })); fireEvent.click(screen.getByLabelText("强调 · 已设置")); fireEvent.click(screen.getByRole("button", { name: "编辑触发使用的条件" })); expect(screen.getByRole("button", { name: "何时选中" })).toHaveAttribute("aria-pressed", "true"); expect(screen.getByRole("button", { name: "何时显示" })).toHaveAttribute("aria-pressed", "false");
});
