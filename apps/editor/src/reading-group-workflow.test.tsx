import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,defaultWebPlayerLayout,readWebPlayerAppearance, type CanonicalProject } from "@world-studio/project-domain";
import { PlayerAppearanceSettings } from "./PlayerAppearanceSettings";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:()=> <aside>静音预览</aside>}));
const click=(name:string)=>{const label=screen.queryByLabelText(name),text=screen.queryAllByText(name,{selector:"button",exact:true}),button=label?.tagName === "BUTTON"?label:(text.length === 1?text[0]!:screen.getByRole("button",{name}));expect(button).toBeVisible();fireEvent.click(button);};
const change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name,{exact:true}),{target:{value}});
const check=(name:string,checked:boolean)=>{const el=screen.getByLabelText(name,{exact:true}) as HTMLInputElement;if(el.checked !== checked)fireEvent.click(el);};
const open=(project:CanonicalProject)=>{const apply=vi.fn();render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={()=>{}}/>);fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/u}));return apply;};
const project=()=>{const skin=defaultWebPlayerSkin();return applyWebPlayerAppearance(createProjectTemplate("对话组合","018f08d8-71a1-7bc2-a627-2f4a843ee463"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,readingObjects:{text:{appearance:{normal:{color:"#ffeedd"}},textMotion:{effect:"wave",amplitude:1,period:2400,stagger:80}},name:{entrance:"rise",duration:650}}}});};
it("saves a dialogue group, selects only body motion, previews and undoes application, then renames the independent library entry",()=>{
 const original=project(),apply=open(original);click("保存与复用");click("对话组合");change("对话组合名称","来信组合");click("保存为新对话组合");expect(screen.getByRole("button",{name:"保存为新对话组合"})).toBeDisabled();
 click("正文");click("文字效果");click("连续动效");change("正文动效幅度 px","3");click("保存与复用");
 for(const label of ["对白窗体","姓名框","继续提示","选项提示","选项按钮","选项编号"])check(`组合对象：${label}`,false);
 for(const label of ["外观、图片与字体","提示文字与编号","基础布局与排版"])check(`组合参数：${label}`,false);
 click("套用所选组合部分");click("文字效果");click("连续动效");expect(screen.getByLabelText("正文动效幅度 px")).toHaveValue(1);click("撤销外观调整");expect(screen.getByLabelText("正文动效幅度 px")).toHaveValue(3);click("重做外观调整");expect(screen.getByLabelText("正文动效幅度 px")).toHaveValue(1);
 click("保存与复用");fireEvent.click(screen.getByText("更新名称与管理组合"));change("对话组合名称","来信组合 · 定稿");click("更新所选对话组合");click("应用玩家外观");const result=apply.mock.lastCall![0],skin=readWebPlayerAppearance(result)!.skin!;expect(skin.readingObjects?.text).toEqual(readWebPlayerAppearance(original)!.skin!.readingObjects?.text);expect(skin.readingObjects?.name?.duration).toBe(650);expect(skin.readingGroupPresets).toHaveLength(1);expect(skin.readingGroupPresets?.[0]?.name).toBe("来信组合 · 定稿");expect(result.scripts).toEqual(original.scripts);
});
it("edits and resets phone window geometry independently, keeps custom components, and blocks invalid positions",()=>{
 const original=project(),apply=open(original);check("启用对话自由位置",true);change("对话位置设备","mobile");change("对话水平偏移","12");change("对话窗体高度","40");click("恢复当前设备窗体位置");expect(screen.getByLabelText("对话窗体高度")).toHaveValue(64);click("撤销外观调整");expect(screen.getByLabelText("对话窗体高度")).toHaveValue(40);change("对话水平偏移","51");expect(screen.getByRole("button",{name:"应用玩家外观"})).toBeDisabled();click("保存与复用");click("对话组合");expect(screen.getByRole("button",{name:"保存为新对话组合"})).toBeDisabled();click("布局与文字");change("对话水平偏移","12");click("应用玩家外观");const skin=readWebPlayerAppearance(apply.mock.lastCall![0])!.skin!;expect(skin.layout?.reading.mobile?.primary).toMatchObject({x:12,height:40});expect(skin.layout?.reading.desktop).toEqual(defaultWebPlayerLayout().reading.desktop);expect(skin.readingObjects).toEqual(readWebPlayerAppearance(original)!.skin!.readingObjects);
});
it("saves only a library in a native project without activating authored player styling",()=>{
 const apply=open(createProjectTemplate("原生界面","018f08d8-71a1-7bc2-a627-2f4a843ee464"));click("保存与复用");click("对话组合");click("保存为新对话组合");click("应用玩家外观");const skin=readWebPlayerAppearance(apply.mock.lastCall![0])!.skin!;expect(skin.libraryOnly).toBe("native");expect(skin.readingGroupPresets).toHaveLength(1);expect(skin.readingObjects).toBeUndefined();
});

it("applies only an object style while keeping current continuous text and all other reading objects",()=>{
 const original=project(),appearance=readWebPlayerAppearance(original)!,skin=appearance.skin!,apply=open(applyWebPlayerAppearance(original,{...appearance,skin:{...skin,readingObjectPresets:[{id:"reading_red",name:"温暖正文",target:"text",object:{appearance:{normal:{color:"#cc8866"}},reveal:{effect:"instant",interval:40,duration:200}}}]}}));
 click("正文");click("保存与复用");click("选择套用的参数");check("对象样式参数：文字效果与动效",false);click("确认取用范围");click("使用阅读样式：温暖正文");click("应用玩家外观");const result=readWebPlayerAppearance(apply.mock.lastCall![0])!.skin!;expect(result.readingObjects?.text?.appearance?.normal?.color).toBe("#cc8866");expect(result.readingObjects?.text?.textMotion).toEqual(skin.readingObjects?.text?.textMotion);expect(result.readingObjects?.text?.reveal).toBeUndefined();expect(result.readingObjects?.name).toEqual(skin.readingObjects?.name);
});
