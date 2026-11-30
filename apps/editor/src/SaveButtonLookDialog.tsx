import {useLayoutEffect,useMemo,useRef,useState} from "react";
import {
  applyWebPlayerAppearance,defaultWebLayoutMotionCue,defaultWebPageLayout,isWebButtonLooks,resolveWebSaveButtonLook,
  WEB_BUTTON_LOOK_LIMIT,WEB_LAYOUT_MOTION_PRESETS,WEB_READING_TOOLBAR_STATES,WEB_SAVE_BUTTON_ACTIONS,WEB_SAVE_BUTTON_DEFAULT_SCOPE,WEB_SAVE_BUTTON_KINDS,WEB_SAVE_BUTTON_SAMPLES,
  webButtonLookPreviewId,webReadingToolbarState,webSaveButtonLocalLook,webSaveButtonSample,webSaveButtonScopeKey,withWebSaveButtonLook,
  type CanonicalProject,type WebButtonLook,type WebButtonLooks,type WebLayoutComponentStyle,type WebLayoutMotionPreset,
  type WebLayoutMotionCue,type WebLayoutVisualState,type WebPlayerAppearance,type WebPlayerSkin,type WebReadingToolbarState,type WebSaveButtonSample,type WebSaveButtonScope,
} from "@world-studio/project-domain";
import {LayoutComponentStyleSettings,LAYOUT_STATE_LABELS} from "./LayoutComponentStyleSettings";
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from "./LayoutPresetNarrowSwitch";
import type {LayoutMotionPreview} from "@world-studio/player-shell/layout";
import type {AssetLibraryReader} from "./asset-library-card";
import {PlayerSkinPreview} from "./player-skin-preview";
import type {PreviewViewportSize} from "./PreviewViewportControls";
import {SaveButtonScopeControls} from "./SaveButtonScopeControls";
import {BUTTON_LOOK_FIELDS} from "./ButtonLookDialog";

const phases=["hover","click"] as const;
const phaseLabels={hover:"悬停反馈",click:"点击反馈"} as const;
const states=WEB_READING_TOOLBAR_STATES;
const stateOptions=()=>states.map(id=><option key={id} value={id}>{LAYOUT_STATE_LABELS[id]}</option>);
const signature=(value:unknown)=>JSON.stringify(value,(_key,item:unknown)=>item&&typeof item==="object"&&!Array.isArray(item)
  ?Object.fromEntries(Object.entries(item).sort(([left],[right])=>left.localeCompare(right))):item);
const withLooks=(skin:WebPlayerSkin,looks:WebButtonLooks)=>{
  const {buttonLooks:_previous,...rest}=skin;
  return Object.keys(looks).length?{...rest,buttonLooks:looks}:rest;
};
const scopeLabel=(scope:WebSaveButtonScope)=>
  `${scope.kind==="all"?"所有槽位":WEB_SAVE_BUTTON_KINDS[scope.kind]+"槽位"} · ${scope.action==="all"?"所有操作":WEB_SAVE_BUTTON_ACTIONS[scope.action]}`;

export function SaveButtonLookDialog({project,appearance,reader,initialScope=WEB_SAVE_BUTTON_DEFAULT_SCOPE,initialState="normal",initialViewport,standalone,buttonLookShelf,onApply,onClose}:{
  project:CanonicalProject;appearance:WebPlayerAppearance&{skin:WebPlayerSkin};reader:AssetLibraryReader|null;
  initialScope?:WebSaveButtonScope|undefined;initialState?:WebLayoutVisualState|undefined;initialViewport?:PreviewViewportSize|undefined;
  standalone:WebPlayerSkin["libraryOnly"];onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void;
  buttonLookShelf?:(scope:WebSaveButtonScope,state:WebReadingToolbarState,dirty:boolean)=>import("react").ReactNode;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
  const [scope,setScope]=useState(initialScope);
  const [state,setState]=useState<WebReadingToolbarState>(webReadingToolbarState(initialState));
  const [looks,setLooks]=useState<WebButtonLooks>(appearance.skin.buttonLooks??{});
  const [panel,setPanel]=useState<LayoutPresetPanel>("parameters");
  const [task,setTask]=useState<"style"|"templates">("style");
  const [motion,setMotion]=useState<LayoutMotionPreview>();
  const [before,setBefore]=useState(false),[name,setName]=useState(""),[message,setMessage]=useState("");
  const [templateId,setTemplateId]=useState(""),[sourceState,setSourceState]=useState<WebReadingToolbarState>("normal");
  const [checked,setChecked]=useState<ReadonlySet<string>>(()=>new Set());
  const [selectedSample,setSelectedSample]=useState<WebSaveButtonSample>();
  const samples=WEB_SAVE_BUTTON_SAMPLES.filter(row=>(scope.kind==="all"||row.kind===scope.kind)&&(scope.action==="all"||row.action===scope.action));
  const sample=selectedSample??webSaveButtonSample(scope);
  const local=webSaveButtonLocalLook(looks,scope)??{};
  const inherited=resolveWebSaveButtonLook(looks,scope,false);
  const effective=resolveWebSaveButtonLook(looks,sample);
  const library=looks.presets??[];
  const template=library.find(row=>row.id===templateId);
  const templateStyle={...template?.look.appearance?.normal,...template?.look.appearance?.[sourceState]};
  const fields=Object.keys(BUTTON_LOOK_FIELDS) as (keyof typeof BUTTON_LOOK_FIELDS)[];
  const possibleFields=fields.filter(key=>templateStyle[key]!==undefined);
  const chosenStyle:WebLayoutComponentStyle=Object.fromEntries(possibleFields.filter(key=>checked.has(key)).map(key=>[key,templateStyle[key]!]));
  const chosenFeedback=Object.fromEntries(phases.flatMap(phase=>{
    const cue=template?.look.feedback?.[phase];return checked.has(phase)&&cue?[[phase,cue]]:[];
  }));
  const update=(next:WebButtonLook)=>{
    setLooks(value=>withWebSaveButtonLook(value,scope,Object.keys(next).length?next:undefined));
    setBefore(false);setMotion(undefined);
  };
  const changeScope=(next:WebSaveButtonScope)=>{setScope(next);setSelectedSample(undefined);setBefore(false);setMotion(undefined);setMessage("");};
  const changeFeedback=(phase:typeof phases[number],cue:WebLayoutMotionCue|undefined)=>{
    const feedback={...local.feedback};
    if(cue)feedback[phase]=cue;else delete feedback[phase];
    const {feedback:_previous,...rest}=local;
    update({...rest,...(Object.keys(feedback).length?{feedback}:{})});
  };
  const configure=(skin:WebPlayerSkin)=>standalone?{...skin,libraryOnly:standalone}:skin;
  const original=useMemo(()=>applyWebPlayerAppearance(project,{...appearance,skin:configure(appearance.skin)}),[appearance,project,standalone]);
  const candidate=useMemo(()=>{
    try {
      const skin=configure(withLooks(appearance.skin,looks));
      return {skin,project:applyWebPlayerAppearance(project,{...appearance,skin})};
    } catch(error){return {error:(error as Error).message};}
  },[looks,appearance,project,standalone]);
  const dirty=signature(looks)!==signature(appearance.skin.buttonLooks??{});
  const availableName=!!name.trim()&&!library.some(row=>row.name.trim().toLowerCase()===name.trim().toLowerCase());
  const saveTemplate=()=>{
    const next={...looks,presets:[...library,{id:"buttonlook_"+crypto.randomUUID(),name:name.trim(),look:local}]};
    if(!isWebButtonLooks(next))return;
    setLooks(next);setName("");setMessage("模板已加入本次草稿。");
  };
  const takeTemplate=()=>{
    update({...local,
      ...(Object.keys(chosenStyle).length?{appearance:{...local.appearance,[state]:{...local.appearance?.[state],...chosenStyle}}}:{}),
      ...(Object.keys(chosenFeedback).length?{feedback:{...local.feedback,...chosenFeedback}}:{})});
    setMessage("已取用所选字段，可以继续编辑或应用。");setChecked(new Set());setTask("style");
  };
  const check=(key:string,value:boolean)=>setChecked(old=>{const next=new Set(old);if(value)next.add(key);else next.delete(key);return next;});
  const configured=[...(looks.saveAction?[WEB_SAVE_BUTTON_DEFAULT_SCOPE]:[]),...Object.keys(looks.saveScopes??{}).map(key=>{
    const [kind,action]=key.split(":");return {kind,action} as WebSaveButtonScope;
  })];
  return <dialog ref={dialog} className="native-object-batch-dialog reading-toolbar-dialog save-button-look-dialog" aria-label="编辑存读档按钮样式" data-preset-selection data-narrow-panel={panel}
    onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><h3>编辑存读档按钮样式</h3><p>按按钮操作和槽位类型覆盖样式与反馈。</p></div><button type="button" onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel}/>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="存读档样式参数">
        <SaveButtonScopeControls scope={scope} onChange={changeScope}/>
        <small>同一字段按共用、槽位、操作、槽位与操作组合依次覆盖。</small>
        {buttonLookShelf?.(scope,state,dirty)}
        {configured.length>0&&<details><summary>已设置范围 · {configured.length}</summary><div className="reading-toolbar-actions">
          {configured.map(row=><button key={webSaveButtonScopeKey(row)} type="button" aria-pressed={webSaveButtonScopeKey(row)===webSaveButtonScopeKey(scope)}
            onClick={()=>changeScope(row)}>{scopeLabel(row)}</button>)}
        </div></details>}
        <div className="layout-state-nav" role="group" aria-label="存读档样式任务">
          <button type="button" aria-pressed={task==="style"} onClick={()=>setTask("style")}>编辑样式</button>
          <button type="button" aria-pressed={task==="templates"} onClick={()=>setTask("templates")}>取用与保存模板</button>
        </div>
        <div className="layout-state-nav" role="group" aria-label="存读档按钮状态">{states.map(id=>
          <button key={id} type="button" aria-pressed={state===id} onClick={()=>{setState(id);setMotion(undefined);}}>{LAYOUT_STATE_LABELS[id]}</button>)}</div>
        {task==="style"?<>
          <LayoutComponentStyleSettings component={{id:"layout_save_action",kind:"button",text:WEB_SAVE_BUTTON_ACTIONS[sample.action],action:"save",assetId:"",fit:"contain",
            desktop:defaultWebPageLayout("save").desktop.primary,mobile:null,...(local.appearance?{appearance:local.appearance}:{})}}
            state={state} onState={()=>{}} showStateNav={false} project={project} labelPrefix="槽位按钮" imageInheritsTheme={false}
            baseAppearance={inherited.appearance} onChange={appearance=>{const {appearance:_previous,...rest}=local;update({...rest,...(appearance?{appearance}:{})});}}/>
          <fieldset><legend>反馈动效</legend>{phases.map(phase=>{
            const cue=local.feedback?.[phase];
            return <div key={phase}><label>{phaseLabels[phase]}<select aria-label={phaseLabels[phase]} value={cue?.effectEnabled===false?"off":cue?.preset??""} onChange={event=>{
              const value=event.target.value;
              changeFeedback(phase,!value?undefined:value==="off"
                ?{...defaultWebLayoutMotionCue(phase,phase==="hover"?"lift":"press"),effectEnabled:false}
                :defaultWebLayoutMotionCue(phase,value as WebLayoutMotionPreset));
            }}>
              <option value="">继承反馈</option><option value="off">关闭当前反馈</option>{Object.entries(WEB_LAYOUT_MOTION_PRESETS[phase]).filter(([id])=>id!=="custom"||cue?.preset==="custom")
                .map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select></label>
            {cue&&cue.effectEnabled!==false&&<div className="reading-toolbar-grid">
              <label>时长（ms）<input aria-label={phaseLabels[phase]+"时长"} type="number" min={100} max={4000} step={10}
                value={Number.isFinite(cue.duration)?cue.duration:""} onChange={event=>changeFeedback(phase,{...cue,duration:event.target.valueAsNumber})}/></label>
              <label>强度（%）<input aria-label={phaseLabels[phase]+"强度"} type="number" min={0} max={100}
                value={Number.isFinite(cue.strength)?cue.strength:""} onChange={event=>changeFeedback(phase,{...cue,strength:event.target.valueAsNumber})}/></label>
            </div>}</div>;
          })}</fieldset>
          <button type="button" disabled={!Object.keys(local).length} onClick={()=>update({})}>恢复当前范围全部继承</button>
        </>:<>
          <fieldset><legend>取用作品模板</legend>
            <label>样式模板<select aria-label="存读档样式模板" value={templateId} onChange={event=>{setTemplateId(event.target.value);setChecked(new Set());}}>
              <option value="">选择模板</option>{library.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
            </select></label>
            {template&&<>
              <label>来源状态<select aria-label="模板来源状态" value={sourceState} onChange={event=>{setSourceState(event.target.value as WebReadingToolbarState);setChecked(new Set());}}>{stateOptions()}</select></label>
              {possibleFields.map(key=><label key={key}><input type="checkbox" checked={checked.has(key)} onChange={event=>check(key,event.target.checked)}/>{BUTTON_LOOK_FIELDS[key]}</label>)}
              {phases.filter(phase=>template.look.feedback?.[phase]).map(phase=><label key={phase}><input type="checkbox" checked={checked.has(phase)} onChange={event=>check(phase,event.target.checked)}/>{phaseLabels[phase]}</label>)}
              <button type="button" disabled={!Object.keys(chosenStyle).length&&!Object.keys(chosenFeedback).length} onClick={takeTemplate}>取用所选字段到草稿</button>
            </>}
          </fieldset>
          <fieldset><legend>另存当前范围</legend>
            <label>模板名称<input value={name} maxLength={48} onChange={event=>setName(event.target.value)}/></label>
            <button type="button" disabled={!availableName||!Object.keys(local).length||!!candidate.error||library.length>=WEB_BUTTON_LOOK_LIMIT} onClick={saveTemplate}>保存当前范围为模板</button>
          </fieldset>
        </>}
        {message&&<p role="status">{message}</p>}
      </section>
      <section className="native-batch-preview" aria-label="存读档按钮静音预览">
        <div className="native-batch-result-summary"><strong>{scopeLabel(scope)} · {LAYOUT_STATE_LABELS[state]}</strong>
          {samples.length>1&&<label>预览示例<select aria-label="存读档按钮预览示例" value={webSaveButtonScopeKey(sample)}
            onChange={event=>{setSelectedSample(samples.find(row=>webSaveButtonScopeKey(row)===event.target.value));setMotion(undefined);}}>
            {samples.map(row=><option key={webSaveButtonScopeKey(row)} value={webSaveButtonScopeKey(row)}>{WEB_SAVE_BUTTON_KINDS[row.kind]} · {WEB_SAVE_BUTTON_ACTIONS[row.action]}</option>)}
          </select></label>}
          <label>对照画面<select aria-label="存读档按钮对照" value={before?"before":"after"} onChange={event=>{setBefore(event.target.value==="before");setMotion(undefined);}}>
            <option value="after">编辑后</option><option value="before">编辑前</option>
          </select></label>
          {phases.filter(phase=>effective.feedback?.[phase]&&effective.feedback[phase]?.effectEnabled!==false).map(phase=>
            <button type="button" key={phase} disabled={state==="disabled"||!!candidate.error} onClick={()=>{setBefore(false);setMotion(old=>({phase,serial:(old?.serial??0)+1}));}}>重播{phaseLabels[phase]}</button>)}
          {motion&&<button type="button" onClick={()=>setMotion(undefined)}>结束反馈试看</button>}
        </div>
        <small>第一张卡片展示{WEB_SAVE_BUTTON_KINDS[sample.kind]}槽位的「{WEB_SAVE_BUTTON_ACTIONS[sample.action]}」样式。</small>
        <PlayerSkinPreview project={before?original:candidate.project??original} reader={reader} surface="save" setSurface={()=>{}} saveLookSample={sample}
          fixedSurface fitHeight viewportComparison onlyViewportControls initialViewport={initialViewport} hideStateExperiment
          componentState={{componentId:webButtonLookPreviewId("saveAction"),state,...(motion?{motionPreview:motion}:{})}}/>
      </section>
    </div>
    {candidate.error&&<p role="alert" className="layout-preset-error">{candidate.error}</p>}
    <footer><button type="button" onClick={onClose}>取消</button><button className="native-batch-apply" type="button" disabled={!dirty||!candidate.skin}
      onClick={()=>{if(candidate.skin)onApply(candidate.skin);}}>应用存读档按钮样式</button></footer>
  </dialog>;
}
