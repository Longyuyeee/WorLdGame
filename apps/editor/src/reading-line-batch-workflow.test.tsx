import {fireEvent,render,screen,within} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {useState} from "react";
import {applyWebPlayerAppearance,DEFAULT_WEB_READING_MOTION_TIMING,readWebPlayerAppearance,webReadingDeviceLayout,webReadingLineKey,webReadingLinePerformance,type CanonicalProject,type WebPlayerSkin} from "@world-studio/project-domain";
import {ReadingLineBatchDialog} from "./ReadingLineBatchDialog";
import {batchScope,readingLineBatchFixture} from "./reading-line-batch-fixture";
import {setReadingLineValue} from "./reading-line-performance";
import {readingDraftBatchSelection} from "./reading-line-batch";
import {readReadingBatchRecipes,resolveReadingBatchRecipe,writeReadingBatchRecipes,type ReadingBatchRecipe} from "./reading-batch-recipes";
vi.mock("./player-skin-preview",()=>({PlayerSkinPreview:({project,readingScope}:{project:CanonicalProject;readingScope:unknown})=><output data-testid="batch-preview">{JSON.stringify({skin:project?readWebPlayerAppearance(project)!.skin:null,readingScope})}</output>}));
const ui=()=>within(screen.getByRole("dialog")),press=(name:string)=>fireEvent.click(ui().getByRole("button",{name})),change=(name:string,value:string)=>fireEvent.change(ui().getByLabelText(name),{target:{value}}),preview=()=>JSON.parse(ui().getByTestId("batch-preview").textContent!);
function setup(){const project=readingLineBatchFixture(),scope=batchScope(project),applied=vi.fn(),close=vi.fn(),props={project,scope,initialTargets:[],reader:null,onApply:applied,onClose:close},view=render(<ReadingLineBatchDialog {...props}/>);return {project,scope,applied,close,props,view};}

it("repairs an unavailable recipe source, auditions the real line, and saves without applying the batch", () => {
  const base=readingLineBatchFixture(), appearance=readWebPlayerAppearance(base)!;
  const scope=batchScope(base);
  const source={id:"readingfx_repaired",name:"远岸现有节奏",kind:"text",value:{reveal:{effect:"fade",interval:57,duration:450}}} as const;
  const recipe:ReadingBatchRecipe={
    id:"rbr_needs_source",name:"缺少来源的方案",sources:{reveal:"readingfx_removed"},
    operations:{},textParameters:{reveal:["interval","arrivalOrigin"]},
  };
  const initial=writeReadingBatchRecipes(applyWebPlayerAppearance(base,{
    ...appearance,skin:{...appearance.skin!,readingEffectPresets:[source]},
  }),[recipe]);
  const written=vi.fn(), applied=vi.fn();
  function Harness(){
    const [project,setProject]=useState(initial);
    return <ReadingLineBatchDialog project={project} scope={scope} initialTargets={[scope]} reader={null}
      onApply={applied} onClose={vi.fn()} onRecipeProjectChange={next=>{written(next);setProject(structuredClone(next));}}/>;
  }
  const library=()=>within(screen.getByRole("dialog",{name:"正文批量方案"}));
  const edit=()=>within(screen.getByRole("dialog",{name:"编辑正文批量方案"}));
  const open=()=>fireEvent.click(library().getByRole("button",{name:"编辑所选方案"}));
  const clickEdit=(name:string)=>fireEvent.click(edit().getByRole("button",{name}));
  const value=()=>JSON.parse(edit().getByTestId("batch-preview").textContent!).skin.readingObjects.text.reveal;
  render(<Harness/>);
  press("正文批量方案 · 1");
  open();
  expect(edit().getByLabelText("逐字呈现的来源预设")).toHaveValue("readingfx_removed");
  fireEvent.change(edit().getByLabelText("逐字呈现的来源预设"),{target:{value:source.id}});
  expect(edit().getByLabelText("取用逐字节奏参数：逐字间隔")).toBeChecked();
  expect(edit().getByRole("button",{name:"更新原方案"})).toBeDisabled();
  clickEdit("移除不适用参数");
  clickEdit("生成静音试读");
  expect(value()).toMatchObject({effect:"rise",interval:57,duration:500});
  clickEdit("台词原设置");
  expect(value()).toMatchObject({effect:"rise",interval:95,duration:500});
  clickEdit("更新原方案");
  expect(library().getByText("57 ms",{exact:true})).toBeVisible();
  const repaired=written.mock.lastCall![0] as CanonicalProject;
  expect(readReadingBatchRecipes(repaired)).toEqual([{...recipe,sources:{reveal:source.id},textParameters:{reveal:["interval"]}}]);
  expect(readWebPlayerAppearance(repaired)).toEqual(readWebPlayerAppearance(initial));
  expect(repaired.scripts).toEqual(initial.scripts);
  expect(applied).not.toHaveBeenCalled();

  open();
  fireEvent.change(edit().getByLabelText("逐字呈现的取用方式"),{target:{value:"replace"}});
  clickEdit("取消修改");
  expect(written).toHaveBeenCalledTimes(1);
  open();
  fireEvent.change(edit().getByLabelText("方案名称"),{target:{value:"全组变体"}});
  fireEvent.change(edit().getByLabelText("逐字呈现的取用方式"),{target:{value:"replace"}});
  clickEdit("另存为新方案");
  const [original,copy]=readReadingBatchRecipes(written.mock.lastCall![0] as CanonicalProject);
  expect(original).toEqual(readReadingBatchRecipes(repaired)[0]);
  expect(copy).toMatchObject({name:"全组变体",operations:{reveal:"replace"},textParameters:{}});
  expect(copy!.id).not.toBe(original!.id);
  expect(library().getByLabelText("选择正文批量方案")).toHaveValue(copy!.id);
});

it("creates a device-aware recipe, previews each layer and honours a per-line phone parameter exception", () => {
  const base=readingLineBatchFixture(), appearance=readWebPlayerAppearance(base)!;
  const first=batchScope(base), second=batchScope(base,"letter_3");
  const shared={effect:"fade",interval:100,duration:410} as const;
  const desktop={effect:"rise",interval:25,duration:320} as const;
  const phone={effect:"typewriter",interval:155,duration:220} as const;
  const oldPhone={effect:"rise",interval:130,duration:620} as const;
  const presets=[
    {id:"readingfx_device_shared",name:"共用较慢",kind:"text",value:{reveal:shared}},
    {id:"readingfx_device_desktop",name:"桌面快读",kind:"text",value:{reveal:desktop}},
    {id:"readingfx_device_phone",name:"手机较慢",kind:"text",value:{reveal:phone}},
  ] as const;
  const skin=setReadingLineValue(appearance.skin!,first,{devices:{mobile:{"text:reveal":oldPhone}}});
  const initial=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,readingEffectPresets:presets}});
  const written=vi.fn(), applied=vi.fn();
  function Harness(){
    const [project,setProject]=useState(initial);
    return <ReadingLineBatchDialog project={project} scope={first} initialTargets={[first,second]} reader={null}
      onApply={applied} onClose={vi.fn()} onRecipeProjectChange={next=>{written(next);setProject(next);}}/>;
  }
  const library=()=>within(screen.getByRole("dialog",{name:"正文批量方案"}));
  const edit=()=>within(screen.getByRole("dialog",{name:"新建正文批量方案"}));
  const source=(id:string)=>fireEvent.change(edit().getByLabelText("逐字呈现的来源预设"),{target:{value:id}});
  const device=(name:RegExp)=>fireEvent.click(within(edit().getByRole("navigation",{name:"方案设备范围"})).getByRole("button",{name}));
  render(<Harness/>);
  press("正文批量方案");
  fireEvent.click(library().getByRole("button",{name:"新建方案"}));
  fireEvent.change(edit().getByLabelText("方案名称"),{target:{value:"双端阅读节奏"}});
  source(presets[0].id);
  device(/^桌面/);
  source(presets[1].id);
  device(/^手机/);
  source(presets[2].id);
  fireEvent.change(edit().getByLabelText("逐字呈现的取用方式"),{target:{value:"fields"}});
  expect(edit().getByLabelText("取用逐字节奏参数：逐字间隔")).toBeChecked();
  fireEvent.click(edit().getByRole("button",{name:"生成静音试读"}));
  const audition=JSON.parse(edit().getByTestId("batch-preview").textContent!).skin as WebPlayerSkin;
  expect(audition.readingObjects?.text?.reveal).toEqual(shared);
  expect(audition.readingDevices?.desktop?.["text:reveal"]).toEqual(desktop);
  expect(audition.readingDevices?.mobile?.["text:reveal"]).toEqual({...oldPhone,interval:155});
  fireEvent.click(edit().getByRole("button",{name:"保存新方案"}));
  const [recipe]=readReadingBatchRecipes(written.mock.lastCall![0] as CanonicalProject);
  expect(recipe).toMatchObject({
    sources:{reveal:presets[0].id},
    devices:{
      desktop:{sources:{reveal:presets[1].id},operations:{reveal:"replace"}},
      mobile:{sources:{reveal:presets[2].id},textParameters:{reveal:["interval"]}},
    },
  });
  expect(within(library().getByRole("region",{name:"手机"})).getByText("155 ms")).toBeVisible();
  fireEvent.click(library().getByRole("button",{name:"载入到本批"}));
  press("继续设置套用类别");
  expect(ui().getByLabelText(/套用桌面 · 出字与节奏/)).toBeChecked();
  expect(ui().getByLabelText(/套用手机 · 出字与节奏/)).toBeChecked();
  press("3 单句例外");
  change("例外台词",webReadingLineKey(second));
  press("逐项保留手机 · 出字与节奏");
  const exception=within(screen.getByRole("dialog",{name:"手机 · 逐字节奏保留参数"}));
  fireEvent.click(exception.getByLabelText("保留手机逐字节奏参数：逐字间隔"));
  fireEvent.click(exception.getByRole("button",{name:"保存本句例外"}));
  press("生成套用预览");
  press("采用到2句");
  const result=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result,first)?.value).toMatchObject({
    text:{reveal:shared},devices:{desktop:{"text:reveal":desktop},mobile:{"text:reveal":{...oldPhone,interval:155}}},
  });
  const kept=webReadingLinePerformance(result,second)?.value;
  expect(kept?.devices?.mobile?.["text:reveal"]).toMatchObject({...shared,interval:30});
  expect(kept?.devices?.desktop?.["text:reveal"]).toEqual(desktop);
});

it("saves and reloads the batch's exact text operations as project metadata while choosing new targets", () => {
  const base=readingLineBatchFixture(), appearance=readWebPlayerAppearance(base)!;
  const takeFrom=batchScope(base), first=batchScope(base,"letter_1"), nextTarget=batchScope(base,"letter_3");
  const motion={effect:"shake",amplitude:3,period:1400,stagger:40} as const;
  const presets=[
    {id:"readingfx_reveal_recipe",name:"回信出字",kind:"text",value:{reveal:{effect:"fade",interval:57,duration:350}}},
    {id:"readingfx_motion_recipe",name:"回信轻颤",kind:"text",value:{textMotion:motion}},
  ] as const;
  const original=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin!,readingEffectPresets:presets}});
  const wrote=vi.fn(), applied=vi.fn();
  function Harness(){
    const [project,setProject]=useState(original);
    const [round,setRound]=useState(1);
    return round === 0 ? <button type="button" onClick={()=>setRound(2)}>开始新一批</button>
      : <ReadingLineBatchDialog project={project} scope={takeFrom} initialTargets={round === 1 ? [first] : [nextTarget]}
        reader={null} onApply={applied} onClose={()=>setRound(0)}
        onRecipeProjectChange={next=>{wrote(next);setProject(structuredClone(next));}}/>;
  }
  render(<Harness/>);
  press("组合正文预设");
  const mixer=within(screen.getByRole("dialog",{name:"组合本批正文效果"}));
  fireEvent.change(mixer.getByLabelText("逐字出现与标点的来源"),{target:{value:presets[0].id}});
  fireEvent.change(mixer.getByLabelText("连续文字动效的来源"),{target:{value:presets[1].id}});
  fireEvent.click(mixer.getByRole("button",{name:"用作本批来源"}));
  press("继续设置套用类别");
  fireEvent.click(ui().getByLabelText("逐项取用逐字节奏参数"));
  press("生成套用预览");
  press("正文批量方案");
  const library=()=>within(screen.getByRole("dialog",{name:"正文批量方案"}));
  fireEvent.change(library().getByLabelText("方案名称"),{target:{value:"回信文字方案"}});
  fireEvent.click(library().getByRole("button",{name:"保存为新方案"}));
  expect(ui().getByRole("button",{name:"采用到1句"})).toBeEnabled();
  expect(applied).not.toHaveBeenCalled();
  const saved=wrote.mock.lastCall![0] as CanonicalProject;
  expect(saved.scripts).toEqual(original.scripts);
  expect(readWebPlayerAppearance(saved)).toEqual(readWebPlayerAppearance(original));
  const [recipe]=readReadingBatchRecipes(saved);
  expect(recipe).toMatchObject({
    name:"回信文字方案",sources:{reveal:presets[0].id,textMotion:presets[1].id},
    operations:{textMotion:"replace"},textParameters:{reveal:["interval"]},
  });
  expect(resolveReadingBatchRecipe([presets[1]],recipe!)).toMatchObject({
    skipped:["reveal"],operations:{"text:textMotion":"replace"},textParameters:{},text:{textMotion:motion},
  });
  press("取消批量套用");
  fireEvent.click(screen.getByRole("button",{name:"开始新一批"}));
  press("正文批量方案 · 1");
  expect(library().getByText("逐字间隔",{exact:true})).toBeVisible();
  fireEvent.click(library().getByRole("button",{name:"载入到本批"}));
  expect(ui().getByRole("checkbox",{name:/套用第3段/})).toBeChecked();
  expect(ui().getByRole("checkbox",{name:/套用第1段/})).not.toBeChecked();
  press("继续设置套用类别");
  expect(ui().getByLabelText("取用逐字节奏参数：逐字间隔")).toBeChecked();
  expect(ui().getByLabelText("取用逐字节奏参数：单字动效时长")).not.toBeChecked();
  press("生成套用预览");
  press("采用到1句");
  const result=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result,nextTarget)?.value.text).toEqual({
    reveal:{effect:"typewriter",interval:57,duration:220},textMotion:motion,
  });
  expect(webReadingLinePerformance(result,first)).toEqual(webReadingLinePerformance(appearance.skin,first));
});

it("combines independent text presets, preserves parameter exceptions and invalidates an old preview after a source edit", () => {
  const base=readingLineBatchFixture(), appearance=readWebPlayerAppearance(base)!;
  const first=batchScope(base,"letter_1"), second=batchScope(base,"letter_2"), unselected=batchScope(base,"letter_3");
  const reveal={effect:"rise",interval:73,duration:400} as const;
  const entrance={delay:50,duration:380,opacity:10,x:3,y:20,scale:100,rotate:0,blur:0,easing:"ease-out"} as const;
  const motion={effect:"shake",amplitude:4,period:1400,stagger:80} as const;
  const presets=[
    {id:"readingfx_fast",name:"短间隔",kind:"text",value:{reveal:{effect:"fade",interval:35,duration:550}}},
    {id:"readingfx_slow",name:"长间隔",kind:"text",value:{reveal:{effect:"fade",interval:55,duration:500}}},
    {id:"readingfx_entrance",name:"轻推入场",kind:"text",value:{textEntrance:entrance}},
    {id:"readingfx_shake",name:"石阶轻颤",kind:"text",value:{textMotion:motion}},
  ] as const;
  const mobile={...motion,effect:"glow",period:2100} as const;
  const firstValue={text:{reveal},devices:{mobile:{"text:textMotion":mobile}}};
  const secondValue={text:{reveal:{...reveal,interval:84}}};
  const skin=setReadingLineValue(setReadingLineValue(appearance.skin!,first,firstValue),second,secondValue);
  const project=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,readingEffectPresets:presets}});
  const applied=vi.fn();
  const mix=()=>within(screen.getByRole("dialog",{name:"组合本批正文效果"}));
  const pick=(label:string,value:string)=>fireEvent.change(mix().getByLabelText(`${label}的来源`),{target:{value}});
  const confirm=()=>fireEvent.click(mix().getByRole("button",{name:"用作本批来源"}));
  render(<ReadingLineBatchDialog project={project} scope={second} initialTargets={[first,second]}
    reader={null} onApply={applied} onClose={vi.fn()}/>);
  press("组合正文预设");
  pick("逐字出现与标点",presets[0].id);
  pick("正文整段入场",presets[2].id);
  pick("连续文字动效",presets[3].id);
  confirm();
  expect(ui().getByText("石阶轻颤",{selector:"strong"})).toBeVisible();
  press("继续设置套用类别");
  expect(ui().queryByLabelText("套用类别：姓名框反馈动作")).toBeNull();
  fireEvent.click(ui().getByLabelText("逐项取用逐字节奏参数"));
  expect(ui().getByLabelText("取用逐字节奏参数：逐字间隔")).toBeChecked();
  expect(ui().getByLabelText("取用逐字节奏参数：单字动效时长")).not.toBeChecked();
  press("3 单句例外");
  change("例外台词",webReadingLineKey(second));
  fireEvent.click(ui().getByLabelText("保留逐字节奏参数：逐字间隔"));
  press("生成套用预览");
  expect(ui().getByRole("button",{name:"采用到2句"})).toBeEnabled();
  press("2 设置套用类别");
  press("调整组合来源");
  pick("逐字出现与标点",presets[1].id);
  fireEvent.click(mix().getByRole("button",{name:"取消"}));
  expect(ui().getByRole("button",{name:"采用到2句"})).toBeEnabled();
  press("调整组合来源");
  pick("逐字出现与标点",presets[1].id);
  confirm();
  expect(ui().getByRole("button",{name:"采用到2句"})).toBeDisabled();
  expect(ui().getByLabelText("取用逐字节奏参数：单字动效时长")).not.toBeChecked();
  press("生成套用预览");
  press("正文参数对照");
  const comparison=within(screen.getByRole("dialog",{name:"正文参数对照"}));
  fireEvent.change(comparison.getByLabelText("对照正文参数组"),{target:{value:"textMotion"}});
  expect(comparison.getByRole("row",{name:/周期.*1400 ms/})).toBeVisible();
  fireEvent.click(comparison.getByRole("button",{name:"关闭"}));
  press("采用到2句");
  const result=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result,first)?.value).toEqual({
    ...firstValue,text:{reveal:{...reveal,interval:55},textEntrance:entrance,textMotion:motion},
  });
  expect(webReadingLinePerformance(result,second)?.value.text).toEqual({...secondValue.text,textEntrance:entrance,textMotion:motion});
  expect(webReadingLinePerformance(result,unselected)).toEqual(webReadingLinePerformance(skin,unselected));
  expect(result.readingEffectPresets).toEqual(presets);
});

it("restores the exact draft parameters after an author clears the batch choices", () => {
  const base=readingLineBatchFixture(),appearance=readWebPlayerAppearance(base)!;
  const source=batchScope(base),target=batchScope(base,"letter_1");
  const entrance={delay:50,duration:380,opacity:10,x:3,y:20,scale:100,rotate:0,blur:0,easing:"ease-out"} as const;
  const reveal={effect:"fade",interval:43,duration:450} as const;
  const skin=setReadingLineValue(appearance.skin!,source,{text:{reveal},devices:{mobile:{"text:textEntrance":entrance}}});
  const draft=setReadingLineValue(skin,source,{text:{reveal:{...reveal,interval:80}},devices:{mobile:{"text:textEntrance":{...entrance,duration:850}}}});
  const project=applyWebPlayerAppearance(base,{...appearance,skin});
  render(<ReadingLineBatchDialog project={project} scope={source} initialTargets={[target]} reader={null}
    draftReuse={{skin:draft,...readingDraftBatchSelection(skin,draft,source,"reader_a"),previewDevice:"mobile"}}
    onApply={vi.fn()} onClose={vi.fn()}/>);
  expect(ui().getByText(/其中 2 项只取用改过的参数/)).toBeVisible();
  press("继续设置套用类别");
  press("全部保留");
  expect(ui().getByLabelText("套用手机 · 正文整段入场")).not.toBeChecked();
  press("仅套用本次改动");
  expect(ui().getByLabelText("取用逐字节奏参数：逐字间隔")).toBeChecked();
  expect(ui().getByLabelText("取用逐字节奏参数：单字动效时长")).not.toBeChecked();
  expect(ui().getByText("逐项取用 · 播放时长")).toBeVisible();
  press("逐项取用手机 · 正文整段入场");
  const picker=within(screen.getByRole("dialog",{name:"手机 · 整段入场逐项取用"}));
  expect(picker.getByLabelText("取用手机整段入场参数：播放时长")).toBeChecked();
  expect(picker.getByLabelText("取用手机整段入场参数：等待时间")).not.toBeChecked();
});
it("chooses parameters from a saved device effect and applies a field exception without changing the other device", () => {
  const base=readingLineBatchFixture(),appearance=readWebPlayerAppearance(base)!;
  const target=batchScope(base,"letter_1");
  const mobile={effect:"wave",amplitude:3,period:2200,stagger:90,repeat:4} as const;
  const desktop={...mobile,period:2500} as const;
  const preset={id:"readingensemble_device_motion",name:"手机节奏",tracks:[],devices:{
    mobile:{"text:textMotion":{effect:"glow",amplitude:7,period:800,stagger:20,repeat:2}},
  }} as const;
  const skin=setReadingLineValue(appearance.skin!,target,{devices:{mobile:{"text:textMotion":mobile},desktop:{"text:textMotion":desktop}}});
  const project=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,readingEnsemblePresets:[preset]}});
  const applied=vi.fn();
  const modal=(name:string)=>within(screen.getByRole("dialog",{name}));
  render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[target]}
    reader={null} onApply={applied} onClose={vi.fn()}/>);
  change("批量演出来源",preset.id);
  press("继续设置套用类别");
  fireEvent.click(ui().getByText(/双端独立演出 · 已选/));
  press("逐项取用手机 · 连续文字动效");
  const take=modal("手机 · 连续动效逐项取用");
  fireEvent.click(take.getByLabelText("取用手机连续动效参数：播放次数"));
  fireEvent.click(take.getByRole("button",{name:"确认取用参数"}));
  expect(ui().getByLabelText("套用手机 · 连续文字动效")).toBeChecked();
  press("3 单句例外");
  press("逐项保留手机 · 连续文字动效");
  const keep=modal("手机 · 连续动效保留参数");
  fireEvent.click(keep.getByLabelText("保留手机连续动效参数：播放次数"));
  fireEvent.click(keep.getByRole("button",{name:"保存本句例外"}));
  press("生成套用预览");
  press("连续动效参数对照");
  const compare=modal("连续动效参数对照");
  expect(compare.getByRole("row",{name:"周期 2500 ms 2500 ms"})).toBeVisible();
  fireEvent.change(compare.getByLabelText("对照正文设备"),{target:{value:"mobile"}});
  expect(compare.getByRole("row",{name:"周期 2200 ms 800 ms"})).toBeVisible();
  expect(compare.getByRole("row",{name:"播放次数 4 次 4 次"})).toBeVisible();
  fireEvent.click(compare.getByRole("button",{name:"关闭"}));
  press("采用到1句");
  const result=applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result,target)?.value.devices).toEqual({
    mobile:{"text:textMotion":{...mobile,period:800}},desktop:{"text:textMotion":desktop},
  });
});
it("combines individual punctuation and motion timing with per-line exceptions and device comparison", () => {
  const base=readingLineBatchFixture(), appearance=readWebPlayerAppearance(base)!;
  const target=batchScope(base,"letter_1"), off=batchScope(base,"letter_3");
  const reveal={effect:"rise",interval:70,duration:410,rhythm:{comma:30,sentence:360,newline:470}} as const;
  const motion={effect:"wave",amplitude:3,period:2600,stagger:90,start:"after-glyph",delay:150,repeat:5} as const;
  const preset={id:"readingfx_timing_take",name:"长短停顿",kind:"text",value:{
    reveal:{effect:"fade",interval:45,duration:330,rhythm:{comma:120,sentence:250,newline:410}},
    textMotion:{effect:"glow",amplitude:7,period:800,stagger:20,start:"after-line",delay:90},
  }} as const;
  const skin=setReadingLineValue(setReadingLineValue(appearance.skin!,target,{text:{reveal,textMotion:motion},
    devices:{mobile:{"text:textMotion":{...motion,period:1300}}}}),off,{text:{reveal:{...reveal,effect:"instant"},textMotion:null}});
  const project=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,readingEffectPresets:[preset]}});
  const applied=vi.fn();
  render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[target,off]} reader={null}
    onApply={applied} onClose={vi.fn()}/>);
  change("批量演出来源",preset.id);
  press("继续设置套用类别");
  fireEvent.click(ui().getByLabelText("逐项取用逐字节奏参数"));
  press("只取标点与换行停顿");
  fireEvent.click(ui().getByLabelText("取用逐字节奏参数：换行停顿"));
  fireEvent.click(ui().getByLabelText("逐项取用连续动效参数"));
  fireEvent.click(ui().getByLabelText("取用连续动效参数：播放次数"));
  press("3 单句例外");
  expect(ui().queryByLabelText("本句例外：描边与阴影")).toBeNull();
  press("显示其余例外类别");
  expect(ui().getByLabelText("本句例外：描边与阴影")).toBeVisible();
  press("收起未选类别");
  fireEvent.click(ui().getByLabelText("保留逐字节奏参数：句末停顿"));
  press("生成套用预览");
  expect(ui().getByText(/逐字节奏跳过 1 句.*连续动效跳过 1 句/)).toBeVisible();
  press("正文参数对照");
  const comparison=within(screen.getByRole("dialog",{name:"正文参数对照"}));
  expect(comparison.getByRole("row",{name:"逗号停顿 30 ms 120 ms"})).toBeVisible();
  expect(comparison.getByRole("row",{name:"句末停顿 360 ms 360 ms"})).toBeVisible();
  fireEvent.change(comparison.getByLabelText("对照正文参数组"),{target:{value:"textMotion"}});
  expect(comparison.getByRole("row",{name:"周期 2600 ms 800 ms"})).toBeVisible();
  expect(comparison.getByRole("row",{name:"播放次数 5 次 持续循环"})).toBeVisible();
  fireEvent.change(comparison.getByLabelText("对照正文设备"),{target:{value:"mobile"}});
  expect(comparison.getByRole("row",{name:"周期 1300 ms 1300 ms"})).toBeVisible();
  fireEvent.click(comparison.getByRole("button",{name:"关闭"}));
  press("采用到1句");
  const result=applied.mock.lastCall![0] as WebPlayerSkin;
  const {repeat:_repeat,...remainingMotion}=motion;
  expect(webReadingLinePerformance(result,target)?.value).toEqual({
    text:{reveal:{...reveal,rhythm:{...reveal.rhythm,comma:120}},textMotion:{...remainingMotion,period:800}},
    devices:{mobile:{"text:textMotion":{...motion,period:1300}}},
  });
  expect(webReadingLinePerformance(result,off)).toEqual(webReadingLinePerformance(skin,off));
});
it("borrows chosen entrance values from a saved effect while respecting line exceptions and disabled entrances", () => {
  const base = readingLineBatchFixture(), appearance = readWebPlayerAppearance(base)!;
  const target = batchScope(base, "letter_1"), off = batchScope(base, "letter_3");
  const current = { delay: 100, duration: 320, opacity: 20, x: -15, y: 9, scale: 95, rotate: -2, blur: 4, easing: "ease-out" } as const;
  const preset = { id: "readingfx_entrance_saved", name: "长停后入场", kind: "text",
    value: { textEntrance: { ...current, delay: 640, duration: 720, y: 70 } } } as const;
  const skin = setReadingLineValue(appearance.skin!, target, { text: { textEntrance: current } });
  const project = applyWebPlayerAppearance(base, { ...appearance, skin: { ...skin, readingEffectPresets: [preset] } });
  const applied = vi.fn();
  render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[target, off]} reader={null}
    onApply={applied} onClose={vi.fn()}/>);
  change("批量演出来源", preset.id);
  press("继续设置套用类别");
  fireEvent.click(ui().getByLabelText("逐项取用整段入场参数"));
  expect(ui().getByLabelText("套用类别：正文整段入场")).toBeDisabled();
  press("3 单句例外");
  fireEvent.click(ui().getByLabelText("保留整段入场参数：等待时间"));
  press("生成套用预览");
  expect(ui().getByText(/逐项入场跳过 1 句未开启的台词/)).toBeVisible();
  const expected = { ...current, duration: 720 };
  expect(preview().skin.readingObjects.text.textEntrance).toEqual(expected);
  press("整段入场参数对照");
  const comparison = within(screen.getByRole("dialog", { name: "整段入场参数对照" }));
  expect(comparison.getByRole("row", { name: "播放时长 320 ms 720 ms" })).toBeVisible();
  fireEvent.click(comparison.getByRole("button", { name: "关闭" }));
  press("原设置");
  expect(preview().skin.readingObjects.text.textEntrance).toEqual(current);
  press("采用到1句");
  const result = applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result, target)?.value.text?.textEntrance).toEqual(expected);
  expect(webReadingLinePerformance(result, off)).toEqual(webReadingLinePerformance(skin, off));
  expect(result.readingEffectPresets).toEqual([preset]);
});
it("takes saved device appearance and timing on demand, clears source-specific picks, and preserves an individual field", () => {
  const base = readingLineBatchFixture(), appearance = readWebPlayerAppearance(base)!;
  const skin = appearance.skin!;
  const timing = { ...DEFAULT_WEB_READING_MOTION_TIMING, when: "text-ready" } as const;
  const preset = { id: "readingensemble_saved_devices", name: "双端试作", tracks: [], devices: {
    desktop: { "indicator:emphasis": null },
    mobile: { "dialogue:appearance": { background: "#225588", padding: 17 },
      "dialogue:timing": timing, layout: webReadingDeviceLayout(skin, "mobile") },
  } } as const;
  const project = applyWebPlayerAppearance(base, { ...appearance, skin: { ...skin, readingEnsemblePresets: [...skin.readingEnsemblePresets!, preset] } });
  const applied = vi.fn();
  render(<ReadingLineBatchDialog project={project} scope={batchScope(project)} initialTargets={[batchScope(project, "letter_1")]}
    reader={null} onApply={applied} onClose={vi.fn()} />);
  change("批量演出来源", preset.id);
  press("继续设置套用类别");
  expect(ui().getByText("双端独立演出 · 已选 0 / 4")).toBeInTheDocument();
  fireEvent.click(ui().getByText(/双端独立演出 · 已选/));
  press("全选手机项目");
  expect(ui().getByLabelText("套用桌面 · 提示反馈")).not.toBeChecked();
  press("1 选择来源与台词");
  change("批量演出来源", "current");
  change("批量演出来源", preset.id);
  press("2 设置套用类别");
  expect(ui().getByText("双端独立演出 · 已选 0 / 4")).toBeInTheDocument();
  fireEvent.click(ui().getByText(/双端独立演出 · 已选/));
  press("全选手机项目");
  press("3 单句例外");
  fireEvent.click(ui().getByLabelText("保留手机 · 对白窗体内边距"));
  press("生成套用预览");
  expect(ui().getByText(/实际修改1句/)).toBeVisible();
  press("采用到1句");
  const result = applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(result, batchScope(project, "letter_1"))?.value.devices).toEqual({
    mobile: { "dialogue:appearance": { background: "#225588" }, "dialogue:timing": timing },
  });
});
it("filters and selects target lines, previews mixed operations against original settings and adopts once",()=>{
 const {project,applied,close}=setup();change("批量演出来源","readingensemble_batch_text");change("查找套用目标","故事");fireEvent.click(ui().getByRole("checkbox",{name:/套用第2段/}));change("查找套用目标","");fireEvent.click(ui().getByRole("checkbox",{name:/套用第3段/}));press("继续设置套用类别");change("套用类别：姓名框反馈动作","clear");change("套用类别：连续文字动效","inherit");press("生成套用预览");expect(ui().getByText(/已选\d+句，实际修改\d+句/)).toHaveTextContent("实际修改2句");expect(preview().skin.readingObjects.text.reveal.interval).toBe(55);press("原设置");expect(preview().skin.readingObjects.text.reveal.interval).toBe(95);press("套用后");change("批量演出试读目标",webReadingLineKey(batchScope(project,"letter_3")));expect(preview().readingScope).toEqual(batchScope(project,"letter_3"));press("采用到2句");expect(applied).toHaveBeenCalledTimes(1);const skin=applied.mock.lastCall![0] as WebPlayerSkin;expect(webReadingLinePerformance(skin,batchScope(project,"letter_3"))!.value).toEqual({text:{reveal:{effect:"fade",interval:55,duration:350}},tracks:[{target:"name",phases:{emphasis:null}}]});expect(close).toHaveBeenCalledTimes(1);
},15000);
it("invalidates generated plans on source, target or category changes and cancellation never writes",()=>{
 const {applied}=setup();press("勾选全部匹配");press("继续设置套用类别");press("生成套用预览");expect(ui().getByRole("button",{name:/^采用到/})).toBeEnabled();change("套用类别：逐字出现与节奏","keep");expect(ui().getByRole("button",{name:/^采用到/})).toBeDisabled();press("生成套用预览");expect(ui().getByText(/已选\d+句，实际修改\d+句/)).toHaveTextContent("实际修改0句");press("1 选择来源与台词");change("批量演出来源","readingensemble_existing");press("2 设置套用类别");expect(ui().getByLabelText("套用类别：逐字出现与节奏").querySelector('option[value="replace"]')).toBeDisabled();press("取消批量套用");expect(applied).not.toHaveBeenCalled();
});
it("blocks adoption when the project changes and can preview an unselected target without selecting it",()=>{
 const {props,view,applied}=setup();const buttons=ui().getAllByRole("button",{name:"试读"});fireEvent.click(buttons[2]!);expect(preview().readingScope).toEqual(batchScope(props.project,"letter_3"));expect(ui().getByRole("checkbox",{name:/套用第3段/})).not.toBeChecked();press("勾选全部匹配");press("生成套用预览");view.rerender(<ReadingLineBatchDialog {...props} project={structuredClone(props.project)}/>);expect(ui().getByRole("alert")).toHaveTextContent("工程已改变");expect(ui().getByRole("button",{name:/^采用到/})).toBeDisabled();expect(applied).not.toHaveBeenCalled();
});
it("offers individual exceptions from the selected line and compares changed and preserved lines before adopting", () => {
  const { project, applied } = setup();
  change("批量演出来源", "readingensemble_batch_text");
  fireEvent.click(ui().getByRole("checkbox", { name: /套用第1段/ }));
  fireEvent.click(ui().getByRole("checkbox", { name: /套用第2段/ }));
  fireEvent.click(ui().getByRole("checkbox", { name: /套用第3段/ }));
  press("编辑第1段例外");
  fireEvent.click(ui().getByRole("checkbox", { name: "整句保留当前设置" }));
  change("例外台词", webReadingLineKey(batchScope(project)));
  change("本句例外：逐字出现与节奏", "inherit");
  press("生成套用预览");
  expect(ui().getByText(/实际修改2句，1句保持原样/)).toBeVisible();
  expect(preview().skin.readingObjects.text.reveal.interval).toBe(65);
  change("筛选试读结果", "unchanged");
  expect(ui().getByLabelText("批量演出试读目标")).toHaveValue(webReadingLineKey(batchScope(project, "letter_1")));
  const preserved = preview().skin.readingObjects.text.reveal.interval;
  press("原设置");
  expect(preview().skin.readingObjects.text.reveal.interval).toBe(preserved);
  press("套用后");
  change("筛选试读结果", "changed");
  change("批量演出试读目标", webReadingLineKey(batchScope(project, "letter_3")));
  expect(preview().skin.readingObjects.text.reveal.interval).toBe(55);
  press("采用到2句");
  const skin = applied.mock.lastCall![0] as WebPlayerSkin;
  expect(webReadingLinePerformance(skin, batchScope(project, "letter_1"))).toBeUndefined();
  expect(webReadingLinePerformance(skin, batchScope(project))?.value.text?.reveal).toBeUndefined();
});
