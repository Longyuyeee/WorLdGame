import {STORY_POSE_AXES,type StoryPoseAxis,type StoryMotionTrackPoint,type StoryMotionClip} from '@world-studio/story-language';
import {captureCharacterTrackRecipeSource,newCharacterTrackRecipeSettings} from './character-track-recipes';
import {characterPoseTracks,editCharacterPoseTrack,insertCharacterPoseTrackPoint,withCharacterPoseTracks} from './character-pose-tracks';
import {evaluateGroupTrackRecipeStack,groupTrackPieceName} from './group-track-recipe-stack';
import type {GroupTrackRecipeStack,GroupTrackRecipePiece} from './group-track-recipe-stack-settings';
import {castEditKey} from './group-cast-editing';

export function groupTrackPieceContributions(stack:GroupTrackRecipeStack,segment:number) {
 const result=evaluateGroupTrackRecipeStack(stack);
 return STORY_POSE_AXES.map(axis=>{let value:string|null=null,timing:string|null=null,easing:string|null=null;
  const contributors=result.changes.filter(c=>c.segment===segment).map(c=>stack.pieces.find(p=>p.id===c.id)!).filter(p=>p.settings.axes.includes(axis));
  for(const p of contributors){if(p.settings.mode!=='timing')value=p.id;if(p.settings.mode!=='values')timing=p.id;if(p.settings.easing!=='keep')easing=p.id;}
  return {axis,value,timing,easing,contributors:contributors.map(p=>p.id)};
 });
}
export function groupTrackPieceEditability(stack:GroupTrackRecipeStack,id:string,axis:StoryPoseAxis) {
 const result=evaluateGroupTrackRecipeStack(stack),piece=stack.pieces.find(p=>p.id===id),change=result.changes.find(c=>c.id===id);
 if(!piece?.enabled || !change)return {allowed:false,reason:'此片段尚未启用。',owner:null};
 if(!piece.settings.axes.includes(axis))return {allowed:false,reason:'此片段未取用这条轨道。',owner:null};
 const contributors=groupTrackPieceContributions(stack,change.segment).find(c=>c.axis===axis)!.contributors,last=contributors.at(-1)!;
 if(last!==id)return {allowed:false,reason:'后续片段仍在修改这条轨道，请前往最后一个片段编辑，或先跳过它。',owner:last};
 return {allowed:true,reason:'此片段是这条轨道的最后一个处理者。',owner:id};
}
/** Explicit snapshot conversion. Only this contribution is replaced; its current output stays identical. */
export function materializeGroupTrackPiece(stack:GroupTrackRecipeStack,id:string):GroupTrackRecipePiece {
 const piece=stack.pieces.find(p=>p.id===id),change=evaluateGroupTrackRecipeStack(stack).changes.find(c=>c.id===id);
 if(!piece || !change)throw Error('先启用片段并修正组合，再建立独立来源。');
 const settings={...newCharacterTrackRecipeSettings(),axes:[...piece.settings.axes],duration:piece.settings.duration,speed:100,repeat:piece.settings.repeat};
 const source=captureCharacterTrackRecipeSource(change.after),name=piece.source.kind==='personal'?piece.source.recipe.name:`自定${groupTrackPieceName(piece)}`.slice(0,60);
 return {...piece,source:{kind:'personal',recipe:{name,sourceName:piece.source.kind==='personal'?piece.source.recipe.sourceName:groupTrackPieceName(piece),source,settings:structuredClone(settings)}},settings};
}
export function groupTrackPieceEditableSource(piece:GroupTrackRecipePiece) {
 const s=piece.settings;
 if(piece.source.kind!=='personal' || s.mode!=='tracks' || s.mirrorX || s.mirrorY || s.reinterpretUnit || s.speed!==100 || s.easing!=='source' || STORY_POSE_AXES.some(a=>s.amount[a]!==100))throw Error('请先建立此片段的独立编辑来源。');
 return piece.source.recipe.source;
}
export function editGroupTrackPieceNode(stack:GroupTrackRecipeStack,id:string,axis:StoryPoseAxis,index:number,patch:Partial<StoryMotionTrackPoint>) {
 const permission=groupTrackPieceEditability(stack,id,axis);if(!permission.allowed)throw Error(permission.reason);
 const piece=stack.pieces.find(p=>p.id===id)!,source=groupTrackPieceEditableSource(piece),clip=editCharacterPoseTrack(source,axis,index,patch);
 return replaceSource(piece,clip);
}
function replaceSource(piece:GroupTrackRecipePiece,source:StoryMotionClip):GroupTrackRecipePiece {if(piece.source.kind!=='personal')throw Error('请先建立独立编辑来源。');return {...piece,source:{kind:'personal',recipe:{...piece.source.recipe,source}}};}
/** Timeline operations may change only editable tracks, never timing policy, unit, pivot or another contribution. */
export function writeGroupTrackPieceTracks(stack:GroupTrackRecipeStack,id:string,candidate:StoryMotionClip):GroupTrackRecipePiece {
 const piece=stack.pieces.find(p=>p.id===id);if(!piece)throw Error('此片段已不存在，请重新选择。');
 const source=groupTrackPieceEditableSource(piece);if(!candidate.shape?.tracks)throw Error('时间轴需要完整独立轨道。');
 const next=withCharacterPoseTracks(source,candidate.shape.tracks);
 if(castEditKey(next)!==castEditKey(candidate))throw Error('时间轴只修改节点；周期、次数、单位和动作中心请回配方参数调整。');
 const before=characterPoseTracks(source),after=characterPoseTracks(next);let changed=false;
 for(const axis of STORY_POSE_AXES){if(castEditKey(before[axis])===castEditKey(after[axis]))continue;const permission=groupTrackPieceEditability(stack,id,axis);if(!permission.allowed)throw Error(permission.reason);changed=true;}
 return changed?replaceSource(piece,next):piece;
}
export function changeGroupTrackPieceNodes(stack:GroupTrackRecipeStack,id:string,axis:StoryPoseAxis,action:{kind:'insert';at:number}|{kind:'remove';index:number}) {
 const permission=groupTrackPieceEditability(stack,id,axis);if(!permission.allowed)throw Error(permission.reason);
 const piece=stack.pieces.find(p=>p.id===id)!,source=groupTrackPieceEditableSource(piece),tracks=characterPoseTracks(source);
 if(action.kind==='remove' && (action.index<=0 || action.index>=tracks[axis].length-1))throw Error('起止节点固定为原姿态。');
 const clip=action.kind==='insert'?insertCharacterPoseTrackPoint(source,axis,action.at):withCharacterPoseTracks(source,{...tracks,[axis]:tracks[axis].filter((_,i)=>i!==action.index)});
 return replaceSource(piece,clip);
}
