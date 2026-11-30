import {createContext,useCallback,useMemo,useRef,type ReactNode} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import {readCharacterPhaseRecipes,writeCharacterPhaseRecipes,type CharacterPhaseRecipe} from './character-phase-recipes';
export const CharacterPhaseRecipeLibraryContext=createContext<{items:readonly CharacterPhaseRecipe[];error:string;save:(recipe:CharacterPhaseRecipe,replace?:boolean)=>void;remove:(name:string)=>void}|null>(null);
export function CharacterPhaseRecipeLibraryProvider({project,onProjectChange,children}:{project:CanonicalProject;onProjectChange:(project:CanonicalProject)=>void;children:ReactNode}){
 const data=useMemo(()=>{try{return {items:readCharacterPhaseRecipes(project),error:''};}catch(e){return {items:[],error:(e as Error).message};}},[project]),latest=useRef({project,onProjectChange,data});latest.current={project,onProjectChange,data};
 const save=useCallback((recipe:CharacterPhaseRecipe,replace=false)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);const exists=v.data.items.some(r=>r.name===recipe.name);if(exists&&!replace)throw Error('配方名称已使用，请改名或明确更新同名配方。');v.onProjectChange(writeCharacterPhaseRecipes(v.project,exists?v.data.items.map(r=>r.name===recipe.name?recipe:r):[...v.data.items,recipe]));},[]);
 const remove=useCallback((name:string)=>{const v=latest.current;if(v.data.error)throw Error(v.data.error);v.onProjectChange(writeCharacterPhaseRecipes(v.project,v.data.items.filter(r=>r.name!==name)));},[]);
 const value=useMemo(()=>({...data,save,remove}),[data,save,remove]);return <CharacterPhaseRecipeLibraryContext.Provider value={value}>{children}</CharacterPhaseRecipeLibraryContext.Provider>;
}
