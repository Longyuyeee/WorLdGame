import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,readWebPlayerAppearance,type CanonicalProject,type WebLayoutComponentGroup,type WebLayoutViewportSize} from '@world-studio/project-domain';
import {LayoutGroupImportDialog} from './LayoutGroupBundleTools';
import {CustomPagesWorkspace} from './CustomPagesWorkspace';
import {layoutGroupBundleFixture} from './layout-group-bundle.fixture';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project,initialViewport}:{project:CanonicalProject|null;initialViewport?:WebLayoutViewportSize})=><output data-testid='group-package-preview' data-viewport={initialViewport&&`${initialViewport.width}x${initialViewport.height}`}>{JSON.stringify(project?readWebPlayerAppearance(project):null)}</output>}));
function correspond(ui:ReturnType<typeof within>){fireEvent.change(ui.getByLabelText('自由组合变量对应：已读手札'),{target:{value:'target_flag'}});fireEvent.change(ui.getByLabelText('自由组合变量对应：进度'),{target:{value:'target_score'}});fireEvent.change(ui.getByLabelText('导入自由组合去向：手札入口'),{target:{value:'page:page_1'}});}
it('updates a saved group from an imported visual candidate and commits only selected resources',async()=>{
 const f=await layoutGroupBundleFixture(),appearance=readWebPlayerAppearance(f.target)!;
 const original:WebLayoutComponentGroup={id:'component_group_existing',name:'手札旧版',surface:'title',components:f.page.components};
 const project=applyWebPlayerAppearance(f.target,{...appearance,skin:{...appearance.skin!,componentGroups:[original]}});
 const commit=vi.fn(async plan=>plan.previewProject),done=vi.fn();
 render(<LayoutGroupImportDialog bundle={f.bundle} project={project} reader={null} surface='title' onCommit={commit} onClose={vi.fn()} onDone={done}/>);
 const ui=within(screen.getByRole('dialog',{name:'导入自由组合包'}));
 fireEvent.change(ui.getByLabelText('自由组合包导入用途'),{target:{value:'update'}});
 expect(ui.getByLabelText('要更新的库内自由组合')).toHaveValue(original.id);
 expect(ui.queryByLabelText('自由组合变量对应：进度')).toBeNull();
 expect(ui.queryByLabelText('导入自由组合去向：手札入口')).toBeNull();
 const check=ui.getByRole('button',{name:'检查素材与变量并对照'});
 expect(check).toBeDisabled();
 fireEvent.change(ui.getByLabelText('自由组合变量对应：已读手札'),{target:{value:'target_flag'}});
 fireEvent.click(check);
 const compare=within(await screen.findByRole('dialog',{name:'自由组件组合版本对照'}));
 fireEvent.change(compare.getByLabelText('B 对应组件：旅途进度'),{target:{value:''}});
 fireEvent.click(compare.getByRole('button',{name:'返回素材与变量'}));
 expect(ui.getByLabelText('自由组合变量对应：已读手札')).toHaveValue('target_flag');
 fireEvent.click(check);
 const review=within(await screen.findByRole('dialog',{name:'自由组件组合版本对照'}));
 expect(review.getByLabelText('B 对应组件：旅途进度')).toHaveValue('');
 fireEvent.click(review.getByRole('button',{name:'对照并选择合入字段'}));
 const confirm=review.getByRole('button',{name:'更新库内组合 A'});
 expect(confirm).toBeDisabled();
 for(const name of ['合入 手札标题 的变量文字','合入 手札入口 的普通 · 图片']){
  const field=review.getByLabelText(name),details=field.closest('details')!;
  if(!details.open)fireEvent.click(details.querySelector('summary')!);
  fireEvent.click(field);
 }
 expect(commit).not.toHaveBeenCalled();
 fireEvent.click(confirm);
 await waitFor(()=>expect(done).toHaveBeenCalledOnce());
 const plan=commit.mock.calls[0]![0];
 expect(plan.purpose).toBe('update');
 expect(plan.inputs.map((row:{kind:string})=>row.kind)).toEqual(['cg']);
 expect(plan.appearance.skin.layout).toEqual(appearance.skin!.layout);
 expect(plan.appearance.skin.componentGroups).toHaveLength(1);
 expect(plan.group.id).toBe(original.id);
 expect(plan.group.components[0]).toMatchObject({text:'目标原文',textBinding:{variableId:'target_flag'}});
 expect(plan.group.components[0].appearance.normal.font).toBeUndefined();
 expect(plan.group.components[1].appearance.normal.imageAssetId).toBe(plan.inputs[0].assetId);
 expect(plan.group.components[1].action).toBe(original.components[1]!.action);
 expect(plan.group.components[1].navigation).toBe(original.components[1]!.navigation);
 expect(plan.group.components[2]).toEqual(original.components[2]);
});
it('compares both import candidates at the viewport used to open the dialog',async()=>{
 const f=await layoutGroupBundleFixture();
 render(<LayoutGroupImportDialog bundle={f.bundle} project={f.target} reader={null} surface='title' initialViewport={{width:913,height:578}} onCommit={vi.fn()} onClose={vi.fn()} onDone={vi.fn()}/>);
 const ui=within(screen.getByRole('dialog',{name:'导入自由组合包'}));
 correspond(ui);
 fireEvent.click(ui.getByRole('button',{name:'检查并预览自由组合'}));
 await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeEnabled());
 expect(ui.getByTestId('group-package-preview')).toHaveAttribute('data-viewport','913x578');
 fireEvent.change(ui.getByLabelText('自由组合包比较画面'),{target:{value:'before'}});
 expect(ui.getByTestId('group-package-preview')).toHaveAttribute('data-viewport','913x578');
});
it('connects the real custom-page workspace import capability and blocks transfers while its parent has unsaved changes',async()=>{
 const f=await layoutGroupBundleFixture(),props={project:f.target,value:readWebPlayerAppearance(f.target)! as Parameters<typeof CustomPagesWorkspace>[0]['value'],reader:null,onChange:vi.fn(),onAdoptComposition:vi.fn(),onImportComposition:vi.fn(async plan=>plan.previewProject),onTransferBlockingChange:vi.fn(),onEditEntry:vi.fn()};const view=render(<CustomPagesWorkspace {...props} importBlocked={false}/>);expect(screen.getByRole('button',{name:'导入自由组合包'})).toBeEnabled();expect(screen.getByRole('button',{name:'导入组件包'})).toBeEnabled();view.rerender(<CustomPagesWorkspace {...props} importBlocked/>);expect(screen.getByRole('button',{name:'导入自由组合包'})).toBeDisabled();
});
it('requires explicit references even for a matching page ID, previews and compares before a library-only commit, and invalidates edited candidates',async()=>{
 const f=await layoutGroupBundleFixture(),commit=vi.fn(async plan=>plan.previewProject),done=vi.fn();render(<LayoutGroupImportDialog bundle={f.bundle} project={f.target} reader={null} surface='title' onCommit={commit} onClose={vi.fn()} onDone={done}/>);const ui=within(screen.getByRole('dialog',{name:'导入自由组合包'}));expect(ui.getByLabelText('导入自由组合去向：手札入口')).toHaveValue('');expect(ui.getByRole('button',{name:'检查并预览自由组合'})).toBeDisabled();correspond(ui);fireEvent.click(ui.getByRole('button',{name:'检查并预览自由组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeEnabled());expect(commit).not.toHaveBeenCalled();const candidate=JSON.parse(ui.getByTestId('group-package-preview').textContent!);expect(candidate.skin.layout.title.components[0].textBinding.variableId).toBe('target_flag');fireEvent.change(ui.getByLabelText('自由组合包比较画面'),{target:{value:'before'}});expect(JSON.parse(ui.getByTestId('group-package-preview').textContent!).skin.layout.title.components[0].text).toBe('目标原文');fireEvent.click(ui.getByRole('button',{name:'2 采用方式'}));fireEvent.change(ui.getByLabelText('导入自由组合名称'),{target:{value:'目标旅途手札'}});expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeDisabled();fireEvent.click(ui.getByRole('button',{name:'检查并预览自由组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeEnabled());fireEvent.click(ui.getByRole('button',{name:'确认导入自由组合'}));await waitFor(()=>expect(done).toHaveBeenCalledTimes(1));const plan=commit.mock.calls[0]![0];expect(plan.purpose).toBe('library');expect(plan.group.name).toBe('目标旅途手札');expect(plan.appearance.skin.layout).toEqual(readWebPlayerAppearance(f.target)!.skin!.layout);
});
it('offers selected categories and member exceptions without reducing the saved group, then adopts one coherent candidate',async()=>{
 const f=await layoutGroupBundleFixture(),commit=vi.fn(async plan=>plan.previewProject);render(<LayoutGroupImportDialog bundle={f.bundle} project={f.target} reader={null} surface='title' onCommit={commit} onClose={vi.fn()} onDone={vi.fn()}/>);const ui=within(screen.getByRole('dialog',{name:'导入自由组合包'}));correspond(ui);fireEvent.click(ui.getByRole('button',{name:'2 采用方式'}));fireEvent.change(ui.getByLabelText('自由组合包导入用途'),{target:{value:'apply'}});fireEvent.change(ui.getByLabelText('导入自由组合采用方式'),{target:{value:'replace'}});fireEvent.click(ui.getByLabelText('导入组合取用：动效'));fireEvent.click(ui.getByLabelText('导入取用自由成员：旅途进度'));fireEvent.change(ui.getByLabelText('导入自由成员对应：手札标题'),{target:{value:'layout_target_1'}});fireEvent.change(ui.getByLabelText('导入自由成员对应：手札入口'),{target:{value:'layout_target_2'}});fireEvent.click(ui.getAllByText('本成员独立取用范围',{selector:'summary',exact:true})[0]!);
 const member=ui.getByLabelText('导入成员独立范围：手札标题');fireEvent.click(member);fireEvent.click(ui.getByLabelText('导入成员手札标题取用：动效'));fireEvent.click(ui.getByRole('button',{name:'检查并预览自由组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeEnabled());fireEvent.click(ui.getByRole('button',{name:'确认导入自由组合'}));await waitFor(()=>expect(commit).toHaveBeenCalledTimes(1));const plan=commit.mock.calls[0]![0],rows=plan.appearance.skin.layout.title.components;expect(plan.group.components).toHaveLength(3);expect(plan.placedIds).toHaveLength(2);expect(rows[0].text).toBe('目标原文');expect(rows[1].interaction).toBeUndefined();expect(rows[2]).toEqual(f.page.components[2]);
});
it('allows explicit per-variable and media fallback, keeps cancellation private and does not report a rejected commit as success',async()=>{
 const f=await layoutGroupBundleFixture(),bundle={...f.bundle,blobs:new Map()},commit=vi.fn(async()=>{throw Error('作品已变化，请重新检查。');}),done=vi.fn(),close=vi.fn();render(<LayoutGroupImportDialog bundle={bundle} project={f.target} reader={null} surface='title' onCommit={commit} onClose={close} onDone={done}/>);const ui=within(screen.getByRole('dialog',{name:'导入自由组合包'}));fireEvent.change(ui.getByLabelText('自由组合变量对应：已读手札'),{target:{value:'@fallback'}});fireEvent.change(ui.getByLabelText('自由组合变量对应：进度'),{target:{value:'target_score'}});fireEvent.change(ui.getByLabelText('导入自由组合去向：手札入口'),{target:{value:'none'}});for(const asset of f.bundle.assets)fireEvent.change(ui.getByLabelText('自由组合素材：'+asset.displayName),{target:{value:'fallback'}});fireEvent.click(ui.getByRole('button',{name:'检查并预览自由组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeEnabled());const candidate=JSON.parse(ui.getByTestId('group-package-preview').textContent!);expect(candidate.skin.layout.title.components[0].textBinding).toBeUndefined();expect(candidate.skin.layout.title.components[2].meter.variableId).toBe('target_score');fireEvent.click(ui.getByRole('button',{name:'确认导入自由组合'}));await waitFor(()=>expect(ui.getByText('作品已变化，请重新检查。')).toBeInTheDocument());expect(done).not.toHaveBeenCalled();expect(ui.getByRole('button',{name:'确认导入自由组合'})).toBeDisabled();fireEvent.click(ui.getByRole('button',{name:'取消自由组合导入'}));expect(close).toHaveBeenCalledTimes(1);expect(readWebPlayerAppearance(f.target)!.skin!.componentGroups).toBeUndefined();
});
