import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { readPerformancePresets } from './performance-arrangement';
import {
  captureSceneFragment, fragmentAssets, fragmentConflicts, fragmentDurations, fragmentMappedValue, fragmentMarkerKey, fragmentSelection, FRAGMENT_TRACKS,
  readSceneFragments, sceneFragmentFromPreset, writeSceneFragments,
  type FragmentMapping, type FragmentTimeline, type FragmentTrack, type ScenePerformanceFragment,
} from './scene-performance-fragments';
import { sceneTimelineTiming, type SceneTimelineBlock } from './scene-timeline-arrangement';

const trackOrder = Object.keys(FRAGMENT_TRACKS) as FragmentTrack[];
const everyTrack = new Set(trackOrder);
const counts=(fragment:ScenePerformanceFragment|undefined)=>new Map(trackOrder.map(track=>[track,fragment?fragmentSelection(fragment,new Set([track])).count:0]));
const toggleTrack=(set:ReadonlySet<FragmentTrack>,track:FragmentTrack)=>set.has(track)?new Set([...set].filter(id=>id!==track)):new Set([...set,track]);
const blocksLabel=(block:SceneTimelineBlock,index:number)=>`第 ${index+1} 句 · ${block.line.text.slice(0,48)}`;

function TrackOptions({labels,availability,selected,onChange}:{
  readonly labels:string;readonly availability:ReadonlyMap<FragmentTrack,number>;readonly selected:ReadonlySet<FragmentTrack>;
  readonly onChange:(track:FragmentTrack)=>void;
}){
  return <div className="scene-fragment-tracks" role="group" aria-label={labels}>
    {trackOrder.filter(track=>(availability.get(track)??0)>0).map(track=><label key={track}>
      <input type="checkbox" checked={selected.has(track)} onChange={()=>onChange(track)} />
      {FRAGMENT_TRACKS[track]} <small>{availability.get(track)}</small>
    </label>)}
  </div>;
}

interface Props {
  readonly project:CanonicalProject;
  readonly sceneTitle:string;
  readonly blocks:readonly SceneTimelineBlock[];
  readonly selectedLine:string;
  readonly timeline:FragmentTimeline;
  readonly estimates:ReadonlyMap<string,{start:number;line:number}>;
  readonly onLibraryChange:((project:CanonicalProject)=>void)|undefined;
  readonly onTake:(fragment:ScenePerformanceFragment,tracks:ReadonlySet<FragmentTrack>,mapping:FragmentMapping)=>void;
}

export function SceneFragmentWorkspace({project,sceneTitle,blocks,selectedLine,timeline,estimates,onLibraryChange,onTake}:Props){
  const library=useMemo(()=>{
    try{return {rows:readSceneFragments(project),error:''};}
    catch(error){return {rows:[],error:(error as Error).message};}
  },[project]);
  const legacy=useMemo(()=>{
    try{return readPerformancePresets(project).map(preset=>sceneFragmentFromPreset(project,preset));}
    catch{return [];}
  },[project]);
  const assets=useMemo(()=>fragmentAssets(project),[project]);
  const [view,setView]=useState<'take'|'save'>(library.rows.length||legacy.length?'take':'save');
  const navigation=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    navigation.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({preventScroll:true});
  },[]);
  const [replace,setReplace]=useState(false);
  const [durations,setDurations]=useState<Record<string,string>>({});
  const [name,setName]=useState('');
  const initial=Math.max(0,blocks.findIndex(block=>block.line.id===selectedLine));
  const [from,setFrom]=useState(blocks[initial]?.line.id??'');
  const [through,setThrough]=useState(blocks[Math.min(initial+1,blocks.length-1)]?.line.id??'');
  const [saveTracks,setSaveTracks]=useState<ReadonlySet<FragmentTrack>>(everyTrack);
  const [takeTracks,setTakeTracks]=useState<ReadonlySet<FragmentTrack>>(everyTrack);
  const [choice,setChoice]=useState(library.rows[0]?'scene:0':legacy[0]?'legacy:0':'');
  const [lines,setLines]=useState<Record<string,string>>({});
  const [assetMap,setAssetMap]=useState<Record<string,string>>({});
  const [slots,setSlots]=useState<Record<string,string>>({});
  const [phrases,setPhrases]=useState<Record<string,string>>({});
  const [shift,setShift]=useState('0');
  const [notice,setNotice]=useState<{text:string;error:boolean}>();
  const indices=new Map(blocks.map((block,index)=>[block.line.id,index]));
  const fromIndex=indices.get(from)??0,throughIndex=indices.get(through)??fromIndex;
  const range=blocks.slice(fromIndex,throughIndex+1);
  const cutsVoice=view==='save'&&saveTracks.has('voice')&&timeline.voices.some(voice=>{
    const first=indices.get(voice.from),last=indices.get(voice.through);
    return first!==undefined&&last!==undefined&&first<=throughIndex&&last>=fromIndex&&(first<fromIndex||last>throughIndex);
  });
  const capture=(tracks:ReadonlySet<FragmentTrack>)=>captureSceneFragment(project,sceneTitle,name,range,timeline,estimates,tracks);
  const whole=view==='save'&&range.length?capture(everyTrack):undefined,saveCount=whole?fragmentSelection(whole,saveTracks).count:0;
  const parts=choice.split(':'),fragment=(parts[0]==='legacy'?legacy:library.rows)[Number(parts[1])];
  const take=fragment?fragmentSelection(fragment,takeTracks):undefined;
  const chosen=take?.anchors.map((anchor,index)=>[anchor.id,fragmentMappedValue(lines,anchor.id)??blocks[initial+index]?.line.id??''] as const)??[];
  const mapping:FragmentMapping={lines:Object.fromEntries(chosen),assets:assetMap,slots,phrases,replace,durations,shift:shift.trim()?Number(shift):NaN};
  const conflicts=take?.anchors.map(anchor=>{
    const target=blocks[indices.get(mapping.lines[anchor.id]??'')??-1];
    return target?fragmentConflicts(sceneTimelineTiming(target,timeline.timing).clips,anchor.cues,slots).length:0;
  })??[];
  const affected=conflicts.reduce((sum,count)=>sum+count,0);
  const times=take?[
    ...take.anchors.flatMap(anchor=>anchor.cues.flatMap(cue=>fragmentDurations(anchor.id,cue).map(field=>{
      const asset=fragment?.assets.find(row=>row.id===cue.parameters.asset)?.name??cue.parameters.slot;
      return {...field,title:`第 ${fragment!.anchors.findIndex(row=>row.id===anchor.id)+1} 句 · ${field.label}${asset?' · '+asset:''}`};
    }))),
    ...take.fixed.flatMap((cue,index)=>fragmentDurations(null,cue).map(field=>({...field,title:`固定镜头 ${index+1}`}))),
  ]:[];
  const run=(task:()=>void)=>{
    try{setNotice(undefined);task();}
    catch(error){setNotice({error:true,text:(error as Error).message});}
  };
  const select=(value:string)=>{
    setReplace(false);setDurations({});setChoice(value);setTakeTracks(everyTrack);setLines({});setAssetMap({});setSlots({});setPhrases({});setShift('0');setNotice(undefined);
  };
  const save=()=>run(()=>{
    if(!onLibraryChange||!saveCount)return;
    const next=capture(saveTracks);
    if(!next.name)throw Error('请输入片段名称。');
    if(library.rows.some(row=>row.name===next.name))throw Error('已有同名片段，请换一个名称。');
    if(next.voices.some(voice=>!voice.asset))throw Error('请先为跨句配音选择录音，或取消保存这条轨道。');
    onLibraryChange(writeSceneFragments(project,[...library.rows,next]));
    select(`scene:${library.rows.length}`);
    setView('take');
    setNotice({error:false,text:`「${next.name}」已保存到本项目片段库。`});
  });
  return <div className="scene-fragment-workspace" role="region" aria-label="演出片段">
    <nav ref={navigation} className="scene-fragment-nav" aria-label="演出片段操作">
      <button type="button" aria-pressed={view==='take'} onClick={()=>{setView('take');setNotice(undefined);}}>取用片段</button>
      <button type="button" aria-pressed={view==='save'} onClick={()=>{setView('save');setNotice(undefined);}}>保存本场片段</button>
    </nav>
    {library.error&&<p className="scene-fragment-library-error" role="alert">{library.error}</p>}
    <div className="scene-fragment-grid">
    {view==='save'?<>
      <section className="scene-fragment-card">
        <h3>保存本场片段</h3>
        <label>片段名称<input aria-label="片段名称" value={name} maxLength={60} onChange={event=>setName(event.target.value)}/></label>
        <div className="scene-fragment-pair">
          <label>起始台词<select aria-label="片段起始台词" value={from} onChange={event=>{
            const id=event.target.value;setFrom(id);
            if((indices.get(id)??0)>throughIndex)setThrough(id);
          }}>{blocks.map((block,index)=><option value={block.line.id} key={block.line.id}>{blocksLabel(block,index)}</option>)}</select></label>
          <label>结束台词<select aria-label="片段结束台词" value={through} onChange={event=>setThrough(event.target.value)}>
            {blocks.slice(fromIndex).map((block,index)=><option value={block.line.id} key={block.line.id}>{blocksLabel(block,fromIndex+index)}</option>)}
          </select></label>
        </div>
      </section>
      <section className="scene-fragment-card">
        <h3>保存轨道</h3>
        <TrackOptions labels="保存轨道" availability={counts(whole)} selected={saveTracks} onChange={track=>setSaveTracks(toggleTrack(saveTracks,track))}/>
        <p className="scene-fragment-summary">{saveCount?`${range.length} 句 · ${saveCount} 个动作或片段`:'所选范围暂无可保存的演出。'}</p>
        {cutsVoice&&<small>有跨句配音超出所选范围。把首句和末句一起选入即可保存这段配音。</small>}
      </section>
    </>:<>
      <section className="scene-fragment-card">
        <h3>选择片段</h3>
        <label>项目片段<select aria-label="项目片段" value={choice} onChange={event=>select(event.target.value)}>
          <option value="">选择片段</option>
          {library.rows.length>0&&<optgroup label="项目片段">{library.rows.map((row,index)=><option key={row.name} value={`scene:${index}`}>{row.name}</option>)}</optgroup>}
          {legacy.length>0&&<optgroup label="整段演出方案">{legacy.map((row,index)=><option key={row.name} value={`legacy:${index}`}>{row.name}</option>)}</optgroup>}
        </select></label>
        {fragment&&<>
          <small>{fragment.source} · {fragment.anchors.length} 句</small>
          <h3>取用轨道</h3>
          <TrackOptions labels="取用轨道" availability={counts(fragment)} selected={takeTracks} onChange={track=>setTakeTracks(toggleTrack(takeTracks,track))}/>
          <label>整体平移（毫秒）<input aria-label="整体平移（毫秒）" type="number" step="1" value={shift} onChange={event=>setShift(event.target.value)}/></label>
          <label>已有演出<select aria-label="已有演出" value={replace?'replace':'append'} onChange={event=>setReplace(event.target.value==='replace')}>
            <option value="append">保留并追加</option>
            <option value="replace">替换同位置的动作</option>
          </select></label>
          <small role="status">{replace?'将替换':'将保留'} {affected} 个原动作。只匹配目标句的同一人物槽位和句前镜头，原片段不变。</small>
          {take?.fixed.length? <small>固定镜头以对应首句的预计起点定位。</small>:null}
          {take?.voices.length? <small>跨句配音按对应台词开始和结束。</small>:null}
        </>}
      </section>
      <section className="scene-fragment-card">
        <div className="scene-fragment-title"><h3>对应目标台词</h3><small>本场「{sceneTitle}」</small></div>
        {!take?.count&&<p>选好片段与轨道后，在这里对应本场台词。</p>}
        {take?.anchors.map((anchor,index)=><div className="scene-fragment-mapping" key={anchor.id}>
          <div><small>片段第 {fragment!.anchors.findIndex(row=>row.id===anchor.id)+1} 句</small><strong>{anchor.text}</strong>
            {!!conflicts[index]&&<small>{replace?'将替换':'将保留'} {conflicts[index]} 个原动作</small>}
          </div>
          <label>应用到<select aria-label={`片段锚点 ${index+1} 的目标台词`} value={mapping.lines[anchor.id]??''}
            onChange={event=>setLines({...lines,[anchor.id]:event.target.value})}>
            <option value="">选择本场台词</option>
            {blocks.map((block,lineIndex)=><option value={block.line.id} key={block.line.id}>{blocksLabel(block,lineIndex)}</option>)}
          </select></label>
        </div>)}
        {times.length>0&&<>
          <div className="scene-fragment-title"><h3>本次时长</h3><small>毫秒 · 留空保留原值</small></div>
          {times.map(({key,title,original},index)=><label key={key} className="scene-fragment-mapping">
            <span>{title} · 原 {original} ms</span>
            <input aria-label={`本次时长 ${index+1} · ${title}（毫秒）`} type="text" inputMode="numeric"
              placeholder={String(original)} value={durations[key]??''}
              onChange={event=>{setDurations({...durations,[key]:event.target.value});setNotice(undefined);}} />
          </label>)}
        </>}
        {take?.assetIds.length? <h3>对应素材</h3>:null}
        {take?.assetIds.map(id=>{
          const reference=fragment!.assets.find(asset=>asset.id===id);
          const candidates=assets.filter(asset=>!reference?.kind||asset.kind===reference.kind);
          return <label key={id}>{reference?.name??id}<select aria-label={`对应素材 ${reference?.name??id}`}
            value={fragmentMappedValue(assetMap,id)??(candidates.some(asset=>asset.id===id)?id:'')} onChange={event=>setAssetMap({...assetMap,[id]:event.target.value})}>
            <option value="">选择同类型素材</option>
            {candidates.map(asset=><option value={asset.id} key={asset.id}>{asset.name}{asset.id===id?' · 原素材':''}</option>)}
          </select></label>;
        })}
        {take?.slots.length? <h3>对应人物槽位</h3>:null}
        {take?.slots.map(slot=><label key={slot}>{slot}<input aria-label={`对应人物槽位 ${slot}`} value={fragmentMappedValue(slots,slot)??slot}
          onChange={event=>setSlots({...slots,[slot]:event.target.value})}/></label>)}
        {take?.voices.flatMap(voice=>voice.markers.map((marker,index)=>{
          const id=fragmentMarkerKey(voice,index),target=blocks[indices.get(mapping.lines[marker.line]??'')??-1];
          return <label key={id}>词标记「{marker.phrase}」<input aria-label={`对应词标记 ${marker.phrase}`} value={phrases[id]??marker.phrase}
            onChange={event=>setPhrases({...phrases,[id]:event.target.value})}/>{target&&<small>目标台词 · {target.line.text.slice(0,100)}</small>}</label>;
        }))}
        {take?.count? <p className="scene-fragment-summary">将向 {take.anchors.length} 处台词加入 {take.count} 个动作或片段。</p>:null}
      </section>
    </>}
    </div>
    {notice&&<p className="scene-fragment-notice" role={notice.error?'alert':'status'}>{notice.text}</p>}
    <footer><small>{view==='save'?'片段库随工程保存。':'加入后可在时间轴调整、静音试看或撤销。'}</small>
      <button type="button" className="scene-timeline-primary" disabled={view==='save'?!!library.error||!onLibraryChange||!saveCount||!name.trim():!take?.count}
        onClick={view==='save'?save:()=>run(()=>{if(fragment)onTake(fragment,takeTracks,mapping);})}>{view==='save'?'保存到片段库':'加入时间轴草稿'}</button>
    </footer>
  </div>;
}
