import {CharacterPhaseMultiPointLibraryProvider} from './CharacterPhaseMultiPointLibraryContext';
import {CharacterPoseRangeLibraryProvider} from "./CharacterPoseRangeLibraryContext";
import {CharacterPhaseRecipeLibraryProvider} from './CharacterPhaseRecipeLibraryContext';
import {CharacterPhasePointLibraryProvider} from './CharacterPhasePointLibraryContext';
import {createContext,useCallback,useMemo,useRef,type ReactNode} from "react";
import type {CanonicalProject} from "@world-studio/project-domain";
import type {StoryMotion} from "@world-studio/story-language";
import {readCharacterMotionFragments,writeCharacterMotionFragments,type CharacterMotionFragment} from "./character-motion-fragments";

export type ReactionDraftPreview=(motion:StoryMotion|null,label?:string)=>void;
export const ReactionFragmentLibraryContext=createContext<{items:readonly CharacterMotionFragment[];error:string;save:(fragment:CharacterMotionFragment)=>void}|null>(null);
/** Library data remains available when a role editor deliberately disables stage bindings. */
export function ReactionFragmentLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}) {
 const data=useMemo(()=>{try{return {items:readCharacterMotionFragments(project),error:""};}catch(e){return {items:[],error:(e as Error).message};}},[project]);
 const latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
 const save=useCallback((fragment:CharacterMotionFragment)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);if(v.data.items.some(f=>f.name===fragment.name))throw Error("片段名称已使用，请换一个名称。");v.onProjectChange(writeCharacterMotionFragments(v.project,[...v.data.items,fragment]));},[]);
 const value=useMemo(()=>({...data,save}),[data,save]);
 return <CharacterPhaseMultiPointLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterPhasePointLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterPhaseRecipeLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterPoseRangeLibraryProvider project={project} onProjectChange={onProjectChange}><ReactionFragmentLibraryContext.Provider value={value}>{children}</ReactionFragmentLibraryContext.Provider></CharacterPoseRangeLibraryProvider></CharacterPhaseRecipeLibraryProvider></CharacterPhasePointLibraryProvider></CharacterPhaseMultiPointLibraryProvider>;
}
