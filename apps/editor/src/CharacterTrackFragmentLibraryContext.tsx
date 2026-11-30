import {CharacterPoseSequenceLibraryProvider} from './CharacterPoseSequenceLibraryContext';
import {createContext,useCallback,useMemo,useRef,type ReactNode} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {readCharacterTrackFragments,writeCharacterTrackFragments,type CharacterTrackFragment} from './character-track-fragments';
export const CharacterTrackFragmentLibraryContext=createContext<{items:readonly CharacterTrackFragment[];error:string;save:(fragment:CharacterTrackFragment,replace?:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterTrackFragmentLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}) {
  const data=useMemo(()=>{try{return {items:readCharacterTrackFragments(project),error:''};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
  const save=useCallback((fragment:CharacterTrackFragment,replace=false)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(f=>f.name===fragment.name);if(exists && !replace)throw Error('片段名称已使用，请改名或明确更新同名片段。');v.onProjectChange(writeCharacterTrackFragments(v.project,exists?v.data.items.map(f=>f.name===fragment.name?fragment:f):[...v.data.items,fragment]));},[]);
  const remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writeCharacterTrackFragments(v.project,v.data.items.filter(f=>f.name!==name)));},[]);
  const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterPoseSequenceLibraryProvider project={project} onProjectChange={onProjectChange}><CharacterTrackFragmentLibraryContext.Provider value={value}>{children}</CharacterTrackFragmentLibraryContext.Provider></CharacterPoseSequenceLibraryProvider>;
}
