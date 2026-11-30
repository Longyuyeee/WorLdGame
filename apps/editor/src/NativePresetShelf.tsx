import {webNativePresetReferenceKey,type WebNativeObjectDescriptor,type WebPlayerScreens} from '@world-studio/project-domain';
import {describeNativeObjectPreset,nativeObjectPresetSources,type NativeObjectPresetSource} from './native-object-reuse';
import './styles/native-preset-shelf.css';

export type NativePresetEntry={mode:'take'|'compare'|'edit';source?:NativeObjectPresetSource};

export function NativePresetShelf({screens,target,recent,disabled,onOpen,onBatch}:{
 screens:WebPlayerScreens;target:WebNativeObjectDescriptor;recent?:NativeObjectPresetSource|undefined;disabled:boolean;
 onOpen:(entry:NativePresetEntry,trigger:HTMLButtonElement)=>void;
 onBatch:(source:NativeObjectPresetSource,trigger:HTMLButtonElement)=>void;
}){
 const {groups,styles}=nativeObjectPresetSources(screens,target);
 const pins=(screens.pinnedObjectPresets??[]).flatMap(source=>{
  const info=describeNativeObjectPreset(screens,target,source);
  return info?[{source,info,key:webNativePresetReferenceKey(source)}]:[];
 });
 const recentInfo=recent&&describeNativeObjectPreset(screens,target,recent);
 return <section className='native-preset-shelf' aria-label='当前对象常用预设'>
  <header><div><strong>常用预设</strong><small>固定到当前工程，可用于同类对象。</small></div>
   <button type='button' disabled={disabled||!groups.length&&!styles.length} onClick={event=>onOpen({mode:'take'},event.currentTarget)}>打开工程预设</button>
  </header>
  {!pins.length&&<p>打开工程预设，选中配方或组合成员后即可固定。</p>}
  {!!pins.length&&<ul>{pins.map(({source,info,key})=><li key={key}>
   <div><span aria-hidden='true'>★</span><strong>{info.label}</strong><small>{info.category}</small></div>
   <button type='button' disabled={disabled} aria-label={'预览取用常用预设：'+info.label}
    onClick={event=>onOpen({mode:'take',source},event.currentTarget)}>预览取用</button>
   <button type='button' disabled={disabled} aria-label={'批量取用常用预设：'+info.label}
    onClick={event=>onBatch(source,event.currentTarget)}>批量取用</button>
   {info.editable&&<button type='button' disabled={disabled} aria-label={(source.kind==='group'?'编辑常用组合成员：':'编辑常用配方：')+info.label}
    onClick={event=>onOpen({mode:'edit',source},event.currentTarget)}>{source.kind==='group'?'编辑成员':'编辑配方'}</button>}
  </li>)}</ul>}
  {recent&&recentInfo&&!pins.some(row=>row.key===webNativePresetReferenceKey(recent))&&
   <button type='button' disabled={disabled} onClick={event=>onOpen({mode:'take',source:recent},event.currentTarget)}>最近采用 · {recentInfo.label}</button>}
 </section>;
}
