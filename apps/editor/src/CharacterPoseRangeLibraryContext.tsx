import {CharacterTrackFragmentLibraryProvider} from './CharacterTrackFragmentLibraryContext';
import {CharacterTrackRecipeLibraryProvider} from './CharacterTrackRecipeLibraryContext';
import {createContext,useCallback,useMemo,useRef,type ReactNode} from "react";
import type {CanonicalProject} from "@world-studio/project-domain";
import {readCharacterPoseRanges,writeCharacterPoseRanges,type CharacterPoseRange} from "./character-pose-ranges";
export const CharacterPoseRangeLibraryContext=createContext<{items:readonly CharacterPoseRange[];error:string;save:(range:CharacterPoseRange,replace?:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterPoseRangeLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}) {
  const data=useMemo(()=>{try{return {items:readCharacterPoseRanges(project),error:""};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
  const save=useCallback((range:CharacterPoseRange,replace=false)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(r=>r.name === range.name);if(exists && !replace)throw Error("区间名称已使用，请改名或选择更新同名区间。");const items=exists?v.data.items.map(r=>r.name === range.name?range:r):[...v.data.items,range];v.onProjectChange(writeCharacterPoseRanges(v.project,items));},[]);
  const remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writeCharacterPoseRanges(v.project,v.data.items.filter(r=>r.name !== name)));},[]);
  const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterTrackRecipeLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterTrackFragmentLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterPoseRangeLibraryContext.Provider value={value}>{children}</CharacterPoseRangeLibraryContext.Provider></CharacterTrackFragmentLibraryProvider></CharacterTrackRecipeLibraryProvider>;
}
