import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { StoryVariable } from "@world-studio/story-core";
import type { AssetLibraryReader } from "./asset-library-card";
import { ChoiceAvailabilityDialog } from "./ChoiceAvailabilityDialog";
import { choiceAvailabilityError } from "./choice-availability";
import { StudioIcon } from "./studio-icon";
import { BranchSceneOptions, useBranchSceneDrafts } from "./branch-scene-drafts";
import { choiceDraft, referencedBranchScenes, type BranchSceneDraft, type ChoiceDraft, type ChoiceStatement } from "./choice-edit";

export function ChoiceInspector({ statement, scenes, disabled, createId, onDirtyChange, onApply, onOpenTarget, returnOptionId, returnFocus, onReturnFocusHandled, onCustomize, onSkinTake, variables=[], project=null,reader=null,sceneId="" }: {
  statement: ChoiceStatement; scenes: readonly { readonly id: string; readonly title: string }[]; disabled: boolean;
  createId: (prefix: string) => string; onDirtyChange: (dirty: boolean) => void;
  onApply: (draft: ChoiceDraft, newScenes?: readonly BranchSceneDraft[]) => void;
  onOpenTarget: (sceneId: string, optionId: string) => void;
  returnOptionId?: string | undefined;
  returnFocus?: "edit" | undefined;
  onReturnFocusHandled?: (() => void) | undefined;
  onCustomize?: ((optionId:string,trigger:HTMLButtonElement)=>void)|undefined;
  onSkinTake?: ((options: ChoiceDraft["options"], trigger: HTMLButtonElement) => void) | undefined;
  variables?:readonly StoryVariable[];project?:CanonicalProject|null|undefined;reader?:AssetLibraryReader|null;sceneId?:string;
}) {
  const [draft, setDraft] = useState(() => choiceDraft(statement));
  const [error, setError] = useState("");
  const [conditions,setConditions]=useState<string|null>(null),conditionReturn=useRef<HTMLButtonElement|null>(null);
  const closeConditions=()=>{setConditions(null);requestAnimationFrame(()=>conditionReturn.current?.isConnected && conditionReturn.current.focus({preventScroll:true}));};
  const [activeOptionId, setActiveOptionId] = useState<string | null>(returnOptionId ?? statement.options[0]?.id ?? null);
  const returnTarget = useRef<HTMLElement | null>(null);
  const captureReturnTarget = (element: HTMLElement | null) => { returnTarget.current = element; };
  const activeOption = activeOptionId === null ? null : draft.options.some(option => option.id === activeOptionId) ? activeOptionId : draft.options[0]?.id ?? null;
  const targets = useBranchSceneDrafts(project, sceneId, createId, (id, targetSceneId) => {
    setDraft(current => ({ ...current, options: current.options.map(option => option.id === id ? { ...option, targetSceneId } : option) }));
    setError("");
  });
  const availableScenes = [...scenes, ...targets.scenes];
  const dirty = JSON.stringify(draft) !== JSON.stringify(choiceDraft(statement));
  useEffect(() => { onDirtyChange(dirty || !!conditions); }, [dirty,conditions]);
  useEffect(() => () => onDirtyChange(false), []);
  useEffect(() => { setDraft(choiceDraft(statement)); targets.clear(); setError(""); }, [statement]);
  useLayoutEffect(() => {
    if (!returnOptionId || !draft.options.some(option => option.id === returnOptionId)) return;
    if (activeOption !== returnOptionId) { setActiveOptionId(returnOptionId); return; }
    const target = returnTarget.current;
    if (!target) return;
    const focus = () => {
      if (!target.isConnected) return false;
      target.focus({ preventScroll: true });
      if (document.activeElement !== target) return false;
      target.scrollIntoView?.({ block: returnFocus === "edit" ? "center" : "nearest" });
      onReturnFocusHandled?.();
      return true;
    };
    if (!focus()) {
      const frame = requestAnimationFrame(focus);
      return () => cancelAnimationFrame(frame);
    }
  }, [returnOptionId, returnFocus, activeOption]);
  const authoredTargets = draft.options.every(option => availableScenes.some(scene => scene.id === option.targetSceneId));
  const valid = draft.prompt.trim() !== "" && draft.options.length > 0 && authoredTargets && draft.options.every(option => option.label.trim() !== "" && !choiceAvailabilityError(option,variables));
  const apply = (next: ChoiceDraft) => {
    const newScenes = referencedBranchScenes(next, targets.scenes);
    if (newScenes.length > 0) onApply(next, newScenes);
    else onApply(next);
  };
  const useAppearance = (action: () => void) => {
    try {
      if (dirty) apply(draft);
      action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const change = (next: ChoiceDraft) => { setDraft(next); setError(""); };
  const move = (index: number, direction: -1 | 1) => {
    const options = [...draft.options], option = options.splice(index, 1)[0]!;
    options.splice(index + direction, 0, option); change({ ...draft, options });
  };
  const newScenes = referencedBranchScenes(draft, targets.scenes);
  return <><form className="sequence-inspector choice-inspector" aria-label="选择类型化参数" onSubmit={event => {
    event.preventDefault(); if (disabled || !valid || !dirty) return;
    try { apply(draft); } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  }}>
    <header className="branch-inspector-heading"><StudioIcon name="route" /><div><strong>玩家在这里作出选择</strong><small>每个选项进入一个场景；调整顺序不会改变选项身份。</small></div><span>{draft.options.length} 个选项</span></header>
    <label><span>选择提示</span><input aria-label="选择提示" value={draft.prompt} required disabled={disabled} onChange={event => change({ ...draft, prompt: event.target.value })} /></label>
    <div className="choice-inspector__options">{draft.options.map((option, index) => <fieldset key={option.id}>
      <legend>选项 {index + 1}</legend>
      <div className="choice-inspector__order"><span aria-hidden="true">{index + 1}</span><div><button type="button" aria-label={`上移选项 ${index + 1}`} disabled={disabled || index === 0} onClick={() => move(index, -1)}>↑</button><button type="button" aria-label={`下移选项 ${index + 1}`} disabled={disabled || index === draft.options.length - 1} onClick={() => move(index, 1)}>↓</button><button type="button" className="choice-inspector__remove" aria-label={`删除选项 ${index + 1}`} disabled={disabled || draft.options.length === 1} onClick={() => change({ ...draft, options: draft.options.filter(item => item.id !== option.id) })}>删除</button></div></div>
      <button className="choice-inspector__summary" type="button" aria-label={`编辑选项 ${index + 1}`} aria-expanded={activeOption === option.id} aria-controls={`choice-option-fields-${option.id}`} disabled={disabled} onClick={() => setActiveOptionId(activeOption === option.id ? null : option.id)}><span><strong>{option.label || "未填写选项文字"}</strong><small>进入：{availableScenes.find(scene => scene.id === option.targetSceneId)?.title ?? "目标场景已失效"}</small></span><StudioIcon name="chevron" /></button>
      <div className="choice-inspector__fields" id={`choice-option-fields-${option.id}`} hidden={activeOption !== option.id}>
      <label><span>选项文本</span><input ref={returnOptionId === option.id && returnFocus === "edit" ? captureReturnTarget : undefined} aria-label="选项文本" value={option.label} required disabled={disabled} onChange={event => change({ ...draft, options: draft.options.map(item => item.id === option.id ? { ...item, label: event.target.value } : item) })} /></label>
      <div className="choice-inspector__target"><label><span>接下来进入</span><select aria-label={`选项 ${index + 1} 的目标场景`} value={option.targetSceneId} disabled={disabled} onChange={event => change({ ...draft, options: draft.options.map(item => item.id === option.id ? { ...item, targetSceneId: event.target.value } : item) })}>
        {!availableScenes.some(scene => scene.id === option.targetSceneId) && <option value={option.targetSceneId}>目标场景已失效，请重新选择</option>}
        <BranchSceneOptions scenes={scenes} staged={targets.scenes} originSceneId={sceneId} />
      </select></label>
      {targets.open && <button type="button" aria-label={`为选项 ${index + 1} 新建场景`} disabled={disabled} onClick={event => targets.open?.(option.id, event.currentTarget)}>新建场景</button>}
      <button ref={returnOptionId === option.id && returnFocus !== "edit" ? captureReturnTarget : undefined} type="button" aria-label={`进入选项 ${index + 1} 的目标场景`} disabled={disabled || dirty || !scenes.some(scene => scene.id === option.targetSceneId)} onClick={() => onOpenTarget(option.targetSceneId, option.id)}><StudioIcon name="arrow" />进入场景</button></div>
      {!availableScenes.some(scene => scene.id === option.targetSceneId) && <small role="alert">请选择已有场景，不能把场景内的标签作为选项目标。</small>}
      <div className="choice-inspector__availability"><button type="button" aria-label={`编辑选项 ${index+1} 的显示与可选条件`} disabled={disabled || !draft.prompt.trim() || !authoredTargets || draft.options.some(item=>!item.label.trim())} onClick={event=>{conditionReturn.current=event.currentTarget;setConditions(option.id);}}>显示与可选条件</button><small>{option.visibleWhen?"按条件显示":"始终显示"} · {option.enabledWhen?"按条件解锁":"始终可选"}{option.disabledReason?` · ${option.disabledReason}`:""}</small>{choiceAvailabilityError(option,variables) && <small role="alert">{choiceAvailabilityError(option,variables)}</small>}</div>
      {(onCustomize || onSkinTake) && <div className="choice-inspector__customize">
        {onCustomize && <button type="button" aria-label={`自定义选项 ${index + 1} 的外观与动效`} disabled={disabled || !valid}
          onClick={event => useAppearance(() => onCustomize(option.id, event.currentTarget))}>{dirty ? "应用修改并自定义" : "自定义外观与动效"}</button>}
        {onSkinTake && <button type="button" aria-label={`从风格包取用选项 ${index + 1}`} disabled={disabled || !valid}
          onClick={event => useAppearance(() => onSkinTake([option], event.currentTarget))}>{dirty ? "应用修改并取用风格" : "从风格包取用本项"}</button>}
        {dirty && <small>会先应用当前分支文字和跳转，再编辑外观。</small>}
      </div>}
      </div>
    </fieldset>)}</div>
    <button type="button" className="choice-inspector__add" disabled={disabled || scenes.length === 0} onClick={() => {
      const id = createId("option"); setActiveOptionId(id);
      change({ ...draft, options: [...draft.options, { id, label: "", targetSceneId: draft.options.at(-1)?.targetSceneId && scenes.some(scene => scene.id === draft.options.at(-1)!.targetSceneId) ? draft.options.at(-1)!.targetSceneId : scenes[0]!.id }] });
    }}><StudioIcon name="plus" />添加选项</button>
    {onSkinTake && draft.options.length > 1 && <button type="button" disabled={disabled || !valid}
      onClick={event => useAppearance(() => onSkinTake(draft.options, event.currentTarget))}>从风格包取用本分支</button>}
    <div className="branch-inspector-actions"><button className="studio-primary" type="submit" disabled={disabled || !dirty || !valid}>应用修改</button>{dirty && <button type="button" disabled={disabled} onClick={() => { setDraft(choiceDraft(statement)); targets.clear(); setActiveOptionId(statement.options[0]?.id ?? null); setError(""); }}>放弃修改</button>}<small>{newScenes.length > 0 ? `应用时会一并创建 ${newScenes.length} 个目标场景。` : dirty ? "修改尚未应用。应用或放弃后再进入目标场景、切换页面或试玩。" : "可进入目标场景继续写作，再返回这一处分支。"}</small></div>
    {error && <p role="alert">{error}</p>}
  </form>
  {conditions && <ChoiceAvailabilityDialog project={project} reader={reader} sceneId={sceneId} choiceId={statement.id} draft={draft} optionId={conditions} variables={variables} pendingChanges={dirty} onApply={apply} onClose={closeConditions}/>}
  {targets.dialog}</>;
}
