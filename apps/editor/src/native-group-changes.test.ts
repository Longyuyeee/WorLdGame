import {expect,it} from 'vitest';
import {isWebNativeObjectGroup,type WebNativeObjectGroup} from '@world-studio/project-domain';
import {captureNativeObjectGroup} from './native-object-groups';
import {groupObjects,groupScreens,sourceGroupIds} from './native-object-groups.fixture';
import {nativeGroupChangeValue,nativeGroupCopyName,nativeGroupFieldChanges,restoreNativeGroupFields} from './native-group-changes';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
const original=()=>captureNativeObjectGroup(groupScreens(),'save',groupObjects,sourceGroupIds,'native_group_1','手札组合');
it('reviews only authored fields and restores selected device, state and metadata paths without changing other members or sources',()=>{
 const source=original(),snapshot=structuredClone(source),draft:WebNativeObjectGroup={...source,name:'暮色',members:source.members.map((row,index)=>index===0?{...row,label:'信纸卡片',layout:{...row.layout,gap:30},mobileLayout:{...row.mobileLayout,gap:12}}:index===3?{...row,content:{...row.content,states:{...row.content?.states,confirm:{text:'确认珍藏'},load:{text:'继续手札'}}}}:row)},changes=nativeGroupFieldChanges(source,draft);
 expect(changes.map(row=>row.label)).toEqual(expect.arrayContaining(['组合名称','成员名称','内容间隔','确认覆盖 · 自定义文字','读取 · 自定义文字']));
 const common=changes.find(row=>row.device==='common'&&row.path.join('.')==='layout.gap')!,confirm=changes.find(row=>row.path.join('.')==='content.states.confirm.text')!,restored=restoreNativeGroupFields(draft,source,[common.id,confirm.id,'["__proto__","polluted"]']);
 expect(restored.members[0]!.layout!.gap).toBe(14);expect(restored.members[0]!.mobileLayout!.gap).toBe(12);expect(restored.members[0]!.label).toBe('信纸卡片');expect(restored.members[3]!.content!.states!.confirm!.text).toBe('确认收录');expect(restored.members[3]!.content!.states!.load!.text).toBe('继续手札');expect(source).toEqual(snapshot);expect(draft.members[0]!.layout!.gap).toBe(30);expect(isWebNativeObjectGroup(restored)).toBe(true);expect(JSON.stringify(changes)).not.toContain('不应捕获的游戏原文');
});
it('restores removals, prunes new empty state containers and keeps bindings and frames atomic',()=>{
 const source=original(),draft:WebNativeObjectGroup={...source,members:source.members.map((row,index)=>index===0?{...row,common:{normal:{frame:{enabled:true,top:8,right:8,bottom:8,left:8}}},layout:{direction:'column'}}:index===1?{...row,mobileContent:{states:{confirm:{textBinding:{variableId:'flag',type:'boolean',prefix:'',suffix:'',trueText:'已读',falseText:'未读'}}}}}:row)},changes=nativeGroupFieldChanges(source,draft),binding=changes.find(row=>row.path.at(-1)==='textBinding')!,frame=changes.find(row=>row.path.at(-1)==='frame')!;
 expect(changes.filter(row=>row.path.includes('textBinding'))).toHaveLength(1);expect(changes.filter(row=>row.path.includes('frame'))).toHaveLength(1);expect(nativeGroupChangeValue(frame.after,frame,readingLayoutDirectFixture().project,draft)).toContain('上8／右8／下8／左8px');expect(nativeGroupChangeValue({...binding.after as object,prefix:'手札 · '},binding,readingLayoutDirectFixture().project,draft)).toContain('前缀：手札 · ');
 const restored=restoreNativeGroupFields(draft,source,[binding.id,frame.id]);expect(restored.members[1]!.mobileContent).toBeUndefined();expect(restored.members[0]!.common).toBeUndefined();
 const all=restoreNativeGroupFields(draft,source,changes.map(row=>row.id));expect(nativeGroupFieldChanges(source,all)).toEqual([]);expect(all.members).toEqual(source.members);
});
it('uses readable choices, units and variable names, and creates non-colliding names within the author limit',()=>{
 const source=original(),project=readingLayoutDirectFixture().project,draft={...source,members:source.members.map((row,index)=>index===0?{...row,layout:{...row.layout,direction:'row' as const,gap:20}}:row)},changes=nativeGroupFieldChanges(source,draft),gap=changes.find(row=>row.path.at(-1)==='gap')!,direction=changes.find(row=>row.path.at(-1)==='direction')!;
 expect(nativeGroupChangeValue(gap.after,gap,project,draft)).toBe('20px');expect(nativeGroupChangeValue(direction.after,direction,project,draft)).toBe('横向排列');expect(nativeGroupChangeValue(undefined,gap,project,draft)).toBe('未独立设置');
 expect(nativeGroupCopyName(source,[source])).toBe('手札组合 · 副本');expect(nativeGroupCopyName(source,[source,{...source,id:'copy',name:'手札组合 · 副本'}])).toBe('手札组合 · 副本 2');const long={...source,name:'长'.repeat(80)};expect(nativeGroupCopyName(long,[long]).length).toBe(80);
});
