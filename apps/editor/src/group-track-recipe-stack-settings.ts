import {validateCharacterMotionFragment,type CharacterMotionFragment} from './character-motion-fragments';
import {validateCharacterTrackRecipeSettings,type CharacterTrackRecipeSettings} from './character-track-recipes';
import {validGroupTrackRecipeSource,type GroupTrackRecipeSource} from './group-track-recipe-settings';
import type {StoryMotionPhaseMode} from '@world-studio/story-language';

export const GROUP_TRACK_PIECE_LIMIT=12;
export interface GroupTrackRecipePiece {
 readonly id:string;readonly enabled:boolean;readonly source:GroupTrackRecipeSource;
 readonly placement:'replace'|'append';readonly segment:number;readonly delay:number|null;
 readonly settings:CharacterTrackRecipeSettings;
}
export interface GroupTrackRecipeStack {
 readonly version:1;readonly base:CharacterMotionFragment|null;readonly mode:StoryMotionPhaseMode;
 readonly pieces:readonly GroupTrackRecipePiece[];
}
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
export function validGroupTrackRecipePiece(v:unknown):v is GroupTrackRecipePiece {
 return object(v) && keys(v,['id','enabled','source','placement','segment','delay','settings']) && typeof v.id==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u.test(v.id) && typeof v.enabled==='boolean' && validGroupTrackRecipeSource(v.source) && ['replace','append'].includes(String(v.placement)) && typeof v.segment==='number' && Number.isInteger(v.segment) && v.segment>=0 && v.segment<6 && (v.delay===null || typeof v.delay==='number' && Number.isInteger(v.delay) && v.delay>=0 && v.delay<=5000) && validateCharacterTrackRecipeSettings(v.settings);
}
export function validGroupTrackRecipeStack(v:unknown):v is GroupTrackRecipeStack {
 return object(v) && keys(v,['version','base','mode','pieces']) && v.version===1 && (v.base===null || validateCharacterMotionFragment(v.base) && v.base.phase==='reaction') && ['keep','replace','cancel'].includes(String(v.mode)) && (v.mode!=='replace' || v.base!==null) && Array.isArray(v.pieces) && v.pieces.length<=GROUP_TRACK_PIECE_LIMIT && v.pieces.every(validGroupTrackRecipePiece) && new Set(v.pieces.map(p=>p.id)).size===v.pieces.length;
}
