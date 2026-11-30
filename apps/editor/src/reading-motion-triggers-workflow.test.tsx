import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_MOTION_TIMING, loadProject, readWebPlayerAppearance, saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { applyReadingEffectFields, readingMotionFields, READING_EFFECT_FIELDS } from "./reading-effect-selection";
import { exportPlayerSkinPreset, importPlayerSkinPreset } from "./player-skin-preset";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,previewLabel,readingObject}:{project:CanonicalProject|null;previewLabel?:string;readingObject?:unknown})=><output data-testid={previewLabel?"trigger-demo":"trigger-appearance"}>{JSON.stringify({skin:project?readWebPlayerAppearance(project)?.skin:null,readingObject})}</output>}));
const press=(name:string)=>fireEvent.click(screen.getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}}),current=()=>JSON.parse(screen.getByTestId("trigger-appearance").textContent!).skin;
const motion={entrance:cue("entrance","fade"),emphasis:{...cue("emphasis","glow"),loop:true},exit:cue("exit","sink")};
function setup(){const base=createProjectTemplate("阅读演出","018f08d8-71a1-7bc2-a627-2f4a843ee585"),source={motion:{entrance:cue("entrance","rise"),emphasis:cue("emphasis","pulse"),exit:cue("exit","shrink")},motionTiming:{...DEFAULT_WEB_READING_MOTION_TIMING,when:"auto" as const}},project=applyWebPlayerAppearance(base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{dialogue:{motion}},readingObjectPresets:[{id:"reading_source",name:"自动阅读样式",target:"dialogue",object:source}]}}),changed=vi.fn();render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={changed} onSave={()=>{}} onClose={()=>{}}/>);fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/u}));press("对白窗体");return {base,project,changed,source};}
it("edits timing in one cancellable dialog, simulates transitions, adopts through history and saves portable ordinary resources",()=>{
 const {base,changed}=setup();press("阶段动效");press("阅读触发与试看");expect(current().readingObjects.dialogue.motionTiming).toBeUndefined();change("阅读强调开始时机","auto");press("取消触发调整");expect(current().readingObjects.dialogue.motionTiming).toBeUndefined();
 press("阅读触发与试看");press("▸ 读完后提示");change("阅读强调重播范围","each");change("阅读强调不再满足时","keep");change("阅读强调再次触发","ignore");fireEvent.click(screen.getByLabelText("模拟全文显示完成"));fireEvent.click(screen.getByLabelText("模拟还有未读内容"));
 let demo=JSON.parse(screen.getByTestId("trigger-demo").textContent!);expect(demo.readingObject.motionTest).toMatchObject({line:1,ready:true,unread:true});expect(demo.skin.readingObjects.dialogue.motionTiming).toMatchObject({when:"page-read",replay:"each",stop:"keep",retrigger:"ignore"});expect(screen.getByText("第 1 句 · 等待条件满足")).toBeInTheDocument();
 fireEvent.click(screen.getByLabelText("模拟还有未读内容"));expect(screen.getByText("第 1 句 · 当前条件满足")).toBeInTheDocument();press("模拟下一句");demo=JSON.parse(screen.getByTestId("trigger-demo").textContent!);expect(demo.readingObject.motionTest).toMatchObject({line:2,ready:false});press("采用触发设置");const adopted=current().readingObjects.dialogue;expect(adopted.motion).toEqual(motion);
 press("撤销外观调整");expect(current().readingObjects.dialogue.motionTiming).toBeUndefined();press("重做外观调整");expect(current().readingObjects.dialogue).toEqual(adopted);press("保存与复用");change("阅读样式名称","读完后的提示");press("保存当前对象样式");press("应用玩家外观");const saved=loadProject(saveProject(changed.mock.lastCall![0])),appearance=readWebPlayerAppearance(saved)!;expect(appearance.skin!.readingObjects!.dialogue).toEqual(adopted);expect(appearance.skin!.readingObjectPresets!.at(-1)!.object).toEqual(adopted);expect(saved.scripts).toEqual(base.scripts);
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(saved,appearance,"阅读触发"),base,DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin!.readingObjects!.dialogue).toEqual(adopted);
},60000);
it("borrows only one native phase or only timing through the ordinary object-style flow",()=>{
 const {source}=setup();press("保存与复用");press("选择套用的参数");fireEvent.click(screen.getByLabelText("对象样式参数：外观、图片与字体"));press("细分要借用的动效参数");
 for(const field of readingMotionFields("dialogue"))if(field!=="nativeEmphasis")fireEvent.click(screen.getByLabelText(`对象取用参数：${READING_EFFECT_FIELDS[field]}`));
 press("确认取用范围");fireEvent.click(screen.getByLabelText("使用阅读样式：自动阅读样式"));expect(current().readingObjects.dialogue.motion).toEqual({...motion,emphasis:source.motion.emphasis});expect(current().readingObjects.dialogue.motionTiming).toBeUndefined();
 press("选择套用的参数");press("细分要借用的动效参数");
 fireEvent.click(screen.getByLabelText("对象取用参数：对象强调阶段"));fireEvent.click(screen.getByLabelText("对象取用参数：阅读触发时机"));press("确认取用范围");fireEvent.click(screen.getByLabelText("使用阅读样式：自动阅读样式"));expect(current().readingObjects.dialogue.motionTiming).toEqual(source.motionTiming);expect(current().readingObjects.dialogue.motion.entrance).toEqual(motion.entrance);expect(current().readingObjects.dialogue.motion.exit).toEqual(motion.exit);
},60000);
it("clears only selected missing phases, keeps unselected policies and respects additive reuse",()=>{
 const current={motion,motionTiming:{...DEFAULT_WEB_READING_MOTION_TIMING,when:"page-read" as const}};
 expect(applyReadingEffectFields(current,{motion:{}},["nativeEmphasis"],"dialogue")).toEqual({...current,motion:{entrance:motion.entrance,exit:motion.exit}});
 expect(applyReadingEffectFields(current,{motion:{}},["nativeEmphasis","nativeTiming"],"dialogue",true)).toEqual(current);
 expect(applyReadingEffectFields(current,{},["nativeTiming"],"dialogue")).toEqual({motion});expect(()=>applyReadingEffectFields({},current,["nativeTiming"],"choice")).toThrow();
});
