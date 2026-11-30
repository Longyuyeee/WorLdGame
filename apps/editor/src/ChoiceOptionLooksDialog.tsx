import { useEffect, useMemo, useRef, useState } from "react";
import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, isWebPlayerSkin, readWebPlayerAppearance, resolveWebChoiceOptionLook, webChoiceOptionScopeKey, webReadingObjectComponent, type CanonicalProject, type WebChoiceOptionLook, type WebChoiceOptionScope, type WebLayoutVisualState, type WebPlayerSkin, type WebReadingObject, type WebReadingObjectPreset, type WebReadingStyleSelection } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import { LayoutComponentStyleSettings, LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { ChoiceOptionDecorationSettings } from "./ChoiceOptionDecorationSettings";
import { ChoiceOptionNumberSettings } from "./ChoiceOptionNumberSettings";
import { ChoiceOptionLookReuse } from "./ChoiceOptionLookReuse";
import { ChoiceOptionCombinationPanel, type ChoiceCombinationSample } from "./ChoiceOptionCombinationPanel";
import { applyChoiceCombination, captureChoiceCombination, type ChoiceCombinationParts, type ChoiceCombinationTakeMemory } from "./choice-option-combinations";
import { exportChoiceCombination, importChoiceCombination, inspectChoiceCombination } from "./choice-combination-file";
import { choiceEffectBranches,choiceEffectBranchKey } from "./choice-option-effects";
import { borrowChoiceOptionLook,replaceChoiceOptionLook } from "./choice-option-looks";
import { readingEffectChanges } from "./reading-effect-selection";
import { ButtonLookBatchDialog, type ButtonLookTransfer } from "./ButtonLookBatchDialog";
import { buttonTargetTakeKey, choiceButtonBatchTargets } from "./button-look-batch";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import "./styles/choice-state-effects.css";

export function ChoiceOptionLooksDialog({project,skin,reader,initialTarget="choice",initialState="normal",initialViewport,startAtPresets=false,takeMemory,initialBatch,onInitialBatchOpened,buttonTransfer,onApply,onClose,initialScope,pendingChanges=false,externalChanged=false,onSwitchEffects,onSwitchMotion,onSwitchButton,onSwitchEnsemble}:{project:CanonicalProject;skin:WebPlayerSkin;reader:AssetLibraryReader|null;initialTarget?:"choice"|"choiceNumber";initialState?:WebLayoutVisualState|undefined;initialViewport?:import("./PreviewViewportControls").PreviewViewportSize|undefined;initialBatch?:{source:string;state:WebLayoutVisualState}|undefined;onInitialBatchOpened?:(()=>void)|undefined;buttonTransfer?:ButtonLookTransfer|undefined;startAtPresets?:boolean;takeMemory?:ChoiceCombinationTakeMemory|undefined;initialScope?:WebChoiceOptionScope|undefined;pendingChanges?:boolean;externalChanged?:boolean;onSwitchEnsemble?:((skin:WebPlayerSkin,scope:WebChoiceOptionScope,target:"choice"|"choiceNumber")=>void)|undefined;onSwitchEffects?:((skin:WebPlayerSkin,scope:WebChoiceOptionScope,target:"choice"|"choiceNumber")=>void)|undefined;onSwitchMotion?:((skin:WebPlayerSkin,scope:WebChoiceOptionScope,target:"choice"|"choiceNumber",takePreset?:boolean)=>void)|undefined;onSwitchButton?:((skin:WebPlayerSkin,scope:WebChoiceOptionScope,takePreset?:boolean)=>void)|undefined;onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void}) {
  const localTakeMemory=useRef<ChoiceCombinationTakeMemory>({});
  const dialog=useRef<HTMLDialogElement>(null),[base]=useState(()=>structuredClone(skin));
  const [history,setHistory]=useState<readonly WebPlayerSkin[]>([structuredClone(skin)]),[cursor,setCursor]=useState(0);
  const draft=history[cursor]!,[target,setTarget]=useState(initialTarget),[state,setState]=useState<WebLayoutVisualState>(initialState);
  const presetTaskFor = (at:typeof target) => at==="choice" && !draft.readingObjectPresets?.some(row=>row.target===at && row.choiceStages) ? "take" as const : "combination" as const;
  const presetTask = presetTaskFor(initialTarget);
  const [task,setTask]=useState<"edit"|"number"|"reuse"|"take"|"combination">(startAtPresets?presetTask:initialTarget === "choiceNumber"?"number":"edit"),[compare,setCompare]=useState(false),[message,setMessage]=useState("");
  const [borrowPreview,setBorrowPreview]=useState<{basis:WebPlayerSkin;key:string;skin:WebPlayerSkin;sample?:ChoiceCombinationSample;serial?:number}>();
  const [transferRequested,setTransferRequested]=useState(false);
  const [buttonBatch,setButtonBatch]=useState<{source?:string;state?:WebLayoutVisualState;keys?:readonly string[]}>();
  const [selectedByBranch,setSelectedByBranch]=useState<Record<string,readonly WebChoiceOptionScope[]>>({});
  const [lookViewport,setLookViewport]=useState<PreviewViewportSize|undefined>(initialViewport);
  const previewSerial=useRef(0);
  const branches=useMemo(()=>choiceEffectBranches(project),[project]);
  const [branchKey,setBranchKey]=useState(()=>initialScope?choiceEffectBranchKey(initialScope):branches[0]?choiceEffectBranchKey(branches[0]):""),[optionId,setOptionId]=useState(()=>initialScope?.optionId ?? branches[0]?.options[0]?.id ?? ""),[scopeOpen,setScopeOpen]=useState(!initialScope);
  const branch=branches.find(row=>choiceEffectBranchKey(row)===branchKey),option=optionId?branch?.options.find(row=>row.id===optionId):branch?.options[0];
  const scope:WebChoiceOptionScope|undefined=branch && option?{sceneId:branch.sceneId,choiceId:branch.choiceId,optionId:option.id}:undefined;
  const batchTargets = useMemo(() => choiceButtonBatchTargets(branches), [branches]);
  const batchTarget = scope && batchTargets.find(row => row.target === "choiceOption" && webChoiceOptionScopeKey(row.scope) === webChoiceOptionScopeKey(scope));
  const stageSelection = branch ? (selectedByBranch[branchKey] ?? []).filter(row=>branch.options.some(entry=>entry.id===row.optionId)) : [];
  const toggleStageChoice = (picked: WebChoiceOptionScope) => {
    if (!branch || choiceEffectBranchKey(picked)!==branchKey || !branch.options.some(entry=>entry.id===picked.optionId)) return;
    setSelectedByBranch(previous=>{
      const rows=previous[branchKey] ?? [];
      const next=rows.some(row=>row.optionId===picked.optionId) ? rows.filter(row=>row.optionId!==picked.optionId) : [...rows,picked];
      return {...previous,[branchKey]:next};
    });
  };
  const object=draft.readingObjects?.[target] ?? {},local=scope?object.choiceOptionLooks?.find(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(scope)):undefined;
  const patch:WebChoiceOptionLook=local ?? {...scope!},effective=resolveWebChoiceOptionLook(object,scope) ?? {};
  const appearance=readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  let validationError="";
  if(!isWebPlayerSkin(draft)) validationError="外观参数无效，请按输入范围修正后采用。";
  else {try{applyWebPlayerAppearance(project,{...appearance,skin:draft});}catch(error){validationError=(error as Error).message;}}
  const valid=!validationError,dirty=JSON.stringify(draft)!==JSON.stringify(base),stale=externalChanged || JSON.stringify(skin)!==JSON.stringify(base);
  const lastValid=useRef(skin);if(valid)lastValid.current=draft;
  useEffect(()=>{
    const panel=dialog.current;
    panel?.showModal();
    if(initialBatch){setButtonBatch(initialBatch);onInitialBatchOpened?.();return;}
    if(!startAtPresets)return;
    const entry = !initialScope ? "外观预览分支" : presetTask==="combination" ? "本项组合来源" : "本项外观来源样式";
    panel?.querySelector<HTMLElement>(`[aria-label="${entry}"]`)?.focus({preventScroll:true});
  },[]);
  const commit=(value:WebPlayerSkin)=>{const {libraryOnly:_library,...active}=value;const next=value.libraryOnly && value.readingObjects?active:value;if(JSON.stringify(next)===JSON.stringify(draft))return;setHistory([...history.slice(0,cursor+1).slice(-39),structuredClone(next)]);setCursor(Math.min(cursor+1,39));setMessage("");};
  const withLook=(at:WebChoiceOptionScope,next:WebChoiceOptionLook|undefined)=>{
    const rows=replaceChoiceOptionLook(object.choiceOptionLooks,at,next),{choiceOptionLooks:_old,...rest}=object;
    return {...draft,readingObjects:{...draft.readingObjects,[target]:{...rest,...(rows.length?{choiceOptionLooks:rows}:{})}}};
  };
  const write=(next:WebChoiceOptionLook|undefined)=>{if(!scope)return false;try{commit(withLook(scope,next));return true;}catch(error){setMessage((error as Error).message);return false;}};
  const clearBoth=()=>{if(!scope)return;const objects={...draft.readingObjects};for(const key of ["choice","choiceNumber"] as const){const current=objects[key];if(!current)continue;const {choiceOptionLooks:_old,...rest}=current,rows=replaceChoiceOptionLook(current.choiceOptionLooks,scope,undefined);objects[key]={...rest,...(rows.length?{choiceOptionLooks:rows}:{})};}commit({...draft,readingObjects:objects});};
  const copy=(scopes:readonly WebChoiceOptionScope[],selection:WebReadingStyleSelection,number:boolean)=>{try{let rows=object.choiceOptionLooks;for(const destination of scopes){const current=rows?.find(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(destination)) ?? destination;rows=replaceChoiceOptionLook(rows,destination,borrowChoiceOptionLook(current,patch,selection,number));}commit({...draft,readingObjects:{...draft.readingObjects,[target]:{...object,choiceOptionLooks:rows ?? []}}});setMessage(`已复制到${scopes.length}项；其他属性与动效保留，可撤销。`);}catch(error){setMessage((error as Error).message);}};
  const clearBorrow=()=>setBorrowPreview(undefined);
  const borrowKey=scope?`${target}:${webChoiceOptionScopeKey(scope)}`:"";
  const candidate=borrowPreview?.basis===draft && borrowPreview.key===borrowKey && (task==="reuse" || task==="take" || task==="combination")?borrowPreview:undefined;
  const borrow=(source:WebReadingObject,selection:WebReadingStyleSelection,number:boolean,previewOnly=false)=>{
    if(!scope)return;
    clearBorrow();
    try{
      const next=withLook(scope,borrowChoiceOptionLook(patch,source,selection,number));
      applyWebPlayerAppearance(project,{...appearance,skin:next});
      setCompare(false);
      if(previewOnly){setBorrowPreview({basis:draft,key:borrowKey,skin:next});setMessage("");}
      else{commit(next);setMessage("已借用所选外观，可撤销本项调整。");}
    }catch(error){setMessage((error as Error).message);}
  };
  const selectOption=(id:string)=>{setOptionId(id);setScopeOpen(false);clearBorrow();setCompare(false);setMessage("");setTransferRequested(false);};
  const switchTask=(next:typeof task)=>{clearBorrow();setTask(next);setMessage("");setTransferRequested(false);};
  const openTake=()=>{
    switchTask("take");setCompare(false);
    requestAnimationFrame(()=>dialog.current?.querySelector<HTMLSelectElement>('[aria-label="本项外观来源样式"]')?.focus());
  };
  const saveStyle=(name:string)=>{const typography={...effective.typography,...(patch.typography?.stroke === null?{stroke:{width:0,color:"#000000"}}:{}),...(patch.typography?.shadow === null?{shadow:{x:0,y:0,blur:0,color:"#000000",opacity:0}}:{})};const value:WebReadingObject={...(effective.appearance?{appearance:effective.appearance}:{}),...(Object.keys(typography).length?{typography}:{}),...(target === "choiceNumber" && effective.number?{number:effective.number}:{})};commit({...draft,readingObjectPresets:[...(draft.readingObjectPresets ?? []),{id:`reading_${crypto.randomUUID().replaceAll("-","")}`,name,target,object:value}]});setMessage(`已暂存“${name}”，不带选项绑定和动效；采用后随工程保存。`);};
  const saveCombination=(name:string,parts:ChoiceCombinationParts)=>{
    if(!scope || !branch)return;
    try{
      const preset=captureChoiceCombination(draft,target,scope,name,parts,branch.options.findIndex(row=>row.id===scope.optionId),branch.options.length),library=draft.readingObjectPresets ?? [];
      if(library.length>=16 || library.some(row=>row.name===preset.name))throw Error("样式库已满或名称重复，请调整后保存。");
      const next={...draft,readingObjectPresets:[...library,preset]};
      applyWebPlayerAppearance(project,{...appearance,skin:next});
      commit(next);setMessage(`已暂存「${preset.name}」，本轮采用后可随工程保存。`);
    }catch(error){setMessage((error as Error).message);}
  };
  const takeCombination=(preset:WebReadingObjectPreset,parts:ChoiceCombinationParts,sample?:ChoiceCombinationSample,continueToNext=false)=>{
    if(!scope)return;
    clearBorrow();
    try{
      const next=applyChoiceCombination(draft,target,scope,preset,parts);
      applyWebPlayerAppearance(project,{...appearance,skin:next});
      setCompare(false);
      if(sample){setBorrowPreview({basis:draft,key:borrowKey,skin:next,sample,serial:++previewSerial.current});setMessage("");}
      else{
        commit(next);
        const changed=next!==draft;
        if(continueToNext && following){
          moveCombinationTarget(1,true);
          const current=`${branch?.title} · ${option?.label}`;
          const nextLabel=`${following.branch.title} · ${following.option.label}`;
          setMessage(changed? `已取用「${current}」的所选类别，当前选中「${nextLabel}」。` : `「${current}」已有相同设置，当前选中「${nextLabel}」。`);
        }else setMessage(changed?"已取用所选组合类别，可撤销上一步。":"所选内容与本项相同。");
      }
    }catch(error){setMessage((error as Error).message);}
  };
  const importCombination=(text:string,replacements:ReadonlyMap<string,string>)=>{
    if(!scope || !valid || stale)throw Error("当前选项或外观草稿已变化，请重新打开组合入口。");
    const library=draft.readingObjectPresets ?? [];
    const result=importChoiceCombination(text,project,target,library,replacements);
    clearBorrow();
    if(result.library!==library){
      const next={...draft,readingObjectPresets:result.library};
      applyWebPlayerAppearance(project,{...appearance,skin:next});
      commit(next);
    }
    return result.presets;
  };
  const previewSkin=structuredClone(candidate?.skin ?? lastValid.current);
  if(compare && scope)for(const key of ["choice","choiceNumber"] as const){const value=previewSkin.readingObjects?.[key];if(value)Object.assign(previewSkin.readingObjects!,{[key]:{...value,choiceOptionLooks:value.choiceOptionLooks?.filter(row=>webChoiceOptionScopeKey(row)!==webChoiceOptionScopeKey(scope)) ?? []}});}
  const preview=scope?applyWebPlayerAppearance(project,{...appearance,skin:previewSkin}):null;
  const sample=candidate?.sample,serial=candidate?.serial ?? 1;
  const sampleIndex=branch?.options.findIndex(row=>row.id===option?.id) ?? 0;
  const combinationNeighbor=(step:-1|1)=>{
    if(!branch || sampleIndex<0)return;
    const adjacent=branch.options[sampleIndex+step];
    if(adjacent)return {branch,option:adjacent};
    const index=branches.indexOf(branch);
    const other=(step===1?branches.slice(index+1):branches.slice(0,index).reverse()).find(row=>row.options.length);
    const edge=other?.options.at(step===1?0:-1);
    if(other && edge)return {branch:other,option:edge};
  };
  const previous=combinationNeighbor(-1),following=combinationNeighbor(1);
  const neighborLabel=(neighbor:typeof following)=>neighbor?
    `${neighbor.branch.title} · ${neighbor.branch.prompt} · ${neighbor.option.label}`:undefined;
  const moveCombinationTarget=(step:-1|1,focusPreview=false)=>{
    const next=step===1?following:previous;
    if(!next)return;
    setBranchKey(choiceEffectBranchKey(next.branch));
    selectOption(next.option.id);
    const selector=focusPreview?"[data-choice-combination-preview]":`[data-choice-combination-step="${step}"]`;
    requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>(selector)?.focus());
  };
  const stagePreview=sample==="entrance" || sample==="click" || sample==="exit" ? {phase:sample,serial,includeEntranceOffset:sample==="entrance"} : undefined;
  const statePreview=sample && sample!=="look" && !stagePreview ? {
    hovered:sample==="hover"?sampleIndex:null,focused:sample==="focus"?sampleIndex:null,current:sample==="current"?sampleIndex:null,
    pressed:sample==="pressed"?sampleIndex:null,disabled:sample==="disabled"?sampleIndex:null,serial,
  } : undefined;
  const missing=(["choice","choiceNumber"] as const).flatMap(key=>(draft.readingObjects?.[key]?.choiceOptionLooks ?? []).filter(row=>!branches.some(branch=>branch.sceneId===row.sceneId && branch.choiceId===row.choiceId && branch.options.some(option=>option.id===row.optionId))).map(row=>({key,row})));
  const labels:Record<string,string>={serif:"系统宋体",sans:"系统黑体",inherit:"跟随作品",show:"显示",hide:"隐藏",letters:"字母",padded:"补零数字",decimal:"数字",start:"文字前",end:"文字后",null:"明确关闭"};
  const changes=local?readingEffectChanges({}, {appearance:local.appearance,typography:local.typography,number:local.number}).map(row=>({...row,after:labels[row.after] ?? row.after})):[];
  return <><dialog ref={dialog} className="reading-motion-trigger-dialog choice-option-looks-dialog" aria-label="具体选项外观与编号" onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><small>CHOICE · LOCAL STYLE</small><h2>具体选项外观与编号</h2><p>{branch?.title ?? "选择分支"} · {option?.label ?? "请先添加选项"}。只覆盖需要不同的属性，其余跟随统一设置。</p></div><button type="button" onClick={onClose}>{onSwitchEffects?"取消本轮自定义":"取消本项外观调整"}</button></header>
    {onSwitchEffects && <nav className="choice-customization-navigation" aria-label="本轮选项自定义"><button type="button" aria-pressed="true">外观与编号</button>{onSwitchMotion && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchMotion(draft,scope,target)}>进入、确认与退出</button>}{onSwitchMotion && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchMotion(draft,scope,target,true)}>取用本项演出预设</button>}{onSwitchButton && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchButton(draft,scope)}>按钮状态动作</button>}{onSwitchButton && target === "choice" && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchButton(draft,scope,true)}>取用本项按钮状态预设</button>}{onSwitchEnsemble && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchEnsemble(draft,scope,target)}>多对象共同演出</button>}<button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchEffects(draft,scope,target)}>编号状态动效</button><small>切换保留本轮草稿，最后一次采用；取消会放弃整轮调整。</small></nav>}
    <div className="reading-motion-trigger-body">
      <section className="reading-motion-trigger-inspector" aria-label="本项外观参数" data-choice-task={task}>
        <details className="choice-option-scope" open={scopeOpen} onToggle={event=>setScopeOpen(event.currentTarget.open)}><summary><strong>选择分支与选项</strong><span>{branch?.title ?? "没有分支"} · {option?.label ?? "请先在故事中添加选项"}</span></summary><label>作品分支<select aria-label="外观预览分支" value={branch?choiceEffectBranchKey(branch):""} onChange={event=>{setBranchKey(event.target.value);setOptionId("");clearBorrow();setCompare(false);setMessage("");}}>{!branch && branchKey && <option value={branchKey}>入口分支已不存在，请重新选择</option>}{branches.map(row=><option key={choiceEffectBranchKey(row)} value={choiceEffectBranchKey(row)}>{row.title} · {row.prompt}</option>)}</select></label><label>具体选项<select aria-label="外观编辑选项" value={option?.id ?? ""} onChange={event=>selectOption(event.target.value)}>{!option && optionId && <option value={optionId}>原选项已不存在，请重新选择</option>}{branch?.options.map((row,index)=><option key={row.id} value={row.id}>{index+1}. {row.label}</option>)}</select></label></details>
        {!scope?<p role="alert">{initialScope?"入口选项已不存在，请重新选择真实分支和选项；不会自动改为其他选项。":"还没有真实选项，请先在写作中添加一个分支，再为其中的选项设置外观。"}</p>:<>
          <nav className="choice-state-tasks" aria-label="本项外观对象">{([ ["choice","☷ 按钮与文字"],["choiceNumber","01 编号与排版"] ] as const).map(([key,label])=><button key={key} type="button" aria-pressed={target===key} onClick={()=>{setTarget(key);switchTask(task==="combination"?"combination":key === "choiceNumber"?"number":"edit");setState("normal");}}>{label}</button>)}</nav>
          <nav className="choice-state-tasks" aria-label="本项外观编辑任务">{target === "choiceNumber" && <button type="button" aria-pressed={task==="number"} onClick={()=>switchTask("number")}>编号布局</button>}<button type="button" aria-pressed={task==="edit"} onClick={()=>switchTask("edit")}>编辑外观</button><button type="button" aria-pressed={task==="take"} onClick={openTake}>取用本项预设</button><button type="button" aria-pressed={task==="combination"} onClick={()=>switchTask("combination")}>本项外观与演出组合</button><button type="button" aria-pressed={task==="reuse"} onClick={()=>switchTask("reuse")}>继承与复用</button></nav>
          {target === "choice" && <button type="button" disabled={!valid || stale} onClick={()=>setButtonBatch({})}>批量取用选项按钮样式</button>}
          {task === "number"?<ChoiceOptionNumberSettings patch={patch} effective={effective} onChange={write}/>:task === "edit"?<>
            <LayoutComponentStyleSettings key={`${target}:${webChoiceOptionScopeKey(scope)}`} labelPrefix="本项" component={webReadingObjectComponent(target,{appearance:patch.appearance ?? {}})} baseAppearance={object.appearance ?? {}} state={target === "choice"?state:"normal"} onState={setState} project={project} onChange={value=>{const {appearance:_old,...rest}=patch;write({...rest,...(value?{appearance:value}:{})});}}/>
            <details className="choice-option-decoration"><summary>描边、阴影与辉光</summary><ChoiceOptionDecorationSettings patch={patch} effective={effective} onChange={write}/></details>
          </>:task==="combination"?<ChoiceOptionCombinationPanel key={borrowKey} target={target} takeMemory={takeMemory ?? localTakeMemory.current} preferTake={startAtPresets} transferRequested={transferRequested}
            nextTarget={neighborLabel(following)}
            navigation={branch && (previous || following)?<div className="choice-combination-navigation" role="group" aria-label="连续编辑选项">
              <button type="button" data-choice-combination-step="-1" aria-disabled={!previous} title={neighborLabel(previous)} onClick={()=>moveCombinationTarget(-1)}>{previous && previous.branch!==branch?"← 上一分支":"← 上一个选项"}</button>
              <small aria-live="polite">{branch.prompt} · 第 {sampleIndex+1} / {branch.options.length} 项</small>
              <button type="button" data-choice-combination-step="1" aria-disabled={!following} title={neighborLabel(following)} onClick={()=>moveCombinationTarget(1)}>{following && following.branch!==branch?"下一分支 →":"下一个选项 →"}</button>
            </div>:undefined} presets={draft.readingObjectPresets ?? []}
            valid={valid && !stale} previewing={!!candidate} onClear={clearBorrow} onSave={saveCombination} onTake={takeCombination}
            onInspect={text=>inspectChoiceCombination(text,project,target)} onImport={importCombination} onExport={(preset,companion)=>exportChoiceCombination(project,preset,companion)}/>:<>
            {task==="reuse" && <section className="choice-option-inheritance"><strong>{local?`${changes.length}处本项属性覆盖`:"当前全部继承统一设置"}</strong><small>未覆盖的属性会跟随统一设置；状态先继承普通外观，再叠加统一状态和本项状态。</small><details><summary>查看本项覆盖明细</summary>{changes.length?<ul>{changes.map(row=><li key={row.label}><span>{row.label}</span><strong>{row.after}</strong></li>)}</ul>:<p>没有冻结统一值。</p>}</details><button type="button" disabled={!local} onClick={()=>write(undefined)}>恢复当前对象全部继承</button><button type="button" disabled={!["choice","choiceNumber"].some(key=>draft.readingObjects?.[key as "choice"|"choiceNumber"]?.choiceOptionLooks?.some(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(scope)))} onClick={clearBoth}>恢复本项按钮和编号继承</button></section>}
            {task==="take"&&<button type="button" onClick={()=>{switchTask("combination");setTransferRequested(true);}}>导入跨作品组合</button>}
            <ChoiceOptionLookReuse key={`${target}:${webChoiceOptionScopeKey(scope)}`} scope={scope} target={target} branches={branches} presets={draft.readingObjectPresets ?? []} takeOnly={task==="take"} previewing={!!candidate} onClearBorrow={clearBorrow} onPreviewBorrow={(source,selection,number)=>borrow(source,selection,number,true)} onBorrow={borrow} onCopy={copy} onSave={saveStyle} message={message} valid={valid && !stale}/>
          </>}
        </>}
        {missing.length>0 && <details><summary>已找不到目标的外观覆盖 · {missing.length}项</summary><p>保留原身份，当前不会套到其他选项。</p><button type="button" onClick={()=>{const objects={...draft.readingObjects};for(const key of ["choice","choiceNumber"] as const){const object=objects[key];if(object)objects[key]={...object,choiceOptionLooks:object.choiceOptionLooks?.filter(row=>!missing.some(value=>value.key===key && webChoiceOptionScopeKey(value.row)===webChoiceOptionScopeKey(row))) ?? []};}commit({...draft,readingObjects:objects});}}>移除失去目标的外观覆盖</button></details>}
        {!valid && <p role="alert">{validationError}画面保留最近有效设置。</p>}{stale && <p role="alert">外部外观已改变，请关闭后重新打开。</p>}{(task==="edit" || task==="number") && message && <p role="status">{message}</p>}
      </section>
      <section className="reading-motion-trigger-preview" aria-label="本项外观静音预览"><div className="choice-preview-toolbar"><strong>{candidate?.sample?"本项组合试看":candidate?"本项预设试看":compare?"未覆盖时的统一外观":"当前选项的局部外观"} · {target === "choice"?LAYOUT_STATE_LABELS[state]:"编号"}</strong><label className="reading-text-check"><input type="checkbox" aria-label="对照本项统一外观" checked={compare} onChange={event=>{clearBorrow();setCompare(event.target.checked);}}/>对照统一外观</label><small>只模拟所选项；预览不选路，全程静音。</small></div><PlayerSkinPreview viewportComparison onlyViewportControls initialViewport={initialViewport} onViewportChange={setLookViewport} choiceBatch={branch && scope ? {selected:stageSelection,onToggle:toggleStageChoice,disabled:!valid||stale,onTake:()=>setButtonBatch({keys:batchTargets.filter(row=>row.target==="choiceOption" && stageSelection.some(picked=>webChoiceOptionScopeKey(picked)===webChoiceOptionScopeKey(row.scope))).map(buttonTargetTakeKey)})} : undefined} project={preview} reader={reader} surface="choice" setSurface={()=>{}} fixedSurface fitHeight allowStop onSelectReadingObject={picked=>{if(picked === "choice" || picked === "choiceNumber"){setTarget(picked);switchTask(picked === "choiceNumber"?"number":"edit");setState("normal");}}} selectedOptionId={scope?.optionId} onSelectChoiceOption={(picked,_,takePreset)=>{
        setBranchKey(choiceEffectBranchKey(picked.scope));selectOption(picked.scope.optionId);setTarget(picked.target);setState("normal");
        const next=takePreset?presetTaskFor(picked.target):picked.target==="choiceNumber"?"number":"edit";
        switchTask(next);
        if(takePreset)requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>(next==="take"?'[aria-label="本项外观来源样式"]':'[aria-label="本项组合来源"]')?.focus({preventScroll:true}));
      }} previewLabel="具体选项外观 · 静音预览" readingObject={{target,state:target === "choice"?state:"normal",appearanceOnly:!stagePreview&&!statePreview,...(stagePreview?{motionPreview:stagePreview}:{}),...(statePreview?{choiceMotionTest:statePreview}:{}),motionInstance:sampleIndex,choiceScope:branch?{sceneId:branch.sceneId,choiceId:branch.choiceId}:undefined}}/>
      </section>
    </div>
    <footer><div className="choice-option-history"><button type="button" disabled={cursor===0} onClick={()=>{clearBorrow();setCursor(cursor-1);setMessage("");}}>{task==="combination"?"撤销上一步":"撤销本项外观"}</button><button type="button" disabled={cursor===history.length-1} onClick={()=>{clearBorrow();setCursor(cursor+1);setMessage("");}}>{task==="combination"?"重做上一步":"重做本项外观"}</button><small role={task==="combination"?"status":undefined}>{task==="combination" && message?message+" ":dirty || pendingChanges?"本轮有未采用的调整。":"与打开时相同。"}{onSwitchEffects?"采用后写入外观，再保存工程。":"采用后进入一次外观历史，再保存工程。"}</small></div><button type="button" disabled={!(dirty || pendingChanges) || !valid || stale || !scope} onClick={()=>{onApply(draft);onClose();}}>{onSwitchEffects?"采用本轮自定义":"采用具体选项外观"}</button></footer>
  </dialog>
  {buttonBatch && batchTarget && <ButtonLookBatchDialog project={project} appearance={{ ...appearance, skin: draft }} reader={reader}
    context={{ targets: batchTargets, initialKeys: buttonBatch.keys ?? [buttonTargetTakeKey(batchTarget)], activeKey: buttonTargetTakeKey(batchTarget) }}
    transfer={buttonTransfer ? { ...buttonTransfer, blocked: buttonTransfer.blocked || dirty || pendingChanges || stale } : undefined}
    initialSource={buttonBatch.source} initialState={buttonBatch.state ?? state} initialViewport={lookViewport} onClose={()=>setButtonBatch(undefined)}
    onApply={next=>{clearBorrow();setCompare(false);commit(next);setButtonBatch(undefined);}} />}
  </>;
}
