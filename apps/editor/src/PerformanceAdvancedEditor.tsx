import {useMemo} from 'react';
import type {CanonicalProject} from '@world-studio/project-domain';
import type {StoryStatement} from '@world-studio/story-core';
import type {AssetIndex} from '@world-studio/project-persistence';
import type {P0BatchOperation} from '@world-studio/story-language';
import type {AssetLibraryReader} from './asset-library-card';
import {MotionPresetDialog} from './MotionPresetDialog';
import {BackgroundEffectDialog} from './BackgroundEffectDialog';
import {CameraEffectDialog} from './CameraEffectDialog';
import {StageEffectDialog} from './StageEffectDialog';
import {performanceAdvancedContext,performanceLibraryProject} from './performance-advanced-edit';
import type {PerformanceArrangement} from './performance-arrangement';
export function PerformanceAdvancedEditor({project,statements,lineId,sceneId,arrangement,cueId,reader,assetIndex,onImportTexture,createId,onApply,onProjectChange,onDirtyChange,onClose}:{project:CanonicalProject;statements:readonly StoryStatement[];lineId:string;sceneId:string;arrangement:PerformanceArrangement;cueId:string;reader:AssetLibraryReader|null;assetIndex?:AssetIndex|undefined;onImportTexture?:((file:File)=>Promise<string>)|undefined;createId:(prefix:string)=>string;onApply:(ops:readonly P0BatchOperation[])=>void;onProjectChange:(p:CanonicalProject)=>void;onDirtyChange:(dirty:boolean)=>void;onClose:()=>void}){
 const cue=arrangement.cues.find(c=>c.id===cueId),context=useMemo(()=>performanceAdvancedContext(project,statements,lineId,arrangement,cueId),[project,statements,lineId,arrangement,cueId]);if(!cue)return null;
 const props={project,statements:context.statements,selectedId:context.targetId,sceneId,reader,assetIndex,createId,onApply,onProjectChange:(next:CanonicalProject)=>onProjectChange(performanceLibraryProject(project,next)),onDirtyChange,onClose,scopeNotice:`本段草稿 · ${cue.at}ms开始 · 采用后回到整段统一应用`};
 return cue.command==='background'?<BackgroundEffectDialog {...props}/>:cue.command==='camera'&&cue.parameters.action==='effect'?<StageEffectDialog {...props} onImportTexture={onImportTexture} fixedLayer={Number(cue.parameters.effectLayer??1) as 1|2|3|4}/>:cue.command==='camera'?<CameraEffectDialog {...props}/>:cue.command==='show'||cue.command==='textbox'?<MotionPresetDialog {...props} initialObjectId={cue.command==='show'?`character:${cue.parameters.slot??'primary'}`:'text'}/>:null;
}
