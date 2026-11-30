import {useCallback,useContext,useMemo,useRef} from 'react';
import {STORY_POSE_AXES,type StoryMotionClip,type StoryPoseAxis} from '@world-studio/story-language';
import {CharacterTrackSelectionWorkspace} from './CharacterTrackSelectionWorkspace';
import {MotionEditingViewContext,type CharacterTrackTimelineBinding,type CharacterTrackPoseBinding} from './motion-editing-view';
import {groupTrackPieceEditableSource,groupTrackPieceEditability,writeGroupTrackPieceTracks} from './group-track-piece-editing';
import type {GroupTrackRecipeStack,GroupTrackRecipePiece} from './group-track-recipe-stack-settings';

export function GroupTrackPieceTimeline({scope,stack,piece,onChange,onPreview,onBind,onPose,onSeek,onInspect,onMaterialize,initialProgress=0}:{scope:string;stack:GroupTrackRecipeStack;piece:GroupTrackRecipePiece;onChange:(piece:GroupTrackRecipePiece)=>void;onPreview:(piece:GroupTrackRecipePiece|null,label?:string)=>void;onBind:(binding:CharacterTrackTimelineBinding|null,owner:string)=>void;onPose:(binding:CharacterTrackPoseBinding|null,owner:string)=>void;onSeek:(time:number,owner:string)=>void;onInspect:(axis:StoryPoseAxis,index:number)=>void;onMaterialize:()=>void;initialProgress?:number}) {
 const parent=useContext(MotionEditingViewContext),latest=useRef({stack,piece,onPreview,onBind,onPose,onSeek});latest.current={stack,piece,onPreview,onBind,onPose,onSeek};
 const bind=useCallback((binding:CharacterTrackTimelineBinding|null,owner:string)=>latest.current.onBind(binding,owner),[]),seek=useCallback((time:number,owner:string)=>latest.current.onSeek(time,owner),[]);
 const bindPose=useCallback((binding:CharacterTrackPoseBinding|null,owner:string)=>latest.current.onPose(binding,owner),[]);
 const preview=useCallback((clip:StoryMotionClip|null,label:string)=>{const v=latest.current;v.onPreview(clip?writeGroupTrackPieceTracks(v.stack,v.piece.id,clip):null,label);},[]);
 const values=useRef(new Map<string,unknown>()),context=useMemo(()=>({values:parent?.values ?? values.current,scope:`${parent?.scope ?? 'group'}/${scope}`,bindPath:()=>{},bindTrackTimeline:bind,bindTrackPose:bindPose,seekTrackTimeline:seek,previewPoseClip:preview}),[parent?.values,parent?.scope,scope,bind,bindPose,seek,preview]);
 let clip:StoryMotionClip|undefined;try{clip=groupTrackPieceEditableSource(piece);}catch{/* Converting the donor remains an explicit author action. */}
 if(!clip)return <section className='group-piece-timeline'><p>先建立独立来源，再在四轨时间轴中批量编辑。原来源和调法可在本次组合草稿中撤销恢复。</p><button type='button' onClick={onMaterialize}>建立独立来源并编辑时间轴</button></section>;
 const restrictions=Object.fromEntries(STORY_POSE_AXES.flatMap(axis=>{const status=groupTrackPieceEditability(stack,piece.id,axis);return status.allowed?[]:[[axis,status.reason]];}));
 return <section className='group-piece-timeline' aria-label='组合片段完整时间轴'><p>只编辑此片段拥有的轨道；锁住的轨道可到“轨道来源”查看。精调节点后可返回保留的选区。</p><MotionEditingViewContext.Provider value={context}><CharacterTrackSelectionWorkspace prefix='组合时间轴' clip={clip} restrictions={restrictions} initialPlayhead={initialProgress} onChange={value=>onChange(writeGroupTrackPieceTracks(stack,piece.id,value))} onInspect={onInspect}/></MotionEditingViewContext.Provider></section>;
}
