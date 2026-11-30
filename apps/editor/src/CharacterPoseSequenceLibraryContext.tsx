import {createContext,useCallback,useMemo,useRef,type ReactNode} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {readCharacterPoseSequences,writeCharacterPoseSequences,type CharacterPoseSequence} from './character-pose-sequence';
export const CharacterPoseSequenceLibraryContext=createContext<{items:readonly CharacterPoseSequence[];error:string;save:(recipe:CharacterPoseSequence,replace:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterPoseSequenceLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}) {
 const data=useMemo(()=>{try{return {items:readCharacterPoseSequences(project),error:''};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
 const save=useCallback((recipe:CharacterPoseSequence,replace:boolean)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(s=>s.name===recipe.name);if(exists && !replace)throw Error('配方名称已使用，请改名或明确更新同名配方。');v.onProjectChange(writeCharacterPoseSequences(v.project,exists?v.data.items.map(s=>s.name===recipe.name?recipe:s):[...v.data.items,recipe]));},[]);
 const remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writeCharacterPoseSequences(v.project,v.data.items.filter(s=>s.name!==name)));},[]);
 const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterPoseSequenceLibraryContext.Provider value={value}>{children}</CharacterPoseSequenceLibraryContext.Provider>;
}
