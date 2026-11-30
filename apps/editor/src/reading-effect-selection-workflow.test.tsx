import { useState,type ReactNode } from "react";
import { fireEvent,render,screen,within } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,readWebPlayerAppearance,loadProject,saveProject,type CanonicalProject,type WebReadingObject,type WebReadingEffectPreset } from "@world-studio/project-domain";
import { PlayerAppearanceSettings } from "./PlayerAppearanceSettings";
import { ReadingEffectLibrary } from "./ReadingEffectLibrary";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingObject,previewNotice}:{project:CanonicalProject|null;readingObject?:{target:string};previewNotice?:ReactNode})=><aside>{previewNotice}<output data-testid="preview">{JSON.stringify(project?readWebPlayerAppearance(project)?.skin?.readingObjects?.[readingObject?.target ?? "text"]:null)}</output></aside>}));
const body:WebReadingObject={appearance:{normal:{font:"serif",color:"#123456"}},typography:{stroke:{width:1,color:"#223344"}},textMotion:{effect:"wave",amplitude:3,period:2200,stagger:110}};
const effect:WebReadingEffectPreset={id:"readingfx_source",name:"清风文字",kind:"text",value:{typography:{stroke:{width:2,color:"#8899aa"}},textMotion:{effect:"shake",amplitude:8,period:600,stagger:20}}};
function project(){return applyWebPlayerAppearance(createProjectTemplate("阅读复用","018f08d8-71a1-7bc2-a627-2f4a843ee520"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{text:body,dialogue:{entrance:"rise",duration:700,distance:36,appearance:{normal:{background:"#334455"}}}},readingEffectPresets:[effect],readingObjectPresets:[{id:"reading_source",name:"快捷窗体",target:"dialogue",object:{entrance:"scale",duration:300,distance:12,appearance:{normal:{background:"#112233"}}}}]}});}
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
const choose=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
const preview=()=>JSON.parse(screen.getByTestId("preview").textContent!) as WebReadingObject;
function openReading(){fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/u}));}
it("previews only a punctuation pause or a motion trigger without replacing the text effect", () => {
 const current:WebReadingObject={...body,reveal:{effect:"rise",interval:80,duration:420}};
 const preset:WebReadingEffectPreset={id:"readingfx_paces",name:"标点与播放",kind:"text",value:{
   reveal:{effect:"fade",interval:32,duration:360,rhythm:{comma:180,sentence:320,newline:490}},
   textMotion:{effect:"glow",amplitude:9,period:800,stagger:0,start:"after-line",delay:200,repeat:2},
 }};
 const change=vi.fn(), previewChange=vi.fn();
 render(<ReadingEffectLibrary library={[preset]} onLibraryChange={vi.fn()} object={current} onObjectChange={change} onPreview={previewChange}/>);
 choose("正文效果取用方式","reveal");
 fireEvent.click(screen.getByLabelText("取用逐字节奏参数：逐字间隔"));
 fireEvent.click(screen.getByLabelText("取用逐字节奏参数：逗号停顿"));
 click("静音试看取用结果");
 expect(previewChange.mock.lastCall?.[0]).toEqual({...current,reveal:{...current.reveal,rhythm:{comma:180,sentence:0,newline:0}}});
 expect(change).not.toHaveBeenCalled();
 choose("正文效果取用方式","textMotion");
 click("只取播放时机");
 click("使用正文效果预设");
 expect(change).toHaveBeenCalledWith({...current,textMotion:{...current.textMotion,start:"after-line",delay:200,repeat:2}});
});
it("takes only selected entrance fields after preview and leaves a disabled entrance off in parameter mode", () => {
 const current = { delay: 120, duration: 380, opacity: 25, x: -10, y: 20, scale: 95, rotate: 0, blur: 4, easing: "ease-out" } as const;
 const preset: WebReadingEffectPreset = { id: "readingfx_entrance", name: "慢入场", kind: "text",
   value: { textEntrance: { ...current, delay: 600, duration: 850, y: -35, blur: 0 } } };
 const changed = vi.fn(), temporary = vi.fn();
 const renderLibrary = (object: WebReadingObject) => <ReadingEffectLibrary library={[preset]} onLibraryChange={vi.fn()}
   object={object} onObjectChange={changed} onPreview={temporary}/>;
 const view = render(renderLibrary({ ...body, textEntrance: current }));
 choose("正文效果取用方式", "entrance");
 fireEvent.click(screen.getByLabelText("取用整段入场参数：等待时间"));
 click("静音试看取用结果");
 const expected = { ...body, textEntrance: { ...current, duration: 850 } };
 expect(temporary.mock.lastCall?.[0]).toEqual(expected);
 expect(changed).not.toHaveBeenCalled();
 click("使用正文效果预设");
 expect(changed).toHaveBeenCalledWith(expected);
 view.rerender(renderLibrary(body));
 expect(screen.getByRole("alert")).toHaveTextContent("整段入场处于关闭");
 expect(screen.getByRole("button", { name: "使用正文效果预设" })).toBeDisabled();
 choose("正文效果取用方式", "groups");
 click("使用正文效果预设");
 expect(changed).toHaveBeenLastCalledWith({ ...body, textEntrance: preset.value.textEntrance });
});
it("keeps detailed text choices across tasks, previews without dirtying and applies and saves only the selected period",()=>{
 const initial=project(),apply=vi.fn(),dirty=vi.fn();render(<PlayerAppearanceSettings project={initial} onChange={apply} onDirtyChange={dirty}/>);openReading();click("正文");click("文字效果");click("效果库");choose("正文效果取用方式","fields");
 fireEvent.click(screen.getByLabelText("正文取用参数：文字描边"));fireEvent.click(screen.getByLabelText("正文取用参数：文字阴影"));expect(screen.getByRole("button",{name:"静音试看取用结果"})).toBeDisabled();expect(screen.getByRole("button",{name:"使用正文效果预设"})).toBeDisabled();fireEvent.click(screen.getByLabelText("正文取用参数：连续动效周期"));
 click("连续动效");click("效果库");expect(screen.getByLabelText("正文效果取用方式")).toHaveValue("fields");expect(screen.getByLabelText("正文取用参数：连续动效周期")).toBeChecked();expect(screen.getByLabelText("正文取用参数：文字描边")).not.toBeChecked();
 click("静音试看取用结果");expect(screen.getByText(/取用结果 · 清风文字 · 独立静音试看/u)).toBeVisible();expect(preview()).toEqual({...body,textMotion:{...body.textMotion!,period:600}});expect(apply).not.toHaveBeenCalled();expect(dirty.mock.calls.every(([value])=>!value)).toBe(true);expect(screen.getByLabelText("撤销外观调整")).toBeDisabled();
 click("返回当前外观草稿");expect(preview()).toEqual(body);click("使用正文效果预设");expect(preview()).toEqual({...body,textMotion:{...body.textMotion!,period:600}});expect(screen.getByLabelText("应用玩家外观")).toBeEnabled();
 click("静音试看来源");expect(preview().textMotion).toEqual(effect.value.textMotion);expect(screen.getByLabelText("应用玩家外观")).toBeDisabled();click("返回当前外观草稿");fireEvent.click(screen.getByLabelText("应用玩家外观"));
 const saved=loadProject(saveProject(apply.mock.lastCall![0]));expect(readWebPlayerAppearance(saved)!.skin!.readingObjects!.text).toEqual({...body,textMotion:{...body.textMotion!,period:600}});expect(readWebPlayerAppearance(saved)!.skin!.readingEffectPresets).toEqual([effect]);expect(saved.scripts).toEqual(initial.scripts);
},20000);
it("preflights a dialogue style with only timing selected and retains the old appearance and entrance through undo",()=>{
 render(<PlayerAppearanceSettings project={project()} onChange={vi.fn()} onDirtyChange={()=>{}}/>);openReading();click("保存与复用");click("选择套用的参数");fireEvent.click(screen.getByLabelText("对象样式参数：外观、图片与字体"));click("细分要借用的动效参数");fireEvent.click(screen.getByLabelText("对象取用参数：入场效果"));fireEvent.click(screen.getByLabelText("对象取用参数：入场距离"));click("确认取用范围");
 fireEvent.click(screen.getByLabelText("查看与试看阅读样式：快捷窗体"));click("静音试看取用结果");expect(preview()).toMatchObject({entrance:"rise",distance:36,duration:300,appearance:{normal:{background:"#334455"}}});click("返回当前外观草稿");expect(preview().duration).toBe(700);
 click("按所选参数套入外观草稿");expect(preview().duration).toBe(300);fireEvent.click(screen.getByLabelText("撤销外观调整"));expect(preview().duration).toBe(700);expect(preview().entrance).toBe("rise");
},20000);
it("reuses selected word color while retaining matching, enablement, all motion parameters and the source library",()=>{
 const word={id:"emphasis_current",phrase:"自己的光",enabled:false,match:"first" as const,bold:true,underline:true,color:"#224466",motion:{effect:"wave" as const,amplitude:3,period:2200,stagger:100}},preset:WebReadingEffectPreset={id:"readingfx_word",name:"金色轻颤",kind:"emphasis",value:{bold:false,underline:false,color:"#ffcc88",motion:{effect:"shake",amplitude:8,period:600,stagger:20}}},changed=vi.fn(),temporary=vi.fn();
 function Host(){const [object,setObject]=useState<WebReadingObject>({emphasis:[word]});return <ReadingEffectLibrary library={[preset]} onLibraryChange={changed} object={object} word={object.emphasis![0]!} onObjectChange={setObject} onWordChange={next=>{changed(next);setObject({emphasis:[next]});}} onPreview={temporary}/>;}render(<Host/>);
 for(const label of ["加粗","下划线","标记底色","连续动效类型","连续动效幅度","连续动效周期","相邻字错开"])fireEvent.click(screen.getByLabelText(`重点词取用参数：${label}`));
 click("静音试看取用结果");expect(temporary.mock.lastCall![0].emphasis[0]).toEqual({...word,color:"#ffcc88"});expect(changed).not.toHaveBeenCalled();click("使用重点词效果预设");expect(changed.mock.lastCall![0]).toEqual({...word,color:"#ffcc88"});expect(preset.value.motion?.period).toBe(600);
});
