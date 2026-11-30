import {useRef,useState} from "react";
import {webPlayerFontAssets,type CanonicalProject,type WebPlayerSkin,type WebReadingObject} from "@world-studio/project-domain";
import {ReadingTextEffectSettings,type ReadingTextMode} from "./ReadingTextEffectSettings";
import type {ReadingTextPresetPreview} from "./ReadingTextPresetPreview";
import {ReadingReuseViewContext} from "./reading-reuse-view";
import type {ReadingObjectPreview} from "./reading-effect-selection";
export function ReadingEnsembleTextSettings({project,skin,sample,onChange,onReplay,onPreview,onRestore,presetPreview}:{project:CanonicalProject;presetPreview:ReadingTextPresetPreview;skin:WebPlayerSkin;sample:string;onChange:(skin:WebPlayerSkin)=>void;onReplay:()=>void;onPreview:ReadingObjectPreview;onRestore:()=>void}){
 const memory=useRef(new Map<string,unknown>()),[mode,setMode]=useState<ReadingTextMode>("reveal"),object=skin.readingObjects?.text ?? {},update=(text:WebReadingObject)=>onChange({...skin,readingObjects:{...skin.readingObjects,text}});
 return <ReadingReuseViewContext.Provider value={memory.current}><section className="reading-ensemble-text" aria-label="共同演出正文编辑"><h3>正文节奏与文字表现</h3><p>右侧用当前台词静音试读。打开「试读选项」可检查全文显示、读到底和自动阅读的反馈。</p><ReadingTextEffectSettings previewHelp="在「试读选项」可显示全文、读到底或再读本段。" object={object} target="text" sampleText={sample} presetPreview={presetPreview} fonts={webPlayerFontAssets(project).map(row=>({id:String(row.assetId ?? row.id),name:String(row.displayName ?? row.assetId ?? row.id)}))} onChange={update} onReplay={onReplay} onPreview={onPreview} effectPresets={skin.readingEffectPresets ?? []} onEffectPresetsChange={readingEffectPresets=>onChange({...skin,readingEffectPresets})} onObjectLibraryChange={(text,readingEffectPresets)=>onChange({...skin,readingEffectPresets,readingObjects:{...skin.readingObjects,text}})} selectedMode={mode} onModeChange={setMode}/><button type="button" onClick={onRestore}>恢复正文打开时设置</button></section></ReadingReuseViewContext.Provider>;
}
