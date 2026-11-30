import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,isWebPlayerScreens,loadProject,readWebPlayerAppearance,saveProject,setWebNativePresetPinned,type WebNativeObjectGroup,type WebNativePresetReference} from '@world-studio/project-domain';
import {applyNativeObjectGroup,captureNativeObjectGroup,captureNativeSelectionRecipe,removeNativeObjectGroup,saveNativeObjectGroup,suggestNativeGroupMapping} from './native-object-groups';
import {nativeObjectDifferences} from './native-object-batch';
import {exportNativeGroupBundle,readNativeGroupBundle} from './native-group-bundle';
import {removeNativeObjectStyle,saveNativeObjectStyle} from './native-object-styles';
import {groupObjects,groupScreens,sourceGroupIds,targetGroupIds} from './native-object-groups.fixture';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
import {resolveNativeGroupTakeProfile,saveNativeGroupTakeProfile} from './native-group-take-profiles';
import {mergeNativeGroupVersion,nativeGroupVersionMembers,nativeGroupVersionProfileImpact} from './native-group-version';
import {exportPlayerSkinPreset} from './player-skin-preset';
const options={content:'all' as const,devices:'both' as const,device:'desktop' as const,state:'all' as const,replace:false};
it('merges selected fields from a second recipe and flags only the saved takes that use those fields',()=>{
 const original:WebNativeObjectGroup={id:'version_a',name:'原版',surface:'save',members:[
  {key:'card',part:'card',label:'卡片',role:'槽位',common:{normal:{radius:9,background:'#233344'}},
   layout:{gap:12},mobileLayout:{gap:18},
   recipe:{fields:['common.normal.radius','common.normal.background','layout.gap','mobileLayout.gap']}},
  {key:'title',parentKey:'card',part:'text',label:'标题',role:'槽位标题',content:{text:'原版标题'},
   recipe:{fields:['content.base.text']}},
 ]};
 const version:WebNativeObjectGroup={id:'version_b',name:'新版',surface:'save',members:[
  {key:'other_card',part:'card',label:'新版卡片',role:'另一槽位',common:{normal:{radius:35,background:'#344556'}},
   recipe:{fields:['common.normal.radius','common.normal.background','mobileLayout.gap'],inherit:['mobileLayout.gap']}},
  {key:'other_title',parentKey:'other_card',part:'text',label:'新版标题',role:'另一标题',content:{text:'新版标题'},
   recipe:{fields:['content.base.text']}},
 ]};
 const mapping={card:'dst',title:'dst_title'},active=Object.keys(mapping);
 const mappingB={other_card:'dst',other_title:'dst_title'};
 const review=nativeGroupVersionMembers(original,version,mapping,mappingB,active,Object.keys(mappingB));
 const selected=review.flatMap(row=>row.fields.filter(field=>['common.normal.radius','layout.gap','mobileLayout.gap'].includes(field.key)).map(field=>field.id));
 expect(selected).toHaveLength(3);
 expect(review[0]?.fields.map(field=>[field.key,field.after.kind])).toEqual([
  ['common.normal.radius','value'],['common.normal.background','value'],['layout.gap','keep'],['mobileLayout.gap','inherit'],
 ]);
 const merged=mergeNativeGroupVersion(original,review,selected);
 expect(merged.members[0]).toEqual({
  ...original.members[0],common:{normal:{radius:35,background:'#233344'}},mobileLayout:undefined,
  recipe:{fields:['common.normal.radius','common.normal.background','mobileLayout.gap'],inherit:['mobileLayout.gap']},
 });
 expect(merged.members[1]).toEqual(original.members[1]);
 expect(version.members[0]?.common?.normal?.background).toBe('#344556');
 const screens=saveNativeObjectGroup(saveNativeObjectGroup(groupScreens(),original),version);
 const saved=saveNativeGroupTakeProfile(screens,original,'save',groupObjects,mapping,active,{},options);
 const scoped=saveNativeGroupTakeProfile(saved,original,'additional',groupObjects,mapping,active,
  {card:['common.normal.radius']},{...options,content:'appearance'});
 const affected=nativeGroupVersionProfileImpact(scoped,original.id,review,selected);
 expect(affected.map(row=>row.surface)).toEqual(['save']);
 const updated=saveNativeObjectGroup({...scoped,nativeGroupTakeProfiles:scoped.nativeGroupTakeProfiles!.map(row=>
  affected.includes(row)?{...row,needsReview:true}:row)},merged);
 const f=readingLayoutDirectFixture(),appearance=readWebPlayerAppearance(f.project)!;
 const project=applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:updated}});
 const reopened=readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!.screens!;
 expect(reopened.nativeGroupTakeProfiles?.find(row=>row.surface==='save')?.needsReview).toBe(true);
 expect(reopened.nativeGroupTakeProfiles?.find(row=>row.surface==='additional')?.needsReview).toBeUndefined();
 expect(saveNativeGroupTakeProfile(reopened,merged,'save',groupObjects,mapping,active,{},options).nativeGroupTakeProfiles
  ?.find(row=>row.surface==='save')?.needsReview).toBeUndefined();
 expect(reopened.objects).toEqual(screens.objects);
});
it('keeps saved take settings in the project and resolves them only against the reviewed selection',()=>{
 const f=readingLayoutDirectFixture(),appearance=readWebPlayerAppearance(f.project)!;
 const group=captureNativeSelectionRecipe('save',groupObjects,[
  {id:'src',label:'来源卡片',fields:[{key:'common.normal.radius',label:'圆角',before:undefined,after:32}]},
  {id:'src_title',label:'来源标题',fields:[{key:'content.base.text',label:'文字',before:undefined,after:'月台标题'}]},
 ],'paired_recipe','卡片取用');
 const before=saveNativeObjectGroup(groupScreens(),group);
 const saved=saveNativeGroupTakeProfile(before,group,'save',groupObjects,{member_1:'dst',member_2:'dst_title'},
  ['member_1','member_2'],{member_1:['common.normal.radius']},{...options,devices:'current',device:'mobile',protect:true});
 expect(saved.objects).toEqual(before.objects);
 const project=applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:saved}});
 const reopened=readWebPlayerAppearance(loadProject(saveProject(project)))!;
 const profile=reopened.skin!.screens!.nativeGroupTakeProfiles![0]!;
 expect(profile.range).toMatchObject({devices:'current',device:'mobile',protect:true});
 expect(exportPlayerSkinPreset(project,reopened,'便携皮肤')).not.toContain('nativeGroupTakeProfiles');
 expect(resolveNativeGroupTakeProfile(profile,group,'save',groupObjects,['dst'])).toMatchObject({
  overrides:{member_1:'dst',member_2:'dst_title'},excluded:{member_1:['common.normal.radius']},
 });
 expect(resolveNativeGroupTakeProfile(profile,group,'save',groupObjects,['src']).overrides).toEqual({member_1:'',member_2:''});
 const elsewhere=[{id:'different_card',label:'目标卡片',part:'card' as const},
  {id:'different_title',label:'新卡片 · 标题',part:'text' as const,parentId:'different_card'},
  {id:'dst',label:'不同用途卡片',part:'card' as const}];
 expect(resolveNativeGroupTakeProfile(profile,group,'additional',elsewhere,['different_card','dst']).overrides)
  .toEqual({member_1:'different_card',member_2:'different_title'});
 const ambiguous=[...elsewhere,{id:'another_card',label:'目标卡片',part:'card' as const}];
 expect(resolveNativeGroupTakeProfile(profile,group,'additional',ambiguous,ambiguous.map(row=>row.id)).overrides)
  .toEqual({member_1:'',member_2:''});
 expect(saveNativeObjectGroup(saved,{...group,name:'更名'}).nativeGroupTakeProfiles).toEqual([profile]);
 expect(saveNativeObjectGroup(saved,{...group,members:group.members.slice(0,1)}).nativeGroupTakeProfiles).toBeUndefined();
 expect(removeNativeObjectGroup(saved,group.id).nativeGroupTakeProfiles).toBeUndefined();
});
it('captures only confirmed changed fields, including inheritance, then reuses the exported recipe on another page',async()=>{
 const before=groupScreens();
 const changes=[
  {id:'src_title',label:'来源卡片 · 标题',fields:[{key:'content.base.text',label:'文字',before:'月台手札',after:'新的标题'}]},
  {id:'src',label:'来源卡片',fields:[{key:'common.normal.radius',label:'圆角',before:undefined,after:32},{key:'mobileLayout.gap',label:'手机间距',before:8,after:undefined}]},
 ];
 const group=captureNativeSelectionRecipe('save',groupObjects,changes,'selection_recipe','双对象配方',{src:'主卡',src_title:'标题'});
 expect(group.members.map(row=>row.role)).toEqual(['主卡','标题']);
 expect(group.members[0]).toMatchObject({recipe:{fields:['common.normal.radius','mobileLayout.gap'],inherit:['mobileLayout.gap']}});
 expect(group.members[1]!.parentKey).toBe(group.members[0]!.key);
 expect(group.members[0]!.common!.normal).toEqual({radius:32});
 expect(group.members[1]!.content).toEqual({text:'新的标题'});
 const screens={...before,objects:{...before.objects,additional:{
  dst:{part:'card' as const,label:'目标卡片',mobileLayout:{gap:11},common:{normal:{radius:7,background:'#233344'}}},
  dst_title:{part:'text' as const,label:'目标标题',content:{text:'目标文字',prefix:'保留'}},
 }}};
 const bundle=await readNativeGroupBundle(await exportNativeGroupBundle(readingLayoutDirectFixture().project,group,null,''));
 expect(bundle.group).toEqual(group);
 const result=applyNativeObjectGroup(screens,'additional',groupObjects,bundle.group,
  {member_1:'dst',member_2:'dst_title'},['member_1','member_2'],{...options,replace:true});
 expect(result.screens.objects!.additional!.dst).toMatchObject({common:{normal:{radius:32,background:'#233344'}}});
 expect(result.screens.objects!.additional!.dst!.mobileLayout).toBeUndefined();
 expect(result.screens.objects!.additional!.dst_title!.content).toEqual({text:'新的标题',prefix:'保留'});
 expect(nativeObjectDifferences(before.objects!.save!.src,result.screens.objects!.save!.src)).toEqual([]);
 expect(()=>captureNativeSelectionRecipe('save',groupObjects,[],'bad','空配方')).toThrow('1—64');
 expect(()=>captureNativeSelectionRecipe('save',groupObjects,changes,'bad','无角色',{src:''})).toThrow('角色');
});
it('keeps pins through renames and removes them when their referenced identity disappears or is replaced',()=>{
 const base=groupScreens(),group=captureNativeObjectGroup(base,'save',groupObjects,sourceGroupIds,'native_group_1','原组合');
 const style={id:'native_style_1',part:'card' as const,name:'原配方',common:{normal:{radius:17}}};
 const groupRef:WebNativePresetReference={kind:'group',id:group.id,memberKey:group.members.at(-1)!.key};
 const styleRef:WebNativePresetReference={kind:'style',id:style.id};
 const library=saveNativeObjectStyle(saveNativeObjectGroup(base,group),style);
 const pinned=setWebNativePresetPinned(setWebNativePresetPinned(library,groupRef,true),styleRef,true);
 expect(isWebPlayerScreens(JSON.parse(JSON.stringify(pinned)))).toBe(true);
 expect(setWebNativePresetPinned(pinned,groupRef,true)).toBe(pinned);
 expect(saveNativeObjectGroup(pinned,{...group,name:'新组合名'}).pinnedObjectPresets).toEqual([groupRef,styleRef]);
 expect(saveNativeObjectStyle(pinned,{...style,name:'新配方名'}).pinnedObjectPresets).toEqual([groupRef,styleRef]);
 expect(saveNativeObjectGroup(pinned,{...group,members:group.members.slice(0,-1)}).pinnedObjectPresets).toEqual([styleRef]);
 expect(saveNativeObjectGroup(pinned,group,true).pinnedObjectPresets).toEqual([styleRef]);
 expect(removeNativeObjectStyle(pinned,style.id).pinnedObjectPresets).toEqual([groupRef]);
 expect(removeNativeObjectGroup(pinned,group.id).pinnedObjectPresets).toEqual([styleRef]);
 expect(isWebPlayerScreens({...pinned,pinnedObjectPresets:[styleRef,styleRef]})).toBe(false);
 expect(isWebPlayerScreens({...pinned,pinnedObjectPresets:[{...styleRef,id:'missing'}]})).toBe(false);
});
it('captures an independent mixed family with portable member keys and maps only unique roles in the actual target parent',()=>{
 const screens=groupScreens(),group=captureNativeObjectGroup(screens,'save',groupObjects,sourceGroupIds,'native_group_1','月台组合'),mapping=suggestNativeGroupMapping(group,groupObjects,targetGroupIds);expect(group.members).toHaveLength(4);expect(group.members[1]!.parentKey).toBe(group.members[0]!.key);expect(JSON.stringify(group)).not.toContain('不应捕获');expect(Object.values(mapping)).toEqual(targetGroupIds);expect(suggestNativeGroupMapping(group,[...groupObjects,{id:'dst_two',part:'card',label:'另一个目标'}],['dst','dst_two'])).toEqual({});expect(screens.objectGroups).toBeUndefined();
});
it('applies all members as one candidate while retaining target identities, unrelated fields and the source',()=>{
 const before=groupScreens(),snapshot=structuredClone(before),group=captureNativeObjectGroup(before,'save',groupObjects,sourceGroupIds,'native_group_1','月台组合'),saved=saveNativeObjectGroup(before,group),mapping=suggestNativeGroupMapping(group,groupObjects,targetGroupIds),result=applyNativeObjectGroup(saved,'save',groupObjects,group,mapping,group.members.map(row=>row.key),options);expect(result.changed).toBe(4);expect(result.screens.objects!.save!.dst).toMatchObject({part:'card',label:'目标卡片',layout:{gap:14},mobileLayout:{gap:8},common:{normal:{radius:12,background:'#fff3df'}}});expect(result.screens.objects!.save!.dst_action).toMatchObject({layout:{width:60},content:{states:{confirm:{text:'确认收录'},load:{text:'继续旅程'}}}});expect(result.screens.objectGroups).toEqual([group]);expect(before).toEqual(snapshot);expect(result.screens.objects!.save!.src).toEqual(before.objects!.save!.src);expect(isWebPlayerScreens(result.screens)).toBe(true);
});
it('takes only an enabled member and semantic state and protects independent target values when requested',()=>{
 const before=groupScreens(),group=captureNativeObjectGroup(before,'save',groupObjects,sourceGroupIds,'native_group_1','月台组合'),mapping=suggestNativeGroupMapping(group,groupObjects,targetGroupIds),button=group.members.find(row=>row.part==='button')!,result=applyNativeObjectGroup(before,'save',groupObjects,group,mapping,[button.key],{...options,content:'content',contentScope:'confirm'});expect(result.screens.objects!.save!.dst_action!.content).toEqual({states:{confirm:{text:'确认收录'},load:{text:'目标读取'}}});expect(result.screens.objects!.save!.dst).toEqual(before.objects!.save!.dst);const protectedResult=applyNativeObjectGroup(before,'save',groupObjects,group,mapping,group.members.map(row=>row.key),{...options,protect:true});expect(protectedResult.screens.objects!.save!.dst!.layout!.gap).toBe(22);expect(protectedResult.screens.objects!.save!.dst_title!.content!.prefix).toBe('保留 · ');expect(protectedResult.screens.objects!.save!.dst_action!.content!.states!.load!.text).toBe('目标读取');
});
it('rejects duplicate, missing and incompatible targets before writing any member, and keeps named groups independent',()=>{
 const before=groupScreens(),group=captureNativeObjectGroup(before,'save',groupObjects,sourceGroupIds,'native_group_1','月台组合'),mapping=suggestNativeGroupMapping(group,groupObjects,targetGroupIds),keys=group.members.map(row=>row.key);expect(()=>applyNativeObjectGroup(before,'save',groupObjects,group,{...mapping,[keys[2]!]:mapping[keys[1]!]!},keys,options)).toThrow('不能同时');expect(()=>applyNativeObjectGroup(before,'save',groupObjects,group,{...mapping,[keys[1]!]:'absent'},keys,options)).toThrow('选择目标');expect(()=>applyNativeObjectGroup(before,'save',groupObjects,group,{...mapping,[keys[0]!]:'dst_action'},keys,options)).toThrow('类型不同');const saved=saveNativeObjectGroup(before,group),renamed=saveNativeObjectGroup(saved,{...group,name:'新名称'});expect(saved.objectGroups![0]!.name).toBe('月台组合');expect(renamed.objectGroups![0]!.name).toBe('新名称');expect(removeNativeObjectGroup(renamed,group.id)).toEqual(before);expect(()=>saveNativeObjectGroup(saved,{...group,id:'native_group_2'})).toThrow('同名');
});
