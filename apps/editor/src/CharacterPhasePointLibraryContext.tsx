import {createContext,useCallback,useMemo,useRef,type ReactNode} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {readPhasePointFragments,writePhasePointFragments,type NamedPhasePointFragment} from './character-phase-point-fragments';
export const CharacterPhasePointLibraryContext=createContext<{items:readonly NamedPhasePointFragment[];error:string;save:(item:NamedPhasePointFragment,replace?:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterPhasePointLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}){
 const data=useMemo(()=>{try{return {items:readPhasePointFragments(project),error:''};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
 const save=useCallback((item:NamedPhasePointFragment,replace=false)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(r=>r.name===item.name);if(exists&&!replace)throw Error('片段名称已使用，请改名或明确更新同名片段。');v.onProjectChange(writePhasePointFragments(v.project,exists?v.data.items.map(r=>r.name===item.name?item:r):[...v.data.items,item]));},[]);
 const remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writePhasePointFragments(v.project,v.data.items.filter(r=>r.name!==name)));},[]);
 const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterPhasePointLibraryContext.Provider value={value}>{children}</CharacterPhasePointLibraryContext.Provider>;
}
