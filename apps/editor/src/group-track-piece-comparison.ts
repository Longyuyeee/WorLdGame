import {STORY_POSE_AXES,storyMotionReactionSteps,type StoryPoseAxis} from '@world-studio/story-language';
import type {GroupCastDraft} from './character-group-cast';
import {castEditKey} from './group-cast-editing';
import {captureCharacterTrackRecipeSource,newCharacterTrackRecipeSettings} from './character-track-recipes';
import {setCharacterReactionSteps} from './character-reaction-sequence';
import {evaluateGroupTrackRecipeStack} from './group-track-recipe-stack';
import {GROUP_TRACK_PIECE_LIMIT,type GroupTrackRecipeStack,type GroupTrackRecipePiece} from './group-track-recipe-stack-settings';

export type GroupPieceComparisonMode='before'|'after'|'final';

export function groupTrackPieceComparison(stack:GroupTrackRecipeStack,id:string) {
 const result=evaluateGroupTrackRecipeStack(stack),change=result.changes.find(p=>p.id===id);
 if(!change || !result.fragment)throw Error('先启用此片段并修正组合，再对照结果。');
 const final=storyMotionReactionSteps(result.fragment.motion)[change.segment]?.clip;
 if(!final)throw Error('目标反应段已不存在，请重新选择。');
 return {segment:change.segment,before:change.before ?? null,after:change.after,final};
}

/** Comparison changes only a disposable preview draft, ahead of the normal group timing pipeline. */
export function groupTrackPieceComparisonPreview(draft:GroupCastDraft,slot:string,stack:GroupTrackRecipeStack,id:string,mode:GroupPieceComparisonMode):GroupCastDraft {
 if(mode==='final')return draft;
 const comparison=groupTrackPieceComparison(stack,id),clip=comparison[mode];
 if(!clip)throw Error('此片段创建了新反应，创建前没有这一段可试看。');
 const effect=draft.effects?.[slot],rule=effect?.rules?.reaction,fragment=rule?.fragment;
 if(!effect || !rule || !fragment || !storyMotionReactionSteps(fragment.motion)[comparison.segment])throw Error('当前人物的组合预览已失效，请重新选择。');
 const steps=storyMotionReactionSteps(fragment.motion).map((step,i)=>i===comparison.segment?{...step,clip}:step);
 return {...draft,effects:{...draft.effects,[slot]:{...effect,rules:{...effect.rules,reaction:{...rule,fragment:{...fragment,motion:setCharacterReactionSteps(fragment.motion,steps)}}}}}};
}

/** Explicitly freeze chosen final axes in a new last contribution; keep every earlier donor editable. */
export function takeOverGroupTrackPieceAxes(stack:GroupTrackRecipeStack,id:string,axes:readonly StoryPoseAxis[],name:string) {
 if(stack.pieces.length>=GROUP_TRACK_PIECE_LIMIT)throw Error('每人最多12个组合片段，请先移除一个片段。');
 if(!axes.length || axes.some(a=>!STORY_POSE_AXES.includes(a)) || new Set(axes).size!==axes.length)throw Error('请选择至少一条不同的轨道。');
 const title=name.trim();if(!title || title.length>60)throw Error('请填写1–60字的独立片段名称。');
 const comparison=groupTrackPieceComparison(stack,id),source=captureCharacterTrackRecipeSource(comparison.final);
 let n=1;while(stack.pieces.some(p=>p.id===`piece_${n}`))n++;
 const settings={...newCharacterTrackRecipeSettings(),axes:STORY_POSE_AXES.filter(a=>axes.includes(a))};
 const piece:GroupTrackRecipePiece={id:`piece_${n}`,enabled:true,placement:'replace',segment:comparison.segment,delay:null,settings,source:{kind:'personal',recipe:{name:title,sourceName:`第${comparison.segment+1}段最终轨道`,source,settings:structuredClone(settings)}}};
 const next:GroupTrackRecipeStack={...stack,pieces:[...stack.pieces,piece]};
 if(castEditKey(evaluateGroupTrackRecipeStack(next).fragment)!==castEditKey(evaluateGroupTrackRecipeStack(stack).fragment))throw Error('无法保持当前组合画面，当前来源保持；请先检查独立轨道。');
 return {stack:next,piece};
}
