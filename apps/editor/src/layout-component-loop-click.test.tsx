import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, type WebLayoutComponent, type WebLayoutComponentMotion } from "@world-studio/project-domain";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { SettingsWorkspace } from "./SettingsWorkspace";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ layoutEditor }: { layoutEditor?: { visualState?: string; exitPreview?: number } }) => <aside data-testid="preview-state">{JSON.stringify(layoutEditor ?? { visualState: "normal" })}</aside> }));
const row: WebLayoutComponent = { id: "layout_1", name: "来信入口", text: "阅读设置", kind: "button", action: "preferences", assetId: "", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 12 }, mobile: null, appearance: { normal: { color: "#123456", font: "serif" } } };
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
it("replays exit through the authoring binding and saves only authored motion rather than temporary preview state", () => {
  const base = createProjectTemplate("离场", "018f08d8-71a1-7bc2-a627-2f4a843ee472"), change = vi.fn();
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [row] } } } });
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  fireEvent.click(screen.getByLabelText("选择组件：来信入口")); fireEvent.click(screen.getByText("动效与触发", { selector: "button" })); fireEvent.click(screen.getByLabelText("退出")); choose("组件动效预设", "sink"); choose("组件动效时长", "950");
  expect(JSON.parse(screen.getByTestId("preview-state").textContent!).exitPreview).toBe(1);
  fireEvent.click(screen.getByText("重播退出效果", { selector: "button" })); expect(JSON.parse(screen.getByTestId("preview-state").textContent!).exitPreview).toBe(2);
  fireEvent.click(screen.getByText("恢复显示并操作", { selector: "button" })); expect(JSON.parse(screen.getByTestId("preview-state").textContent!).exitPreview).toBeUndefined();
  fireEvent.click(screen.getByLabelText("应用玩家外观")); const saved = loadProject(saveProject(change.mock.lastCall![0]));
  expect(readWebPlayerAppearance(saved)!.skin!.layout!.title.components[0]).toEqual({ ...row, motion: { exit: { ...defaultWebLayoutMotionCue("exit", "sink"), duration: 950 } } }); expect(saved.scripts).toEqual(project.scripts); expect(JSON.stringify(saved)).not.toContain("exitPreview");
});
it("keeps parameters across presets and finite/continuous choices and previews the selected feedback phase", () => {
  let saved: WebLayoutComponentMotion | undefined; const preview = vi.fn();
  function Host() { const [component, setComponent] = useState(row); return <LayoutComponentMotionSettings component={component} onPreviewState={preview} onChange={motion => { saved = motion; const next = { ...component }; if (motion) next.motion = motion; else delete next.motion; setComponent(next); }} />; }
  render(<Host />); fireEvent.click(screen.getByLabelText("强调")); choose("组件动效预设", "pulse"); choose("组件动效次数", "4"); choose("组件动效时长", "1300"); choose("组件强调播放方式", "continuous");
  expect(screen.queryByLabelText("组件动效次数")).toBeNull(); choose("组件动效预设", "float"); expect(saved?.emphasis).toMatchObject({ loop: true, repeats: 4, duration: 1300, preset: "float" });
  choose("组件强调播放方式", "finite"); expect(screen.getByLabelText("组件动效次数")).toHaveValue(4); expect(saved?.emphasis).not.toHaveProperty("loop");
  fireEvent.click(screen.getByLabelText("点击")); expect(preview).toHaveBeenLastCalledWith("pressed"); choose("组件动效预设", "press");
  expect(saved?.click).toMatchObject({ preset: "press", repeats: 1 }); expect(saved?.emphasis?.duration).toBe(1300);
});
it("connects click demonstration to the real authoring binding and preserves loops, art and actions on save", () => {
  const base = createProjectTemplate("循环与点击", "018f08d8-71a1-7bc2-a627-2f4a843ee471"), layout = defaultWebPlayerLayout(), motion = { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "float"), loop: true }, click: defaultWebLayoutMotionCue("click", "press") };
  const project = applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...defaultWebPageLayout("title"), enabled: true, components: [{ ...row, motion }] } } } }), change = vi.fn();
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={change} onSave={() => {}} onClose={() => {}} />);
  fireEvent.click(screen.getByLabelText("选择组件：来信入口")); fireEvent.click(screen.getByText("动效与触发", { selector: "button" })); fireEvent.click(screen.getByLabelText("点击 · 已设置"));
  expect(screen.getByTestId("preview-state")).toHaveTextContent("pressed"); choose("组件动效时长", "500"); fireEvent.click(screen.getByLabelText("应用玩家外观"));
  const saved = loadProject(saveProject(change.mock.lastCall![0])), component = readWebPlayerAppearance(saved)!.skin!.layout!.title.components[0]!;
  expect(component).toEqual({ ...row, motion: { ...motion, click: { ...motion.click, duration: 500 } } }); expect(saved.scripts).toEqual(project.scripts);
});
