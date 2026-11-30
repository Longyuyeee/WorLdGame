import {useMemo,useRef,useState} from "react";
import {resolveWebReadingLineSkin,resolveWebReadingSpeakerSkin,type CanonicalProject,type WebPlayerSkin,type WebReadingLineScope} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {ReadingEnsembleDialog} from "./ReadingEnsembleDialog";
import {ReadingLineBatchDialog,type ReadingDraftReuse} from "./ReadingLineBatchDialog";
import {applyReadingLineDraft,readingLineStatements,READING_LINE_PARTS} from "./reading-line-performance";
import {readingSpeakerPartOwned} from "./reading-speaker-performance";
import {readingDraftBatchSelection} from "./reading-line-batch";
export function ReadingLineCustomizer({project,skin,scope,text,reader,onApply,onClose,onImportFont}:{project:CanonicalProject;skin:WebPlayerSkin;scope:WebReadingLineScope;text:string;reader:AssetLibraryReader|null;onApply:(skin:WebPlayerSkin,kind?:"batch")=>void;onClose:()=>void;onImportFont?:((file:File)=>Promise<string>)|undefined}){
 const row=readingLineStatements(project).find(row=>row.scope.sceneId===scope.sceneId && row.scope.textId===scope.textId),speakerId=row?.speakerId ?? null,speaker=speakerId?String(project.characters.characters.find(character=>character.id===speakerId)?.displayName ?? speakerId):"旁白",inherited=useMemo(()=>resolveWebReadingSpeakerSkin(skin,speakerId),[skin,speakerId]),effective=useMemo(()=>resolveWebReadingLineSkin(inherited,scope),[inherited,scope.sceneId,scope.textId]),sources=Object.fromEntries(READING_LINE_PARTS.map(part=>[part.id,readingSpeakerPartOwned(skin,speakerId,part)?`继承${speaker}默认`:"跟随统一"]));
 const [reuse,setReuse]=useState<ReadingDraftReuse|null>(null),returnFocus=useRef<HTMLButtonElement>(null);
 const closeReuse=()=>{
  setReuse(null);
  requestAnimationFrame(()=>returnFocus.current?.isConnected&&returnFocus.current.focus({preventScroll:true}));
 };
 return <>
  <ReadingEnsembleDialog onImportFont={onImportFont} project={project} skin={effective} reader={reader} initialText
   lineContext={{scope,global:inherited,appearanceBase:skin.libraryOnly,sources,text,label:`${row?.sceneTitle ?? "原场景"} · ${speaker}`,problem:!row?"这段文字已不存在，请关闭后重新选择。":row.text!==text?"正文正在同步，完成后即可采用本句演出。":""}}
   onApply={draft=>onApply(applyReadingLineDraft(skin,draft,scope))} onClose={onClose}
   onReuseDraft={(draft,trigger,previewDevice)=>{
    const candidate=applyReadingLineDraft(skin,draft,scope);
    returnFocus.current=trigger;
    setReuse({
     skin:candidate,
     ...readingDraftBatchSelection(skin,candidate,scope,speakerId),
     previewDevice,
    });
   }}/>
  {reuse&&<ReadingLineBatchDialog project={project} scope={scope} initialTargets={[]} reader={reader} draftReuse={reuse}
   onApply={next=>{onApply(next,"batch");onClose();}} onClose={closeReuse}/>}
 </>;
}
