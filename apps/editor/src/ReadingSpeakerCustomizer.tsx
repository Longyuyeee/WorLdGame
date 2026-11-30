import {useMemo,useState} from "react";
import {resolveWebReadingSpeakerSkin,type CanonicalProject,type WebPlayerSkin,type WebReadingLineScope} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {ReadingEnsembleDialog} from "./ReadingEnsembleDialog";
import {readingLineStatements} from "./reading-line-performance";
import {applyReadingSpeakerDraft} from "./reading-speaker-performance";
export function ReadingSpeakerCustomizer({project,skin,scope,reader,onApply,onClose,onImportFont}:{project:CanonicalProject;skin:WebPlayerSkin;scope:WebReadingLineScope;text?:string;reader:AssetLibraryReader|null;onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void;onImportFont?:((file:File)=>Promise<string>)|undefined}){
 const rows=readingLineStatements(project),source=rows.find(row=>row.scope.sceneId===scope.sceneId && row.scope.textId===scope.textId),[speakerId]=useState(source?.speakerId ?? null),character=project.characters.characters.find(row=>row.id===speakerId),label=speakerId?String(character?.displayName ?? speakerId):"旁白",samples=rows.filter(row=>row.speakerId===speakerId).map((row,index)=>({scope:row.scope,text:row.text,label:`${index+1}. ${row.sceneTitle} · ${row.text.slice(0,48)}`})),effective=useMemo(()=>resolveWebReadingSpeakerSkin(skin,speakerId),[skin,speakerId]);
 return <ReadingEnsembleDialog onImportFont={onImportFont} project={project} skin={effective} reader={reader} initialText speakerContext={{scope,global:skin,speakerId,text:source?.text ?? "",label,samples,problem:!source?"原台词已不存在，请关闭后重新选择。":source.speakerId!==speakerId?"原台词说话人已改变，请关闭后重新选择。":speakerId && !character?"角色已不存在，请关闭后重新选择。":""}} onApply={draft=>onApply(applyReadingSpeakerDraft(skin,draft,speakerId))} onClose={onClose}/>;
}
