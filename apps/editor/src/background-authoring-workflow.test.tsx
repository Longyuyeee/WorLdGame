import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { BackgroundEffectDialog } from "./BackgroundEffectDialog";
import { MotionEffectEntry } from "./MotionEffectEntry";
import { readBackgroundPresets } from "./background-authoring";
import { activeSourceSession, createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { projectCanonicalWithStory } from "./canonical-project-adapter";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ storyPathTools }: { storyPathTools: import("react").ReactNode }) => <aside>原生静音转场{storyPathTools}</aside> }));
function host() {
  const apply = vi.fn(), save = vi.fn(); let serial = 0;
  function Host() {
    const base = createProjectTemplate("背景", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = base.manifest.entrySceneId;
    const initial = { ...base, assets: { ...base.assets, assets: [{ assetId: "day", kind: "background", displayName: "白天庭院" }, { assetId: "night", kind: "cg", displayName: "夜晚庭院" }] }, scripts: { [sceneId]: { schemaVersion: 1 as const, sceneId, statements: [{ id: "bg", kind: "direction", command: "background", summary: "asset=day" }, { id: "before", kind: "narration", textId: "before_words", text: "白天。" }, { id: "line", kind: "narration", textId: "words", text: "夜幕降临。" }, { id: "end", kind: "end", endingName: "完成" }] } } };
    const [project, setProject] = useState<CanonicalProject>(initial), [session, setSession] = useState(() => createStudioSessionFromCanonical(initial)), [open, setOpen] = useState(false), scene = session.project.scenes[0]!;
    return <><MotionEffectEntry project={project} statements={scene.statements} selectedId="line" disabled={false} onOpen={vi.fn()} onOpenBackground={() => setOpen(true)}/>{open && <BackgroundEffectDialog project={project} statements={scene.statements} selectedId="line" sceneId={sceneId} reader={null} createId={p => `${p}_${++serial}`} onDirtyChange={vi.fn()} onClose={() => setOpen(false)} onProjectChange={p => { save(p); setProject(p); }} onApply={operations => { apply(operations); const next = reduceStudioSession(session, { type: "p0-batch", commandId: `bg_${++serial}`, operations }); setSession(next); setProject(projectCanonicalWithStory(project, next.project)); }}/>}<pre data-testid="background-source">{activeSourceSession(session).committedSource}</pre></>;
  }
  render(<Host/>); return { apply, save };
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
it("selects background thumbnails independently of filters, edits a transition and applies/reopens once", () => {
  const h = host(); click("编辑场景背景"); click("选择背景图片：夜晚庭院"); fireEvent.change(screen.getByLabelText("搜索背景图片"), { target: { value: "白天" } });
  expect(screen.getByText("夜晚庭院", { selector: "strong" })).toBeVisible(); expect(h.apply).not.toHaveBeenCalled(); click("调转场"); click("从下方揭幕"); fireEvent.change(screen.getByLabelText("背景转场毫秒"), { target: { value: "1300" } });
  fireEvent.change(screen.getByLabelText("背景转场毫秒"), { target: { value: "" } }); expect(screen.getByRole("button", { name: "应用背景到剧情" })).toBeDisabled(); click("撤销背景"); click("应用背景到剧情"); expect(h.apply).toHaveBeenCalledTimes(1); expect(screen.getByTestId("background-source")).toHaveTextContent("transition=wipe duration=1300ms"); expect(screen.getByRole("button", { name: "应用背景到剧情" })).toBeDisabled();
  click("返回故事"); click("编辑场景背景"); click("调转场"); expect(screen.getByLabelText("背景转场类型")).toHaveValue("wipe"); expect(screen.getByLabelText("背景转场方向")).toHaveValue("down"); expect(screen.getByLabelText("背景转场毫秒")).toHaveValue(1300);
});
it("saves schemes independently and borrows only effects or timing while retaining the chosen image and inactive parameters", () => {
  const h = host(); click("编辑场景背景"); click("选择背景图片：夜晚庭院"); click("调转场"); click("从右侧滑入"); fireEvent.change(screen.getByLabelText("背景滑动距离"), { target: { value: "65" } }); click("保存复用"); fireEvent.change(screen.getByLabelText("背景方案名称"), { target: { value: "夜晚移入" } }); click("保存背景方案");
  expect(readBackgroundPresets(loadProject(saveProject(h.save.mock.calls.at(-1)![0])))[0]).toMatchObject({ name: "夜晚移入", background: { assetId: "night", effect: { distance: 65, kind: "slide" } } }); expect(h.apply).not.toHaveBeenCalled();
  click("选背景"); click("选择背景图片：白天庭院"); click("调转场"); fireEvent.change(screen.getByLabelText("背景转场类型"), { target: { value: "fade" } }); fireEvent.change(screen.getByLabelText("背景过渡色值"), { target: { value: "#234567" } }); fireEvent.change(screen.getByLabelText("背景转场类型"), { target: { value: "slide" } }); expect(screen.getByLabelText("背景滑动距离")).toHaveValue(65);
  click("保存复用"); click("套用背景方案：夜晚移入"); click("选背景"); expect(screen.getByRole("button", { name: "选择背景图片：白天庭院" })).toHaveAttribute("aria-pressed", "true"); expect(h.apply).not.toHaveBeenCalled();
});
it("clears a background with an animated exit while preserving a clean clear directive", () => {
  host(); click("编辑场景背景"); click("本步清除背景"); click("调转场"); click("圆形展开"); click("应用背景到剧情"); const source = screen.getByTestId("background-source").textContent!; expect(source).toContain("@background action=clear transition=iris"); expect(source.match(/@background action=clear[^\n]*/u)?.[0]).not.toContain("asset=");
});

it("selects an imported image mask, blocks an incomplete draft, keeps hidden values and reopens saved custom parameters", () => {
  const h = host(); click("编辑场景背景"); click("选择背景图片：夜晚庭院"); click("调转场"); click("自定义遮罩");
  expect(screen.getByRole("button", { name: "应用背景到剧情" })).toBeDisabled(); click("选择遮罩图片：白天庭院");
  fireEvent.change(screen.getByLabelText("遮罩边缘柔和度"), { target: { value: "37" } }); fireEvent.change(screen.getByLabelText("遮罩明暗顺序"), { target: { value: "light" } });
  fireEvent.change(screen.getByLabelText("背景转场类型"), { target: { value: "fade" } }); fireEvent.change(screen.getByLabelText("背景转场类型"), { target: { value: "mask" } });
  expect(screen.getByLabelText("遮罩边缘柔和度")).toHaveValue(37); expect(screen.getByLabelText("遮罩明暗顺序")).toHaveValue("light");
  click("保存复用"); fireEvent.change(screen.getByLabelText("背景方案名称"), { target: { value: "自制渐变" } }); click("保存背景方案"); expect(h.apply).not.toHaveBeenCalled();
  click("应用背景到剧情"); expect(h.apply).toHaveBeenCalledTimes(1); expect(screen.getByTestId("background-source")).toHaveTextContent("transitionAsset=day transitionMaskSoftness=37 transitionMaskInvert=true");
  click("返回故事"); click("编辑场景背景"); click("调转场"); expect(screen.getByLabelText("遮罩边缘柔和度")).toHaveValue(37);
  expect(screen.getByLabelText("遮罩明暗顺序")).toHaveValue("light"); expect(screen.getByRole("button", { name: "应用背景到剧情" })).toBeDisabled();
  click("直接切换"); fireEvent.change(screen.getByLabelText("背景转场类型"), { target: { value: "mask" } }); expect(screen.getByRole("button", { name: "应用背景到剧情" })).toBeDisabled();
  click("保存复用"); fireEvent.change(screen.getByLabelText("背景方案套用内容"), { target: { value: "all" } }); click("套用背景方案：自制渐变"); click("调转场");
  expect(screen.getByLabelText("遮罩边缘柔和度")).toHaveValue(37); expect(screen.getByLabelText("遮罩明暗顺序")).toHaveValue("light");
});

it("edits composition and color independently, keeps the look across transition changes and saves/reopens it", () => {
  const h = host(); click("编辑场景背景"); click("选择背景图片：夜晚庭院"); click("调外观"); expect(screen.queryByLabelText("背景转场时间取样")).not.toBeInTheDocument(); expect(screen.getByLabelText("背景图片填充")).toHaveValue("auto"); click("背景左侧特写");
  fireEvent.change(screen.getByLabelText("背景横向偏移"),{target:{value:"12.5"}}); click("色调"); click("暖色回忆");
  fireEvent.change(screen.getByLabelText("背景模糊"),{target:{value:"2.5"}}); fireEvent.change(screen.getByLabelText("背景亮度"),{target:{value:""}}); expect(screen.getByRole("button",{name:"应用背景到剧情"})).toBeDisabled(); click("撤销背景");
  click("调转场"); click("柔和叠化"); click("调外观"); click("构图"); expect(screen.getByLabelText("背景横向偏移")).toHaveValue(12.5); expect(screen.getByLabelText("背景缩放倍率")).toHaveValue(1.4);
  click("色调"); expect(screen.getByLabelText("背景亮度")).toHaveValue(108); expect(screen.getByLabelText("背景模糊")).toHaveValue(2.5);
  click("应用背景到剧情"); expect(h.apply).toHaveBeenCalledTimes(1); expect(screen.getByTestId("background-source")).toHaveTextContent("backgroundX=12.5");
  click("返回故事"); click("编辑场景背景"); click("调外观"); click("色调"); expect(screen.getByLabelText("背景模糊")).toHaveValue(2.5); click("重置背景色调"); click("构图"); expect(screen.getByLabelText("背景横向偏移")).toHaveValue(12.5);
});

it("edits motion endpoints, blocks incomplete timings, preserves both channels on disable and supports full removal",()=>{
  const h=host();click("编辑场景背景");click("调外观");click("动态变化");click("缓慢推近");
  expect(screen.getByLabelText("启用背景外观变化")).toBeChecked();fireEvent.change(screen.getByLabelText("构图变化毫秒"),{target:{value:"5000"}});
  fireEvent.click(screen.getByLabelText("启用色调变化"));fireEvent.change(screen.getByLabelText("色调变化延迟毫秒"),{target:{value:"1000"}});
  click("编辑起点");click("构图");fireEvent.change(screen.getByLabelText("背景横向偏移"),{target:{value:"-12"}});click("编辑目标");expect(screen.getByLabelText("背景横向偏移")).toHaveValue(0);
  click("动态变化");fireEvent.change(screen.getByLabelText("构图变化毫秒"),{target:{value:""}});expect(screen.getByRole("button",{name:"应用背景到剧情"})).toBeDisabled();click("撤销背景");
  fireEvent.click(screen.getByLabelText("启用背景外观变化"));expect(screen.getByLabelText("构图变化毫秒")).toHaveValue(5000);fireEvent.click(screen.getByLabelText("启用背景外观变化"));click("应用背景到剧情");expect(h.apply).toHaveBeenCalledTimes(1);expect(screen.getByTestId("background-source")).toHaveTextContent("backgroundFromX=-12");
  click("返回故事");click("编辑场景背景");click("调外观");click("动态变化");expect(screen.getByLabelText("色调变化延迟毫秒")).toHaveValue(1000);
  click("移除外观变化");click("应用背景到剧情");expect(screen.getByTestId("background-source").textContent).not.toContain("backgroundMotionEnabled");
});
it("keeps inherited start read-only until copied into a custom start",()=>{
  host();click("编辑场景背景");click("调外观");click("动态变化");fireEvent.click(screen.getByLabelText("启用背景外观变化"));click("编辑起点");click("构图");expect(screen.getByLabelText("背景横向偏移")).toBeDisabled();
  click("动态变化");click("将当前起点转为自定");click("构图");expect(screen.getByLabelText("背景横向偏移")).toBeEnabled();
});
