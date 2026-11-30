import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { WEB_CHOICE_BUTTON_EFFECT_STATES, WEB_LAYOUT_MOTION_PHASE_LABELS, type WebChoiceButtonEffectState, type WebChoiceOptionMotionPhase, type WebReadingObjectPreset } from "@world-studio/project-domain";
import { defaultChoiceCombinationParts, type ChoiceCombinationParts, type ChoiceCombinationTakeMemory, type ChoiceCombinationTarget } from "./choice-option-combinations";
import { CHOICE_COMBINATION_FILE_LIMIT, type ChoiceCombinationInspection } from "./choice-combination-file";
import { ChoiceCombinationImportReview } from "./ChoiceCombinationImportReview";
import { readAssetFile } from "./asset-file-import";

export type ChoiceCombinationSample = "look" | WebChoiceOptionMotionPhase | WebChoiceButtonEffectState;
const phaseLabels = { ...WEB_LAYOUT_MOTION_PHASE_LABELS, click:"确认" };

export function ChoiceOptionCombinationPanel({ target, presets, takeMemory, navigation, nextTarget, preferTake=false, transferRequested=false, valid, previewing, onClear, onSave, onTake, onInspect, onImport, onExport }: {
  target: ChoiceCombinationTarget; presets: readonly WebReadingObjectPreset[]; preferTake?:boolean; valid: boolean; previewing: boolean;
  takeMemory: ChoiceCombinationTakeMemory; navigation?: ReactNode; nextTarget?: string|undefined;
  transferRequested?: boolean;
  onClear: () => void; onSave: (name: string, parts: ChoiceCombinationParts) => void;
  onTake: (source: WebReadingObjectPreset, parts: ChoiceCombinationParts, sample?: ChoiceCombinationSample, continueToNext?: boolean) => void;
  onInspect: (text:string)=>ChoiceCombinationInspection;
  onImport: (text: string, replacements:ReadonlyMap<string,string>) => readonly WebReadingObjectPreset[];
  onExport: (source: WebReadingObjectPreset, companion?: WebReadingObjectPreset) => string;
}) {
  const library = presets.filter(row=>row.target===target && row.choiceStages);
  const defaults = defaultChoiceCombinationParts(target);
  const companions = presets.filter(row=>row.choiceStages && row.target===(target==="choice"?"choiceNumber":"choice"));
  const [companionId,setCompanionId] = useState("");
  const companion = companions.find(row=>row.id===companionId);
  const recent = takeMemory[target];
  const remembered = recent && library.some(row=>row.id===recent.sourceId) ? recent : undefined;
  const [mode,setMode] = useState<"save"|"take">(preferTake || library.length?"take":"save");
  const [name,setName] = useState("");
  const [sourceId,setSourceId] = useState(remembered?.sourceId ?? "");
  const [takeParts,setTakeParts] = useState(remembered?.parts ?? defaults);
  const [saveParts,setSaveParts] = useState(defaults);
  const remember = (id: string, parts: ChoiceCombinationParts) => { if(id)takeMemory[target]={sourceId:id,parts}; };
  const [sample,setSample] = useState<ChoiceCombinationSample>("look");
  const previewEntry=useRef<HTMLButtonElement>(null);
  const sourceEntry=useRef<HTMLSelectElement>(null);
  const transferPanel=useRef<HTMLDetailsElement>(null), fileEntry=useRef<HTMLInputElement>(null);
  const pending=useRef<AbortController|null>(null);
  const latestInspect=useRef(onInspect);latestInspect.current=onInspect;
  const [incoming,setIncoming]=useState<{text:string; inspection:ChoiceCombinationInspection; replacements:ReadonlyMap<string,string>}>();
  const [busy,setBusy]=useState(false),[transfer,setTransfer]=useState<{text:string;error?:boolean}>();
  useEffect(()=>()=>pending.current?.abort(),[]);
  useLayoutEffect(()=>{
    if(transferRequested && transferPanel.current){
      transferPanel.current.open=true;
      fileEntry.current?.focus();
    }
  },[transferRequested]);
  const importFile=async(event:ChangeEvent<HTMLInputElement>)=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value="";
    if(!file || pending.current)return;
    const controller=new AbortController();pending.current=controller;setBusy(true);setTransfer(undefined);setIncoming(undefined);
    try{
      const bytes=await readAssetFile(file,{maxBytes:CHOICE_COMBINATION_FILE_LIMIT,signal:controller.signal});
      if(controller.signal.aborted)return;
      const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
      setIncoming({text,inspection:latestInspect.current(text),replacements:new Map()});
    }catch(error){if(!controller.signal.aborted)setTransfer({text:(error as Error).message,error:true});}
    finally{if(!controller.signal.aborted){pending.current=null;setBusy(false);}}
  };
  const confirmImport=()=>{
    if(!incoming || !valid || busy)return;
    try{
      const imported=onImport(incoming.text,incoming.replacements);
      const current=imported.find(row=>row.target===target);
      if(!current)throw Error("文件中没有当前对象类型的组合。");
      setMode("take");setSourceId(current.id);remember(current.id,takeMemory[target]?.parts ?? takeParts);setSample("look");
      for(const row of imported){
        if(row.target!==target && (row.target==="choice" || row.target==="choiceNumber")){
          takeMemory[row.target]={sourceId:row.id,parts:takeMemory[row.target]?.parts ?? defaultChoiceCombinationParts(row.target)};
        }
      }
      setIncoming(undefined);
      setTransfer({text:imported.length===2?`已导入按钮与编号组合。当前选中「${current.name}」，两类可以分别试看和取用。`:`已选中「${current.name}」，可试看后取用。`});
      requestAnimationFrame(()=>sourceEntry.current?.focus());
    }catch(error){setTransfer({text:(error as Error).message,error:true});}
  };
  const exportFile=(preset:WebReadingObjectPreset, paired?:WebReadingObjectPreset)=>{
    try{
      const name=paired?`${preset.name} · 按钮与编号`:preset.name;
      const url=URL.createObjectURL(new Blob([onExport(preset,paired)],{type:"application/json"}));
      const link=document.createElement("a");link.href=url;link.download=`${name.replace(/[<>:"/\\|?*]/g,"-")}.worldchoice.json`;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setTransfer({text:`已导出「${name}」。`});
    }catch(error){setTransfer({text:(error as Error).message,error:true});}
  };
  const source = sourceId ? library.find(row=>row.id===sourceId) : library[0];
  const take = mode==="take";
  const parts = take ? takeParts : saveParts;
  const look = !take || !!(source?.object.appearance || source?.object.typography);
  const number = target==="choiceNumber" && (!take || !!source?.object.number);
  const states = target==="choice" && (!take || !!source?.object.choiceButtonStateMotion);
  const available = defaults.phases.filter(phase=>!take || Object.hasOwn(source?.choiceStages ?? {},phase));
  const availableStates=defaults.stateKeys.filter(key=>!take || Object.hasOwn(source?.object.choiceButtonStateMotion?.states ?? {},key));
  const selected = {...parts,look:parts.look&&look,number:parts.number&&number,states:parts.states&&states,phases:parts.phases.filter(phase=>available.includes(phase)),stateKeys:parts.stateKeys.filter(key=>availableStates.includes(key))};
  const hasSelection = selected.look || selected.number || selected.phases.length>0 || selected.states && (selected.stateKeys.length>0 || take && (selected.stateMode || selected.statePriority));
  const samples: readonly {id:ChoiceCombinationSample;name:string}[] = [
    {id:"look",name:"静态外观"},...selected.phases.map(phase=>({id:phase,name:phaseLabels[phase]})),
    ...(selected.states?selected.stateKeys.map(id=>({id,name:WEB_CHOICE_BUTTON_EFFECT_STATES[id]})):[]),
  ];
  const currentSample = samples.some(row=>row.id===sample)?sample:"look";
  const changeParts = (next:ChoiceCombinationParts) => {
    onClear();
    if(take){setTakeParts(next);remember(source?.id ?? "",next);}
    else setSaveParts(next);
  };
  const takeSelected = (demo?:ChoiceCombinationSample,continueToNext=false) => {
    if(!source)return;
    remember(source.id,takeParts);
    onTake(source,selected,demo,continueToNext);
  };
  return <section className="choice-option-inheritance choice-combination-panel" aria-label="本项外观与演出组合">
    {incoming?<ChoiceCombinationImportReview inspection={incoming.inspection} replacements={incoming.replacements} enabled={valid&&!busy}
      onReplace={(id,target)=>{
        const replacements=new Map(incoming.replacements);
        if(target)replacements.set(id,target);else replacements.delete(id);
        setIncoming({...incoming,replacements});setTransfer(undefined);
      }} onConfirm={confirmImport} onCancel={()=>{setIncoming(undefined);setTransfer(undefined);fileEntry.current?.focus();}}/>:<>
    <nav className="choice-state-tasks" aria-label="本项组合操作">
      <button type="button" aria-pressed={!take} onClick={()=>{onClear();setMode("save");}}>保存本项为组合</button>
      <button type="button" aria-pressed={take} onClick={()=>{onClear();setMode("take");}}>取用已有组合</button>
    </nav>
    {take ? <label>来源组合<select ref={sourceEntry} aria-label="本项组合来源" value={source?.id ?? ""} onChange={event=>{onClear();setSourceId(event.target.value);remember(event.target.value,takeParts);setSample("look");}}>
      {!source && <option value="" disabled>{library.length?"原组合已移除，请重新选择":"尚未保存此类组合"}</option>}{library.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label> : <label>组合名称<input aria-label="本项组合名称" maxLength={48} value={name} onChange={event=>setName(event.target.value)}/></label>}
    {take && navigation}
    <fieldset><legend>{take?"取用范围":"保存范围"}</legend>
      {look && <label className="reading-text-check"><input type="checkbox" checked={selected.look} onChange={event=>changeParts({...parts,look:event.target.checked})}/>外观与文字装饰</label>}
      {number && <label className="reading-text-check"><input type="checkbox" checked={selected.number} onChange={event=>changeParts({...parts,number:event.target.checked})}/>编号排版</label>}
      {available.map(phase=><label key={phase} className="reading-text-check"><input type="checkbox" checked={selected.phases.includes(phase)} onChange={event=>changeParts({...parts,phases:event.target.checked?[...parts.phases,phase]:parts.phases.filter(row=>row!==phase)})}/>{phaseLabels[phase]}动效{take && source?.choiceStages?.[phase]===null?"（关闭）":""}</label>)}
      {take && selected.phases.includes("entrance") && source?.choiceEntranceOffset!==undefined && <label>入场时序<select aria-label="组合入场时序" value={selected.entranceTiming} onChange={event=>changeParts({...parts,entranceTiming:event.target.value==="source"?"source":"target"})}>
        <option value="target">跟随目标选项的错峰</option><option value="source">沿用来源入场时间（额外等待 {source.choiceEntranceOffset} ms）</option>
      </select></label>}
      {states && <label className="reading-text-check"><input type="checkbox" checked={selected.states} onChange={event=>changeParts({...parts,states:event.target.checked})}/>按钮状态与响应规则</label>}
      {selected.states && <div role="group" aria-label="本项组合按钮状态">
        {availableStates.map(key=><label key={key} className="reading-text-check"><input type="checkbox" checked={selected.stateKeys.includes(key)} onChange={event=>changeParts({...parts,stateKeys:event.target.checked?[...parts.stateKeys,key]:parts.stateKeys.filter(row=>row!==key)})}/>{WEB_CHOICE_BUTTON_EFFECT_STATES[key]}</label>)}
        {take ? <>
          <label className="reading-text-check"><input type="checkbox" checked={selected.stateMode} onChange={event=>changeParts({...parts,stateMode:event.target.checked})}/>同时取用启用方式</label>
          <label className="reading-text-check"><input type="checkbox" checked={selected.statePriority} onChange={event=>changeParts({...parts,statePriority:event.target.checked})}/>同时取用状态优先级</label>
          <small>目标尚未启用独立状态时，可同时取用启用方式以播放所选动作。</small>
        </> : <small>保存勾选且已有配置的状态，同时记录当前启用方式和优先级。</small>}
      </div>}
    </fieldset>
    {take ? <>
      <div className="choice-combination-sample">
        <label>试看内容<select aria-label="本项组合试看内容" value={currentSample} onChange={event=>{const next=event.target.value as ChoiceCombinationSample;setSample(next);if(previewing&&source)onTake(source,selected,next);}}>{samples.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        {previewing && <button type="button" onClick={()=>{onClear();previewEntry.current?.focus({preventScroll:true});}}>返回本项当前设置</button>}
      </div>
      <div className="reading-reuse-preview-actions">
        <button ref={previewEntry} data-choice-combination-preview type="button" disabled={!valid || !source || !hasSelection} onClick={()=>takeSelected(currentSample)}>静音试看本项组合</button>
        <button type="button" disabled={!valid || !source || !hasSelection} onClick={()=>takeSelected()}>取用组合到本项草稿</button>
        {nextTarget && <button className="choice-combination-continue" type="button" title={nextTarget} disabled={!valid || !source || !hasSelection} onClick={()=>takeSelected(undefined,true)}>取用并继续下一项</button>}
      </div>
    </> : <><button type="button" disabled={!valid || !hasSelection || !name.trim() || presets.length>=16} onClick={()=>onSave(name,selected)}>保存为工程选项组合</button><small>勾选的无动作阶段会保存为关闭；入场动作会记录当前错峰时间。</small></>}
    <small>按所选类别记录外观和演出，目标继续使用自己的选项文字和剧情动作。未选类别保留当前设置。</small>
    </>}
    {transfer && <p role={transfer.error?"alert":"status"}>{transfer.text}</p>}
    <details ref={transferPanel}><summary>跨作品交换组合</summary>
      <label>导入选项组合<input ref={fileEntry} type="file" accept=".json,application/json" aria-label="导入选项组合" disabled={!valid || busy} onChange={importFile}/></label>
      {!incoming && take && source && <><button type="button" disabled={!valid || busy} onClick={()=>exportFile(source)}>导出所选选项组合</button>
        {!!companions.length && <div className="choice-combination-pair">
          <label>一并导出的{target==="choice"?"编号":"按钮"}组合<select aria-label="一并导出的另一类组合" value={companion?.id ?? ""} onChange={event=>setCompanionId(event.target.value)}>
            <option value="">选择另一类组合</option>{companions.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>
          <button type="button" disabled={!valid || busy || !companion} onClick={()=>companion&&exportFile(source,companion)}>一起导出按钮与编号</button>
        </div>}
      </>}
      <small>支持单个组合和按钮与编号组合包。导入只写入样式库草稿，取用时可分别勾选。</small>
    </details>
  </section>;
}
