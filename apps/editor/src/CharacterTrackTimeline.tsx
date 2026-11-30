import {useId,useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import {STORY_POSE_AXES,type StoryMotionClip,type StoryPoseAxis} from '@world-studio/story-language';
import {POSE_TRACK_NAMES,characterPoseTracks} from './character-pose-tracks';
import {selectCharacterTrackBand,transformCharacterTracks,type CharacterTrackSelection} from './character-track-selection';
import {FULL_TRACK_VIEW,snapCharacterTrackTime,trackTimeX,trackXTime,type CharacterTrackViewport,type CharacterTrackSnap} from './character-track-time-view';

interface TimelineProps {
  prefix:string;clip:StoryMotionClip;selection:CharacterTrackSelection;locked:readonly StoryPoseAxis[];
  view?:CharacterTrackViewport;snap?:CharacterTrackSnap;playhead?:number;unit?:'percent'|'ms';
  onSeek?:(time:number)=>void;onSelection:(v:CharacterTrackSelection)=>void;
  onChange:(clip:StoryMotionClip,selection:CharacterTrackSelection)=>void;
  onInspect:(axis:StoryPoseAxis,index:number)=>void;onError:(text:string)=>void;
}
type Gesture={pointer:number;element:SVGElement;original:CharacterTrackSelection;selection:CharacterTrackSelection;start:{x:number;y:number};end:{x:number;y:number};kind:'move'|'band'|'seek';mode:'replace'|'add'|'subtract';clip:StoryMotionClip;time:number;snapAt?:number|undefined;};
export function CharacterTrackTimeline({prefix,clip,selection,locked,view=FULL_TRACK_VIEW,snap={mode:'off',grid:5},playhead=0,unit='percent',onSeek,onSelection,onChange,onInspect,onError}:TimelineProps) {
  const tracks=characterPoseTracks(clip),svg=useRef<SVGSVGElement>(null),drag=useRef<Gesture|null>(null),anchor=useRef<{axis:StoryPoseAxis;index:number}|null>(null),[gesture,setGesture]=useState<Gesture|null>(null),clipId=useId();
  const x=(at:number)=>trackTimeX(at,view),time=(at:number)=>Math.max(0,Math.min(100,trackXTime(at,view)));
  const cancel=()=>{const g=drag.current;drag.current=null;setGesture(null);if(g?.element.hasPointerCapture(g.pointer))g.element.releasePointerCapture(g.pointer);};
  useLayoutEffect(()=>{cancel();},[JSON.stringify(clip),locked.join(','),view.start,view.end,snap.mode,snap.grid]);
  useLayoutEffect(()=>()=>{const g=drag.current;drag.current=null;if(g?.element.hasPointerCapture(g.pointer))g.element.releasePointerCapture(g.pointer);},[]);
  const point=(e:PointerEvent<SVGElement>)=>{const el=svg.current,matrix=el?.getScreenCTM();if(!el || !matrix)return null;const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(matrix.inverse());};
  const shown=gesture?.kind==='move'?characterPoseTracks(gesture.clip):tracks,chosen=gesture?.selection ?? selection;
  const toggle=(axis:StoryPoseAxis,index:number)=>{const old=selection[axis] ?? [];return {...selection,[axis]:old.includes(index)?old.filter(i=>i!==index):[...old,index].sort((a,b)=>a-b)};};
  const pick=(axis:StoryPoseAxis,index:number,e:{shiftKey?:boolean;ctrlKey?:boolean;metaKey?:boolean}):CharacterTrackSelection=>{
    if(e.ctrlKey || e.metaKey)return toggle(axis,index);
    const a=anchor.current;if(e.shiftKey && a){const first=Math.min(STORY_POSE_AXES.indexOf(a.axis),STORY_POSE_AXES.indexOf(axis)),last=Math.max(STORY_POSE_AXES.indexOf(a.axis),STORY_POSE_AXES.indexOf(axis)),at=tracks[a.axis][Math.min(a.index,tracks[a.axis].length-1)]!.at;return selectCharacterTrackBand(tracks,selection,Math.min(at,tracks[axis][index]!.at),Math.max(at,tracks[axis][index]!.at),STORY_POSE_AXES.slice(first,last+1),'add',locked);}
    anchor.current={axis,index};return selection[axis]?.includes(index)?selection:{[axis]:[index]};
  };
  const move=(e:PointerEvent<SVGElement>)=>{
    const g=drag.current,p=point(e);if(!g || !p || e.pointerId!==g.pointer)return;
    try{let next:Gesture;
      if(g.kind==='seek'){const hit=snapCharacterTrackTime(time(p.x),view,e.altKey?{...snap,mode:'off'}:snap,tracks,{},locked);onSeek?.(hit.time);next={...g,end:p,...(hit.kind?{snapAt:hit.time}:{snapAt:undefined})};}
      else if(g.kind==='move'){
        const raw=g.time+trackXTime(p.x,view)-trackXTime(g.start.x,view),hit=snapCharacterTrackTime(raw,view,e.altKey?{...snap,mode:'off'}:snap,tracks,g.original,locked,playhead),result=transformCharacterTracks(clip,g.original,{kind:'move',delta:hit.time-g.time,clamp:true},locked);
        const axis=STORY_POSE_AXES.find(a=>!locked.includes(a) && g.original[a]?.length)!,index=g.original[axis]![0]!,actual=g.time+characterPoseTracks(result.clip)[axis][index]!.at-tracks[axis][index]!.at;
        next={...g,end:p,clip:result.clip,snapAt:hit.kind && Math.abs(actual-hit.time)<.011?hit.time:undefined};
      }else{
        const axes=STORY_POSE_AXES.filter((_,i)=>48+i*42>=Math.min(g.start.y,p.y) && 48+i*42<=Math.max(g.start.y,p.y)),selected=selectCharacterTrackBand(tracks,g.original,Math.min(time(g.start.x),time(p.x)),Math.max(time(g.start.x),time(p.x)),axes,g.mode,locked);
        next={...g,end:p,selection:selected};
      }
      drag.current=next;setGesture(next);
    }catch(error){onError((error as Error).message);}
  };
  const finish=(e:PointerEvent<SVGElement>,aborted=false)=>{const g=drag.current;if(!g || g.pointer!==e.pointerId)return;cancel();if(aborted){if(g.kind==='seek')onSeek?.(g.time);return;}if(g.kind==='band')onSelection(g.selection);else if(g.kind==='move' && JSON.stringify(g.clip)!==JSON.stringify(clip)){const axis=STORY_POSE_AXES.find(a=>!locked.includes(a) && g.original[a]?.length)!,index=g.original[axis]![0]!;onChange(g.clip,g.selection);onSeek?.(g.time+characterPoseTracks(g.clip)[axis][index]!.at-tracks[axis][index]!.at);}};
  const beginSeek=(e:PointerEvent<SVGElement>)=>{if(!onSeek || e.button!==0)return;const p=point(e);if(!p)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);const g:Gesture={pointer:e.pointerId,element:e.currentTarget,original:selection,selection,start:p,end:p,kind:'seek',mode:'replace',clip,time:playhead};drag.current=g;setGesture(g);onSeek(snapCharacterTrackTime(time(p.x),view,e.altKey?{...snap,mode:'off'}:snap,tracks,{},locked).time);};
  const visible=(at:number)=>at>=view.start-.001 && at<=view.end+.001,ticks=Array.from({length:5},(_,i)=>view.start+(view.end-view.start)*i/4);
  const grid=snap.mode==='grid' || snap.mode==='both'?Array.from({length:Math.min(1001,Math.ceil((view.end-view.start)/snap.grid)+1)},(_,i)=>Math.ceil(view.start/snap.grid)*snap.grid+i*snap.grid).filter(visible):[];
  return <svg ref={svg} className='character-track-timeline' viewBox='0 0 640 222' aria-label={`${prefix}四轨共同时间轴`} onKeyDown={e=>{if(e.key==='Escape' && drag.current){e.preventDefault();e.stopPropagation();const g=drag.current;cancel();if(g.kind==='seek')onSeek?.(g.time);}}} onPointerDown={e=>{
    if(e.button!==0 || (e.target as Element).closest('[data-track-node],[data-track-ruler]'))return;
    const p=point(e);if(!p || p.x<120 || p.x>600 || p.y<24 || p.y>194)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
    const g:Gesture={pointer:e.pointerId,element:e.currentTarget,original:selection,selection:e.altKey || e.shiftKey || e.ctrlKey || e.metaKey?selection:{},start:p,end:p,kind:'band',mode:e.altKey?'subtract':e.shiftKey || e.ctrlKey || e.metaKey?'add':'replace',clip,time:time(p.x)};drag.current=g;setGesture(g);
  }} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
    <defs><clipPath id={clipId}><rect x='116' y='24' width='488' height='170'/></clipPath></defs>
    <rect x='120' y='24' width='480' height='170' className='track-time-background'/>
    {grid.map(at=><path key={at} d={`M${x(at)} 24V194`} className='track-time-minor-grid'/>)}
    {ticks.map(at=><g key={at}><path d={`M${x(at)} 24V194`} className='track-time-grid'/><text x={x(at)} y='216' textAnchor='middle'>{unit==='ms'?`${Number((at*clip.duration/100).toFixed(1))}ms`:`${Number(at.toFixed(2))}%`}</text></g>)}
    {STORY_POSE_AXES.map((axis,r)=><g key={axis} className={`track-time-row track-time-${axis}`} data-track-locked={locked.includes(axis)}><text x='3' y={52+r*42}>{POSE_TRACK_NAMES[axis]}</text><path d={`M120 ${48+r*42}H600`} className='track-time-line'/><g clipPath={`url(#${clipId})`}>{shown[axis].map((p,i)=>{
      if(!visible(p.at))return null;const endpoint=i===0 || i===shown[axis].length-1,disabled=endpoint || locked.includes(axis);
      return <g key={i} data-track-node={axis} role='button' tabIndex={0} aria-label={`${prefix}${POSE_TRACK_NAMES[axis]}时间节点${i+1}`} aria-pressed={!!chosen[axis]?.includes(i)} aria-disabled={disabled} transform={`translate(${x(p.at)} ${48+r*42})`}
        onClick={e=>{if(e.detail===0 && !disabled){onSeek?.(p.at);onSelection(pick(axis,i,e));}}} onDoubleClick={()=>!locked.includes(axis) && onInspect(axis,i)}
        onPointerDown={e=>{e.stopPropagation();if(e.button!==0 || disabled)return;e.preventDefault();e.currentTarget.focus();onSeek?.(p.at);const selected=pick(axis,i,e);onSelection(selected);if(e.shiftKey || e.ctrlKey || e.metaKey)return;const start=point(e);if(!start)return;e.currentTarget.setPointerCapture(e.pointerId);const g:Gesture={pointer:e.pointerId,element:e.currentTarget,original:selected,selection:selected,start,end:start,kind:'move',mode:'replace',clip,time:p.at};drag.current=g;setGesture(g);}}
        onKeyDown={e=>{if(locked.includes(axis))return;if(e.key==='Enter'){e.preventDefault();onSeek?.(p.at);onInspect(axis,i);return;}if(disabled)return;if(e.key===' '){e.preventDefault();onSeek?.(p.at);onSelection(toggle(axis,i));return;}if(!['ArrowLeft','ArrowRight','Delete','Backspace'].includes(e.key))return;e.preventDefault();try{const selected=selection[axis]?.includes(i)?selection:{[axis]:[i]},result=transformCharacterTracks(clip,selected,e.key==='Delete' || e.key==='Backspace'?{kind:'delete'}:{kind:'move',delta:(e.key==='ArrowLeft'?-.1:.1)*(e.shiftKey?10:1),clamp:true},locked);onChange(result.clip,result.selection);}catch(error){onError((error as Error).message);}}}>
        <circle r='12' className='track-time-hit'/><circle r={endpoint?3.5:5.5} className='track-time-node'/><title>{p.at}% · {Number((p.at*clip.duration/100).toFixed(2))}ms · {p.value}</title>
      </g>;
    })}</g></g>)}
    {gesture?.kind==='band' && <rect className='track-time-band' x={Math.max(120,Math.min(gesture.start.x,gesture.end.x))} y={Math.max(24,Math.min(gesture.start.y,gesture.end.y))} width={Math.abs(Math.min(600,Math.max(120,gesture.end.x))-Math.min(600,Math.max(120,gesture.start.x)))} height={Math.max(2,Math.abs(gesture.end.y-gesture.start.y))}/>}
    {gesture?.snapAt!==undefined && visible(gesture.snapAt) && <path className='track-time-snap' d={`M${x(gesture.snapAt)} 24V194`}/>}
    {onSeek && <><rect data-track-ruler='true' className='track-time-ruler' x='120' y='0' width='480' height='24' onPointerDown={beginSeek}/><rect data-track-ruler='true' className='track-time-ruler' x='120' y='194' width='480' height='28' onPointerDown={beginSeek}/>{visible(playhead) && <g data-track-ruler='true' role='slider' tabIndex={0} aria-label={`${prefix}拖动时间轴播放头`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={playhead} aria-valuetext={`${playhead}% · ${Number((playhead*clip.duration/100).toFixed(2))}ms`} onPointerDown={beginSeek} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();onSeek(Math.max(0,Math.min(100,e.key==='Home'?0:e.key==='End'?100:playhead+(e.key==='ArrowLeft'?-.1:.1)*(e.shiftKey?10:1))));}}><path className='track-time-playhead' d={`M${x(playhead)} 24V194`}/><path className='track-time-playhead-cap' d={`M${x(playhead)-6} 8h12v9l-6 7-6-7Z`}/><path className='track-time-playhead-hit' d={`M${x(playhead)} 5V194`}/></g>}</>}
  </svg>;
}
