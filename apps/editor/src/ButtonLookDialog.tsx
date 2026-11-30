import {useLayoutEffect,useMemo,useRef,useState} from "react";
import {
  applyWebPlayerAppearance, defaultWebLayoutMotionCue, defaultWebPageLayout, isWebButtonLooks, webReadingToolbarState as buttonState, WEB_BUTTON_LOOK_LIMIT, WEB_LAYOUT_MOTION_PRESETS, WEB_LAYOUT_VISUAL_STATES, WEB_READING_TOOLBAR_STATES,
  webButtonLookPreviewId, webReadingToolbarPreviewId,
  webSaveButtonSample,WEB_SAVE_BUTTON_DEFAULT_SCOPE,
  type CanonicalProject,type WebButtonLook,type WebLayoutVisualState,
  type WebButtonLookPreset,type WebLayoutMotionPreset,type WebPlayerAppearance,type WebPlayerSkin,type WebReadingToolbarState,type WebSaveButtonScope,
} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {LayoutComponentStyleSettings,LAYOUT_STATE_LABELS} from "./LayoutComponentStyleSettings";
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from "./LayoutPresetNarrowSwitch";
import {PlayerSkinPreview} from "./player-skin-preview";
import type {PreviewViewportSize} from "./PreviewViewportControls";
import type {LayoutMotionPreview} from "@world-studio/player-shell/layout";
import {SaveButtonScopeControls} from "./SaveButtonScopeControls";
import {applyButtonLookFields,buttonLookSource,buttonLookStateFields,selectButtonLookFields,withButtonLookLibrary,BUTTON_LOOK_TARGETS,BUTTON_LOOK_FIELDS,BUTTON_FEEDBACK_LABELS as feedbackLabels,BUTTON_FEEDBACK_PHASES as phases,type ButtonLookTarget} from "./button-look-authoring";
export {applyButtonLookFields,BUTTON_LOOK_FIELDS,type ButtonLookTarget} from "./button-look-authoring";


const fields=BUTTON_LOOK_FIELDS;
type Field=keyof typeof fields;
const EMPTY_PRESETS:readonly WebButtonLookPreset[]=[];
const EMPTY_FAVORITES:readonly string[]=[];
const states=WEB_READING_TOOLBAR_STATES;

function replaceTitleStart(skin:WebPlayerSkin,look:WebButtonLook):WebPlayerSkin{
  const {buttonLooks,...rest}=skin;
  const {titleStart:_old,...remaining}=buttonLooks??{};
  if(Object.keys(look).length)return {...rest,buttonLooks:{...remaining,titleStart:look}};
  return Object.keys(remaining).length?{...rest,buttonLooks:remaining}:rest;
}

export function ButtonLookDialog({project,appearance,reader,initialTarget,initialSource,initialState="normal",initialViewport,saveIntent,initialSaveScope,standalone,editTitle=false,onApply,onClose}:{
  project:CanonicalProject;appearance:WebPlayerAppearance&{skin:WebPlayerSkin};reader:AssetLibraryReader|null;
  initialTarget:ButtonLookTarget;initialState?:WebLayoutVisualState|undefined;initialViewport?:PreviewViewportSize|undefined;
  saveIntent?:"save"|"load"|undefined;standalone:WebPlayerSkin["libraryOnly"];
  initialSaveScope?:WebSaveButtonScope|undefined;
  initialSource?:string|undefined;
  editTitle?:boolean|undefined;
  onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
  const skin=appearance.skin, library=skin.buttonLooks?.presets??EMPTY_PRESETS;
  const [presets,setPresets]=useState(library);
  const priorFavorites=skin.buttonLooks?.favoritePresetIds??EMPTY_FAVORITES;
  const [favorites,setFavorites]=useState(priorFavorites);
  const [target,setTarget]=useState(initialTarget);
  const [source,setSource]=useState<string>(initialSource??(initialTarget==="titleStart"?"menu":"titleStart"));
  const [saveScope,setSaveScope]=useState(initialSaveScope??WEB_SAVE_BUTTON_DEFAULT_SCOPE);
  const [sourceSaveScope,setSourceSaveScope]=useState(WEB_SAVE_BUTTON_DEFAULT_SCOPE);
  const [fromState,setFromState]=useState<WebLayoutVisualState>(()=>firstTemplateState(initialSource)??buttonState(initialState));
  const [state,setState]=useState<WebReadingToolbarState>(buttonState(initialState));
  const [checks,setChecks]=useState<ReadonlySet<string>>(()=>new Set());
  const [before,setBefore]=useState(false),[name,setName]=useState(""),[message,setMessage]=useState("");
  const [motion,setMotion]=useState<LayoutMotionPreview>();
  const [panel,setPanel]=useState<LayoutPresetPanel>("parameters");
  const [direct,setDirect]=useState<WebButtonLook>(skin.buttonLooks?.titleStart??{});
  const look=useMemo(()=>Object.hasOwn(BUTTON_LOOK_TARGETS,source)?buttonLookSource(skin,source as ButtonLookTarget,sourceSaveScope):presets.find(row=>row.id===source)?.look,[source,skin,presets,sourceSaveScope]);
  const sourceStyle=useMemo(()=>buttonLookStateFields(look,fromState),[look,fromState]);
  const choices=useMemo(()=>Object.keys(fields).filter(key=>sourceStyle[key]!==undefined) as Field[],[sourceStyle]);
  const patch=useMemo(()=>editTitle?direct:selectButtonLookFields(look,fromState,state,checks),[editTitle,direct,look,fromState,state,checks]);
  const hasPatch=editTitle?JSON.stringify(direct)!==JSON.stringify(skin.buttonLooks?.titleStart??{}):Object.keys(patch).length>0;
  const libraryChanged=presets!==library||favorites!==priorFavorites;
  const candidate=useMemo(()=>{
    let next=hasPatch?(editTitle?replaceTitleStart(skin,direct):applyButtonLookFields(skin,target,state,patch,saveScope)):skin;
    if(libraryChanged)next=withButtonLookLibrary(next,presets,favorites);
    if(standalone)next={...next,libraryOnly:standalone};
    try{return {skin:next,project:applyWebPlayerAppearance(project,{...appearance,skin:next})};}
    catch(error){return {error:(error as Error).message};}
  },[appearance,project,target,state,patch,hasPatch,presets,favorites,libraryChanged,skin,standalone,editTitle,direct,saveScope]);
  const original=useMemo(()=>applyWebPlayerAppearance(project,{...appearance,skin:standalone?{...skin,libraryOnly:standalone}:skin}),[appearance,project,skin,standalone]);
  const change=(key:string,checked:boolean)=>{setBefore(false);setMotion(undefined);setChecks(old=>{const next=new Set(old);if(checked)next.add(key);else next.delete(key);return next;});};
  const save=()=>{
    const next=[...presets,{id:"buttonlook_"+crypto.randomUUID(),name:name.trim(),look:patch}];
    if(!isWebButtonLooks({presets:next}))return;
    setPresets(next);
    if(!editTitle){setSource(next.at(-1)!.id);setFromState(state);}
    setName("");setMessage("模板已加入草稿，应用后随工程保存。");
  };
  function firstTemplateState(id:string|undefined){
    const look=presets.find(row=>row.id===id)?.look;
    return look?WEB_LAYOUT_VISUAL_STATES.find(slot=>Object.keys(look.appearance?.[slot]??{}).length>0):undefined;
  }
  const duplicate=presets.some(row=>row.name.trim().toLowerCase()===name.trim().toLowerCase());
  const surface=target==="titleStart"?"title":target==="saveAction"?"save":"reading";
  const previewId=target==="menu"||target==="artwork"?webReadingToolbarPreviewId(target):webButtonLookPreviewId(target);
  const describe=(value:unknown)=>value===""?"清除底图":typeof value==="object"?"使用来源参数":String(value);
  const sample=webSaveButtonSample(saveScope.kind==="all"&&saveScope.action==="all"&&saveIntent==="load"?{kind:"all",action:"load"}:saveScope);
  const activeTarget=buttonLookSource(skin,target,saveScope);
  const currentStyle={...activeTarget.appearance?.normal,...activeTarget.appearance?.[state]};
  const heading=editTitle?"编辑开始按钮状态":"取用跨页按钮样式";
  return <dialog ref={dialog} className="native-object-batch-dialog reading-toolbar-dialog" data-preset-selection data-narrow-panel={panel} aria-label={heading} onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><h3>{heading}</h3><p>{editTitle?"为标题的开始按钮独立调整外观与反馈。":"选择要复制的状态参数。目标按钮的文案、图标和操作继续沿用。"}</p></div><button type="button" onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel}/>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="按钮样式取用范围">
        {editTitle ? <>
          <div className="layout-state-nav" role="group" aria-label="开始按钮状态">{states.map(id=>
            <button type="button" key={id} aria-pressed={state===id} onClick={()=>{setState(id);setMotion(undefined);}}>{LAYOUT_STATE_LABELS[id]}</button>)}</div>
          <LayoutComponentStyleSettings component={{id:"layout_title_start",kind:"button",text:skin.title.startLabel,assetId:"",action:"start",fit:"contain",
            desktop:defaultWebPageLayout("title").desktop.secondary,mobile:null,...(direct.appearance?{appearance:direct.appearance}:{})}}
            state={state} onState={()=>{}} showStateNav={false} project={project} labelPrefix="开始按钮" imageInheritsTheme={false}
            onChange={appearance=>{const {appearance:_old,...rest}=direct;setDirect({...rest,...(appearance?{appearance}:{})});setMotion(undefined);}} />
          <fieldset><legend>反馈动效</legend>{phases.map(phase=><label key={phase}>{feedbackLabels[phase]}<select aria-label={feedbackLabels[phase]} value={direct.feedback?.[phase]?.preset??""}
            onChange={event=>{
              const next={...direct.feedback};
              if(event.target.value)next[phase]=defaultWebLayoutMotionCue(phase,event.target.value as WebLayoutMotionPreset);
              else delete next[phase];
              const {feedback:_old,...rest}=direct;
              setDirect({...rest,...(Object.keys(next).length?{feedback:next}:{})});setMotion(undefined);
            }}>
            <option value="">默认反馈</option>{Object.entries(WEB_LAYOUT_MOTION_PRESETS[phase]).filter(([id])=>id!=="custom"||direct.feedback?.[phase]?.preset==="custom")
              .map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>)}</fieldset>
          <button type="button" disabled={!Object.keys(direct).length} onClick={()=>{setDirect({});setMotion(undefined);}}>恢复开始按钮状态默认</button>
        </> : <>
        <label>样式来源<select aria-label="样式来源" value={source} onChange={event=>{
          const value=event.target.value;setSource(value);setFromState(firstTemplateState(value)??buttonState(initialState));setChecks(new Set());setMotion(undefined);
        }}>
          <optgroup label="当前作品按钮">{Object.entries(BUTTON_LOOK_TARGETS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>
          {presets.length>0&&<optgroup label="作品模板">{presets.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>}
        </select></label>
        {source==="saveAction"&&<SaveButtonScopeControls scope={sourceSaveScope} prefix="来源" onChange={next=>{setSourceSaveScope(next);setChecks(new Set());setMotion(undefined);}}/>}
        {presets.some(row=>row.id===source)&&<div className="reading-toolbar-actions">
          <button type="button" aria-pressed={favorites.includes(source)} onClick={()=>setFavorites(rows=>rows.includes(source)?rows.filter(id=>id!==source):[...rows,source])}>
            {favorites.includes(source)?"取消收藏":"收藏所选模板"}</button>
          <button type="button" onClick={()=>{setPresets(presets.filter(row=>row.id!==source));setFavorites(favorites.filter(id=>id!==source));setSource("titleStart");setChecks(new Set());setMotion(undefined);}}>移除所选模板</button>
        </div>}
        <label>目标按钮<select aria-label="目标按钮" value={target} onChange={event=>{setTarget(event.target.value as ButtonLookTarget);setMotion(undefined);}}>
          {Object.entries(BUTTON_LOOK_TARGETS).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select></label>
        {target==="saveAction"&&<SaveButtonScopeControls scope={saveScope} prefix="目标" onChange={next=>{setSaveScope(next);setBefore(false);setMotion(undefined);}}/>}
        <div className="reading-toolbar-grid">
          <label>来源状态<select aria-label="来源状态" value={fromState} onChange={event=>{setFromState(event.target.value as WebLayoutVisualState);setChecks(new Set());}}>{(look?.appearance?.selected ? WEB_LAYOUT_VISUAL_STATES : states).map(id=><option key={id} value={id}>{LAYOUT_STATE_LABELS[id]}</option>)}</select></label>
          <label>目标状态<select aria-label="目标状态" value={state} onChange={event=>{setState(event.target.value as WebReadingToolbarState);setMotion(undefined);}}>{states.map(id=><option key={id} value={id}>{LAYOUT_STATE_LABELS[id]}</option>)}</select></label>
        </div>
        <fieldset><legend>取用字段</legend>
          {choices.map(key=><label key={key}><input type="checkbox" aria-label={`取用${fields[key]}`} checked={checks.has(key)} onChange={event=>change(key,event.target.checked)}/>
            <span>{fields[key]}<small> · {currentStyle[key]===undefined?"默认":describe(currentStyle[key])} → {describe(sourceStyle[key])}</small></span>
          </label>)}
          {phases.filter(phase=>look?.feedback?.[phase]).map(phase=><label key={phase}><input type="checkbox" checked={checks.has(phase)} onChange={event=>change(phase,event.target.checked)}/>{feedbackLabels[phase]}</label>)}
          {!choices.length&&!phases.some(phase=>look?.feedback?.[phase])&&<p>此来源还没有可取用的样式。</p>}
        </fieldset>
        </>}
        <fieldset><legend>保存为作品模板</legend>
          <label>模板名称<input maxLength={48} value={name} onChange={event=>setName(event.target.value)}/></label>
          <button type="button" disabled={!Object.keys(patch).length||!!candidate.error||!name.trim()||duplicate||presets.length>=WEB_BUTTON_LOOK_LIMIT} onClick={save}>{editTitle?"把当前样式保存为模板":"把所选字段保存为模板"}</button>
          {message&&<small role="status">{message}</small>}
        </fieldset>
      </section>
      <section className="native-batch-preview" aria-label="按钮样式静音对照">
        <div className="native-batch-result-summary"><strong>{BUTTON_LOOK_TARGETS[target]} · {LAYOUT_STATE_LABELS[state]}</strong>
          <label>对照画面<select aria-label="对照画面" value={before?"before":"after"} onChange={event=>{setBefore(event.target.value==="before");setMotion(undefined);}}>
            <option value="after">取用效果</option><option value="before">当前外观</option>
          </select></label>
          {phases.filter(phase=>patch.feedback?.[phase]&&patch.feedback[phase]?.effectEnabled!==false).map(phase=>
            <button type="button" key={phase} disabled={state==="disabled"||!!candidate.error} onClick={()=>{
              setBefore(false);setMotion(old=>({phase,serial:(old?.serial??0)+1}));
            }}>重播{feedbackLabels[phase]}</button>)}
          {motion&&<button type="button" onClick={()=>setMotion(undefined)}>结束反馈试看</button>}
        </div>
        <PlayerSkinPreview project={before?original:candidate.project??original} reader={reader} surface={surface} setSurface={()=>{}} saveLookSample={target==="saveAction"?sample:undefined}
          fixedSurface fitHeight viewportComparison onlyViewportControls initialViewport={initialViewport} hideStateExperiment componentState={{componentId:previewId,state,...(motion?{motionPreview:motion}:{})}}/>
      </section>
    </div>
    {candidate.error&&<p role="alert" className="layout-preset-error">{candidate.error}</p>}
    <footer><button type="button" onClick={onClose}>取消</button>
      {libraryChanged&&<button type="button" disabled={!!candidate.error} onClick={()=>onApply(withButtonLookLibrary(skin,presets,favorites))}>仅保存模板</button>}
      <button type="button" className="native-batch-apply" disabled={!hasPatch||!candidate.skin} onClick={()=>{if(candidate.skin)onApply(candidate.skin);}}>{editTitle?"应用开始按钮状态":"应用所选字段"}</button>
    </footer>
  </dialog>;
}
