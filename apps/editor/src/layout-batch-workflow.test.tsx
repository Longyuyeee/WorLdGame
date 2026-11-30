import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,defaultWebPageLayout,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,loadProject,readWebPlayerAppearance,saveProject,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentTemplate} from '@world-studio/project-domain';
import {LayoutBatchDialog} from './LayoutBatchDialog';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
import {CustomPagesWorkspace} from './CustomPagesWorkspace';
import type {LayoutIssueNavigation} from './PlayerLayoutCanvas';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project,customPageId,locateLayoutComponent}:{project:CanonicalProject|null;customPageId?:string;locateLayoutComponent?:{id:string;issueNavigation?:LayoutIssueNavigation;hiddenAbove?:readonly string[]}})=><>
 <output data-testid='shared-batch-preview' data-isolated-layers={locateLayoutComponent?.hiddenAbove?.join(',')}>{JSON.stringify({layout:project&&readWebPlayerAppearance(project)?.skin?.layout,customPageId})}</output>
 {locateLayoutComponent?.id==='layout_1'&&locateLayoutComponent.issueNavigation&&<button type='button' onClick={event=>
  locateLayoutComponent.issueNavigation?.onOpen({kind:'component',id:'layout_2',stack:['layout_2','layout_3'],viewport:{width:960,height:620}},event.currentTarget)}>查看遮挡对象</button>}
</>}));
const component=(id:string,fontSize:number):WebLayoutComponent=>({id,name:id==='layout_1'?'手札标题':'日期说明',kind:'text',text:'下一站见',assetId:'',action:'preferences',fit:'contain',desktop:{anchor:'top-left',x:5,y:5,width:30,height:12},mobile:null,appearance:{normal:{fontSize,color:'#123456'}}});
const rows=[component('layout_1',20),component('layout_2',30)],page={...defaultWebPageLayout('title'),enabled:true,components:rows},base=createProjectTemplate('共同编辑测试','shared-batch'),custom={...createWebCustomPage('page_1','手札页'),layout:{...defaultWebPageLayout('menu'),enabled:true,components:rows}},appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),title:page,pages:[custom]}}},project=applyWebPlayerAppearance(base,appearance);
const input=(ui:ReturnType<typeof within>,name:string,value:string)=>fireEvent.change(ui.getByLabelText(name),{target:{value}}),click=(ui:ReturnType<typeof within>,name:string)=>fireEvent.click(ui.getByRole('button',{name}));
it('keeps independent candidates across layers and rebases the selection after adopting one blocking component',()=>{
 const buttons=[...rows,{...rows[1]!,id:'layout_3',name:'上层按钮'}].map(row=>({...row,kind:'button' as const}));
 const work=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin,layout:{...appearance.skin.layout,title:{...page,components:buttons}}}});
 render(<PlayerAppearanceSettings project={work} onChange={vi.fn()} onDirtyChange={()=>{}}/>);
 const layers=within(screen.getByRole('region',{name:'页面图层'}));
 click(layers,'多选图层');click(layers,'加入筛选结果');click(layers,'图层为选区取用预设');
 const batch=within(screen.getByRole('dialog',{name:'为所选组件取用预设'}));
 input(batch,'所选按钮预设','builtin_primary');
 click(batch,'预览组件：日期说明');fireEvent.click(batch.getByLabelText('保留组件原设置：日期说明'));
 click(batch,'预览组件：手札标题');click(batch,'查看遮挡对象');
 const related=()=>within(screen.getByRole('dialog',{name:'为「日期说明」取用预设'}));
 input(related(),'预设来源','component_group_template_2');
 fireEvent.click(related().getByLabelText('自由组合空字段恢复继承'));
 input(related(),'选择相叠对象','layout_3');
 const top=()=>within(screen.getByRole('dialog',{name:'为「上层按钮」取用预设'}));
 fireEvent.click(top().getByLabelText('组合取用动效'));
 fireEvent.click(top().getByLabelText('暂隐上层（仅预览）'));
 input(top(),'选择相叠对象','layout_2');
 expect(related().getByLabelText('预设来源')).toHaveValue('component_group_template_2');
 expect(related().getByLabelText('自由组合空字段恢复继承')).toBeChecked();
 click(related(),'采用并查看下一层');
 expect(top().getByLabelText('组合取用动效')).not.toBeChecked();
 expect(top().getByTestId('shared-batch-preview')).toHaveAttribute('data-isolated-layers','layout_2');
 click(top(),'返回原比较');
 expect(batch.getByLabelText('所选按钮预设')).toHaveValue('builtin_primary');
 const candidate=JSON.parse(batch.getByTestId('shared-batch-preview').textContent!).layout.title.components;
 expect(candidate.map((row:WebLayoutComponent)=>row.appearance?.normal?.radius)).toEqual([18,12,18]);
 click(batch,'预览组件：日期说明');
 expect(batch.getByLabelText('保留组件原设置：日期说明')).toBeChecked();
});
it('selects across filters, compares independent candidates, protects exceptions, uses local history and cancels without writing the parent',()=>{
 const apply=vi.fn(),close=vi.fn();render(<LayoutBatchDialog page={page} surface='title' project={project} reader={null} initialIds={['layout_1']} initialDevice='desktop' templates={[]} onApply={apply} onClose={close}/>);const ui=within(screen.getByRole('dialog',{name:'共同编辑页面组件'})),candidate=()=>JSON.parse(ui.getByTestId('shared-batch-preview').textContent!).layout.title;
 input(ui,'搜索共同编辑组件','日期');click(ui,'加入筛选结果');expect(ui.getByText('已选2个，筛选之外1个。隐藏组件也可从列表选择。')).toBeVisible();click(ui,'外观与状态');input(ui,'共同字号策略','offset');input(ui,'共同字号数值','2');expect(candidate().components.map((row:WebLayoutComponent)=>row.appearance?.normal?.fontSize)).toEqual([22,32]);expect(apply).not.toHaveBeenCalled();input(ui,'共同编辑比较画面','before');expect(candidate().components).toEqual(rows);input(ui,'共同编辑比较画面','after');fireEvent.click(ui.getByLabelText('保护共同字号'));expect(candidate().components).toEqual(rows);click(ui,'撤销本次参数');expect(candidate().components[0].appearance.normal.fontSize).toBe(22);click(ui,'重做本次参数');expect(candidate().components).toEqual(rows);click(ui,'撤销本次参数');input(ui,'共同字号数值','');expect(ui.getByRole('alert')).toHaveTextContent('整数');expect(ui.getByRole('button',{name:'采用共同修改到外观草稿'})).toBeDisabled();click(ui,'取消共同编辑');expect(close).toHaveBeenCalledOnce();expect(apply).not.toHaveBeenCalled();expect(readWebPlayerAppearance(project)).toEqual(appearance);
});
it('scopes template fields and shared state refinements while keeping incompatible selected objects and source template unchanged',()=>{
 const button={...rows[0]!,kind:'button' as const,appearance:{normal:{fontSize:20},hover:{fontSize:24,color:'#112233'}}},source={...page,components:[button,rows[1]!]};const template:WebLayoutComponentTemplate={id:'component_1',name:'暮色按钮',surface:'title',component:{...button,appearance:{normal:{fontSize:40,color:'#ffccaa'}}}},apply=vi.fn();render(<LayoutBatchDialog page={source} surface='title' project={project} reader={null} initialIds={rows.map(row=>row.id)} initialDevice='desktop' templates={[template]} onApply={apply} onClose={()=>{}}/>);const ui=within(screen.getByRole('dialog')),candidate=()=>JSON.parse(ui.getByTestId('shared-batch-preview').textContent!).layout.title;
 click(ui,'取用模板外观');input(ui,'共同外观来源模板','component_1');input(ui,'共同模板来源状态','normal');input(ui,'共同模板目标状态','hover');fireEvent.click(ui.getByLabelText('共同模板取用文字颜色'));expect(candidate().components[0].appearance.hover).toEqual({fontSize:40,color:'#112233'});expect(candidate().components[1]).toEqual(rows[1]);click(ui,'外观与状态');input(ui,'共同字号策略','offset');input(ui,'共同字号数值','2');expect(candidate().components[0].appearance.hover.fontSize).toBe(42);click(ui,'采用共同修改到外观草稿');expect(apply).toHaveBeenCalledOnce();expect(apply.mock.lastCall![0].components[0].appearance.normal).toEqual(button.appearance.normal);expect(template.component.appearance!.normal!.fontSize).toBe(40);
});
it('opens mixed layer selections, previews each object and adopts field and whole-object exceptions as one edit',()=>{
 const button:WebLayoutComponent={...rows[0]!,id:'layout_3',kind:'button',name:'查阅手札'};
 const partial={...rows[1]!,id:'layout_4',name:'手札题注'};
 const original=[...rows,button,partial];
 const work=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin,layout:{...appearance.skin.layout,title:{...page,components:original}}}});
 render(<PlayerAppearanceSettings project={work} onChange={vi.fn()} onDirtyChange={()=>{}}/>);
 const ui=within(screen.getByRole('region',{name:'页面图层'}));
 click(ui,'多选图层');
 click(ui,'加入筛选结果');
 click(ui,'图层为选区取用预设');
 const dialog=within(screen.getByRole('dialog',{name:'为所选组件取用预设'}));
 const preview=()=>JSON.parse(dialog.getByTestId('shared-batch-preview').textContent!).layout.title.components as WebLayoutComponent[];
 expect(dialog.queryByRole('option',{name:'柔光主按钮'})?.parentElement).toBe(dialog.getByLabelText('所选按钮预设'));
 input(dialog,'所选文字预设','builtin_chapter');
 input(dialog,'所选按钮预设','builtin_primary');
 click(dialog,'预览组件：日期说明');
 fireEvent.click(dialog.getByLabelText('保留组件原设置：日期说明'));
 click(dialog,'预览组件：手札题注');
 const detail=within(dialog.getByRole('region',{name:'手札题注的预设改动'}));
 expect(detail.getByText('30 px')).toBeVisible();
 expect(detail.getByText('28 px')).toBeVisible();
 fireEvent.click(detail.getByLabelText('取用手札题注的字号'));
 expect(detail.getByText('· 保留')).toBeVisible();
 click(dialog,'撤销本次参数');
 expect(preview()[3]?.appearance?.normal?.fontSize).toBe(28);
 click(dialog,'重做本次参数');
 expect(preview()[0]?.appearance?.normal?.fontSize).toBe(28);
 expect(preview()[1]).toEqual(rows[1]);
 expect(preview()[2]?.appearance?.normal?.radius).toBe(18);
 expect(preview()[3]?.appearance?.normal).toMatchObject({fontSize:30,color:'#e6cf9d'});
 input(dialog,'共同编辑比较画面','before');
 expect(preview()).toEqual(original);
 input(dialog,'共同编辑比较画面','after');
 click(dialog,'采用选区预设到外观草稿');
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.getByRole('button',{name:'图层为选区取用预设'})).toBeVisible();
 expect(screen.getByText(/已采用 3 个对象/u)).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 expect(screen.getByText(/已撤销 3 个对象/u)).toBeVisible();
});
it('adopts through the title editor as one parent history step, then applies, saves and reopens',()=>{
 let saved=project;function Host(){const [value,setValue]=useState(project);saved=value;return <PlayerAppearanceSettings project={value} onChange={setValue} onDirtyChange={()=>{}}/>;}render(<Host/>);fireEvent.click(screen.getByRole('button',{name:'共同编辑组件'}));const ui=within(screen.getByRole('dialog'));click(ui,'加入筛选结果');click(ui,'外观与状态');input(ui,'共同字号策略','offset');input(ui,'共同字号数值','3');click(ui,'采用共同修改到外观草稿');expect(screen.queryByRole('dialog')).toBeNull();expect(readWebPlayerAppearance(saved)!.skin!.layout!.title.components).toEqual(rows);
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));fireEvent.click(screen.getByRole('button',{name:'应用玩家外观'}));expect(readWebPlayerAppearance(saved)!.skin!.layout!.title.components).toEqual(rows);fireEvent.click(screen.getByRole('button',{name:'重做外观调整'}));fireEvent.click(screen.getByRole('button',{name:'应用玩家外观'}));const reopened=loadProject(saveProject(saved));expect(readWebPlayerAppearance(reopened)!.skin!.layout!.title.components.map(row=>row.appearance?.normal?.fontSize)).toEqual([23,33]);expect(reopened.scripts).toEqual(project.scripts);
});
it('enters from the custom page editor, previews the exact target page and forwards blocking until cancellation or adoption',()=>{
 const changed=vi.fn(),blocking=vi.fn();render(<CustomPagesWorkspace project={project} value={appearance} onChange={changed} onAdoptComposition={()=>{}} reader={null} onTransferBlockingChange={blocking} onEditEntry={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'共同编辑组件'}));expect(blocking).toHaveBeenLastCalledWith(true);const ui=within(screen.getByRole('dialog'));click(ui,'加入筛选结果');click(ui,'位置与尺寸');input(ui,'共同位置设备','mobile');input(ui,'共同宽度策略','set');input(ui,'共同宽度数值','42');const preview=JSON.parse(ui.getByTestId('shared-batch-preview').textContent!);expect(preview.customPageId).toBe('page_1');expect(preview.layout.pages[0].layout.components[0].mobile.width).toBe(42);expect(preview.layout.title).toEqual(page);expect(changed).not.toHaveBeenCalled();click(ui,'采用共同修改到外观草稿');expect(changed).toHaveBeenCalledOnce();expect(blocking).toHaveBeenLastCalledWith(false);const next=changed.mock.lastCall![0];expect(next.skin.layout.pages[0].layout.components.every((row:WebLayoutComponent)=>row.mobile?.width===42)).toBe(true);expect(next.skin.layout.title).toEqual(page);
});
