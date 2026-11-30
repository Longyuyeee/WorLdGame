import {useEffect,useState} from 'react';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,defaultWebPlayerLayout,isWebLayoutContainerPresets,loadProject,matchingWebLayoutViewportRule,readWebPlayerAppearance,saveProject,type CanonicalProject,type WebLayoutComponentGroup,type WebLayoutViewportRule,type WebPageLayout,type WebPlayerAppearance,type WebPlayerSkin} from '@world-studio/project-domain';
import {CustomPagesWorkspace} from './CustomPagesWorkspace';
import {exportPlayerSkinPreset,importPlayerSkinPreset} from './player-skin-preset';
import {LayoutContainerDialog} from './LayoutContainerDialog';
import {LayoutViewportRulesDialog} from './LayoutViewportRulesDialog';
import {LayoutComponentGroupEditor} from './LayoutComponentGroupEditor';
import {PlayerLayoutSettings} from './PlayerLayoutSettings';
import {containerFixture} from './layout-container.fixture';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project,layoutEditor}:{project:CanonicalProject|null;layoutEditor?:import('./PlayerLayoutCanvas').LayoutEditorBinding})=>{useEffect(()=>{layoutEditor?.onArea?.(containerFixture().areas[layoutEditor.device]);},[layoutEditor?.device]);return <output data-testid='container-preview'>{JSON.stringify(project&&readWebPlayerAppearance(project)?.skin)}</output>;}}));
const click=(ui:ReturnType<typeof within>,name:string)=>fireEvent.click(ui.getByRole('button',{name})),change=(ui:ReturnType<typeof within>,name:string,value:string)=>fireEvent.change(ui.getByLabelText(name),{target:{value}}),scope=()=>within(screen.getByRole('dialog',{name:'容器与自动布局'}));
it('prepares an excerpt from the matching broad rule while preserving previous priority and wider layout',()=>{
 const f=containerFixture(), target=f.rows.find(row=>row.kind==='text')!, adopt=vi.fn();
 const broad:WebLayoutViewportRule={
  id:'viewport_broad',name:'常用布局',range:{minWidth:320,maxWidth:900,minHeight:620,maxHeight:null},
  patch:{widthMode:'fill',maxHeight:150,textOverflow:'ellipsis',maxLines:3}
 };
 const earlier:WebLayoutViewportRule={
  ...broad,id:'viewport_small',name:'小屏布局',range:{...broad.range,maxWidth:360},patch:{maxHeight:100}
 };
 const page={...f.page,components:f.rows.map(row=>row.id===target.id?{...row,viewportRules:[earlier,broad]}:row)};
 render(<LayoutViewportRulesDialog initialPage={page} initialTarget={target.id} initialDevice='desktop' initialExcerpt
  project={f.project} surface='menu' customPageId='page_1' reader={null} onClose={vi.fn()} onApply={adopt}/>);
 const ui=within(screen.getByRole('dialog',{name:'按画幅覆盖'}));
 expect(ui.getByLabelText('最大画幅宽度')).toHaveValue(600);
 expect(ui.getByLabelText('文字溢出覆盖')).toHaveValue('expand');
 expect(adopt).not.toHaveBeenCalled();
 click(ui,'采用画幅规则到页面草稿');
 const rules:readonly WebLayoutViewportRule[]=adopt.mock.calls[0]![0].components.find((row:{id:string})=>row.id===target.id).viewportRules;
 expect(rules).toEqual([earlier,expect.objectContaining({
  range:{...broad.range,maxWidth:600},
  patch:{...broad.patch,textWrap:'wrap',textOverflow:'expand',maxLines:2}
 }),broad]);
 expect(matchingWebLayoutViewportRule(rules,{width:350,height:740})).toEqual(earlier);
 expect(matchingWebLayoutViewportRule(rules,{width:601,height:740})).toEqual(broad);
 expect(matchingWebLayoutViewportRule(rules,{width:390,height:600})).toBeUndefined();
});
it('compares and applies a same-kind preset directly from a layer in one dialog',async()=>{
 const f=containerFixture(), target=f.rows.find(row=>row.kind==='text')!, adopt=vi.fn(), save=vi.fn();
 const workspace=(selection:string)=><PlayerLayoutSettings value={{...defaultWebPlayerLayout(),menu:f.page}} surface="menu" customPage customPageId="page_1"
  project={f.project} selection={selection} setSelection={vi.fn()} device="desktop" setDevice={vi.fn()}
  templates={[]} onTemplatesChange={save} onChange={next=>adopt(next.menu)}/>;
 const view=render(workspace(target.id));
 const label=target.name??target.text;
 const entry=screen.getByRole('button',{name:`图层取用预设：${label}`});
 fireEvent.click(entry);
 const ui=within(screen.getByRole('dialog',{name:`为「${label}」取用预设`}));
 expect(screen.getAllByRole('dialog')).toHaveLength(1);
 expect(ui.queryByRole('option',{name:'柔光主按钮'})).toBeNull();
 click(ui,'取消本次局部取用');
 await waitFor(()=>expect(entry).toHaveFocus());
 expect(adopt).not.toHaveBeenCalled();
 fireEvent.click(entry);
 const candidate=within(screen.getByRole('dialog',{name:`为「${label}」取用预设`}));
 expect(candidate.queryByRole('button',{name:/沿用上次/})).toBeNull();
 fireEvent.click(candidate.getByRole('checkbox',{name:'组合取用动效'}));
 fireEvent.click(candidate.getByText('位置范围与整体偏移',{exact:true}));
 change(candidate,'自由组合横向偏移','3');
 const option=candidate.getByRole<HTMLOptionElement>('option',{name:'柔和便签'});
 change(candidate,'预设来源',option.value);
 expect(candidate.getByRole('checkbox',{name:'组合取用动效'})).not.toBeChecked();
 expect(candidate.getByLabelText('自由组合横向偏移')).toHaveValue(3);
 change(candidate,'自由组合比较画面','before');
 fireEvent.click(candidate.getByText('另存工程模板',{exact:true}));
 change(candidate,'模板保存内容','candidate');
 change(candidate,'组件模板名称','候选便签');
 click(candidate,'保存为工程模板');
 expect(save).toHaveBeenCalledWith([expect.objectContaining({name:'候选便签',component:expect.objectContaining({
  text:target.text, desktop:target.desktop, appearance:{normal:expect.objectContaining({background:'#272238'})},
 })})]);
 expect(adopt).not.toHaveBeenCalled();
 click(candidate,'采用局部取用到页面草稿');
 expect(adopt).toHaveBeenCalledOnce();
 const changed=adopt.mock.calls[0]![0] as WebPageLayout;
 expect(changed.components.find(row=>row.id===target.id)).toMatchObject({
  text:target.text, desktop:target.desktop, appearance:{normal:{background:'#272238'}},
 });
 expect(changed.containers).toEqual(f.page.containers);
 const second=f.rows[1]!;
 view.rerender(workspace(second.id));
 fireEvent.click(screen.getByRole('button',{name:`图层取用预设：${second.name}`}));
 const next=within(screen.getByRole('dialog',{name:`为「${second.name}」取用预设`}));
 click(next,'沿用上次 · 柔和便签');
 expect(next.getByLabelText('预设来源')).toHaveValue(next.getByRole<HTMLOptionElement>('option',{name:'柔和便签'}).value);
 expect(next.getByRole('checkbox',{name:'组合取用动效'})).not.toBeChecked();
 expect(next.getByLabelText('自由组合横向偏移')).toHaveValue(0);
 expect(adopt).toHaveBeenCalledOnce();
 click(next,'采用局部取用到页面草稿');
 expect(adopt).toHaveBeenCalledTimes(2);
 expect((adopt.mock.calls[1]![0] as WebPageLayout).components[1]).toMatchObject({
  text:second.text, desktop:second.desktop, appearance:{normal:{background:'#272238'}},
 });
});
it('opens the exact ancestor, retains the edited member on adoption and allows deliberate multi-selection',async()=>{
 const f=containerFixture(),outer={
  ...f.container,id:'container_outer',name:'外层手札',
  members:[{id:f.container.id,width:null,height:null,align:'inherit' as const}]
 };
 const adopted=vi.fn();
 function Host(){
  const [page,setPage]=useState<WebPageLayout>({...f.page,containers:[f.container,outer]});
  const [selection,setSelection]=useState(f.ids[1]!);
  const [batch,setBatch]=useState<readonly string[]|undefined>();
  return <PlayerLayoutSettings
   value={{...defaultWebPlayerLayout(),menu:page}} surface='menu' customPage customPageId='page_1'
   project={f.project} selection={selection} setSelection={setSelection} batchSelection={batch} onBatchSelection={setBatch}
   device='desktop' setDevice={vi.fn()} templates={[]} onTemplatesChange={vi.fn()}
   onChange={next=>{adopted(next.menu);setPage(next.menu!);}}
  />;
 }
 render(<Host/>);
 const breadcrumbs=within(screen.getByRole('navigation',{name:'当前组件所属容器'}));
 click(breadcrumbs,'外层手札');
 let ui=scope();
 expect(ui.getByLabelText('选择布局容器')).toHaveValue(outer.id);
 expect(ui.getByRole('button',{name:'自动排列'})).toHaveAttribute('aria-pressed','true');
 click(ui,'取消容器编辑');
 await waitFor(()=>expect(breadcrumbs.getByRole('button',{name:'外层手札'})).toHaveFocus());
 click(breadcrumbs,'资料区块');
 ui=scope();
 change(ui,'容器成员间距（px）','17');
 click(ui,'采用容器布局到页面草稿');
 expect(adopted).toHaveBeenCalledOnce();
 expect(screen.getByLabelText('组件名称')).toHaveValue('正文');
 expect(screen.queryByRole('region',{name:'多对象编辑'})).toBeNull();
 const tasks=within(screen.getByRole('navigation',{name:'组件属性任务'}));
 await waitFor(()=>expect(tasks.getByRole('button',{name:'位置与尺寸'})).toHaveFocus());

 click(breadcrumbs,'资料区块');
 ui=scope();
 change(ui,'容器成员间距（px）','18');
 click(ui,'采用并多选成员');
 expect(screen.getByRole('region',{name:'多对象编辑'})).toBeVisible();
 expect(screen.getByLabelText('多选对象：正文')).toBeChecked();
 fireEvent.click(screen.getByLabelText('多选对象：正文'));
 expect(screen.getByRole('region',{name:'多对象编辑'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'选择组件：正文'}));
 expect(screen.queryByRole('region',{name:'多对象编辑'})).toBeNull();
 expect(screen.getByLabelText('组件名称')).toHaveValue('正文');
 expect(adopted).toHaveBeenCalledTimes(2);
});
it('opens the selected container preset from its layer and adopts only the selected viewport fields',async()=>{
 const f=containerFixture(),apply=vi.fn();
 render(<PlayerLayoutSettings value={{...defaultWebPlayerLayout(),menu:f.page}} surface='menu' customPage customPageId='page_1'
   project={f.project} selection={f.ids[0]!} setSelection={vi.fn()} device='desktop' setDevice={vi.fn()} templates={[]} onTemplatesChange={vi.fn()} onChange={apply}/>);
 fireEvent.click(screen.getByText('容器图层 · 1'));
 const trigger=screen.getByRole('button',{name:'图层取用容器预设：资料区块'});
 fireEvent.click(trigger);
 const ui=scope();
 expect(ui.getByLabelText('选择布局容器')).toHaveValue(f.container.id);
 change(ui,'容器预设来源','grid');
 change(ui,'容器预设写入范围','new');
 fireEvent.click(ui.getByLabelText('四边内边距'));
 click(ui,'填入容器预设候选');
 expect(apply).not.toHaveBeenCalled();
 change(ui,'容器比较画面','before');
 expect(JSON.parse(ui.getByTestId('container-preview').textContent!).layout.pages[0].layout.containers[0]).toEqual(f.container);
 change(ui,'容器比较画面','after');
 click(ui,'采用容器布局到页面草稿');
 const changed=apply.mock.lastCall![0].menu;
 expect(changed.components).toEqual(f.rows);
 expect(changed.containers[0]).toMatchObject({...f.container,viewportRules:[{range:{maxWidth:600},patch:{direction:'grid',gap:10,columns:3}}]});
 expect(changed.containers[0].viewportRules[0].patch).not.toHaveProperty('paddingTop');
 await waitFor(()=>expect(trigger).toHaveFocus());
});
it('takes one candidate across selected containers with independent viewport mappings and a retained exception',async()=>{
 const f=containerFixture(),apply=vi.fn();
 const rule=(id:string,maxWidth:number)=>({id,name:id,range:{minWidth:null,maxWidth,minHeight:null,maxHeight:null},patch:{gap:21}});
 const first={...f.container,viewportRules:[rule('viewport_one',600)]};
 const second={...f.container,id:'container_second',name:'卡片区',members:[],viewportRules:[rule('viewport_two',540)]};
 const third={...f.container,id:'container_third',name:'操作区',members:[],viewportRules:[rule('viewport_three',520)]};
 const page={...f.page,containers:[first,second,third]};
 render(<PlayerLayoutSettings value={{...defaultWebPlayerLayout(),menu:page}} surface='menu' customPage customPageId='page_1'
   project={f.project} selection={f.ids[0]!} setSelection={vi.fn()} device='desktop' setDevice={vi.fn()} templates={[]} onTemplatesChange={vi.fn()} onChange={apply}/>);
 fireEvent.click(screen.getByText('容器图层 · 3'));
 fireEvent.click(screen.getByRole('button',{name:'多选容器'}));
 for(const row of page.containers)fireEvent.click(screen.getByLabelText('多选容器：'+row.name));
 const trigger=screen.getByRole('button',{name:'图层为容器选区取用预设'});
 fireEvent.click(trigger);
 const ui=scope();
 change(ui,'容器预设来源','grid');
 change(ui,'选区容器预设写入范围','viewport');
 for(const row of page.containers)change(ui,'容器预设目标画幅：'+row.name,row.viewportRules[0]!.id);
 fireEvent.click(ui.getByLabelText('保留容器原设置：操作区'));
 click(ui,'手机竖屏');
 expect(ui.getByLabelText('容器调整设备')).toHaveValue('desktop');
 click(ui,'填入2个容器的预设候选');
 click(ui,'撤销本次容器编辑');
 expect(ui.getByRole('button',{name:'采用容器布局到页面草稿'})).toBeDisabled();
 click(ui,'重做本次容器编辑');
 click(ui,'采用容器布局到页面草稿');
 const adopted=apply.mock.lastCall![0].menu.containers;
 expect(adopted[0]).toMatchObject({...first,viewportRules:[{...first.viewportRules[0],patch:{direction:'grid',gap:10}}]});
 expect(adopted[1]).toMatchObject({...second,viewportRules:[{...second.viewportRules[0],patch:{direction:'grid',gap:10}}]});
 expect(adopted[2]).toEqual(third);
 await waitFor(()=>expect(trigger).toHaveFocus());
});
it('edits padding and a matched breakpoint in one container draft, with separate undo and preview device', async () => {
 const f=containerFixture(), apply=vi.fn();
 render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null}
  initialIds={f.ids} initialDevice='desktop' initialContainerId={f.container.id} onApply={apply} onClose={vi.fn()}/>);
 const ui=scope();
 click(ui,'容器区域');
 change(ui,'容器四边统一内边距（px）','20');
 expect(ui.getByLabelText('容器左内边距（px）')).toHaveValue(20);
 click(ui,'手机竖屏');
 expect(ui.getByLabelText('容器调整设备')).toHaveValue('desktop');
 const entry=ui.getByRole('button',{name:'编辑此容器的断点'});
 fireEvent.click(entry);
 const rule=within(screen.getByRole('dialog',{name:'按画幅覆盖'}));
 expect(rule.queryByLabelText('画幅覆盖对象')).toBeNull();
 click(rule,'新建画幅规则');
 change(rule,'画幅规则名称','手机窄排');
 change(rule,'最大画幅宽度','600');
 change(rule,'排列方向覆盖','column');
 click(rule,'采用画幅规则到容器草稿');
 await waitFor(()=>expect(entry).toHaveFocus());
 expect(ui.getByText('按画幅覆盖 · 手机窄排')).toBeVisible();
 expect(apply).not.toHaveBeenCalled();
 click(ui,'撤销本次容器编辑');
 expect(ui.queryByText('按画幅覆盖 · 手机窄排')).toBeNull();
 expect(ui.getByLabelText('容器上内边距（px）')).toHaveValue(20);
 click(ui,'重做本次容器编辑');
 click(ui,'采用容器布局到页面草稿');
 expect(apply.mock.calls[0]![0].containers[0]).toMatchObject({
  desktop:{paddingTop:20,paddingRight:20,paddingBottom:20,paddingLeft:20},
  mobile: f.container.mobile,
  viewportRules:[{name:'手机窄排',range:{maxWidth:600},patch:{direction:'column'}}],
 });
});
it('continues to another container with the same source and fields while keeping viewport rules local',async()=>{
 const f=containerFixture(),apply=vi.fn();
 const other={...f.container,id:'container_other',name:'卡片区',members:[]};
 const page={...f.page,containers:[f.container,other]};
 render(<PlayerLayoutSettings value={{...defaultWebPlayerLayout(),menu:page}} surface='menu' customPage customPageId='page_1'
   project={f.project} selection={f.ids[0]!} setSelection={vi.fn()} device='desktop' setDevice={vi.fn()} templates={[]} onTemplatesChange={vi.fn()} onChange={apply}/>);
 fireEvent.click(screen.getByText('容器图层 · 2'));
 fireEvent.click(screen.getByRole('button',{name:'图层取用容器预设：资料区块'}));
 const ui=scope();
 change(ui,'容器预设来源','grid');change(ui,'容器预设写入范围','new');
 fireEvent.click(ui.getByLabelText('四边内边距'));
 click(ui,'填入候选并继续下一项');
 expect(ui.getByLabelText('选择布局容器')).toHaveValue(other.id);
 expect(ui.getByLabelText('容器预设来源')).toHaveValue('grid');
 expect(ui.getByLabelText('容器预设来源')).toHaveFocus();
 expect(ui.getByLabelText('四边内边距')).not.toBeChecked();
 expect(ui.getByLabelText('容器预设写入范围')).toHaveValue('');
 expect(apply).not.toHaveBeenCalled();
 click(ui,'采用容器布局到页面草稿');
 const changed=apply.mock.lastCall![0].menu;
 expect(changed.containers[0].viewportRules[0].patch).toMatchObject({direction:'grid',gap:10});
 expect(changed.containers[0].viewportRules[0].patch).not.toHaveProperty('paddingTop');
 expect(changed.containers[1]).toEqual(other);
 expect(changed.components).toEqual(f.rows);
 await waitFor(()=>expect(screen.getByRole('button',{name:'图层取用容器预设：卡片区'})).toHaveFocus());
});
it('saves named container presets transactionally, takes them on another container, and round-trips the project and skin',()=>{
 const f=containerFixture(),target={...f.container,id:'container_target',name:'目标容器',members:[],desktop:{...f.container.desktop,gap:5}};
 const sourcePage={...f.custom,layout:{...f.page,containers:[f.container,target]}};
 const appearance={...f.appearance,skin:{...f.appearance.skin,layout:{...f.appearance.skin.layout,pages:[sourcePage,f.other]}}};
 let saved:WebPlayerAppearance&{skin:WebPlayerSkin}=appearance;
 function Host(){
  const [value,setValue]=useState(saved);saved=value;
  return <CustomPagesWorkspace project={f.project} value={value} onChange={setValue} onAdoptComposition={vi.fn()} onTransferBlockingChange={vi.fn()} reader={null} onEditEntry={vi.fn()}/>;
 }
 render(<Host/>);
 fireEvent.click(screen.getByText('容器图层 · 2'));
 const saveNamed=()=>{
  fireEvent.click(screen.getByRole('button',{name:'图层取用容器预设：资料区块'}));
  const ui=scope();
  fireEvent.click(ui.getByText('保存与管理工程预设 · 0/24'));
  change(ui,'容器预设名称','我的留白');
  click(ui,'将当前容器另存为预设');
  return ui;
 };
 click(saveNamed(),'取消容器编辑');
 expect(saved.skin.containerPresets).toBeUndefined();
 const ui=saveNamed();
 click(ui,'撤销本次容器编辑');
 expect(ui.queryByRole('button',{name:'保存容器预设到外观草稿'})).toBeNull();
 click(ui,'重做本次容器编辑');
 click(ui,'保存容器预设到外观草稿');
 const library=saved.skin.containerPresets!;
 expect(library[0]).toMatchObject({name:'我的留白',settings:{gap:8,paddingTop:10}});
 expect(library[0]!.settings).not.toHaveProperty('box');
 expect(saved.skin.layout!.pages![0]).toEqual(sourcePage);
 fireEvent.click(screen.getByRole('button',{name:'图层取用容器预设：目标容器'}));
 const take=scope();
 change(take,'容器预设来源',library[0]!.id);
 click(take,'填入容器预设候选');
 click(take,'采用容器布局到页面草稿');
 expect(saved.skin.layout!.pages![0]!.layout.containers![1]!.desktop.gap).toBe(8);
 expect(saved.skin.layout!.pages![0]!.layout.containers![0]).toEqual(f.container);
 const project=loadProject(saveProject(applyWebPlayerAppearance(f.project,saved)));
 expect(readWebPlayerAppearance(project)!.skin!.containerPresets).toEqual(library);
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(project,saved,'试作'),f.project,f.appearance).appearance.skin!.containerPresets).toEqual(library);
 expect(isWebLayoutContainerPresets([{...library[0],settings:{...library[0]!.settings,box:target.desktop.box}}])).toBe(false);
});
it('edits axis scrolling and text summaries across devices, reviews invalid lines, restores inheritance and adopts with history',()=>{
 const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={vi.fn()}/>);const ui=scope();
 click(ui,'容器区域');click(ui,'纵向阅读区');expect(ui.getByLabelText('容器内容溢出')).toBeDisabled();expect(ui.getByLabelText('容器横向溢出')).toHaveValue('clip');
 change(ui,'容器调整设备','mobile');click(ui,'横向卡片条');change(ui,'容器横向溢出','clip');click(ui,'撤销本次容器编辑');expect(ui.getByLabelText('容器横向溢出')).toHaveValue('scroll');click(ui,'手机恢复跟随桌面');expect(ui.getByLabelText('容器纵向溢出')).toHaveValue('scroll');
 click(ui,'所属与成员');fireEvent.click(ui.getAllByText('成员尺寸与内部对齐')[0]!);const sizes=within(ui.getByRole('group',{name:'成员「标题」宽高与尺寸限制'}));fireEvent.click(sizes.getByText(/文字换行与溢出/));click(sizes,'两行摘要');change(ui,'成员「标题」最多显示行数','21');expect(ui.getByRole('button',{name:'采用容器布局到页面草稿'})).toBeDisabled();change(ui,'成员「标题」文字溢出','clip');expect(ui.getByLabelText('成员「标题」最多显示行数')).toBeEnabled();expect(ui.getByText('最多显示行数需要1—20的整数；修正后即可采用。')).toBeVisible();change(ui,'成员「标题」最多显示行数','3');change(ui,'成员「标题」文字溢出','ellipsis');change(ui,'成员「标题」文字换行','nowrap');expect(ui.getByLabelText('成员「标题」最多显示行数')).toBeDisabled();change(ui,'成员「标题」文字换行','wrap');
 click(ui,'采用容器布局到页面草稿');const next=apply.mock.calls[0]![0];expect(next.containers[0].desktop.overflowAxes).toEqual({x:'clip',y:'scroll'});expect(next.containers[0].mobile).toBeNull();expect(next.components[0].sizing.mobile.textFlow).toEqual({wrap:'wrap',overflow:'ellipsis',maxLines:3});expect(next.components[0].sizing.desktop).not.toHaveProperty('textFlow');expect(f.rows[0]).not.toHaveProperty('sizing');
});
it('creates a persistent container, edits padding and responsive grid rules, compares and adopts once without rewriting components',()=>{const f=containerFixture(),{containers:_containers,...page}=f.page,apply=vi.fn();render(<LayoutContainerDialog {...f} page={page} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={vi.fn()}/>);const ui=scope();click(ui,'将选中成员建为容器');change(ui,'布局容器名称','我的卡片区');change(ui,'容器排列方式','grid');change(ui,'容器最多列数','3');click(ui,'容器区域');change(ui,'容器上内边距（px）','24');change(ui,'容器比较画面','before');expect(JSON.parse(ui.getByTestId('container-preview').textContent!).layout.pages[0].layout.containers).toBeUndefined();change(ui,'容器比较画面','after');change(ui,'容器调整设备','mobile');click(ui,'自动排列');change(ui,'容器排列方式','column');click(ui,'采用容器布局到页面草稿');expect(apply).toHaveBeenCalledOnce();const next=apply.mock.calls[0]![0];expect(next.components).toEqual(f.rows);expect(next.containers[0]).toMatchObject({name:'我的卡片区',desktop:{direction:'grid',paddingTop:24},mobile:{direction:'column',paddingTop:24}});});
it('keeps invalid input reviewable, blocks adoption, and cancels or undoes container creation and removal',()=>{const f=containerFixture(),apply=vi.fn(),close=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={close}/>);const ui=scope();click(ui,'容器区域');change(ui,'容器上内边距（px）','-1');expect(ui.getByRole('button',{name:'采用容器布局到页面草稿'})).toBeDisabled();expect(ui.getByRole('alert')).toHaveTextContent('参数无效');click(ui,'撤销本次容器编辑');expect(ui.getByLabelText('容器上内边距（px）')).toHaveValue(10);click(ui,'移除容器，恢复成员自由布局');expect(ui.getByLabelText('选择布局容器')).toHaveValue('');click(ui,'撤销本次容器编辑');expect(ui.getByLabelText('选择布局容器')).toHaveValue(f.container.id);click(ui,'取消容器编辑');expect(close).toHaveBeenCalledOnce();expect(apply).not.toHaveBeenCalled();expect(f.page.containers).toHaveLength(1);});
it('restores inherited phone rules and protects membership and source fallback geometry',()=>{const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='mobile' onApply={apply} onClose={vi.fn()}/>);const ui=scope();click(ui,'自动排列');change(ui,'容器成员间距（px）','20');expect(ui.getByRole('button',{name:'手机恢复跟随桌面'})).toBeEnabled();click(ui,'手机恢复跟随桌面');expect(ui.getByLabelText('容器成员间距（px）')).toHaveValue(8);click(ui,'所属与成员');fireEvent.click(ui.getByLabelText('容器成员：正文'));click(ui,'采用容器布局到页面草稿');const next=apply.mock.calls[0]![0];expect(next.containers[0].mobile).toBeNull();expect(next.containers[0].members.map((m:{id:string})=>m.id)).toEqual([f.ids[0],f.ids[2]]);expect(next.components).toEqual(f.rows);});
it('persists adopted container rules in an independently saved group, with the original page kept',()=>{const f=containerFixture(),group:WebLayoutComponentGroup={id:'component_group_1',name:'库内区块',surface:'menu',components:f.rows},save=vi.fn();render(<LayoutComponentGroupEditor group={group} library={[group]} project={f.project} reader={null} originPage={f.page} originSurface='menu' customPageId='page_1' onSave={save} onClose={vi.fn()}/>);fireEvent.click(screen.getByRole('button',{name:'容器与自动布局 · 0'}));const ui=scope();click(ui,'加入所有未归属组件');click(ui,'将选中成员建为容器');change(ui,'容器成员间距（px）','18');click(ui,'采用容器布局到页面草稿');fireEvent.click(screen.getByRole('button',{name:'保存成员修改到自由组合'}));expect(save).toHaveBeenCalledOnce();expect(save.mock.calls[0]![0].containers[0].desktop.gap).toBe(18);expect(save.mock.calls[0]![0].components).toEqual(f.rows);expect(group).not.toHaveProperty('containers');});

it('edits and restores phone-only member size overrides independently of desktop and authored component boxes',()=>{const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='mobile' onApply={apply} onClose={vi.fn()}/>);const ui=scope();fireEvent.click(ui.getAllByText('成员尺寸与内部对齐')[0]!);change(ui,'容器成员高度：标题','84');let skin=JSON.parse(ui.getByTestId('container-preview').textContent!),member=skin.layout.pages[0].layout.containers[0].members[0];expect(member.height).toBe(40);expect(member.mobile.height).toBe(84);click(ui,'手机成员尺寸恢复跟随：标题');skin=JSON.parse(ui.getByTestId('container-preview').textContent!);expect(skin.layout.pages[0].layout.containers[0].members[0]).not.toHaveProperty('mobile');change(ui,'容器成员高度：标题','88');click(ui,'采用容器布局到页面草稿');expect(apply.mock.calls[0]![0].containers[0].members[0]).toMatchObject({height:40,mobile:{height:88}});expect(apply.mock.calls[0]![0].components).toEqual(f.rows);});

it('wraps a container, navigates hierarchy and guards parent-controlled geometry, then adopts all descendant leaves once',()=>{
 const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={vi.fn()}/>);const ui=scope();
 click(ui,'包进新的外层容器');expect(ui.getByLabelText('容器所属位置')).toHaveValue('');click(ui,'编辑子容器：资料区块');click(ui,'容器区域');expect(ui.getByLabelText('容器区域x')).toBeDisabled();expect(ui.getByLabelText('在舞台编辑容器区域')).toBeDisabled();
 click(ui,'所属与成员');expect(ui.getByLabelText('容器所属位置')).toHaveValue('container_2');expect(within(ui.getByLabelText('容器所属路径')).getByRole('button',{name:'资料区块 · 外层'})).toBeVisible();
 click(ui,'编辑父容器');click(ui,'新建子容器');change(ui,'布局容器名称','底栏');fireEvent.click(ui.getByRole('button',{name:'移入当前容器：正文'}));
 click(ui,'编辑父容器');click(ui,'采用容器布局到页面草稿');expect(apply).toHaveBeenCalledOnce();expect(apply.mock.calls[0]![0].containers).toHaveLength(3);expect(new Set(apply.mock.calls[0]![1])).toEqual(new Set(f.ids));expect(apply.mock.calls[0]![0].components).toEqual(f.rows);
});
it('creates a frame on an empty page and cancels independently of the source',()=>{
 const f=containerFixture(),page={...f.page,components:[],containers:[]},apply=vi.fn(),close=vi.fn();render(<LayoutContainerDialog {...f} page={page} surface='menu' customPageId='page_1' reader={null} initialIds={[]} initialDevice='desktop' onApply={apply} onClose={close}/>);const ui=scope();click(ui,'新建空容器');expect(ui.getByLabelText('选择布局容器')).toHaveValue('container_1');click(ui,'撤销本次容器编辑');expect(ui.getByLabelText('选择布局容器')).toHaveValue('');click(ui,'重做本次容器编辑');expect(ui.getByLabelText('选择布局容器')).toHaveValue('container_1');click(ui,'取消容器编辑');expect(close).toHaveBeenCalledOnce();expect(page.containers).toEqual([]);expect(apply).not.toHaveBeenCalled();
});

it('enables measured member height and independent phone limits, preserves the fixed backup and blocks invalid constraints',()=>{
 const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={vi.fn()}/>);const ui=scope();
 fireEvent.click(ui.getAllByText('成员尺寸与内部对齐')[0]!);change(ui,'成员「标题」高度计算','content');expect(ui.getByLabelText('容器成员高度：标题')).toBeDisabled();
 const sizes=within(ui.getByRole('group',{name:'成员「标题」宽高与尺寸限制'}));fireEvent.click(sizes.getByText('尺寸上下限'));change(ui,'成员「标题」最大宽度','300');change(ui,'容器调整设备','mobile');change(ui,'成员「标题」最大高度','140');
 let skin=JSON.parse(ui.getByTestId('container-preview').textContent!);expect(skin.layout.pages[0].layout.components[0].sizing).toMatchObject({desktop:{heightMode:'content',maxWidth:300,maxHeight:null},mobile:{heightMode:'content',maxWidth:300,maxHeight:140}});
 change(ui,'成员「标题」最小高度','180');expect(ui.getByRole('button',{name:'采用容器布局到页面草稿'})).toBeDisabled();change(ui,'成员「标题」最小高度','80');click(ui,'采用容器布局到页面草稿');expect(apply).toHaveBeenCalledOnce();expect(apply.mock.calls[0]![0].containers[0].members[0].height).toBe(40);expect(apply.mock.calls[0]![0].components[0].sizing.mobile.minHeight).toBe(80);
});
it('edits content/fill widths and row proportions independently on mobile, with fixed slots retained and container width history',()=>{
 const f=containerFixture(),apply=vi.fn();render(<LayoutContainerDialog {...f} surface='menu' customPageId='page_1' reader={null} initialIds={f.ids} initialDevice='desktop' onApply={apply} onClose={vi.fn()}/>);const ui=scope();fireEvent.click(ui.getAllByText('成员尺寸与内部对齐')[0]!);change(ui,'成员「标题」宽度计算','content');expect(ui.getByLabelText('容器成员宽度：标题')).toBeDisabled();
 change(ui,'成员「标题」宽度计算','fill');change(ui,'成员「标题」撑满比例','2');change(ui,'容器调整设备','mobile');change(ui,'成员「标题」宽度计算','content');click(ui,'成员「标题」手机尺寸规则恢复跟随');expect(ui.getByLabelText('成员「标题」宽度计算')).toHaveValue('fill');
 click(ui,'自动排列');change(ui,'容器宽度计算','content');click(ui,'容器区域');expect(ui.getByLabelText('容器区域width')).toBeDisabled();click(ui,'撤销本次容器编辑');click(ui,'重做本次容器编辑');click(ui,'采用容器布局到页面草稿');const page=apply.mock.calls[0]![0];expect(page.components[0].sizing).toMatchObject({desktop:{widthMode:'fill',grow:2},mobile:null});expect(page.components[0].desktop).toEqual(f.rows[0]!.desktop);expect(page.containers[0].mobile.widthMode).toBe('content');expect(page.containers[0].members[0].width).toBeNull();
});
