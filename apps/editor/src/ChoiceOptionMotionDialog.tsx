import { useEffect, useMemo, useRef, useState } from "react";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, isWebPlayerSkin, readWebPlayerAppearance, resolveWebChoiceOptionMotion, webChoiceOptionMotion, webChoiceOptionScopeKey, webReadingObjectComponent, WEB_LAYOUT_MOTION_PHASE_LABELS, type CanonicalProject, type WebChoiceOptionMotion, type WebChoiceOptionMotionPhase, type WebChoiceOptionScope, type WebLayoutComponentMotion, type WebPlayerSkin } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import type { ChoiceObjectSelection } from "./choice-customization";
import { choiceEffectBranchKey, choiceEffectBranches } from "./choice-option-effects";
import { borrowChoiceOptionMotion, replaceChoiceOptionMotion } from "./choice-option-motion";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { ChoiceOptionMotionPresetPanel } from "./ChoiceOptionMotionPresetPanel";
import { saveMotionBundle } from "./layout-motion-bundles";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/choice-state-effects.css";

const phaseLabels={...WEB_LAYOUT_MOTION_PHASE_LABELS,click:"确认"};

/** One draft for all real choices, both objects and the shared preset library. */
export function ChoiceOptionMotionDialog({project,skin,reader,selection,pendingChanges,externalChanged,initialPreset=false,onNavigate,onApply,onClose}:{project:CanonicalProject;skin:WebPlayerSkin;reader:AssetLibraryReader|null;selection:ChoiceObjectSelection;pendingChanges:boolean;externalChanged:boolean;initialPreset?:boolean;onNavigate:(view:"looks"|"effects"|"button",skin:WebPlayerSkin,selection:ChoiceObjectSelection)=>void;onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),[base]=useState(()=>structuredClone(skin)),[history,setHistory]=useState([structuredClone(skin)]),[cursor,setCursor]=useState(0),draft=history[cursor]!;
  const branches=useMemo(()=>choiceEffectBranches(project),[project]);
  const [current,setCurrent]=useState(selection),[phase,setPhase]=useState<WebChoiceOptionMotionPhase>("entrance"),[task,setTask]=useState<"edit"|"reuse"|"take">(initialPreset?"take":"edit"),[compare,setCompare]=useState(false),[message,setMessage]=useState("");
  const [takePreview,setTakePreview]=useState<{basis:WebPlayerSkin;skin:WebPlayerSkin}>();
  const [request,setRequest]=useState<LayoutMotionPreview>({phase:"entrance",serial:1}),[destination,setDestination]=useState(choiceEffectBranchKey(selection.scope)),[destinations,setDestinations]=useState<readonly string[]>([]),[copyPhases,setCopyPhases]=useState<readonly WebChoiceOptionMotionPhase[]>(["entrance","exit"]),[source,setSource]=useState("");
  const branch=branches.find(row=>choiceEffectBranchKey(row)===choiceEffectBranchKey(current.scope)),option=branch?.options.find(row=>row.id===current.scope.optionId),scope=current.scope,target=current.target,object=draft.readingObjects?.[target] ?? {},local=webChoiceOptionMotion(object,scope),phases=local?.phases ?? {};
  const allowed:readonly WebChoiceOptionMotionPhase[]=target === "choice"?["entrance","click","exit"]:["entrance","exit"],activePhase=allowed.includes(phase)?phase:"entrance";
  const effective=resolveWebChoiceOptionMotion(object,target,scope,draft.motion.duration),uniform=resolveWebChoiceOptionMotion(object,target,undefined,draft.motion.duration),cue=effective[activePhase];
  const appearance=readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  let error="";if(!isWebPlayerSkin(draft))error="阶段参数无效或总时长超过5000ms，请修正后采用。";else try{applyWebPlayerAppearance(project,{...appearance,skin:draft});}catch(cause){error=(cause as Error).message;}
  const valid=!error,stale=externalChanged || JSON.stringify(skin)!==JSON.stringify(base),dirty=JSON.stringify(draft)!==JSON.stringify(base),lastValid=useRef(skin);if(valid)lastValid.current=draft;
  useEffect(()=>{dialog.current?.showModal();},[]);
  const commit=(value:WebPlayerSkin)=>{const {libraryOnly:_libraryOnly,...active}=value,next=value.libraryOnly?active:value;if(JSON.stringify(next)===JSON.stringify(draft))return;setHistory([...history.slice(0,cursor+1).slice(-39),structuredClone(next)]);setCursor(Math.min(cursor+1,39));setMessage("");};
  const withMotion=(value:WebChoiceOptionMotion["phases"])=>{
    const rows=replaceChoiceOptionMotion(object.choiceOptionMotions,scope,value),{choiceOptionMotions:_old,...rest}=object;
    const {libraryOnly:_libraryOnly,...active}=draft;
    return {...active,readingObjects:{...draft.readingObjects,[target]:{...rest,...(rows.length?{choiceOptionMotions:rows}:{})}}};
  };
  const write=(value:WebChoiceOptionMotion["phases"])=>{try{commit(withMotion(value));}catch(cause){setMessage((cause as Error).message);}};
  const change=(motion:WebLayoutComponentMotion|undefined)=>{write({...phases,[activePhase]:motion?.[activePhase] ?? null});setRequest({phase:activePhase,serial:Date.now()});};
  const clearTakePreview=()=>setTakePreview(undefined);
  const choose=(next:ChoiceObjectSelection)=>{setCurrent(next);clearTakePreview();setCompare(false);setMessage("");setSource("");setRequest({phase:activePhase === "click" && next.target === "choiceNumber"?"entrance":activePhase,serial:Date.now()});};
  const chooseTask=(next:typeof task)=>{clearTakePreview();setTask(next);setMessage("");};
  const take=(patch:WebChoiceOptionMotion["phases"],nextPhase:WebChoiceOptionMotionPhase,previewOnly:boolean)=>{
    clearTakePreview();
    try{
      const merged={...phases,...patch};
      const next=JSON.stringify(merged)===JSON.stringify(phases)?draft:withMotion(merged);
      if(!isWebPlayerSkin(next))throw Error("所选阶段的参数无效或总时长超过 5000 毫秒。");
      applyWebPlayerAppearance(project,{...appearance,skin:next});
      if(previewOnly){setTakePreview({basis:draft,skin:next});setMessage("");}
      else{commit(next);setMessage("已取用所选阶段，可撤销本项演出。");}
      setCompare(false);setPhase(nextPhase);setRequest({phase:nextPhase,serial:Date.now()});
    }catch(cause){setMessage((cause as Error).message);}
  };
  const saveCombination=(name:string,selected:readonly WebChoiceOptionMotionPhase[])=>{
    try{const saved=saveMotionBundle(draft.motionBundles ?? [],effective,selected,name,"copy");
      commit({...draft,motionBundles:saved.library});setMessage(`已暂存「${saved.bundle.name}」，可在其他选项取用。`);
    }catch(cause){setMessage((cause as Error).message);}
  };
  const copy=(input:WebLayoutComponentMotion,scopes:readonly WebChoiceOptionScope[])=>{try{let rows=object.choiceOptionMotions ?? [];const chosen=copyPhases.filter(key=>allowed.includes(key));if(!chosen.length)throw Error("先勾选要取用的阶段。");for(const destination of scopes){const current=rows.find(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(destination));rows=replaceChoiceOptionMotion(rows,destination,borrowChoiceOptionMotion(current?.phases ?? {},input,chosen));}commit({...draft,readingObjects:{...draft.readingObjects,[target]:{...object,choiceOptionMotions:rows}}});setMessage(`已取用${chosen.length}个阶段到${scopes.length}项；未勾选阶段、外观和编号状态效果保留，可撤销。`);}catch(cause){setMessage((cause as Error).message);}};
  const candidate=task==="take"&&takePreview?.basis===draft?takePreview.skin:undefined;
  const previewSkin=structuredClone(candidate??lastValid.current);if(compare){const value=previewSkin.readingObjects?.[target];if(value)Object.assign(previewSkin.readingObjects!,{[target]:{...value,choiceOptionMotions:value.choiceOptionMotions?.filter(row=>webChoiceOptionScopeKey(row)!==webChoiceOptionScopeKey(scope)) ?? []}});}
  const preview=option?applyWebPlayerAppearance(project,{...appearance,skin:previewSkin}):null;
  const component={...webReadingObjectComponent(target,object),id:`choice_local_${target}_${activePhase}`,name:`本项${target === "choice"?"按钮":"编号"}`,motion:cue?{[activePhase]:cue}:{}};
  const sources=branches.flatMap(row=>row.options.map(item=>({scope:{sceneId:row.sceneId,choiceId:row.choiceId,optionId:item.id},label:`${row.title} · ${item.label}`}))),sourceScope=sources.find(row=>webChoiceOptionScopeKey(row.scope)===source)?.scope;
  const destinationBranch=branches.find(row=>choiceEffectBranchKey(row)===destination);
  const orphaned=object.choiceOptionMotions?.filter(row=>!sources.some(item=>webChoiceOptionScopeKey(item.scope)===webChoiceOptionScopeKey(row))) ?? [];
  return <dialog ref={dialog} className="reading-motion-trigger-dialog choice-option-motion-dialog" aria-label="具体选项进入确认与退出" onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><small>CHOICE · PERFORMANCE</small><h2>具体选项的完整演出</h2><p>{branch?.title ?? "入口分支已不存在"} · {option?.label ?? "原选项已不存在"}。每个阶段可独立继承、替换或关闭。</p></div><button type="button" onClick={onClose}>取消本轮自定义</button></header>
    <nav className="choice-customization-navigation" aria-label="本轮选项自定义"><button type="button" disabled={!valid || stale || !option} onClick={()=>onNavigate("looks",draft,current)}>外观与编号</button><button type="button" aria-pressed="true">进入、确认与退出</button><button type="button" disabled={!valid || stale || !option} onClick={()=>onNavigate("button",draft,{target:"choice",scope})}>按钮状态动作</button><button type="button" disabled={!valid || stale || !option} onClick={()=>onNavigate("effects",draft,current)}>编号状态动效</button><small>切换保留本轮草稿，最后一次采用。</small></nav>
    <div className="reading-motion-trigger-body"><section className="reading-motion-trigger-inspector" aria-label="本项演出参数">
      <details className="choice-option-scope"><summary>选择分支与选项 · {option?.label ?? "请重新选择"}</summary><label>具体选项<select aria-label="演出编辑选项" value={option?webChoiceOptionScopeKey(scope):""} onChange={event=>{const row=sources.find(row=>webChoiceOptionScopeKey(row.scope)===event.target.value);if(row)choose({target,scope:row.scope});}}>{!option && <option value="">原选项已不存在，请重新选择</option>}{sources.map(row=><option key={webChoiceOptionScopeKey(row.scope)} value={webChoiceOptionScopeKey(row.scope)}>{row.label}</option>)}</select></label></details>
      {!option?<p role="alert">入口选项已不存在；不会自动修改其他选项。</p>:<>
        <nav className="choice-state-tasks" aria-label="本项演出对象">{([ ["choice","☷ 按钮与文字"],["choiceNumber","01 编号"] ] as const).map(([key,label])=><button type="button" key={key} aria-pressed={target===key} onClick={()=>choose({target:key,scope})}>{label}</button>)}</nav>
        <nav className="choice-state-tasks" aria-label="本项演出阶段">{allowed.map(key=><button type="button" key={key} aria-label={`编辑本项${phaseLabels[key]}阶段`} aria-pressed={activePhase===key} onClick={()=>{setPhase(key);setRequest({phase:key,serial:Date.now()});setCompare(false);}}>{phaseLabels[key]}<small>{Object.hasOwn(phases,key)?phases[key] === null?"已关闭":"本项替换":"继承统一"}</small></button>)}</nav>
        <nav className="choice-state-tasks" aria-label="本项演出任务"><button type="button" aria-pressed={task === "edit"} onClick={()=>chooseTask("edit")}>编辑阶段</button><button type="button" aria-pressed={task === "take"} onClick={()=>chooseTask("take")}>取用演出预设</button><button type="button" aria-pressed={task === "reuse"} onClick={()=>chooseTask("reuse")}>局部复用</button></nav>
        {task === "edit"?<>
          <label>当前阶段来源<select aria-label="本项阶段来源" value={!Object.hasOwn(phases,activePhase)?"inherit":phases[activePhase] === null?"off":"local"} onChange={event=>{const next={...phases};if(event.target.value === "inherit")delete next[activePhase];else next[activePhase]=event.target.value === "off"?null:structuredClone(uniform[activePhase] ?? defaultWebLayoutMotionCue(activePhase,activePhase === "exit"?"fade-out":activePhase === "click"?"press":"fade"));write(next);setRequest({phase:activePhase,serial:Date.now()});}}><option value="inherit">继承统一设置（跟随以后修改）</option><option value="local">本项独立替换</option><option value="off">只关闭本项这个阶段</option></select></label>
          <small>{target === "choice" && activePhase === "exit"?"本项退出替换按钮的统一退出；编号仍可在按钮内部叠加自己的退出。真实选择立即进入下一段剧情。":target === "choiceNumber"?"编号在按钮内部运动；关闭编号自身阶段后，仍会随父按钮移动。悬停、焦点等状态效果在单独页面编辑。":"调整下方参数会自动创建本项阶段替换，其他阶段继续继承。"}</small>
          <LayoutComponentMotionSettings key={`${target}:${activePhase}:${webChoiceOptionScopeKey(scope)}`} component={component} allowedPhases={[activePhase]} automaticOnly maximum={5000} clearAllLabel="只关闭本项当前阶段" onChange={change} onPreviewMotion={value=>value && setRequest(value)} motionPresets={draft.motionPresets ?? []} onMotionPresetsChange={motionPresets=>commit({...draft,motionPresets})} previewContext={{project:preview,reader,surface:"reading",native:{target,object,optionScope:scope,choiceScope:scope}}}/>
          <button type="button" disabled={!Object.keys(phases).length} onClick={()=>write({})}>恢复本对象所有阶段继承</button>
        </>:task === "take"?<ChoiceOptionMotionPresetPanel key={`${target}:${webChoiceOptionScopeKey(scope)}`}
          skin={draft} allowed={allowed} effective={effective} valid={valid && !stale} previewing={!!candidate}
          onPreview={(patch,phase)=>take(patch,phase,true)} onReturn={clearTakePreview}
          onApply={(patch,phase)=>take(patch,phase,false)} onSave={saveCombination}/>:<section className="choice-option-inheritance" aria-label="演出局部复用">
          <p>只取用勾选阶段的当前有效结果；没有效果的阶段会明确关闭。来源身份不会带入目标，其他阶段保持。</p>
          <div role="group" aria-label="取用演出阶段">{allowed.map(key=><label key={key}><input type="checkbox" checked={copyPhases.includes(key)} onChange={event=>setCopyPhases(event.target.checked?[...copyPhases,key]:copyPhases.filter(row=>row!==key))}/>{phaseLabels[key]}</label>)}</div>
          <label>借用其他选项<select aria-label="演出借用来源" value={source} onChange={event=>setSource(event.target.value)}><option value="">选择来源选项</option>{sources.filter(row=>webChoiceOptionScopeKey(row.scope)!==webChoiceOptionScopeKey(scope)).map(row=><option key={webChoiceOptionScopeKey(row.scope)} value={webChoiceOptionScopeKey(row.scope)}>{row.label}</option>)}</select></label>
          <button type="button" disabled={!sourceScope || !valid || !copyPhases.some(key=>allowed.includes(key))} onClick={()=>sourceScope && copy(resolveWebChoiceOptionMotion(object,target,sourceScope,draft.motion.duration),[scope])}>借用所选阶段到本项</button>
          <label>复制到分支<select aria-label="演出复制目标分支" value={destination} onChange={event=>{setDestination(event.target.value);setDestinations([]);}}>{branches.map(row=><option key={choiceEffectBranchKey(row)} value={choiceEffectBranchKey(row)}>{row.title} · {row.prompt}</option>)}</select></label>
          <div role="group" aria-label="演出复制目标选项">{destinationBranch?.options.map((row,index)=>{const same=destination === choiceEffectBranchKey(scope) && row.id === scope.optionId;return <label key={row.id}><input type="checkbox" disabled={same} checked={!same && destinations.includes(row.id)} onChange={event=>setDestinations(event.target.checked?[...destinations,row.id]:destinations.filter(id=>id!==row.id))}/>{index+1}. {row.label}</label>;})}</div>
          <button type="button" disabled={!valid || !destinations.length || !copyPhases.some(key=>allowed.includes(key))} onClick={()=>copy(effective,(destinationBranch?.options ?? []).filter(row=>destinations.includes(row.id) && !(destination === choiceEffectBranchKey(scope) && row.id === scope.optionId)).map(row=>({sceneId:destinationBranch!.sceneId,choiceId:destinationBranch!.choiceId,optionId:row.id})))}>复制所选阶段到勾选项</button>
          <small>单个阶段可在“编辑阶段 → 动效预设”命名保存、试看、借用组合片段和自定轨道；预设不含分支绑定。</small>
        </section>}
      </>}
      {!!orphaned.length && <details><summary>已找不到目标的演出覆盖 · {orphaned.length}项</summary><button type="button" onClick={()=>commit({...draft,readingObjects:{...draft.readingObjects,[target]:{...object,choiceOptionMotions:(object.choiceOptionMotions ?? []).filter(row=>!orphaned.includes(row))}}})}>移除失去目标的演出覆盖</button></details>}
      {error && <p role="alert">{error}画面保留最近有效设置。</p>}{stale && <p role="alert">外部外观已改变，请关闭后重新打开。</p>}{message && <p role="status">{message}</p>}
    </section><section className="reading-motion-trigger-preview" aria-label="本项演出静音预览"><div className="choice-preview-toolbar"><strong>{candidate?"本项演出预设试看":compare?"统一设置":"本项有效设置"} · {phaseLabels[activePhase]}</strong><label><input type="checkbox" aria-label="对照本项统一演出" checked={compare} onChange={event=>{clearTakePreview();setCompare(event.target.checked);setRequest({phase:activePhase,serial:Date.now()});}}/>对照统一演出</label><button type="button" onClick={()=>setRequest({phase:activePhase,serial:Date.now()})}>静音重播当前阶段</button><small>只试播选中的实际按钮或编号，不选择分支。可在画面点选其他项。</small></div><PlayerSkinPreview project={preview} reader={reader} surface="choice" setSurface={()=>{}} fixedSurface fitHeight allowStop readingObject={{target,state:"normal",choiceScope:scope,motionInstance:branch?.options.findIndex(row=>row.id===scope.optionId),motionPreview:request}} selectedOptionId={scope.optionId} onSelectChoiceOption={choose} onSelectReadingObject={value=>{if(value === "choice" || value === "choiceNumber")choose({target:value,scope});}} previewLabel="具体选项演出 · 全程静音"/></section></div>
    <footer><div className="choice-option-history"><button type="button" disabled={!cursor} onClick={()=>{clearTakePreview();setCursor(cursor-1);setMessage("");}}>撤销本项演出</button><button type="button" disabled={cursor === history.length-1} onClick={()=>{clearTakePreview();setCursor(cursor+1);setMessage("");}}>重做本项演出</button><small>{dirty || pendingChanges?"本轮有未采用的调整。":"与打开时相同。"}采用后再保存工程。</small></div><button type="button" disabled={!(dirty || pendingChanges) || !valid || stale || !option} onClick={()=>{onApply(draft);onClose();}}>采用本轮自定义</button></footer>
  </dialog>;
}
