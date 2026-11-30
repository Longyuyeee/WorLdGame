import {CHARACTER_TRACK_INSPIRATIONS} from './character-track-recipe-catalog';
import {validateCharacterTrackRecipe,validateCharacterTrackRecipeSettings,type CharacterTrackRecipe,type CharacterTrackRecipeSettings} from './character-track-recipes';
export type GroupTrackRecipeSource={readonly kind:'builtin';readonly id:string}|{readonly kind:'personal';readonly recipe:CharacterTrackRecipe};
export interface GroupTrackRecipeAssignment {readonly source:GroupTrackRecipeSource;readonly segment:number;readonly settings:CharacterTrackRecipeSettings;}
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
export function validGroupTrackRecipeSource(v:unknown):v is GroupTrackRecipeSource {
 return object(v) && (v.kind==='builtin'?keys(v,['kind','id']) && CHARACTER_TRACK_INSPIRATIONS.some(p=>p.id===v.id):v.kind==='personal' && keys(v,['kind','recipe']) && validateCharacterTrackRecipe(v.recipe));
}
export function validGroupTrackRecipeAssignment(v:unknown):v is GroupTrackRecipeAssignment {
 return object(v) && keys(v,['source','segment','settings']) && validGroupTrackRecipeSource(v.source) && typeof v.segment==='number' && Number.isInteger(v.segment) && v.segment>=0 && v.segment<6 && validateCharacterTrackRecipeSettings(v.settings);
}
