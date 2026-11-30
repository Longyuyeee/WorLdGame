import {storyMotionReactionSteps} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {captureCharacterTrackRecipeSource,newCharacterTrackRecipeSettings,validateCharacterTrackRecipe,type CharacterTrackRecipe} from './character-track-recipes';
import {evaluateGroupTrackRecipeStack,groupTrackPieceName} from './group-track-recipe-stack';
import type {GroupTrackRecipeStack} from './group-track-recipe-stack-settings';

/** Reuse either this contribution's fixed donor/settings, or the final raw segment. Never bake group speed twice. */
export function groupTrackPieceRecipe(stack:GroupTrackRecipeStack,pieceId:string,name:string,kind:'contribution'|'result'):CharacterTrackRecipe {
 const piece=stack.pieces.find(p=>p.id===pieceId),result=evaluateGroupTrackRecipeStack(stack),change=result.changes.find(p=>p.id===pieceId);
 if(!piece || !change || !result.fragment)throw Error('先启用此片段并修正组合，再保存配方。');
 const final=storyMotionReactionSteps(result.fragment.motion)[change.segment]?.clip;
 if(!final)throw Error('当前目标段已不存在，请重新选择。');
 const source=kind==='result'?captureCharacterTrackRecipeSource(final):piece.source.kind==='personal'?structuredClone(piece.source.recipe.source):characterTrackInspirationClip(piece.source.id,change.after.shape?.unit ?? 'px');
 const recipe:CharacterTrackRecipe={name:name.trim(),sourceName:kind==='result'?`第${change.segment+1}段组合结果`:groupTrackPieceName(piece),source,settings:kind==='result'?{...newCharacterTrackRecipeSettings(),duration:'source',repeat:true}:structuredClone(piece.settings)};
 if(!validateCharacterTrackRecipe(recipe))throw Error('请填写1–60字的配方名称，并检查来源和设置。');
 return recipe;
}
