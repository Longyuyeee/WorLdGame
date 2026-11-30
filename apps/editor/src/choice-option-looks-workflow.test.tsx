import { fireEvent,render,screen,within } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { loadProject,readWebPlayerAppearance,saveProject,type CanonicalProject,type WebPlayerSkin } from "@world-studio/project-domain";
import { ChoiceOptionLooksDialog } from "./ChoiceOptionLooksDialog";
import { SettingsWorkspace } from "./SettingsWorkspace";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
import { exportPlayerSkinPreset,importPlayerSkinPreset } from "./player-skin-preset";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingObject,previewLabel}:{project:CanonicalProject|null;readingObject?:unknown;previewLabel?:string})=><output data-testid={previewLabel?"local-look-demo":"look-outer"}>{JSON.stringify({skin:project?readWebPlayerAppearance(project)?.skin:null,readingObject})}</output>}));
const ui=()=>{const dialog=screen.queryByRole("dialog",{name:"具体选项外观与编号"});return dialog?within(dialog):screen;},press=(name:string)=>fireEvent.click(ui().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(ui().getByLabelText(name),{target:{value}}),check=(name:string)=>fireEvent.click(ui().getByLabelText(name));
const demo=()=>JSON.parse(screen.getByTestId("local-look-demo").textContent!),value=()=>demo().skin as WebPlayerSkin;
function setup(skin=readWebPlayerAppearance(choiceOptionProject())!.skin!){const applied=vi.fn(),closed=vi.fn();render(<ChoiceOptionLooksDialog project={choiceOptionProject()} skin={skin} reader={null} onApply={applied} onClose={closed}/>);change("外观编辑选项","take_right");return {applied,closed};}
it("edits sparse button states and number properties with inheritance comparison, local undo and one adoption",()=>{
  const {applied}=setup();check("自定义文字颜色");change("本项文字颜色HEX","#ffcc88");press("悬停");check("自定义背景颜色");change("本项背景颜色HEX","#228866");
  expect(ui().getByText("选择分支与选项").closest("details")).not.toHaveAttribute("open");expect(demo().readingObject).toMatchObject({target:"choice",state:"hover",motionInstance:1,appearanceOnly:true,choiceScope:{sceneId:"garden",choiceId:"garden_choice"}});
  check("对照本项统一外观");expect(value().readingObjects!.choice!.choiceOptionLooks).toEqual([]);check("对照本项统一外观");
  press("01 编号与排版");check("本项自定义编号尺寸");change("本项编号尺寸","52");check("本项自定义编号格式");change("本项编号格式","letters");press("编辑外观");change("本项字体","serif");press("撤销本项外观");expect(value().readingObjects!.choiceNumber!.choiceOptionLooks![0]!.appearance).toBeUndefined();press("重做本项外观");
  press("采用具体选项外观");expect(applied).toHaveBeenCalledOnce();const saved=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(saved.readingObjects!.choice!.choiceOptionLooks).toEqual([{...optionScope,appearance:{normal:{color:"#ffcc88"},hover:{background:"#228866"}}}]);expect(saved.readingObjects!.choiceNumber!.choiceOptionLooks).toEqual([{...optionScope,appearance:{normal:{font:"serif"}},number:{size:52,format:"letters"}}]);expect(saved.readingObjects!.choiceNumber!.motion).toEqual(readWebPlayerAppearance(choiceOptionProject())!.skin!.readingObjects!.choiceNumber!.motion);
});
it("restores individual decoration/number inheritance, rejects invalid values without losing the last preview and cancels all draft edits",()=>{
  const base=readWebPlayerAppearance(choiceOptionProject())!.skin!,skin={...base,readingObjects:{...base.readingObjects,choice:{typography:{stroke:{width:1,color:"#111111"}},choiceOptionLooks:[{...optionScope,typography:{stroke:null}}]}}};const {applied,closed}=setup(skin);
  fireEvent.click(ui().getByText("描边、阴影与辉光"));expect(ui().getByLabelText("本项描边模式")).toHaveValue("off");change("本项描边模式","inherit");expect(value().readingObjects!.choice!.choiceOptionLooks).toBeUndefined();
  change("本项描边模式","off");press("继承与复用");fireEvent.click(ui().getByText("保存不带选项绑定的外观样式"));change("本项外观样式名称","无描边");press("保存本项外观为对象样式");expect(value().readingObjectPresets![0]!.object.typography!.stroke!.width).toBe(0);
  press("01 编号与排版");check("本项自定义编号尺寸");change("本项编号尺寸","999");expect(ui().getByRole("button",{name:"采用具体选项外观"})).toBeDisabled();expect(value().readingObjects!.choiceNumber!.choiceOptionLooks![0]!.number!.size).toBe(34);change("本项编号尺寸","48");check("本项自定义编号尺寸");expect(value().readingObjects!.choiceNumber!.choiceOptionLooks).toBeUndefined();press("取消本项外观调整");expect(applied).not.toHaveBeenCalled();expect(closed).toHaveBeenCalledOnce();
});
it("copies only selected sparse appearance across branches, saves a binding-free style and restores both local objects",()=>{
  const {applied}=setup();check("自定义文字颜色");change("本项文字颜色HEX","#ffcc88");press("继承与复用");fireEvent.click(ui().getByText("保存不带选项绑定的外观样式"));change("本项外观样式名称","特别选项 · 暖色");press("保存本项外观为对象样式");expect(applied).not.toHaveBeenCalled();
  const style=value().readingObjectPresets!.at(-1)!;expect(style.object).toEqual({appearance:{normal:{color:"#ffcc88"}}});fireEvent.click(ui().getByText("复制到其他选项"));change("局部外观复制目标分支",JSON.stringify(["station","station_choice"]));check("外观复制目标：去车站迎接来信的人");press("复制本项覆盖到所选选项");
  const rows=value().readingObjects!.choice!.choiceOptionLooks!;expect(rows).toHaveLength(2);expect(rows[1]).toEqual({sceneId:"station",choiceId:"station_choice",optionId:"station_right",appearance:{normal:{color:"#ffcc88"}}});
  press("恢复本项按钮和编号继承");expect(value().readingObjects!.choice!.choiceOptionLooks).toHaveLength(1);fireEvent.click(ui().getByText("从对象样式借用外观"));press("借用所选外观到本项");expect(value().readingObjects!.choice!.choiceOptionLooks).toHaveLength(2);press("采用具体选项外观");expect(applied.mock.lastCall![0].readingObjectPresets).toHaveLength(1);
});
it("takes a built-in look directly on the selected option with a reversible, unstaged preview",()=>{
  const {applied}=setup();
  check("自定义字号");change("本项字号","28");
  press("取用本项预设");change("本项外观来源样式","builtin:paper");
  press("静音试看本项预设");
  expect(value().readingObjects?.choice?.choiceOptionLooks).toEqual([expect.objectContaining({
    ...optionScope,appearance:expect.objectContaining({normal:expect.objectContaining({background:"#fff3df",fontSize:28})}),
  })]);
  expect(applied).not.toHaveBeenCalled();
  press("返回本项当前外观");
  expect(ui().getByRole("button",{name:"静音试看本项预设"})).toHaveFocus();
  expect(value().readingObjects?.choice?.choiceOptionLooks?.[0]?.appearance?.normal).toEqual({fontSize:28});
  press("借用所选外观到本项");
  press("撤销本项外观");
  expect(value().readingObjects?.choice?.choiceOptionLooks?.[0]?.appearance?.normal).toEqual({fontSize:28});
  press("重做本项外观");
  press("采用具体选项外观");
  expect(applied.mock.lastCall![0].readingObjects.choice.choiceOptionLooks[0]).toMatchObject({
    ...optionScope,appearance:{normal:{background:"#fff3df",fontSize:28}},
  });
});
it("supports the real appearance workspace's cancel, single outer undo/redo, save/reload and portable skin exchange",()=>{
  const base=choiceOptionProject(),changed=vi.fn();render(<SettingsWorkspace project={base} saveStatus="saved" onProjectChange={changed} onSave={()=>{}} onClose={()=>{}}/>);
  fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/u}));press("选项按钮");press("具体选项外观与编号");change("外观编辑选项","take_right");check("自定义字号");change("本项字号","28");press("采用本轮自定义");
  const outer=()=>JSON.parse(screen.getByTestId("look-outer").textContent!).skin;expect(outer().readingObjects.choice.choiceOptionLooks[0].appearance.normal.fontSize).toBe(28);press("撤销外观调整");expect(outer().readingObjects.choice).toBeUndefined();press("重做外观调整");expect(outer().readingObjects.choice.choiceOptionLooks).toHaveLength(1);press("应用玩家外观");
  const saved=loadProject(saveProject(changed.mock.lastCall![0])),appearance=readWebPlayerAppearance(saved)!;expect(saved.scripts).toEqual(base.scripts);expect(importPlayerSkinPreset(exportPlayerSkinPreset(saved,appearance,"局部外观"),base,readWebPlayerAppearance(base)!).appearance.skin).toEqual(appearance.skin);
},60000);
it("opens layer presets at the branch selector and previews a built-in look on the chosen option",()=>{
  const project=choiceOptionProject(),changed=vi.fn();
  render(<SettingsWorkspace project={project} saveStatus="saved" onProjectChange={changed} onSave={()=>{}} onClose={()=>{}}/>);
  fireEvent.click(within(screen.getByRole("navigation",{name:"游戏界面分区"})).getByRole("button",{name:/阅读与选项/u}));
  press("选项按钮");press("取用具体选项预设");
  expect(ui().getByLabelText("外观预览分支")).toHaveFocus();
  change("外观编辑选项","take_right");
  change("本项外观来源样式","builtin:paper");press("静音试看本项预设");
  expect(value().readingObjects?.choice?.choiceOptionLooks).toEqual([expect.objectContaining({...optionScope,appearance:expect.objectContaining({normal:expect.objectContaining({background:"#fff3df"})})})]);
  press("取消本轮自定义");
  expect(changed).not.toHaveBeenCalled();
});
it("keeps the last valid preview and rejects inherited nine-slice borders too large for a local replacement image",()=>{
  const base=choiceOptionProject(),appearance=readWebPlayerAppearance(base)!;
  const project={...base,assets:{...base.assets,assets:["large","small"].map(id=>({assetId:id,kind:"cg",source:{mimeType:"image/png",byteLength:100},assetIndexMetadata:{inspection:{status:"pass",width:id === "large"?64:16,height:id === "large"?64:16}}}))}};
  const skin={...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{appearance:{normal:{imageAssetId:"large",frame:{enabled:true,top:12,right:12,bottom:12,left:12}}}}}};
  render(<ChoiceOptionLooksDialog project={project} skin={skin} reader={null} onApply={()=>{}} onClose={()=>{}}/>);change("外观编辑选项","take_right");fireEvent.click(ui().getByText("本状态图片与九宫格"));check("自定义按钮图片");change("本项状态图片","small");expect(ui().getByRole("alert")).toHaveTextContent("九宫格");expect(ui().getByRole("button",{name:"采用具体选项外观"})).toBeDisabled();expect(value().readingObjects!.choice!.choiceOptionLooks?.[0]?.appearance?.normal?.imageAssetId).toBe("large");change("本项九宫格模式","none");expect(ui().queryByRole("alert")).toBeNull();expect(value().readingObjects!.choice!.choiceOptionLooks![0]!.appearance!.normal!.imageAssetId).toBe("small");
});
