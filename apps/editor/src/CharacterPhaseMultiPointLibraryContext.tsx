import {createContext,useCallback,useMemo,useRef,type ReactNode} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {readPhaseMultiPoints,writePhaseMultiPoints,type NamedPhaseMultiPoints} from './character-phase-multi-points';
export const CharacterPhaseMultiPointLibraryContext=createContext<{items:readonly NamedPhaseMultiPoints[];error:string;save:(item:NamedPhaseMultiPoints,replace?:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterPhaseMultiPointLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(p:CanonicalProject)=>void;children:ReactNode}){
 const data=useMemo(()=>{try{return {items:readPhaseMultiPoints(project),error:''};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
 const save=useCallback((item:NamedPhaseMultiPoints,replace=false)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(x=>x.name===item.name);if(exists&&!replace)throw Error('多维片段名称已使用，请改名或明确更新。');v.onProjectChange(writePhaseMultiPoints(v.project,exists?v.data.items.map(x=>x.name===item.name?item:x):[...v.data.items,item]));},[]),remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writePhaseMultiPoints(v.project,v.data.items.filter(x=>x.name!==name)));},[]);
 const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterPhaseMultiPointLibraryContext.Provider value={value}>{children}</CharacterPhaseMultiPointLibraryContext.Provider>;
}
