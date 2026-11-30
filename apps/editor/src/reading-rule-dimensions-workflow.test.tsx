import {fireEvent,render,screen,within} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {applyWebPlayerAppearance,DEFAULT_WEB_READING_MOTION_TIMING,readWebPlayerAppearance,webReadingLineKey,webReadingLinePerformance,type CanonicalProject,type WebPlayerSkin} from "@world-studio/project-domain";
import {ReadingEnsembleDialog} from "./ReadingEnsembleDialog";
import {ReadingLineBatchDialog} from "./ReadingLineBatchDialog";
import {readingRuleDimensionsFixture,ruleDimensionsTiming} from "./reading-rule-dimensions-fixture";
import {batchScope} from "./reading-line-batch-fixture";
import {replaceReadingLineValues} from "./reading-line-batch";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project}:{project:CanonicalProject})=><output data-testid="dimensions-preview">{JSON.stringify(readWebPlayerAppearance(project)!.skin)}</output>}));
const ui=()=>within(screen.getByRole("dialog")),press=(name:string)=>fireEvent.click(ui().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(ui().getByLabelText(name),{target:{value}}),skin=()=>JSON.parse(ui().getByTestId("dimensions-preview").textContent!) as WebPlayerSkin;
it("names an end-only resource, borrows only that rule, keeps other rules/effects and adopts once",()=>{
 const project=readingRuleDimensionsFixture(),base=readWebPlayerAppearance(project)!.skin!,applied=vi.fn();render(<ReadingEnsembleDialog project={project} skin={base} reader={null} initialText onApply={applied} onClose={()=>{}}/>);press("保存与局部复用");fireEvent.click(ui().getByRole("checkbox",{name:"取用入场"}));fireEvent.click(ui().getByRole("checkbox",{name:"取用退出"}));fireEvent.click(ui().getByRole("checkbox",{name:"取用阅读反馈"}));fireEvent.click(ui().getByLabelText("携带反馈动作"));fireEvent.click(ui().getByText("规则维度 · 已选6/6"));press("仅取结束时机");change("阅读共同演出搭配名称","只借下一句结束");press("保存所选阅读对象为搭配");const saved=skin().readingEnsemblePresets!.at(-1)!;expect(saved.tracks[0]!.timingFields).toEqual(["until"]);press("当前对象动作");change("反馈台词关系","narration");change("反馈结束时机","speaker-change");press("保存与局部复用");press("只取用勾选对象与阶段");expect(skin().readingObjects!.dialogue!.motionTiming).toEqual({...ruleDimensionsTiming,context:"narration"});expect(skin().readingObjects!.dialogue!.motion).toEqual(base.readingObjects!.dialogue!.motion);press("采用阅读共同演出");expect(applied).toHaveBeenCalledTimes(1);
});
function setupBatch(){const project=readingRuleDimensionsFixture(),applied=vi.fn(),closed=vi.fn();render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[]} reader={null} onApply={applied} onClose={closed}/>);change("批量演出来源","readingensemble_rule_dimensions");fireEvent.click(ui().getByRole("checkbox",{name:/套用第1段/}));fireEvent.click(ui().getByRole("checkbox",{name:/套用第3段/}));press("继续设置套用类别");press("全部保留");return {project,applied,closed};}
it("takes individual device rule fields from a saved source and opens the exact device exception on conflict", () => {
 const base=readingRuleDimensionsFixture(),appearance=readWebPlayerAppearance(base)!;
 const target=batchScope(base,"letter_1"),defaults=DEFAULT_WEB_READING_MOTION_TIMING;
 const original={...defaults,until:"text-ready",replay:"speaker"} as const;
 const desktop={...defaults,when:"auto",until:"next-line"} as const;
 const preset={id:"readingensemble_phone_rule",name:"手机延后反馈",tracks:[],devices:{
   mobile:{"dialogue:timing":{...defaults,when:"text-ready",replay:"line",until:"next-line"}},
 }} as const;
 const skin=replaceReadingLineValues(appearance.skin!,[{scope:target,value:{
   devices:{desktop:{"dialogue:timing":desktop},mobile:{"dialogue:timing":original}},
 }}]);
 const project=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,readingEnsemblePresets:[preset]}});
 const applied=vi.fn();
 const modal=(name:string)=>within(screen.getByRole("dialog",{name}));
 render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[target]} reader={null} onApply={applied} onClose={vi.fn()}/>);
 change("批量演出来源",preset.id);
 press("继续设置套用类别");
 press("全部保留");
 fireEvent.click(ui().getByText(/双端独立演出 · 已选/));
 press("逐项取用手机 · 窗体触发规则");
 const picker=modal("手机 · 窗体触发规则逐项取用");
 fireEvent.change(picker.getByLabelText("手机对白窗体规则维度：重播范围"),{target:{value:"replace"}});
 fireEvent.click(picker.getByRole("button",{name:"确认取用规则维度"}));
 expect(ui().getByLabelText("套用手机 · 窗体触发规则")).toBeChecked();
 press("生成套用预览");
 const conflict=modal("检查反馈规则冲突");
 expect(conflict.getByText("手机 · 对白窗体")).toBeVisible();
 expect(applied).not.toHaveBeenCalled();
 fireEvent.click(conflict.getByRole("button",{name:"设置第 1 段手机对白窗体例外"}));
 const exception=modal("手机 · 窗体触发规则例外");
 const ending=exception.getByLabelText("手机对白窗体本句规则：结束时机");
 expect(ending).toHaveFocus();
 fireEvent.change(ending,{target:{value:"clear"}});
 fireEvent.change(exception.getByLabelText("手机对白窗体本句规则：重播范围"),{target:{value:"keep"}});
 fireEvent.click(exception.getByRole("button",{name:"保存本句规则例外"}));
 press("生成套用预览");
 press("反馈规则前后对照");
 const compare=modal("反馈规则前后对照");
 expect(compare.getByLabelText("对照规则设备")).toHaveValue("mobile");
 expect(compare.getByText("本批规则取用范围 · 手机")).toBeVisible();
 expect(compare.getByRole("row",{name:"开始时机 对象出现后 全文显示后"})).toBeVisible();
 fireEvent.change(compare.getByLabelText("对照规则设备"),{target:{value:"desktop"}});
 expect(compare.getByRole("row",{name:"开始时机 自动阅读开启时 自动阅读开启时"})).toBeVisible();
 fireEvent.click(compare.getByRole("button",{name:"关闭"}));
 press("采用到1句");
 expect(webReadingLinePerformance(applied.mock.lastCall![0],target)?.value).toEqual({
   devices:{desktop:{"dialogue:timing":desktop},mobile:{"dialogue:timing":{...defaults,when:"text-ready",replay:"speaker"}}},
 });
});
it("lists every conflicting line and lets each keep a different dimension of the batch rule", () => {
 const base=readingRuleDimensionsFixture(),appearance=readWebPlayerAppearance(base)!;
 const one=batchScope(base,"letter_1"),two=batchScope(base,"letter_3"),defaultRule=DEFAULT_WEB_READING_MOTION_TIMING;
 const before={...defaultRule,until:"text-ready",replay:"speaker"} as const;
 const targets=[one,two].map(scope=>({scope,value:{tracks:[{target:"dialogue",phases:{},timing:before}]} as const}));
 const preflight={id:"readingensemble_preflight",name:"全文出现后逐句反馈",tracks:[{
   target:"dialogue",phases:{},timing:{...defaultRule,when:"text-ready",replay:"line"},timingFields:["when","replay"],
 }]} as const;
 const original=replaceReadingLineValues(appearance.skin!,targets);
 const project=applyWebPlayerAppearance(base,{...appearance,skin:{
   ...original,readingEnsemblePresets:[...original.readingEnsemblePresets!,preflight],
 }});
 const applied=vi.fn();
 const modal=(name:string)=>within(screen.getByRole("dialog",{name}));
 render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[one,two]}
   reader={null} onApply={applied} onClose={vi.fn()}/>);
 change("批量演出来源",preflight.id);
 press("继续设置套用类别");
 press("全部保留");
 change("套用类别：对白窗体触发规则","replace");
 press("生成套用预览");
 const conflicts=modal("检查反馈规则冲突");
 expect(conflicts.getAllByRole("listitem")).toHaveLength(2);
 expect(conflicts.getAllByText(/开始 · 全文显示后/)).toHaveLength(2);
 expect(applied).not.toHaveBeenCalled();
 fireEvent.click(conflicts.getByRole("button",{name:"设置第 1 段对白窗体例外"}));
 expect(ui().getByLabelText("对白窗体本句规则：结束时机")).toHaveFocus();
 expect(ui().queryByLabelText("对白窗体本句规则：台词关系")).toBeNull();
 press("显示其余规则维度");
 expect(ui().getByLabelText("对白窗体本句规则：台词关系")).toBeVisible();
 press("收起其余规则维度");
 change("对白窗体本句规则：开始时机","keep");
 press("生成套用预览");
 expect(modal("检查反馈规则冲突").getAllByRole("listitem")).toHaveLength(1);
 fireEvent.click(modal("检查反馈规则冲突").getByRole("button",{name:"设置第 3 段对白窗体例外"}));
 change("对白窗体本句规则：结束时机","clear");
 press("生成套用预览");
 expect(ui().getByText(/实际修改2句/)).toBeVisible();
 press("反馈规则前后对照");
 const compare=modal("反馈规则前后对照");
 expect(compare.getByRole("row",{name:"结束时机 全文显示完成 沿用条件与停止规则"})).toBeVisible();
 fireEvent.click(compare.getByRole("button",{name:"关闭"}));
 press("采用到2句");
 const result=applied.mock.lastCall![0] as WebPlayerSkin;
 expect(webReadingLinePerformance(result,one)?.value.tracks?.[0]?.timing).toEqual({...before,replay:"line"});
 expect(webReadingLinePerformance(result,two)?.value.tracks?.[0]?.timing).toEqual({...defaultRule,when:"text-ready",replay:"line"});
});
it("previews sparse whole-rule adoption per target with six-dimension before/after comparison",()=>{
 const { project, applied } = setupBatch();
 change("套用类别：对白窗体触发规则", "replace");
 press("生成套用预览");
 const compare = ui().getByRole("button", { name: "反馈规则前后对照" });
 const comparison = () => within(screen.getByRole("dialog", { name: "反馈规则前后对照" }));
 expect(compare).toHaveAttribute("aria-expanded", "false");
 expect(ui().queryByRole("table")).toBeNull();
 fireEvent.click(compare);
 expect(compare).toHaveAttribute("aria-expanded", "true");
 const table = within(comparison().getByRole("table"));
 expect(table.getAllByText("自动阅读开启时")).toHaveLength(2);
 expect(table.getByText("换到角色对白")).toBeVisible();
 fireEvent.click(comparison().getByRole("button", { name: "关闭" }));
 change("批量演出试读目标", webReadingLineKey(batchScope(project, "letter_3")));
 fireEvent.click(compare);
 expect(within(comparison().getByRole("table")).getAllByText("全文显示后")).toHaveLength(2);
 fireEvent.click(comparison().getByRole("button", { name: "关闭" }));
 expect(ui().queryByRole("table")).toBeNull();
 press("采用到2句");
 const adopted = applied.mock.lastCall![0] as WebPlayerSkin;
 expect(webReadingLinePerformance(adopted, batchScope(project, "letter_1"))!.value.tracks!.find(row => row.target === "dialogue")!.timing!.when).toBe("auto");
});
it("offers per-dimension keep, replace and default reset; editing invalidates the candidate and cancellation writes nothing",()=>{
 const {applied,closed}=setupBatch();fireEvent.click(ui().getByLabelText("细分规则：对白窗体"));expect(ui().getByLabelText("套用类别：对白窗体触发规则")).toBeDisabled();change("对白窗体规则维度：台词关系","replace");change("对白窗体规则维度：结束时机","clear");expect(ui().getByLabelText("对白窗体规则维度：重播范围").querySelector('option[value="replace"]')).toBeDisabled();press("生成套用预览");expect(ui().getByRole("button",{name:"采用到2句"})).toBeEnabled();change("对白窗体规则维度：台词关系","keep");expect(ui().getByRole("button",{name:"采用到2句"})).toBeDisabled();press("取消批量套用");expect(applied).not.toHaveBeenCalled();expect(closed).toHaveBeenCalledTimes(1);
});
