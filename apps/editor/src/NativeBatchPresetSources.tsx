import {webNativePresetReferenceKey,type WebNativeObjectDescriptor,type WebPlayerScreens} from '@world-studio/project-domain';
import {describeNativeObjectPreset,type NativeObjectPresetSource} from './native-object-reuse';
import {compatibleNativeStyle} from './native-object-styles';

type GroupSource=Extract<NativeObjectPresetSource,{kind:'group'}>;

export function NativeBatchPresetSources({screens,objects,active,canUseStyles,onStyle,onMember}:{
 screens:WebPlayerScreens;objects:readonly WebNativeObjectDescriptor[];active:NativeObjectPresetSource|undefined;canUseStyles:boolean;
 onStyle:(id:string)=>void;onMember:(source:GroupSource)=>void;
}){
 const memberSource=active?.kind==='group'?active:undefined;
 const compatible=(part:WebNativeObjectDescriptor['part'])=>!objects.length||objects.some(row=>compatibleNativeStyle(part,row.part));
 const groups=(screens.objectGroups??[]).filter(group=>group.id===memberSource?.id||group.members.some(row=>compatible(row.part)));
 const group=groups.find(row=>row.id===memberSource?.id);
 const pins=(screens.pinnedObjectPresets??[]).flatMap(source=>{
  const info=objects.map(row=>describeNativeObjectPreset(screens,row,source)).find(Boolean);
  return info?[{source,label:info.label,key:webNativePresetReferenceKey(source)}]:[];
 });
 const chooseGroup=(id:string)=>{
  const matches=groups.find(row=>row.id===id)?.members.filter(row=>compatible(row.part))??[];
  onMember({kind:'group',id,memberKey:matches.length===1?matches[0]!.key:''});
 };
 return <>
  {pins.length>0&&<label>常用预设<select aria-label='选区常用预设' value={active&&pins.some(row=>row.key===webNativePresetReferenceKey(active))?webNativePresetReferenceKey(active):''}
   onChange={event=>{
    const source=pins.find(row=>row.key===event.target.value)?.source;
    if(source?.kind==='group')onMember(source);else if(source)onStyle(source.id);
   }}><option value=''>从常用预设选择</option>{pins.map(pin=><option value={pin.key} key={pin.key}>{pin.label}</option>)}</select></label>}
  {groups.length>0&&canUseStyles&&<label>来源类型<select aria-label='选区预设来源类型' value={memberSource?'group':'style'}
   onChange={event=>event.target.value==='group'?chooseGroup(groups[0]!.id):onStyle('')}>
   <option value='style'>命名样式与配方</option><option value='group'>工程组合成员</option>
  </select></label>}
  {!memberSource&&!canUseStyles&&groups[0]&&<button type='button' onClick={()=>chooseGroup(groups[0]!.id)}>选择工程组合成员</button>}
  {memberSource&&<><label>来源工程组合<select aria-label='选区来源工程组合' value={memberSource.id} onChange={event=>chooseGroup(event.target.value)}>
   {groups.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
  </select></label><label>复用一个成员<select aria-label='选区来源组合成员' value={memberSource.memberKey} onChange={event=>onMember({...memberSource,memberKey:event.target.value})}>
   <option value=''>选择要用于选区的成员</option>
   {group?.members.map(member=><option key={member.key} value={member.key} disabled={!compatible(member.part)&&member.key!==memberSource.memberKey}>{member.label}</option>)}
  </select></label></>}
 </>;
}
