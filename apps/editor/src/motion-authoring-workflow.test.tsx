import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, loadProject, saveProject, readCharacterPortraitGroups, type CanonicalProject } from "@world-studio/project-domain";
import { MotionPresetDialog } from "./MotionPresetDialog";
import { MotionEffectEntry } from "./MotionEffectEntry";
import { activeSourceSession, createStudioSessionFromCanonical, reduceStudioSession } from "./studio-session";
import { extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { exportMotionPreset, BUILTIN_MOTION_PRESETS, readMotionPresets, writeMotionPresets } from "./motion-presets";
import { readCharacterPlacements } from "./character-placement";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({storyPreviewLabel,storyPathTools}:{storyPreviewLabel:string;storyPathTools:import("react").ReactNode}) => <aside>静音正式预览 · {storyPreviewLabel}{storyPathTools}</aside>, skinPreviewProject: () => null }));

function project(): CanonicalProject {
  const base = createProjectTemplate("演出创作", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = base.manifest.entrySceneId;
  return { ...base, assets: { ...base.assets, assets: [{ assetId: "actor", kind: "character", displayName: "小夏" }] }, scripts: { ...base.scripts, [sceneId]: { schemaVersion: 1, sceneId, statements: [
    { id: "actor_show", kind: "direction", command: "show", summary: "action=show asset=actor slot=main x=32 y=95 scale=0.8" },
    { id: "line", kind: "narration", textId: "words", text: "给明天的回信" }, { id: "end", kind: "end", endingName: "完成" }
  ] } } };
}
function harness(initial = project()) {
  const close = vi.fn(), save = vi.fn(); let serial = 0;
  function Host() {
    const [canonical, setCanonical] = useState(initial), [session, setSession] = useState(() => createStudioSessionFromCanonical(initial));
    const [objectId, setObjectId] = useState<string>();
    const scene = session.project.scenes[0]!;
    return <><MotionEffectEntry project={canonical} statements={scene.statements} selectedId="line" disabled={false} onOpen={setObjectId} />
      {objectId && <MotionPresetDialog project={canonical} statements={scene.statements} selectedId="line" sceneId={scene.id} initialObjectId={objectId} reader={null} createId={prefix => `${prefix}_${++serial}`} onDirtyChange={vi.fn()} onClose={() => { close(); setObjectId(undefined); }}
        onApply={operations => setSession(value => reduceStudioSession(value, { type: "p0-batch", commandId: `apply_${++serial}`, operations, selectedStatementId: "line" }))}
        onProjectChange={value => { save(value); setCanonical(value); }} />}
      <pre data-testid="source">{activeSourceSession(session).committedSource}</pre>
    </>;
  }
  render(<Host />); return { close, save };
}
const task = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
it("previews and compares selected character fields, applies to separated reactions and saves a reusable result",()=>{
 const p=project(),source={kind:"nod" as const,duration:400,strength:1,easing:"linear" as const,repeat:3,shape:{x:18,y:4,rotation:12,scale:1.2,unit:"stage" as const}},part=extractCharacterMotionFragment(source,"reaction","借用转角");
 const host=harness(writeCharacterMotionFragments(p,[part]));task("编辑小夏的效果");task("左右回应与强调");task("保存复用");task("动作片段");
 expect(screen.getByRole("img",{name:"动作路径示意：借用转角"})).toBeVisible();fireEvent.change(screen.getByLabelText("搜索动作片段"),{target:{value:"点头"}});task("选择片段：借用转角");
 fireEvent.change(screen.getByLabelText("片段套用内容"),{target:{value:"custom"}});fireEvent.click(screen.getByLabelText("取用到第2段反应"));fireEvent.click(screen.getByLabelText("取用相对缩放"));
 fireEvent.click(screen.getByText(/套用前对照/u));expect(screen.getByLabelText("分项套用更改对照")).toHaveTextContent("第1段方向与幅度");expect(screen.getByLabelText("分项套用更改对照")).not.toHaveTextContent("第2段方向与幅度");
 const before=screen.getByTestId("source").textContent;task("试看取用结果");expect(screen.getByTestId("source").textContent).toBe(before);expect(host.save).not.toHaveBeenCalled();
 task("套入阶段草稿");expect(screen.getByTestId("source").textContent).toBe(before);task("应用到当前剧情");
 const applied=screen.getByTestId("source");expect(applied).toHaveTextContent("motionReactionRotation=12");expect(applied).toHaveTextContent("motionReaction3Rotation=12");expect(applied).toHaveTextContent("motionReaction2Rotation=4");expect(applied).toHaveTextContent("motionReactionDuration=600ms");expect(applied).toHaveTextContent("motionReaction2Delay=120ms");expect(applied).toHaveTextContent("motionReactionScale=1.2");
 task("片段库");fireEvent.click(screen.getByText("从当前草稿保存片段"));fireEvent.change(screen.getByLabelText("片段来源阶段"),{target:{value:"reaction"}});fireEvent.change(screen.getByLabelText("动作片段名称"),{target:{value:"我的局部回应"}});task("保存动作片段");
 const saved=readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0]))).find(f=>f.name === "我的局部回应")!;expect(saved.motion.composition?.reaction?.shape).toMatchObject({rotation:12,scale:1.2});expect(saved.motion.composition?.reactionTail?.[0]?.clip.shape?.rotation).toBe(4);
},20000);
it("blocks ambiguous group mapping, keeps custom selections across tasks, and leaves scripts alone when only viewing",()=>{
 const part=extractCharacterMotionFragment({kind:"shake",duration:450,strength:1,easing:"linear",repeat:2,shape:{x:8,y:2,rotation:-9,scale:1.05}},"reaction","轻颤转角"),host=harness(writeCharacterMotionFragments(project(),[part]));
 task("编辑小夏的效果");task("左右回应与强调");task("保存复用");task("动作片段");task("选择片段：轻颤转角");fireEvent.change(screen.getByLabelText("片段套用内容"),{target:{value:"custom"}});task("清空目标选择");expect(screen.getByText("请选择仍存在的目标反应段。")).toBeVisible();expect(screen.getByRole("button",{name:"套入阶段草稿"})).toBeDisabled();expect(screen.getByRole("button",{name:"试看取用结果"})).toBeDisabled();
 fireEvent.click(screen.getByLabelText("取用到第2段反应"));fireEvent.click(screen.getByLabelText("取用时长、缓动与次数"));task("编辑所选片段");task("套用所选片段");expect(screen.getByLabelText("片段套用内容")).toHaveValue("custom");expect(screen.getByLabelText("取用到第2段反应")).toBeChecked();expect(screen.getByLabelText("取用到第1段反应")).not.toBeChecked();expect(screen.getByLabelText("取用时长、缓动与次数")).toBeChecked();task("试看来源片段");expect(host.save).not.toHaveBeenCalled();expect(screen.getByTestId("source")).not.toHaveTextContent("motionReaction");
},20000);
it("opens group placement from the current line and returns with the authored positions without applying an unrelated effect",()=>{
 const p=project(),sceneId=p.manifest.entrySceneId,rows=p.scripts[sceneId]!.statements;
 harness({...p,scripts:{[sceneId]:{schemaVersion:1,sceneId,statements:[rows[0]!,{id:"friend",kind:"direction",command:"show",summary:"action=show asset=actor slot=friend x=70 y=95 scale=0.8"},...rows.slice(1)]}}});task("编辑当前这句文字的效果");task("编排多人站位");expect(screen.getByRole("dialog",{name:"多人站位编排"})).toBeVisible();task("全选人物");task("对齐与移动");fireEvent.change(screen.getByLabelText("编排横向平移"),{target:{value:"5"}});task("平移选中人物");task("应用全部站位");expect(screen.getByTestId("source")).toHaveTextContent("x=37");expect(screen.getByTestId("source")).toHaveTextContent("x=75");expect(screen.getByTestId("source")).not.toHaveTextContent("command=textbox");task("返回人物编辑");expect(screen.getByRole("dialog",{name:"剧情动效预设"})).toBeVisible();
},15000);
it("authors segment milliseconds, applies once, saves the preset and reopens local easing and timing",()=>{
 const host=harness();task("编辑小夏的效果");task("停稳后加速告别");task("调参数");task("退场");task("移动路径");fireEvent.click(screen.getByText("本段移动与停留用时"));fireEvent.change(screen.getByLabelText("本段移动毫秒"),{target:{value:"600"}});fireEvent.change(screen.getByLabelText("本段停留毫秒"),{target:{value:"200"}});task("应用本段用时");fireEvent.change(screen.getByLabelText("本段路径缓动"),{target:{value:"smooth"}});task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionExitDuration=2000ms");expect(screen.getByTestId("source")).toHaveTextContent("motionExitPathEasing=accelerate");expect(screen.getByTestId("source")).toHaveTextContent(",6,2,smooth,smooth");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"停顿后离开"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition!.exit).toMatchObject({duration:2000,path:{easing:"accelerate",via:[{time:6,hold:2,easing:"smooth"}]}});task("返回故事");task("编辑小夏的效果");task("调参数");task("退场");task("移动路径");fireEvent.click(screen.getByText("本段移动与停留用时"));expect(screen.getByLabelText("本段移动毫秒")).toHaveValue(600);expect(screen.getByLabelText("本段路径缓动")).toHaveValue("smooth");
},15000);
it("authors linked tangents from either segment, saves a reusable preset and reopens the persistent mode",()=>{
 const host=harness();task("编辑小夏的效果");task("对称弧线漂浮");task("调参数");task("方向与幅度");task("移动路径");fireEvent.click(screen.getByText("切线联动与平滑"));expect(screen.getByLabelText("动效节点1切线模式")).toHaveValue("symmetric");
 fireEvent.change(screen.getByLabelText("动效控制点2纵向"),{target:{value:"-5"}});task("动效编辑第2段路径");expect(screen.getByLabelText("动效控制点1横向")).toHaveValue(4);expect(screen.getByLabelText("动效控制点1纵向")).toHaveValue(-3);fireEvent.change(screen.getByLabelText("动效路径当前点"),{target:{value:"control1"}});expect(screen.getByLabelText("动效节点1切线模式")).toHaveValue("symmetric");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent(",symmetric");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"对称接缝漂浮"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.shape!.path!.via![0]!.tangent).toBe("symmetric");task("返回故事");task("编辑小夏的效果");task("调参数");task("方向与幅度");task("移动路径");fireEvent.click(screen.getByText("切线联动与平滑"));expect(screen.getByLabelText("动效节点1切线模式")).toHaveValue("symmetric");
});

it("edits placement, keeps it while choosing effects and reopens the applied parameters",()=>{
 harness();task("编辑小夏的效果");task("立绘与范围");task("站位与大小");expect(screen.getByLabelText("站位横向")).toHaveValue(32);task("在舞台上摆放人物");expect(screen.getByRole("button",{name:"结束人物站位编辑"})).toBeVisible();
 fireEvent.change(screen.getByLabelText("人物大小"),{target:{value:""}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();fireEvent.change(screen.getByLabelText("人物大小"),{target:{value:"1.25"}});fireEvent.change(screen.getByLabelText("站位横向"),{target:{value:"65"}});fireEvent.change(screen.getByLabelText("人物旋转"),{target:{value:"12"}});
 task("结束人物站位编辑");task("选效果");task("沿S形持续浮动");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("x=65");expect(screen.getByTestId("source")).toHaveTextContent("scale=1.25");expect(screen.getByTestId("source")).toHaveTextContent("motionPath=bezier");task("返回故事");task("编辑小夏的效果");task("立绘与范围");task("站位与大小");expect(screen.getByLabelText("站位横向")).toHaveValue(65);expect(screen.getByLabelText("人物大小")).toHaveValue(1.25);expect(screen.getByLabelText("人物旋转")).toHaveValue(12);
});
it("saves placement separately and borrows only position while retaining the current scale and motion",()=>{
 const host=harness();task("编辑小夏的效果");task("持续呼吸");task("立绘与范围");task("站位与大小");fireEvent.click(screen.getByText("保存与复用站位方案"));fireEvent.change(screen.getByLabelText("站位方案名称"),{target:{value:"近景左侧"}});fireEvent.change(screen.getByLabelText("站位横向"),{target:{value:"20"}});fireEvent.change(screen.getByLabelText("人物大小"),{target:{value:"1.5"}});task("保存站位方案");expect(readCharacterPlacements(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]).toMatchObject({name:"近景左侧",geometry:{x:20,scale:1.5}});
 fireEvent.change(screen.getByLabelText("人物大小"),{target:{value:"0.7"}});fireEvent.change(screen.getByLabelText("站位横向"),{target:{value:"80"}});fireEvent.change(screen.getByLabelText("站位方案套用内容"),{target:{value:"position"}});task("套用站位方案：近景左侧");expect(screen.getByLabelText("站位横向")).toHaveValue(20);expect(screen.getByLabelText("人物大小")).toHaveValue(.7);task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motion=breathe");expect(screen.getByTestId("source")).toHaveTextContent("scale=0.7");
});

it("positions a stage pivot from the nine-point picker and saves it without changing the motion path or cadence",()=>{
 const host=harness();task("编辑小夏的效果");task("绕脚底轻摆");task("调参数");task("方向与幅度");task("动作中心");task("动效中心设为中右");
 expect(screen.getByLabelText("动效中心横向")).toHaveValue(100);expect(screen.getByLabelText("动效中心纵向")).toHaveValue(50);task("在舞台上编辑动作中心");expect(screen.getByRole("button",{name:"结束动作中心编辑"})).toBeVisible();
 fireEvent.change(screen.getByLabelText("动效中心横向"),{target:{value:"25.5"}});task("结束动作中心编辑");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionPivotX=25.5");expect(screen.getByTestId("source")).toHaveTextContent("motionPivotY=50");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"自定转动中心"}});task("保存为工程预设");const saved=readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!;expect(saved.motion.duration).toBe(BUILTIN_MOTION_PRESETS.find(p=>p.name === "绕脚底轻摆")!.motion.duration);expect(saved.motion.shape).toMatchObject({pivotX:25.5,pivotY:50});
});
it("labels the fragment's stage pivot separately and updates only that reusable fragment",()=>{
 const original=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "绕脚底轻摆")!.motion,"idle","常用中心"),host=harness(writeCharacterMotionFragments(project(),[original]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：常用中心");task("编辑所选片段");task("方向与幅度");task("动作中心");task("持续效果中心设为上右");task("在舞台上编辑动作中心");
 expect(screen.getByText(/动作片段 · 常用中心 · 持续效果动作中心/u,{selector:"small"})).toBeVisible();task("结束动作中心编辑");task("更新库中片段");const saved=readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!;expect(saved.motion.shape).toMatchObject({pivotX:100,pivotY:0});expect(saved.motion.duration).toBe(original.motion.duration);expect(screen.getByTestId("source")).not.toHaveTextContent("motionPivotX");
});

it("remembers the selected route, shape task, timing disclosure and scroll across tasks and objects",()=>{
 harness();task("编辑小夏的效果");task("绕行停留再浮动");task("调参数");task("方向与幅度");task("移动路径");task("动效编辑第2段路径");
 fireEvent.click(screen.getByText("本段移动与停留用时"));
 const body=screen.getByRole("dialog",{name:"剧情动效预设"}).querySelector(".motion-task-body")!;fireEvent.scroll(body,{target:{scrollTop:180}});
 task("保存复用");task("调参数");expect(screen.getByRole("button",{name:"动效编辑第2段路径"})).toHaveAttribute("aria-pressed","true");expect(screen.getByText("本段移动与停留用时").closest("details")).toHaveAttribute("open");expect(body.scrollTop).toBe(180);
 fireEvent.change(screen.getByLabelText("动效对象"),{target:{value:"text"}});fireEvent.change(screen.getByLabelText("动效对象"),{target:{value:"character:main"}});expect(screen.getByRole("button",{name:"动效编辑第2段路径"})).toHaveAttribute("aria-pressed","true");
 task("在舞台上编辑路径");expect(screen.getByRole("button",{name:"结束舞台路径编辑"})).toBeVisible();task("保存复用");expect(screen.queryByRole("button",{name:"结束舞台路径编辑"})).not.toBeInTheDocument();
});

it("retains fragment selection, local parameter task and partial application options without changing the library",()=>{
 const original=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "绕行停留再浮动")!.motion,"idle","路径小片段"),host=harness(writeCharacterMotionFragments(project(),[original]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：路径小片段");fireEvent.change(screen.getByLabelText("片段套用内容"),{target:{value:"path-timing"}});
 task("编辑所选片段");task("方向与幅度");task("移动路径");task("持续效果编辑第2段路径");fireEvent.change(screen.getByLabelText("持续效果控制点1纵向"),{target:{value:"-7"}});
 task("调参数");task("保存复用");expect(screen.getByRole("button",{name:"编辑所选片段"})).toHaveAttribute("aria-pressed","true");expect(screen.getByRole("button",{name:"持续效果编辑第2段路径"})).toHaveAttribute("aria-pressed","true");expect(screen.getByLabelText("持续效果控制点1纵向")).toHaveValue(-7);
 task("套用所选片段");expect(screen.getByLabelText("片段套用内容")).toHaveValue("path-timing");task("整套效果");fireEvent.click(screen.getByRole("button",{name:/^动作片段/u}));expect(screen.getByLabelText("片段套用内容")).toHaveValue("path-timing");expect(host.save).not.toHaveBeenCalled();expect(screen.getByTestId("source")).not.toHaveTextContent("motionPathNodes");
});

it("uses the library's path-timing-only action while retaining the author's geometry and total duration",()=>{
 const preset=BUILTIN_MOTION_PRESETS.find(p=>p.name === "绕行停留再浮动")!,part=extractCharacterMotionFragment(preset.motion,"idle","借用停留" );harness(writeCharacterMotionFragments(project(),[part]));task("编辑小夏的效果");task("绕行停留再浮动");task("调参数");fireEvent.change(screen.getByLabelText("动效时长"),{target:{value:"1800"}});task("方向与幅度");fireEvent.change(screen.getByLabelText("动效横向位移"),{target:{value:"8"}});task("移动路径");fireEvent.click(screen.getByText("本段移动与停留用时"));fireEvent.change(screen.getByLabelText("动效本段停留份数"),{target:{value:"0"}});
 task("保存复用");task("动作片段");task("选择片段：借用停留");fireEvent.change(screen.getByLabelText("片段套用内容"),{target:{value:"path-timing"}});expect(screen.getByText(/只复制移动／停留份数/)).toBeVisible();task("套入阶段草稿");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionOffsetX=8");expect(screen.getByTestId("source")).toHaveTextContent("motionDuration=1800ms");expect(screen.getByTestId("source")).toHaveTextContent("motionPathNodes=2,-4,0.5,-2,1.5,-5,1,1");
});

it("edits only an intermediate node's dwell, blocks an empty share, applies and reopens the complete route",()=>{
 const host=harness();task("编辑小夏的效果");task("绕行停留再浮动");task("调参数");task("方向与幅度");task("移动路径");fireEvent.click(screen.getByText("本段移动与停留用时"));
 fireEvent.change(screen.getByLabelText("动效本段停留份数"),{target:{value:""}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();fireEvent.change(screen.getByLabelText("动效本段停留份数"),{target:{value:"2"}});expect(screen.getByText("参数已调整")).toBeVisible();task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionPathNodes=2,-4,0.5,-2,1.5,-5,1,2");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"绕行停留"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.shape?.path?.via?.[0]?.hold).toBe(2);
 task("返回故事");task("编辑小夏的效果");task("调参数");task("方向与幅度");task("移动路径");fireEvent.click(screen.getByText("本段移动与停留用时"));expect(screen.getByLabelText("动效本段停留份数")).toHaveValue(2);
});

it("edits only a curve control, blocks invalid input, applies and reopens a named reusable motion",()=>{
 const host=harness();task("编辑小夏的效果");task("沿S形持续浮动");task("调参数");task("方向与幅度");task("移动路径");
 fireEvent.change(screen.getByLabelText("动效控制点1纵向"),{target:{value:"-6"}});expect(screen.getByText("参数已调整")).toBeVisible();fireEvent.change(screen.getByLabelText("动效控制点2横向"),{target:{value:""}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();fireEvent.change(screen.getByLabelText("动效控制点2横向"),{target:{value:"5"}});task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionPath=bezier");expect(screen.getByTestId("source")).toHaveTextContent("motionControl1Y=-6");expect(screen.getByTestId("source")).toHaveTextContent("motionControl2X=5");task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"曲线浮动"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.shape?.path).toMatchObject({control1Y:-6,control2X:5});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("方向与幅度");task("移动路径");expect(screen.getByLabelText("动效控制点1纵向")).toHaveValue(-6);
});

it("authors a curved exit and shrink center, applies it and reopens the saved reusable performance",()=>{
 const host=harness();task("编辑小夏的效果");task("沿S形缩小离开");task("调参数");task("退场");task("移动路径");
 fireEvent.change(screen.getByLabelText("路径终点横向"),{target:{value:"20"}});fireEvent.keyDown(screen.getByRole("button",{name:"拖动路径终点"}),{key:"ArrowRight"});fireEvent.keyDown(screen.getByRole("button",{name:"拖动控制点1"}),{key:"ArrowUp",shiftKey:true});
 fireEvent.change(screen.getByLabelText("路径终点纵向"),{target:{value:""}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();fireEvent.change(screen.getByLabelText("路径终点纵向"),{target:{value:"-8"}});
 task("动作中心");fireEvent.change(screen.getByLabelText("退场中心横向"),{target:{value:"25"}});fireEvent.change(screen.getByLabelText("退场中心纵向"),{target:{value:"75"}});task("应用到当前剧情");
 const source=screen.getByTestId("source");expect(source).toHaveTextContent("motionExitEndX=20.1");expect(source).toHaveTextContent("motionExitControl1Y=-15");expect(source).toHaveTextContent("motionExitPivotX=25");expect(source).toHaveTextContent("motionExitPivotY=75");expect(source).toHaveTextContent("motionExitUnit=stage");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"沿曲线告别"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition?.exit).toMatchObject({path:{x:20.1,y:-8,control1Y:-15},pivotX:25,pivotY:75});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("退场");task("移动路径");expect(screen.getByLabelText("路径终点横向")).toHaveValue(20.1);
});
it("edits a portable exit curve directly in the library and keeps partial reuse separate from source content",()=>{
 const fragment=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "沿弧线向左退场")!.motion,"exit","左弧退场"),host=harness(writeCharacterMotionFragments(project(),[fragment]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：左弧退场");task("编辑所选片段");task("移动路径");fireEvent.change(screen.getByLabelText("退场路径单位"),{target:{value:"character"}});fireEvent.change(screen.getByLabelText("控制点2纵向"),{target:{value:"-20"}});task("更新库中片段");
 const saved=readCharacterMotionFragments(host.save.mock.calls.at(-1)![0])[0]!;expect(saved.motion.composition?.exit).toMatchObject({unit:"character",path:{control2Y:-20}});expect(screen.getByTestId("source")).not.toHaveTextContent("motionExitPath=bezier");
 task("套入编辑结果并试看");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionExitControl2Y=-20");expect(screen.getByTestId("source")).toHaveTextContent("motionExitMode=replace");expect(readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]).toEqual(saved);
});

it("authors stage-relative offsets and an independent pivot, then applies and reopens the named motion",()=>{
 const host=harness();task("编辑小夏的效果");task("从舞台左侧轻入");task("调参数");task("方向与幅度");
 expect(screen.getByLabelText("动效位移单位")).toHaveValue("stage");fireEvent.change(screen.getByLabelText("动效横向位移"),{target:{value:"-15"}});task("动作中心");fireEvent.change(screen.getByLabelText("动效中心横向"),{target:{value:"25"}});fireEvent.change(screen.getByLabelText("动效中心纵向"),{target:{value:"70"}});
 task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionUnit=stage");expect(screen.getByTestId("source")).toHaveTextContent("motionPivotX=25");expect(screen.getByTestId("source")).toHaveTextContent("motionPivotY=70");expect(screen.getByTestId("source")).toHaveTextContent("motionOffsetX=-15");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"按舞台侧入"}});task("保存为工程预设");expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.shape).toMatchObject({unit:"stage",pivotX:25,pivotY:70,x:-15});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("方向与幅度");expect(screen.getByLabelText("动效位移单位")).toHaveValue("stage");task("动作中心");expect(screen.getByLabelText("动效中心横向")).toHaveValue(25);
});
it("edits spatial settings inside the fragment library, guards invalid values and applies its saved copy",()=>{
 const part=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "随立绘轻盈起伏")!.motion,"idle","轻浮动"),host=harness(writeCharacterMotionFragments(project(),[part]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：轻浮动");task("编辑所选片段");task("方向与幅度");expect(screen.getByLabelText("持续效果位移单位")).toHaveValue("character");
 fireEvent.change(screen.getByLabelText("持续效果位移单位"),{target:{value:"stage"}});fireEvent.change(screen.getByLabelText("持续效果横向位移"),{target:{value:"101"}});expect(screen.getByRole("button",{name:"更新库中片段"})).toBeDisabled();
 fireEvent.change(screen.getByLabelText("持续效果横向位移"),{target:{value:"4"}});task("动作中心");fireEvent.change(screen.getByLabelText("持续效果中心纵向"),{target:{value:"80"}});task("更新库中片段");
 expect(readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.shape).toMatchObject({unit:"stage",x:4,pivotX:50,pivotY:80});task("套入编辑结果并试看");task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionUnit=stage");expect(screen.getByTestId("source")).toHaveTextContent("motionPivotY=80");expect(screen.getByTestId("source")).toHaveTextContent("motionIdleMode=replace");
});

it("edits a reusable fragment independently, compares and previews both versions, saves then explicitly applies it",()=>{
 const part=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "左右回应与强调")!.motion,"reaction","常用回应"),host=harness(writeCharacterMotionFragments(project(),[part]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：常用回应");task("编辑所选片段");
 const source=screen.getByTestId("source").textContent;
 fireEvent.change(screen.getByLabelText("第1段反应时长"),{target:{value:"850"}});task("查看更改 · 1项");expect(screen.getByLabelText("片段修改摘要")).toHaveTextContent("850ms");
 task("试看库中原片段");expect(screen.getByText(/库中原片段 · 常用回应 · 独立静音试看/u)).toBeVisible();expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
 task("试看编辑后片段");expect(screen.getByText(/编辑后片段 · 常用回应 · 独立静音试看/u)).toBeVisible();expect(host.save).not.toHaveBeenCalled();expect(screen.getByTestId("source").textContent).toBe(source);
 task("更新库中片段");expect(readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition?.reaction?.duration).toBe(850);expect(screen.getByTestId("source").textContent).toBe(source);
 task("套入编辑结果并试看");task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionReactionDuration=850ms");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Delay=120ms");
 task("返回故事");task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：常用回应");task("编辑所选片段");expect(screen.getByLabelText("第1段反应时长")).toHaveValue(850);
});
it("retains incomplete library edits across tasks and objects, restores them and saves a separate copy",()=>{
 const part=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "左右回应与强调")!.motion,"reaction","常用回应"),host=harness(writeCharacterMotionFragments(project(),[part]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：常用回应");task("编辑所选片段");fireEvent.change(screen.getByLabelText("第1段反应时长"),{target:{value:""}});
 expect(screen.getByRole("button",{name:"更新库中片段"})).toBeDisabled();expect(screen.getByRole("button",{name:"试看编辑后片段"})).toBeDisabled();
 task("调参数");task("保存复用");expect(screen.getByRole("button",{name:"编辑所选片段"})).toHaveAttribute("aria-pressed","true");expect(screen.getByLabelText("第1段反应时长")).toHaveValue(null);
 fireEvent.change(screen.getByLabelText("动效对象"),{target:{value:"text"}});fireEvent.change(screen.getByLabelText("动效对象"),{target:{value:"character:main"}});
 expect(screen.getByRole("button",{name:"编辑所选片段"})).toHaveAttribute("aria-pressed","true");expect(screen.getByLabelText("第1段反应时长")).toHaveValue(null);task("查看更改 · 1项");task("还原库中参数");
 task("修改参数");fireEvent.change(screen.getByLabelText("第1段反应时长"),{target:{value:"950"}});task("将编辑结果另存副本");
 const saved=readCharacterMotionFragments(host.save.mock.calls.at(-1)![0]);expect(saved).toHaveLength(2);expect(saved[0]).toEqual(part);expect(saved[1]).toMatchObject({name:"常用回应 · 副本",motion:{composition:{reaction:{duration:950}}}});
 expect(screen.getByTestId("source")).not.toHaveTextContent("motionReactionDuration=950ms");task("片段库");expect(screen.getByRole("button",{name:"选择片段：常用回应"})).not.toHaveTextContent("有未保存修改");
});
it("edits portable exit references and customizes the seam when appending a response",()=>{
 const sequence=BUILTIN_MOTION_PRESETS.find(p=>p.name === "惊讶后点头告别")!.motion,exit=extractCharacterMotionFragment(sequence,"exit","告别"),single=extractCharacterMotionFragment(sequence,"reaction","点头",1),host=harness(writeCharacterMotionFragments(project(),[exit,single]));
 task("编辑小夏的效果");task("左右回应与强调");task("保存复用");task("动作片段");task("选择片段：告别");task("编辑所选片段");task("开始时间");fireEvent.change(screen.getByLabelText("退场开始方式"),{target:{value:"after-entry"}});fireEvent.change(screen.getByLabelText("退场开始延迟"),{target:{value:"650"}});task("更新库中片段");
 expect(readCharacterMotionFragments(host.save.mock.calls.at(-1)![0])[0]).toMatchObject({exitAfter:"after-entry",delay:650,motion:{composition:{exitAfter:"at-time",exitDelay:0}}});
 task("片段库");task("选择片段：点头");fireEvent.change(screen.getByLabelText("反应片段应用位置"),{target:{value:"append"}});fireEvent.change(screen.getByLabelText("追加段前间隔"),{target:{value:"650"}});task("套入阶段草稿");task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionReaction4Delay=650ms");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Delay=120ms");
});
it("preserves an unsaved fragment through a library rename and clears it when its library item is removed",()=>{
 const part=extractCharacterMotionFragment(BUILTIN_MOTION_PRESETS.find(p=>p.name === "左右回应与强调")!.motion,"reaction","常用回应"),host=harness(writeCharacterMotionFragments(project(),[part]));
 task("编辑小夏的效果");task("保存复用");task("动作片段");task("选择片段：常用回应");task("编辑所选片段");fireEvent.change(screen.getByLabelText("第1段反应时长"),{target:{value:"950"}});
 task("套用所选片段");fireEvent.click(screen.getByText("整理与导出片段"));fireEvent.change(screen.getByLabelText("片段新名称"),{target:{value:"重新命名"}});task("重命名片段");task("编辑所选片段");
 expect(screen.getByLabelText("编辑片段名称")).toHaveValue("重新命名");expect(screen.getByLabelText("第1段反应时长")).toHaveValue(950);expect(readCharacterMotionFragments(host.save.mock.calls.at(-1)![0])[0]!.motion).toEqual(part.motion);
 task("套用所选片段");fireEvent.click(screen.getByText("整理与导出片段"));task("删除片段");task("确认删除片段");expect(readCharacterMotionFragments(host.save.mock.calls.at(-1)![0])).toEqual([]);expect(screen.queryByText(/个动作片段有未保存修改/u)).toBeNull();expect(screen.getByRole("button",{name:"返回故事"})).toBeEnabled();
});

it("authors four independent phase choices, applies them through the compiler and reopens their named preset",()=>{
 const p=project(),id=p.manifest.entrySceneId,rows=p.scripts[id]!.statements;
 const host=harness({...p,scripts:{...p.scripts,[id]:{...p.scripts[id]!,statements:rows.map((row,index)=>index === 0 && row.kind === "direction"?{...row,summary:row.summary+" motion=float motionLoop=true motionEnter=rise-in motionEnterDuration=800ms"}:row)}}});
 task("编辑小夏的效果");task("轻步登场与呼吸");task("调参数");task("按阶段局部修改");task("局部编辑入场");
 fireEvent.change(screen.getByLabelText("入场处理方式"),{target:{value:"keep"}});expect(screen.getByText(/来源：前序人物演出 · 轻步入场/u)).toBeVisible();expect(screen.queryByLabelText("入场时长")).toBeNull();
 task("局部编辑持续表现");fireEvent.change(screen.getByLabelText("持续表现处理方式"),{target:{value:"cancel"}});
 task("局部编辑人物反应");fireEvent.change(screen.getByLabelText("人物反应处理方式"),{target:{value:"replace"}});fireEvent.change(screen.getByLabelText("人物反应时长"),{target:{value:"750"}});
 task("局部编辑退场");fireEvent.change(screen.getByLabelText("退场处理方式"),{target:{value:"replace"}});task("开始时间");fireEvent.change(screen.getByLabelText("退场开始方式"),{target:{value:"after-reaction"}});task("应用到当前剧情");
 const source=screen.getByTestId("source");expect(source).toHaveTextContent("motionHandoff=phases");expect(source).toHaveTextContent("motionEnterMode=keep");expect(source).toHaveTextContent("motionIdleMode=cancel");expect(source).toHaveTextContent("motionReactionDuration=750ms");expect(source).toHaveTextContent("motionExitMode=replace");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"只改回应与退场"}});task("保存为工程预设");
 expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.phaseModes).toEqual({entrance:"keep",idle:"cancel",reaction:"replace",exit:"replace"});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("局部编辑持续表现");expect(screen.getByLabelText("持续表现处理方式")).toHaveValue("cancel");
});
it("saves one reaction fragment, copies its pose to another slot and keeps the applied story independent of library renaming",()=>{
 const host=harness();task("编辑小夏的效果");task("左右回应与强调");task("调参数");task("按阶段局部修改");task("保存／选用动作片段");
 fireEvent.change(screen.getByLabelText("保存反应片段范围"),{target:{value:"1"}});fireEvent.change(screen.getByLabelText("动作片段名称"),{target:{value:"向右回应"}});task("保存动作片段");
 expect(readCharacterMotionFragments(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition?.reaction?.shape?.x).toBe(6);
 fireEvent.change(screen.getByLabelText("片段套用内容"),{target:{value:"shape"}});fireEvent.change(screen.getByLabelText("反应片段应用位置"),{target:{value:"step:0"}});task("套入阶段草稿");task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionReactionOffsetX=6");expect(screen.getByTestId("source")).toHaveTextContent("motionReactionDuration=600ms");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Delay=120ms");
 const applied=screen.getByTestId("source").textContent;fireEvent.click(screen.getByText("整理与导出片段"));fireEvent.change(screen.getByLabelText("片段新名称"),{target:{value:"右向回应"}});task("重命名片段");
 task("片段库");expect(screen.getByRole("button",{name:"选择片段：右向回应"})).toBeVisible();expect(screen.getByTestId("source").textContent).toBe(applied);
 task("返回故事");task("编辑小夏的效果");task("保存复用");task("动作片段");expect(screen.getByRole("button",{name:"选择片段：右向回应"})).toBeVisible();
});

it("applies and saves the full response sequence while previewing only its selected item",()=>{
 const host=harness();task("编辑小夏的效果");expect(screen.getByRole("button",{name:"左右回应与强调"})).toHaveTextContent("3段连续反应");task("惊讶后点头告别");task("调参数");task("编辑第2段反应：点头");
 fireEvent.change(screen.getByLabelText("第2段反应时长"),{target:{value:"650"}});fireEvent.change(screen.getByLabelText("第2段反应间隔"),{target:{value:"200"}});task("试看这一段");
 expect(screen.getByText(/单项预览：第2段反应/u)).toBeVisible();task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionReaction=shake");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2=nod");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Duration=650ms");expect(screen.getByTestId("source")).toHaveTextContent("motionExit=fade-out");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"先惊讶再回应"}});task("保存为工程预设");
 expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition?.reactionTail?.[0]).toMatchObject({clip:{kind:"nod",duration:650,repeat:2},delay:200});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("编辑第2段反应：点头");expect(screen.getByLabelText("第2段反应时长")).toHaveValue(650);
});
it("converts one response to a sequence and repairs an empty gap without discarding the full draft",()=>{
 harness();task("编辑小夏的效果");task("侧身回应");task("调参数");task("编排连续反应");task("编辑第2段反应：点头");
 fireEvent.change(screen.getByLabelText("第2段反应间隔"),{target:{value:""}});expect(screen.getByLabelText("第2段反应间隔")).toHaveValue(null);expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
 fireEvent.change(screen.getByLabelText("第2段反应间隔"),{target:{value:"250"}});task("上移这一段");task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Rotation=-5");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction2Delay=250ms");
 task("试看这一段");expect(screen.getByText(/单项预览：第1段反应/u)).toBeVisible();task("删除这一段");expect(screen.queryByText(/单项预览：第1段反应/u)).toBeNull();expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeEnabled();
});

it("authors independent entry, idle and response amplitudes, then saves and reopens the whole combination",()=>{
 const host=harness();task("编辑小夏的效果");task("轻步登场与呼吸");task("调参数");task("入场");task("方向与幅度");task("自定这一阶段的幅度");
 fireEvent.change(screen.getByLabelText("入场横向位移"),{target:{value:"-90"}});fireEvent.change(screen.getByLabelText("入场相对缩放"),{target:{value:"0.94"}});
 task("持续表现");task("方向与幅度");task("自定这一阶段的幅度");fireEvent.change(screen.getByLabelText("持续效果纵向位移"),{target:{value:"-8"}});
 task("人物反应");fireEvent.change(screen.getByLabelText("人物反应效果"),{target:{value:"nod"}});task("方向与幅度");task("自定这一阶段的幅度");
 fireEvent.change(screen.getByLabelText("人物反应旋转角度"),{target:{value:"-5"}});task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionEnterOffsetX=-90");expect(screen.getByTestId("source")).toHaveTextContent("motionOffsetY=-8");expect(screen.getByTestId("source")).toHaveTextContent("motionReactionRotation=-5");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"侧入场与回应"}});task("保存为工程预设");
 expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion).toMatchObject({shape:{y:-8},composition:{entrance:{shape:{x:-90,scale:.94}},reaction:{shape:{rotation:-5}}}});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("入场");task("方向与幅度");expect(screen.getByLabelText("入场横向位移")).toHaveValue(-90);expect(screen.getByLabelText("入场相对缩放")).toHaveValue(.94);
});
it("promotes a shaped entry, rejects an invalid draft and restores the preset amplitude",()=>{
 harness();task("编辑小夏的效果");task("从左侧轻步登场");task("调参数");task("方向与幅度");
 fireEvent.change(screen.getByLabelText("动效相对缩放"),{target:{value:"2"}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
 task("恢复预设幅度");expect(screen.queryByLabelText("动效相对缩放")).toBeNull();expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeEnabled();
 task("自定这一阶段的幅度");task("向左");fireEvent.change(screen.getByLabelText("动效横向位移"),{target:{value:"-64"}});
 task("叠加入场与人物反应");task("方向与幅度");expect(screen.getByLabelText("入场横向位移")).toHaveValue(-64);task("应用到当前剧情");
 const source=screen.getByTestId("source").textContent!;expect(source).toContain("motion=none");expect(source).toContain("motionEnterOffsetX=-64");expect(source).not.toMatch(/\bmotionOffsetX=/u);
});
it("retains a standalone response shape when converting it to a response-only handoff",()=>{
 harness();task("编辑小夏的效果");task("侧身回应");task("立绘与范围");task("接续与过渡");fireEvent.change(screen.getByLabelText("接续人物表现"),{target:{value:"reaction"}});
 task("调参数");task("方向与幅度");expect(screen.getByLabelText("人物反应旋转角度")).toHaveValue(-5);task("反转方向与角度");expect(screen.getByLabelText("人物反应旋转角度")).toHaveValue(5);
 task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionHandoff=reaction");expect(screen.getByTestId("source")).toHaveTextContent("motionReactionRotation=5");
});

it("authors, saves and reopens a directed exit after a complete reaction",()=>{
 const host=harness();task("编辑小夏的效果");task("点头告别后淡出");task("调参数");task("退场");
 fireEvent.change(screen.getByLabelText("退场效果"),{target:{value:"slide-out"}});
 fireEvent.change(screen.getByLabelText("退场方向"),{target:{value:"left"}});fireEvent.change(screen.getByLabelText("退场位移"),{target:{value:"96"}});fireEvent.change(screen.getByLabelText("退场时长"),{target:{value:"900"}});
 task("开始时间");fireEvent.change(screen.getByLabelText("退场开始延迟"),{target:{value:"300"}});expect(screen.getByLabelText("人物组合时序摘要")).toHaveTextContent("1500");
 task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionExit=slide-out");expect(screen.getByTestId("source")).toHaveTextContent("motionExitDirection=left");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"左侧告别"}});task("保存为工程预设");
 expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.motion.composition).toMatchObject({exit:{kind:"slide-out",duration:900,direction:"left",distance:96},exitAfter:"after-reaction",exitDelay:300});
 task("返回故事");task("编辑小夏的效果");task("调参数");task("退场");expect(screen.getByLabelText("退场时长")).toHaveValue(900);expect(screen.getByLabelText("退场方向")).toHaveValue("left");
 task("开始时间");expect(screen.getByLabelText("退场开始延迟")).toHaveValue(300);
});
it("promotes a standalone fade-out and retains an empty timing draft until corrected",()=>{
 harness();task("编辑小夏的效果");task("渐隐退场");task("调参数");fireEvent.change(screen.getByLabelText("动效时长"),{target:{value:"1200"}});task("把退场加入组合");
 expect(screen.getByLabelText("退场时长")).toHaveValue(1200);fireEvent.change(screen.getByLabelText("退场时长"),{target:{value:""}});
 expect(screen.getByLabelText("退场时长")).toHaveValue(null);expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
 fireEvent.change(screen.getByLabelText("退场时长"),{target:{value:"500"}});task("开始时间");fireEvent.change(screen.getByLabelText("退场开始延迟"),{target:{value:"400"}});task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionExitDuration=500ms");expect(screen.getByTestId("source")).toHaveTextContent("motionExitDelay=400ms");expect(screen.getByTestId("source")).toHaveTextContent("action=show");
});
it("explains an impossible looping-idle exit and lets the author choose a valid start",()=>{
 harness();task("编辑小夏的效果");task("点头告别后淡出");task("调参数");task("持续表现");fireEvent.click(screen.getByLabelText("组合持续循环"));task("退场");task("开始时间");
 fireEvent.change(screen.getByLabelText("退场开始方式"),{target:{value:"after-idle"}});task("持续表现");fireEvent.click(screen.getByLabelText("组合持续循环"));
 expect(screen.getByRole("alert")).toHaveTextContent("持续循环没有结束点");expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
 task("退场");task("开始时间");fireEvent.change(screen.getByLabelText("退场开始方式"),{target:{value:"at-time"}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeEnabled();
 task("立绘与范围");task("接续与过渡");fireEvent.change(screen.getByLabelText("接续人物表现"),{target:{value:"keep"}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeEnabled();
});

it("edits and reopens expression handoff, fade and reaction-only controls with named reuse",()=>{
 const host=harness();task("编辑小夏的效果");task("立绘与范围");task("接续与过渡");
 fireEvent.change(screen.getByLabelText("接续人物表现"),{target:{value:"keep"}});
 fireEvent.change(screen.getByLabelText("表情切换方式"),{target:{value:"fade"}});
 fireEvent.change(screen.getByLabelText("表情淡变时长"),{target:{value:"450"}});
 task("调参数");expect(screen.queryByLabelText("动效时长")).toBeNull();expect(screen.getByText(/这次延续已有表现/)).toBeVisible();task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionHandoff=keep");expect(screen.getByTestId("source")).toHaveTextContent("portraitFade=450ms");
 task("返回故事");task("编辑小夏的效果");task("立绘与范围");task("接续与过渡");expect(screen.getByLabelText("接续人物表现")).toHaveValue("keep");expect(screen.getByLabelText("表情淡变时长")).toHaveValue(450);
 fireEvent.change(screen.getByLabelText("接续人物表现"),{target:{value:"reaction"}});task("调参数");
 expect(screen.queryByLabelText("持续效果时长")).toBeNull();fireEvent.change(screen.getByLabelText("人物反应效果"),{target:{value:"shake"}});
 fireEvent.change(screen.getByLabelText("人物反应时长"),{target:{value:"300"}});fireEvent.change(screen.getByLabelText("人物反应开始延迟"),{target:{value:"100"}});task("应用到当前剧情");
 expect(screen.getByTestId("source")).toHaveTextContent("motionHandoff=reaction");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction=shake");
 task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"换表情并轻颤"}});task("保存为工程预设");
 expect(readMotionPresets(host.save.mock.calls.at(-1)![0])[0]!.motion).toMatchObject({handoff:"reaction",portraitFade:450,composition:{reaction:{kind:"shake",duration:300},reactionDelay:100}});
});

it("edits multiple objects, keeps each parameter draft, applies without closing, and reopens the saved cue", () => {
  const host = harness(); task("编辑小夏的效果"); task("轻柔呼吸"); task("调参数");
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "1800" } });
  fireEvent.change(screen.getByLabelText("动效对象"), { target: { value: "text" } }); task("选效果"); task("文字轻提"); task("调参数");
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "1200" } });
  fireEvent.change(screen.getByLabelText("动效对象"), { target: { value: "character:main" } });
  expect(screen.getByLabelText("动效时长")).toHaveValue(1800); task("应用到当前剧情");
  expect(host.close).not.toHaveBeenCalled(); expect(screen.getByTestId("source")).toHaveTextContent("motionDuration=1800ms");
  fireEvent.change(screen.getByLabelText("动效对象"), { target: { value: "text" } });
  expect(screen.getByLabelText("动效时长")).toHaveValue(1200); task("应用到当前剧情"); task("返回故事");
  task("编辑小夏的效果"); task("调参数"); expect(screen.getByLabelText("动效时长")).toHaveValue(1800);
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "2100" } }); task("应用到当前剧情");
  const source = screen.getByTestId("source").textContent!;
  expect(source.match(/motion=breathe/g)).toHaveLength(1); expect(source.match(/motion=text-rise/g)).toHaveLength(1);
  expect(source).toContain("motionDuration=2100ms");
});

it("filters the catalog without losing edits and saves a separately named copy without replacing the original", () => {
  const original = { ...BUILTIN_MOTION_PRESETS.find(item => item.motion.kind === "breathe")!, name: "夜间呼吸" };
  const host = harness(writeMotionPresets(project(), [original])); task("编辑小夏的效果"); task("我的工程"); task("夜间呼吸"); task("调参数");
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "1900" } });
  task("选效果"); fireEvent.change(screen.getByLabelText("搜索效果"), { target: { value: "没有这个效果" } });
  expect(screen.getByText("没有匹配的效果，试试其他名称或分类。")).toBeVisible(); task("调参数");
  expect(screen.getByLabelText("动效时长")).toHaveValue(1900); task("保存复用"); task("另存副本");
  const saved = loadProject(saveProject(host.save.mock.calls[0]![0]));
  expect(readMotionPresets(saved)).toEqual([original, { ...original, name: "夜间呼吸 · 副本", motion: { ...original.motion, duration: 1900 } }]);
  expect(saved.scripts).toEqual(project().scripts);
  task("选效果"); task("最近使用"); fireEvent.change(screen.getByLabelText("搜索效果"), { target: { value: "" } });
  expect(screen.getByRole("button", { name: "夜间呼吸 · 副本" })).toBeVisible();
});

it("preserves an empty numeric draft until corrected and restores the chosen preset on request", () => {
  harness(); task("编辑小夏的效果"); task("轻柔呼吸"); task("调参数");
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "" } });
  expect(screen.getByLabelText("动效时长")).toHaveValue(null); expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("动效时长"), { target: { value: "1600" } });
  expect(screen.getByRole("button", { name: "应用到当前剧情" })).toBeEnabled(); task("还原预设参数");
  expect(screen.getByLabelText("动效时长")).toHaveValue(2400);
});
it("combines portrait, line scope and looping, reopens the scope and saves portable playback parameters",()=>{
  const initial=project(),withExpression={...initial,assets:{...initial.assets,assets:[...initial.assets.assets,{assetId:"smile",kind:"character",displayName:"小夏 · 微笑"}]}};
  const host=harness(withExpression);task("编辑小夏的效果");task("持续呼吸");task("立绘与范围");
  fireEvent.change(screen.getByLabelText("人物表情立绘"),{target:{value:"smile"}});
  fireEvent.change(screen.getByLabelText("人物效果作用范围"),{target:{value:"line"}});
  task("选效果");task("轻轻摇摆");task("调参数");expect(screen.getByLabelText("人物持续循环")).toBeChecked();
  expect(screen.queryByLabelText("重复次数")).toBeNull();
  fireEvent.change(screen.getByLabelText("动效时长"),{target:{value:"1800"}});task("应用到当前剧情");
  expect(screen.getByTestId("source")).toHaveTextContent("asset=smile");expect(screen.getByTestId("source")).toHaveTextContent("motionLoop=true");
  task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"微风摇摆"}});task("保存为工程预设");
  expect(readMotionPresets(host.save.mock.calls[0]![0])[0]).toEqual({name:"微风摇摆",target:"character",motion:expect.objectContaining({kind:"sway",duration:1800,loop:true})});
  task("返回故事");task("编辑小夏 · 微笑的效果");task("立绘与范围");expect(screen.getByLabelText("人物效果作用范围")).toHaveValue("line");
  fireEvent.change(screen.getByLabelText("人物效果作用范围"),{target:{value:"hold"}});task("应用到当前剧情");
  expect(screen.getByTestId("source").textContent).not.toContain("motion_reset_");
  fireEvent.change(screen.getByLabelText("动效对象"),{target:{value:"text"}});
  expect(screen.getByRole("button",{name:"选效果"})).toHaveAttribute("aria-pressed","true");
});

it("ignores a late configuration read when the author moves to another object", async () => {
  harness(); task("编辑小夏的效果"); task("保存复用"); fireEvent.click(screen.getByText("带到其他工程：导入／导出配置"));
  let resolve!: (text: string) => void;
  const file = new File([""], "slow.worldmotion.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: () => new Promise<string>(done => { resolve = done; }) });
  fireEvent.change(screen.getByLabelText("导入动效配置"), { target: { files: [file] } });
  expect(screen.getByRole("button", { name: "停止读取配置" })).toBeVisible();
  fireEvent.change(screen.getByLabelText("动效对象"), { target: { value: "text" } });
  resolve(exportMotionPreset({ ...BUILTIN_MOTION_PRESETS[0]!, name: "迟到配置" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "停止读取配置" })).toBeNull());
  expect(screen.getByLabelText("动效对象")).toHaveValue("text"); expect(screen.getByLabelText("动效预设名称")).not.toHaveValue("迟到配置");
});
it("keeps expression browsing while tuning and applies a grouped portrait without replacing motion or scope",()=>{
  const p=project(),host=harness({...p,assets:{...p.assets,assets:[...p.assets.assets,{assetId:"smile",kind:"character",displayName:"小夏微笑"}]}});
  task("编辑小夏的效果");task("持续呼吸");task("立绘与范围");fireEvent.click(screen.getByText("管理人物与表情分组"));
  fireEvent.change(screen.getByLabelText("新人物分组名称"),{target:{value:"小夏 · 校服"}});task("创建人物分组");task("加入所选立绘");
  fireEvent.change(screen.getByLabelText("要加入分组的立绘"),{target:{value:"smile"}});task("加入所选立绘");
  expect(readCharacterPortraitGroups(loadProject(saveProject(host.save.mock.calls.at(-1)![0])))[0]!.portraits).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("搜索人物表情"),{target:{value:"微笑"}});task("选择表情：小夏微笑");
  fireEvent.change(screen.getByLabelText("人物效果作用范围"),{target:{value:"line"}});task("调参数");
  fireEvent.change(screen.getByLabelText("动效时长"),{target:{value:"1900"}});task("立绘与范围");
  expect(screen.getByLabelText("搜索人物表情")).toHaveValue("微笑");expect(screen.getByLabelText("人物表情立绘")).toHaveValue("smile");task("应用到当前剧情");
  expect(screen.getByTestId("source")).toHaveTextContent("asset=smile");expect(screen.getByTestId("source")).toHaveTextContent("motionDuration=1900ms");expect(screen.getByTestId("source")).toHaveTextContent("motionLoop=true");expect(screen.getByTestId("source").textContent).toContain("motion_reset_");
});
it("edits independent entrance, idle, reaction and timing, then saves and reopens the full composition",()=>{
  const host=harness();task("编辑小夏的效果");task("轻步登场与呼吸");task("调参数");task("入场");
  fireEvent.change(screen.getByLabelText("入场时长"),{target:{value:"800"}});task("人物反应");
  fireEvent.change(screen.getByLabelText("人物反应效果"),{target:{value:"nod"}});fireEvent.change(screen.getByLabelText("人物反应重复次数"),{target:{value:"2"}});
  task("播放时序");fireEvent.change(screen.getByLabelText("人物反应开始延迟"),{target:{value:"250"}});
  task("应用到当前剧情");expect(screen.getByTestId("source")).toHaveTextContent("motionEnterDuration=800ms");expect(screen.getByTestId("source")).toHaveTextContent("motionReaction=nod");expect(screen.getByTestId("source")).toHaveTextContent("motionReactionDelay=250ms");
  task("保存复用");fireEvent.change(screen.getByLabelText("动效预设名称"),{target:{value:"小夏 · 登场点头"}});task("保存为工程预设");
  expect(readMotionPresets(loadProject(saveProject(host.save.mock.calls[0]![0])))[0]!.motion.composition).toMatchObject({entrance:{duration:800},reaction:{kind:"nod",repeat:2},reactionDelay:250});
  task("返回故事");task("编辑小夏的效果");task("调参数");task("入场");expect(screen.getByLabelText("入场时长")).toHaveValue(800);
  task("人物反应");expect(screen.getByLabelText("人物反应效果")).toHaveValue("nod");
  task("选效果");task("停止人物动效");task("应用到当前剧情");expect(screen.getByTestId("source").textContent).not.toContain("motionEnter=");
});
it("promotes an existing entrance without losing its settings and keeps an invalid phase draft until corrected",()=>{
  harness();task("编辑小夏的效果");task("轻步入场");task("调参数");fireEvent.change(screen.getByLabelText("动效时长"),{target:{value:"900"}});task("叠加入场与人物反应");
  expect(screen.getByLabelText("入场时长")).toHaveValue(900);fireEvent.change(screen.getByLabelText("入场时长"),{target:{value:""}});
  expect(screen.getByLabelText("入场时长")).toHaveValue(null);expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeDisabled();
  fireEvent.change(screen.getByLabelText("入场时长"),{target:{value:"1000"}});expect(screen.getByRole("button",{name:"应用到当前剧情"})).toBeEnabled();
  task("持续表现");fireEvent.change(screen.getByLabelText("持续效果"),{target:{value:"sway"}});expect(screen.getByLabelText("组合持续循环")).toBeChecked();
  task("只保留持续效果");expect(screen.getByLabelText("动效时长")).toHaveValue(2400);task("应用到当前剧情");
  expect(screen.getByTestId("source")).toHaveTextContent("motion=sway");expect(screen.getByTestId("source").textContent).not.toContain("motionEnter=");
});
