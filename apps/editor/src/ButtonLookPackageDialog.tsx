import {useLayoutEffect,useRef,useState} from "react";
import {WEB_BUTTON_LOOK_LIMIT,WEB_BUTTON_TAKE_PROFILE_LIMIT,WEB_LAYOUT_VISUAL_STATES,WEB_READING_TOOLBAR_STATES,WEB_SAVE_BUTTON_KINDS,WEB_SAVE_BUTTON_ACTIONS,webButtonLookPreviewId,webReadingToolbarPreviewId,webSaveButtonSample,
  type CanonicalProject,type WebButtonLookPreset,type WebPlayerAppearance,type WebPlayerSkin,type WebLayoutVisualState,type WebSaveButtonScope,
} from "@world-studio/project-domain";
import {readAssetFile} from "./asset-file-import";
import {exportButtonLookPackage,prepareButtonLookPackage,readButtonLookPackage} from "./button-look-package";
import {BUTTON_LOOK_TARGETS,type ButtonLookTarget} from "./button-look-authoring";
import {defaultSkinChoices,SKIN_BUNDLE_MAX_BYTES,skinAssetCandidates,type SkinAssetChoice} from "./player-skin-bundle";
import {LAYOUT_STATE_LABELS} from "./LayoutComponentStyleSettings";
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from "./LayoutPresetNarrowSwitch";
import {PlayerSkinPreview} from "./player-skin-preview";
import type {PreviewViewportSize} from "./PreviewViewportControls";
import type {AssetLibraryReader} from "./asset-library-card";
import type {CommitSkinImport} from "./PlayerSkinBundleTools";
import { contextButtonStylePreview, type ContextButtonTarget } from "./button-look-batch";
import "./styles/button-look-reuse.css";

function availableName(name:string,library:readonly WebButtonLookPreset[]){
  const names=new Set(library.map(row=>row.name.trim().toLowerCase()));
  let value=name.trim(),suffix=1;
  while(names.has(value.toLowerCase())){
    const tail=` (${++suffix})`;value=name.trim().slice(0,48-tail.length)+tail;
  }
  return value;
}

export function ButtonLookPackageDialog({project,appearance,reader,target="titleStart",scope,contextTarget,initialExport,initialViewport,standalone,blocked,onCommit,onImported,onClose}:{
  project:CanonicalProject;appearance:WebPlayerAppearance&{skin:WebPlayerSkin};reader:AssetLibraryReader|null;
  target?:ButtonLookTarget|undefined;scope?:WebSaveButtonScope|undefined;initialViewport:PreviewViewportSize|undefined;
  contextTarget?:ContextButtonTarget|undefined;initialExport?:string|undefined;
  standalone:WebPlayerSkin["libraryOnly"];blocked:boolean;onCommit:CommitSkinImport|undefined;
  onImported:(project:CanonicalProject,preset:WebButtonLookPreset,open:boolean)=>void;onClose:()=>void;
}){
  const ref=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null),controller=useRef<AbortController|null>(null);
  useLayoutEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>{controller.current?.abort();dialog?.close();};},[]);
  const library=appearance.skin.buttonLooks?.presets??[];
  const [exportId,setExportId]=useState(initialExport??library[0]?.id??"");
  const [incoming,setIncoming]=useState<Awaited<ReturnType<typeof readButtonLookPackage>>>();
  const [prepared,setPrepared]=useState<Awaited<ReturnType<typeof prepareButtonLookPackage>>>();
  const [choices,setChoices]=useState<Readonly<Record<string,SkinAssetChoice>>>({});
  const [name,setName]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const [panel,setPanel]=useState<LayoutPresetPanel>("parameters"),[state,setState]=useState<WebLayoutVisualState>("normal");
  const [before,setBefore]=useState(false);
  const [exportProfiles,setExportProfiles]=useState(true);
  const [importProfiles,setImportProfiles]=useState(false);
  const profiles=appearance.skin.buttonLooks?.takeProfiles??[];
  const exportCount=profiles.filter(row=>row.source===exportId).length;
  const importCount=incoming?.profiles.length??0;
  const profilesFit=profiles.length+importCount<=WEB_BUTTON_TAKE_PROFILE_LIMIT;
  const available=!!onCommit&&!blocked&&library.length<WEB_BUTTON_LOOK_LIMIT;
  const ready=available&&!!incoming&&!!name.trim()&&!library.some(row=>row.name.trim().toLowerCase()===name.trim().toLowerCase())
    &&incoming.bundle.assets.every(row=>!!choices[row.assetId])&&(!importProfiles||profilesFit);
  const exported=library.find(row=>row.id===exportId);
  const surface=target==="titleStart"?"title":target==="saveAction"?"save":"reading";
  const previewId=target==="menu"||target==="artwork"?webReadingToolbarPreviewId(target):webButtonLookPreviewId(target);
  const states=contextTarget?WEB_LAYOUT_VISUAL_STATES:WEB_READING_TOOLBAR_STATES;
  const preview=contextTarget?contextButtonStylePreview(contextTarget,state):{surface,componentState:{componentId:previewId,state}} as const;
  const sample=target==="saveAction"?webSaveButtonSample(scope??{kind:"all",action:"all"}):undefined;
  const previewLabel=contextTarget?.label??(sample?`${WEB_SAVE_BUTTON_KINDS[sample.kind]}槽位 · ${WEB_SAVE_BUTTON_ACTIONS[sample.action]}`:BUTTON_LOOK_TARGETS[target]);
  const run=async(action:(signal:AbortSignal)=>Promise<void>)=>{
    if(controller.current)return;
    const task=new AbortController();controller.current=task;setBusy(true);setMessage("");
    try{await action(task.signal);}
    catch(error){setMessage(task.signal.aborted?"操作已取消。":(error as Error).message);}
    finally{controller.current=null;setBusy(false);}
  };
  const changeChoice=(id:string,choice:SkinAssetChoice|undefined)=>{
    setPrepared(undefined);
    setChoices(rows=>{const next={...rows};if(choice)next[id]=choice;else delete next[id];return next;});
  };
  const close=()=>{if(busy)controller.current?.abort();else onClose();};
  const commit=(open:boolean)=>{
    if(!prepared||!available||!onCommit)return;
    void run(async signal=>{const next=await onCommit(prepared.plan,signal);onImported(next,prepared.incoming,open);});
  };
  return <dialog ref={ref} className="native-object-batch-dialog reading-toolbar-dialog button-look-package" data-preset-selection data-narrow-panel={panel}
    aria-label="按钮模板包" onCancel={event=>{event.preventDefault();event.stopPropagation();close();}}>
    <header><div><h3>跨作品按钮模板包</h3><p>随模板带走引用素材和常用取用设置。导入后可重新对应目标。</p></div><button type="button" onClick={close}>{busy?"停止操作":"关闭 ×"}</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel}/>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="按钮模板包设置">
        <fieldset disabled={busy}><legend>导出模板</legend>
          <label>作品模板<select aria-label="导出哪个按钮模板" value={exportId} onChange={event=>setExportId(event.target.value)}>
            {!library.length&&<option value="">暂无模板</option>}{library.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>
          {!!exportCount && <label className="button-package-profile-check"><input type="checkbox" checked={exportProfiles}
            aria-label="导出关联的取用设置" onChange={event=>setExportProfiles(event.target.checked)} />随附 {exportCount} 项关联的取用设置</label>}
          <button type="button" disabled={!exported} onClick={()=>{if(exported)void run(async signal=>{
            const bytes=await exportButtonLookPackage(project,exported,reader,signal,exportProfiles?profiles:[]);
            const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"application/zip"}));
            const link=document.createElement("a");link.href=url;link.download=exported.name.replace(/[<>:"/\\|?*]/gu,"-")+".worldbutton.zip";link.click();
            setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage("已生成按钮模板包。");
          });}}>下载按钮模板包</button>
        </fieldset>
        <fieldset disabled={busy||!available}><legend>导入模板</legend>
          <button type="button" onClick={()=>file.current?.click()}>选择按钮模板包</button>
          <input ref={file} hidden type="file" aria-label="打开按钮模板包" accept=".worldbutton.zip,.zip,application/zip" onChange={event=>{
            const selected=event.currentTarget.files?.[0];event.currentTarget.value="";
            if(!selected||!available)return;
            setPrepared(undefined);setIncoming(undefined);setBefore(false);
            void run(async signal=>{
              const value=await readButtonLookPackage(await readAssetFile(selected,{maxBytes:SKIN_BUNDLE_MAX_BYTES,signal}),signal);
              setIncoming(value);setName(availableName(value.preset.name,library));setChoices(defaultSkinChoices(value.bundle,project));
              setImportProfiles(value.profiles.length>0&&profiles.length+value.profiles.length<=WEB_BUTTON_TAKE_PROFILE_LIMIT);
              setState(states.find(key=>value.preset.look.appearance?.[key])??"normal");
            });
          }}/>
          {incoming&&<label>入库名称<input aria-label="按钮模板入库名称" maxLength={48} value={name} onChange={event=>{setName(event.target.value);setPrepared(undefined);}}/></label>}
          {!!importCount && <label className="button-package-profile-check"><input type="checkbox" aria-label="导入关联的取用设置"
            disabled={!profilesFit} checked={importProfiles&&profilesFit} onChange={event=>{setImportProfiles(event.target.checked);setPrepared(undefined);}} />同时导入 {importCount} 项取用设置</label>}
          {!!importCount && !profilesFit && <small>取用设置库剩余空间不足。可先导入模板。</small>}
        </fieldset>
        {blocked&&<small>先应用或放弃当前编辑中的调整，再导入模板包。</small>}
        {!blocked&&!onCommit&&<small>当前工程没有素材写入入口。</small>}
        {library.length>=WEB_BUTTON_LOOK_LIMIT&&<small>模板库已满，移除一个模板后可继续导入。</small>}
        {incoming?.bundle.assets.map(asset=>{
          const choice=choices[asset.assetId],value=choice?.mode==="existing"?`existing:${choice.assetId}`:choice?.mode??"";
          return <fieldset key={asset.assetId} disabled={busy}><legend>{asset.displayName} · {asset.kind==="font"?"字体":"图片"}</legend>
            <label>素材对应<select aria-label={`按钮模板素材：${asset.displayName}`} value={value} onChange={event=>{
              const next=event.target.value;
              changeChoice(asset.assetId,next==="package"||next==="fallback"?{mode:next}:next.startsWith("existing:")?{mode:"existing",assetId:next.slice(9)}:undefined);
            }}>
              <option value="">请选择对应方式</option>{incoming.bundle.blobs.has(asset.source.digest)&&<option value="package">使用包内文件</option>}
              {skinAssetCandidates(project,asset).map(row=>{const id=String(row.assetId??row.id);return <option key={id} value={`existing:${id}`}>使用已有 · {String(row.displayName??id)}</option>;})}
              {choice?.mode==="file"&&<option value="file">替换文件 · {choice.name}</option>}<option value="fallback">{asset.kind==="font"?"改用系统字体":"清除这张图片"}</option>
            </select></label>
            <label>替代素材<input aria-label={`替代按钮模板素材：${asset.displayName}`} type="file" accept={asset.kind==="font"?".woff,.woff2,.ttf,.otf":".png,.jpg,.jpeg,.webp"} onChange={event=>{
              const selected=event.currentTarget.files?.[0];event.currentTarget.value="";
              if(!selected)return;
              const size=Object.entries(choices).reduce((sum,[id,row])=>sum+(id!==asset.assetId&&row.mode==="file"?row.bytes.byteLength:0),selected.size);
              if(size>64*1024*1024){setMessage("替代素材合计最多 64 MB。");return;}
              void run(async signal=>changeChoice(asset.assetId,{mode:"file",bytes:await readAssetFile(selected,{maxBytes:(asset.kind==="font"?32:8)*1024*1024,signal}),mimeType:selected.type||"application/octet-stream",name:selected.name}));
            }}/></label>
          </fieldset>;
        })}
        {message&&<p role="status">{message}</p>}
      </section>
      <section className="native-batch-preview" aria-label="目标按钮静音预览">
        <div className="native-batch-result-summary"><strong>{previewLabel}</strong>
          <label>预览状态<select aria-label="导入按钮预览状态" value={state} onChange={event=>setState(event.target.value as WebLayoutVisualState)}>
            {states.map(key=><option key={key} value={key}>{LAYOUT_STATE_LABELS[key]}</option>)}
          </select></label>
          {prepared&&<label>对照画面<select aria-label="按钮导入对照" value={before?"before":"after"} onChange={event=>setBefore(event.target.value==="before")}>
            <option value="after">模板效果</option><option value="before">目标原外观</option>
          </select></label>}
        </div>
        {!contextTarget && incoming?.preset.look.appearance?.selected && <small>选中态已随模板保留，可在分支和自由按钮上直接取用。</small>}
        <PlayerSkinPreview project={before?project:prepared?.compare??project} reader={before?reader:prepared?.plan.reader??reader} {...preview} setSurface={()=>{}}
          saveLookSample={sample}
          viewportComparison onlyViewportControls fixedSurface fitHeight initialViewport={initialViewport} hideStateExperiment/>
      </section>
    </div>
    <footer><button type="button" onClick={close}>{busy?"停止":"取消"}</button>
      <button type="button" disabled={busy||!ready} onClick={()=>{if(incoming)void run(async signal=>{
        setPrepared(undefined);
        const next=await prepareButtonLookPackage({bundle:incoming.bundle,project,appearance,standalone,preset:{...incoming.preset,id:"buttonlook_"+crypto.randomUUID(),name:name.trim()},
          choices,target,scope,contextTarget,profiles:importProfiles?incoming.profiles:[],reader,signal});setPrepared(next);setBefore(false);
        setMessage(`已核对，入库会新增 ${next.plan.inputs.length} 项素材${importProfiles?`和 ${importCount} 项取用设置`:""}。`);
      });}}>核对素材并预览</button>
      <button type="button" disabled={busy||!prepared||!available} onClick={()=>commit(false)}>仅存入模板库</button>
      <button type="button" className="native-batch-apply" disabled={busy||!prepared||!available} onClick={()=>commit(true)}>入库并打开取用</button>
    </footer>
  </dialog>;
}
