import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,readWebPlayerAppearance,type CanonicalProject} from '@world-studio/project-domain';
import {NativeGroupBundleTools,NativeGroupImportDialog,type NativeGroupTakeRange} from './NativeGroupBundleTools';
import {exportNativeGroupBundle} from './native-group-bundle';
import {nativeGroupBundleFixture} from './native-group-bundle.fixture';
import {groupObjects,groupScreens,targetGroupIds} from './native-object-groups.fixture';
import {saveNativeGroupTakeProfile} from './native-group-take-profiles';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project}:{project:CanonicalProject|null})=><output data-testid='bundle-preview'>{JSON.stringify(project?readWebPlayerAppearance(project):null)}</output>}));
it('merges only selected fields and their resources into an existing recipe after portable A/B review',async()=>{
 const f=await nativeGroupBundleFixture(),appearance=readWebPlayerAppearance(f.target)!;
 const original={...f.group,id:'old_group',name:'旧版配方',members:[
  {...f.group.members[0]!,common:{normal:{radius:6,background:'#334455'}},layout:{rowGap:11},recipe:{fields:['layout.rowGap','common.normal.radius','common.normal.background']}},
  {...f.group.members[1]!,content:{mode:'custom' as const,text:'原版标题'},recipe:{fields:['content.base.mode','content.base.text']}},
 ]};
 delete original.members[0]!.mobileLayout;
 const mapping={member_1:'dst',member_2:'dst_title'};
 const base=saveNativeGroupTakeProfile({...groupScreens(),objectGroups:[original]},original,'save',groupObjects,
  mapping,Object.keys(mapping),{},f.options.take);
 const project=applyWebPlayerAppearance(f.target,{...appearance,skin:{...appearance.skin!,screens:base}});
 const commit=vi.fn(async plan=>plan.previewProject);
 const objects=groupObjects.filter(row=>row.id==='dst'||row.id==='dst_title');
 render(<NativeGroupImportDialog bundle={f.bundle} project={project} reader={null} objects={objects} surface='save'
  initialIds={objects.map(row=>row.id)} device='desktop' fromSelection initialGroupId={original.id} onCommit={commit} onClose={vi.fn()} onDone={vi.fn()}/>);
 const ui=within(screen.getByRole('dialog',{name:'导入内部组合包'}));
 fireEvent.change(ui.getByLabelText('内部组合包导入用途'),{target:{value:'update'}});
 expect(ui.getByLabelText('要更新的库内配方')).toHaveValue(original.id);
 const check=ui.getByRole('button',{name:'检查并对照两版配方'});
 expect(check).toBeDisabled();
 fireEvent.click(ui.getByRole('button',{name:'变量 · 待确认'}));
 fireEvent.change(ui.getByLabelText('组合变量对应：手札已读'),{target:{value:'target_flag'}});
 fireEvent.click(check);
 const confirm=await ui.findByRole('button',{name:'确认局部更新库内配方'});
 expect(confirm).toBeDisabled();
 expect(ui.getByRole('region',{name:'原生组合候选 B'})).toHaveTextContent('导入配方');
 for(const name of ['更新 来源卡片 的共用 · 普通 · 图片','更新 来源卡片 · 标题 的共用 · 文字来源','更新 来源卡片 · 标题 的共用 · 变量文字']){
  const field=ui.getByLabelText(name),details=field.closest('details')!;
  if(!details.open)fireEvent.click(details.querySelector('summary')!);
  fireEvent.click(field);
 }
 expect(ui.getByRole('region',{name:'原生组合候选 B'})).toHaveTextContent('合入候选');
 expect(commit).not.toHaveBeenCalled();
 fireEvent.click(confirm);
 await waitFor(()=>expect(commit).toHaveBeenCalledOnce());
 const plan=commit.mock.calls[0]![0],screens=plan.appearance.skin.screens;
 expect(plan.purpose).toBe('update');
 expect(plan.inputs.map((asset:{kind:string})=>asset.kind)).toEqual(['cg']);
 expect(plan.records).toHaveLength(1);
 expect(screens.objects).toEqual(base.objects);
 expect(screens.objectGroups).toHaveLength(1);
 expect(screens.objectGroups[0]).toMatchObject({id:original.id,name:original.name,members:[
  {common:{normal:{radius:6,background:'#334455',imageAssetId:plan.inputs[0].assetId}},layout:{rowGap:11}},
  {content:{mode:'variable',text:'原版标题',textBinding:{variableId:'target_flag'}}},
 ]});
 expect(screens.nativeGroupTakeProfiles[0].needsReview).toBe(true);
});
it('requires an explicit variable choice, compares a real candidate and commits library-only without modifying page objects',async()=>{
 const f=await nativeGroupBundleFixture(),commit=vi.fn(async plan=>plan.previewProject),done=vi.fn();render(<NativeGroupImportDialog bundle={f.bundle} project={f.target} reader={null} objects={groupObjects} surface='save' initialIds={targetGroupIds} device='desktop' onCommit={commit} onClose={vi.fn()} onDone={done}/>);const ui=within(screen.getByRole('dialog',{name:'导入内部组合包'}));expect(ui.getByRole('button',{name:'检查并预览内部组合'})).toBeDisabled();fireEvent.change(ui.getByLabelText('组合变量对应：手札已读'),{target:{value:'target_flag'}});fireEvent.click(ui.getByRole('button',{name:'检查并预览内部组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeEnabled());expect(commit).not.toHaveBeenCalled();const candidate=JSON.parse(ui.getByTestId('bundle-preview').textContent!);expect(candidate.skin.screens.objects.save.dst_title.content.textBinding.variableId).toBe('target_flag');expect(candidate.skin.screens.objects.save.dst.layout.rowGap).toBe(24);fireEvent.change(ui.getByLabelText('组合包比较画面'),{target:{value:'before'}});expect(JSON.parse(ui.getByTestId('bundle-preview').textContent!).skin.screens.objects).toBeUndefined();fireEvent.click(ui.getByRole('button',{name:'确认导入内部组合'}));await waitFor(()=>expect(done).toHaveBeenCalledTimes(1));const plan=commit.mock.calls[0]![0];expect(plan.purpose).toBe('library');expect(plan.appearance.skin.screens.objects).toBeUndefined();expect(plan.appearance.skin.screens.objectGroups).toHaveLength(1);
});
it('invalidates checked candidates after a range change and adopts only enabled layout with explicit variable fallback',async()=>{
 const f=await nativeGroupBundleFixture(),commit=vi.fn(async plan=>plan.previewProject);render(<NativeGroupImportDialog bundle={f.bundle} project={f.target} reader={null} objects={groupObjects} surface='save' initialIds={targetGroupIds} device='desktop' onCommit={commit} onClose={vi.fn()} onDone={vi.fn()}/>);const ui=within(screen.getByRole('dialog',{name:'导入内部组合包'}));fireEvent.change(ui.getByLabelText('组合变量对应：手札已读'),{target:{value:'@fallback'}});fireEvent.click(ui.getByRole('button',{name:'检查并预览内部组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeEnabled());fireEvent.change(ui.getByLabelText('内部组合包导入用途'),{target:{value:'apply'}});expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeDisabled();fireEvent.click(ui.getByText('成员对应与局部取用'));fireEvent.click(ui.getByLabelText('导入启用成员：来源卡片 · 标题'));fireEvent.click(ui.getByLabelText('导入启用成员：来源卡片 · 按钮'));fireEvent.change(ui.getByLabelText('导入组合取用内容'),{target:{value:'layout'}});fireEvent.change(ui.getByLabelText('导入组合取用设备'),{target:{value:'current'}});fireEvent.click(ui.getByRole('button',{name:'检查并预览内部组合'}));await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeEnabled());fireEvent.click(ui.getByRole('button',{name:'确认导入内部组合'}));await waitFor(()=>expect(commit).toHaveBeenCalledTimes(1));const plan=commit.mock.calls[0]![0];expect(plan.appearance.skin.screens.objects.save.dst.layout.rowGap).toBe(24);expect(plan.appearance.skin.screens.objects.save.dst.mobileLayout).toBeUndefined();expect(plan.appearance.skin.screens.objects.save.dst_title).toBeUndefined();expect(plan.group.members[1].content.textBinding).toBeUndefined();
});
it('takes multiple states on a selected button, previews them independently and remembers the confirmed range',async()=>{
 const fixture=await nativeGroupBundleFixture();
 const appearance=readWebPlayerAppearance(fixture.target)!;
 const project=applyWebPlayerAppearance(fixture.target,{...appearance,skin:{...appearance.skin!,screens:groupScreens()}});
 const target={...groupObjects.find(row=>row.id==='dst_action')!,contentSources:{confirm:'确认覆盖',load:'读取'}};
 const commit=vi.fn(async plan=>plan.previewProject),done=vi.fn(),remember=vi.fn();
 const tools=(rememberedRange?:NativeGroupTakeRange)=><NativeGroupBundleTools project={project} groups={[]} reader={null} objects={groupObjects} surface='save' initialIds={[]} device='desktop' presetTarget={target} blocked={false} onCommit={commit} onImported={done} rememberedRange={rememberedRange} onRememberRange={remember}/>;
 const view=render(tools());
 fireEvent.change(screen.getByLabelText('选择取用的原生组合包'),{target:{files:[new File([new Uint8Array(fixture.bytes)],'source.worldnative.zip')]}});
 const ui=within(await screen.findByRole('dialog',{name:'导入内部组合包'}));
 expect(ui.getByLabelText('内部组合包导入用途')).toHaveValue('apply');
 expect(ui.getByLabelText('取用的来源成员')).toHaveValue('member_3');
 expect(ui.getByLabelText('导入组合取用内容')).toHaveValue('appearance');
 fireEvent.change(ui.getByLabelText('组合变量对应：手札已读'),{target:{value:'@fallback'}});
 fireEvent.change(ui.getByLabelText('导入组合取用内容'),{target:{value:'content'}});
 const states=ui.getByRole('group',{name:'文字与图标状态'});
 fireEvent.click(within(states).getByRole('button',{name:'清空'}));
 expect(ui.getByRole('button',{name:'检查并预览内部组合'})).toBeDisabled();
 fireEvent.click(ui.getByLabelText('文字与图标状态：确认覆盖'));
 fireEvent.click(ui.getByLabelText('文字与图标状态：读取'));
 fireEvent.click(ui.getByRole('button',{name:'检查并预览内部组合'}));
 await waitFor(()=>expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeEnabled());
 expect(ui.getByLabelText('组合包试看内容状态')).toHaveValue('confirm');
 fireEvent.change(ui.getByLabelText('组合包试看内容状态'),{target:{value:'load'}});
 expect(ui.getByRole('button',{name:'确认导入内部组合'})).toBeEnabled();
 expect(commit).not.toHaveBeenCalled();
 expect(remember).not.toHaveBeenCalled();
 fireEvent.click(ui.getByRole('button',{name:'确认导入内部组合'}));
 await waitFor(()=>expect(done).toHaveBeenCalledOnce());
 const plan=commit.mock.calls[0]![0];
 expect(plan.group.members).toHaveLength(3);
 expect(plan.appearance.skin.screens.objects.save.dst_action).toMatchObject({
  layout:{width:60},content:{states:{confirm:{text:'确认手札'},load:{text:'回到月台'}}},
 });
 expect(plan.appearance.skin.screens.objects.save.dst_action.content.text).toBeUndefined();
 expect(plan.appearance.skin.screens.objects.save.dst).toEqual(groupScreens().objects!.save!.dst);
 expect(remember.mock.lastCall![0]).toMatchObject({content:'content',devices:'both',contentScopes:['confirm','load']});
 view.rerender(tools(remember.mock.lastCall![0]));
 fireEvent.change(screen.getByLabelText('选择取用的原生组合包'),{target:{files:[new File([new Uint8Array(fixture.bytes)],'source.worldnative.zip')]}});
 const next=within(await screen.findByRole('dialog',{name:'导入内部组合包'}));
 expect(next.getByLabelText('文字与图标状态：确认覆盖')).toBeChecked();
 expect(next.getByLabelText('文字与图标状态：读取')).toBeChecked();
 expect(next.getByLabelText('文字与图标状态：通用内容')).not.toBeChecked();
 expect(next.getByLabelText('组合变量对应：手札已读')).toHaveValue('');
});

it('reviews a portable selection against its chosen targets and adopts only confirmed fields',async()=>{
 const f=await nativeGroupBundleFixture(),appearance=readWebPlayerAppearance(f.target)!;
 const base=groupScreens(),card=base.objects!.save!.dst!;
 const screens={...base,objects:{...base.objects,save:{...base.objects!.save,dst:{...card,
  common:{normal:{radius:12,background:'#334455'}},mobileLayout:{rowGap:19,gap:7},
 }}}};
 const project=applyWebPlayerAppearance(f.target,{...appearance,skin:{...appearance.skin!,screens}});
 const group={...f.group,members:f.group.members.map((member,index)=>index===0?{
  ...member,common:{normal:{...member.common!.normal,background:'#713823'}},
  recipe:{fields:['common.normal.background','common.normal.imageAssetId','layout.rowGap','mobileLayout.rowGap'],inherit:['mobileLayout.rowGap']},
 }:member)};
 const bytes=await exportNativeGroupBundle(f.source,group,f.reader,'');
 const commit=vi.fn(async plan=>plan.previewProject),done=vi.fn();
 const objects=groupObjects.filter(row=>row.id==='dst'||row.id==='dst_title');
 render(<NativeGroupBundleTools fromSelection project={project} groups={[]} reader={null} objects={objects} surface='save'
  initialIds={objects.map(row=>row.id)} device='desktop' blocked={false} onCommit={commit} onImported={done}/>);
 fireEvent.change(screen.getByLabelText('选择选区配方包文件'),{target:{files:[new File([new Uint8Array(bytes)],'selection.worldnative.zip')]}});
 const ui=within(await screen.findByRole('dialog',{name:'导入内部组合包'}));
 expect(ui.getByLabelText('内部组合包导入用途')).toHaveValue('apply');
 expect(ui.getByLabelText('导入成员对应：来源卡片')).toHaveValue('dst');
 expect(ui.getByLabelText('导入成员对应：来源卡片 · 标题')).toHaveValue('dst_title');
 expect(ui.getByLabelText('导入启用成员：来源卡片 · 按钮')).toBeDisabled();
 const check=ui.getByRole('button',{name:'检查并预览内部组合'});
 expect(check).toBeDisabled();
 fireEvent.click(ui.getByRole('button',{name:'变量 · 待确认'}));
 fireEvent.change(ui.getByLabelText('组合变量对应：手札已读'),{target:{value:'target_flag'}});
 fireEvent.change(ui.getByLabelText('导入成员对应：来源卡片 · 标题'),{target:{value:''}});
 expect(check).toBeDisabled();
 fireEvent.click(ui.getByRole('button',{name:'重新建议导入成员对应'}));
 fireEvent.click(ui.getByLabelText('取用「来源卡片」的共用 · 普通 · 背景颜色'));
 fireEvent.click(check);
 const confirm=ui.getByRole('button',{name:'确认导入内部组合'});
 await waitFor(()=>expect(confirm).toBeEnabled());
 expect(commit).not.toHaveBeenCalled();
 fireEvent.click(confirm);
 await waitFor(()=>expect(done).toHaveBeenCalledOnce());
 const plan=commit.mock.calls[0]![0],result=plan.appearance.skin.screens.objects.save;
 expect(result.dst).toMatchObject({common:{normal:{background:'#334455',imageAssetId:expect.any(String)}},layout:{rowGap:24},mobileLayout:{gap:7}});
 expect(result.dst.mobileLayout.rowGap).toBeUndefined();
 expect(result.dst_title.content.textBinding.variableId).toBe('target_flag');
 expect(result.dst_action).toEqual(base.objects!.save!.dst_action);
 expect(plan.group.members).toHaveLength(3);
});
