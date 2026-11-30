import { useLayoutEffect, useState, type RefObject } from "react";
import { WEB_READING_OBJECT_LABELS, webChoiceOptionScopeKey, type WebChoiceOptionScope, type WebReadingObjectTarget } from "@world-studio/project-domain";
import { choiceObjectSelection, type ChoiceObjectSelection } from "./choice-customization";

type Hit = { target: WebReadingObjectTarget; index: number; x: number; y: number; width: number; height: number; area: number; choice?:ChoiceObjectSelection|undefined };
/** Measure the actual Player, including its responsive layout, scroll clipping and loaded fonts. */
export function PlayerReadingObjectCanvas({ frame, host, revision, scale, target, onSelect, onSelectChoice, onTakePreset, selectedOptionId, selectedTargets, choicePresetsOnly=false, choiceBatch }: { frame: RefObject<HTMLIFrameElement | null>; host: RefObject<HTMLDivElement | null>; revision: number; scale: number; target: WebReadingObjectTarget; onSelect: (target: WebReadingObjectTarget) => void;onSelectChoice?:((selection:ChoiceObjectSelection,trigger:HTMLButtonElement)=>void)|undefined;onTakePreset?:((target:WebReadingObjectTarget,trigger:HTMLButtonElement)=>void)|undefined;selectedOptionId?:string|undefined;selectedTargets?:readonly WebReadingObjectTarget[]|undefined;choicePresetsOnly?:boolean;choiceBatch?:{selected:readonly WebChoiceOptionScope[];onToggle:(scope:WebChoiceOptionScope)=>void}|undefined }) {
  const [hits, setHits] = useState<Hit[]>([]);
  useLayoutEffect(() => {
    const document = frame.current?.contentDocument, view = document?.defaultView, parent = host.current;
    if (!document?.body || !view || !parent || !scale) { setHits([]); return; }
    let scheduled = 0, disposed = false;
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => schedule());
    const measure = () => {
      scheduled = 0;
      const counts: Record<string, number> = {}, rows: Hit[] = [];
      for (const element of document.querySelectorAll<HTMLElement>("[data-reading-object]")) {
        const id = element.dataset.readingObject as WebReadingObjectTarget;
        if (!Object.hasOwn(WEB_READING_OBJECT_LABELS, id)) continue;
        const style = view.getComputedStyle(element), rect = element.getBoundingClientRect();
        if (element.closest("[hidden]") || style.visibility === "hidden" || style.display === "none" || !rect.width || !rect.height) continue;
        let left = Math.max(0, rect.left), top = Math.max(0, rect.top), right = Math.min(view.innerWidth, rect.right), bottom = Math.min(view.innerHeight, rect.bottom);
        for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
          const clip = view.getComputedStyle(ancestor), bounds = ancestor.getBoundingClientRect();
          if (/(auto|scroll|hidden|clip)/u.test(clip.overflowX)) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.right); }
          if (/(auto|scroll|hidden|clip)/u.test(clip.overflowY)) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom); }
        }
        if (right <= left || bottom <= top) continue;
        counts[id] = (counts[id] ?? 0) + 1;
        const choice=choiceObjectSelection(element,id),ordinal=Number(element.closest<HTMLElement>("[data-choice-option-id]")?.dataset.choiceOptionIndex);
        rows.push({ target: id, index: choice && Number.isSafeInteger(ordinal) && ordinal>0?ordinal:counts[id]!, choice, x: left * scale, y: top * scale, width: (right - left) * scale, height: (bottom - top) * scale, area: rect.width * rect.height });
        resize?.observe(element);
      }
      setHits(current => JSON.stringify(current) === JSON.stringify(rows) ? current : rows);
    };
    const schedule = () => { if (!disposed && !scheduled) scheduled = requestAnimationFrame(measure); };
    const mutation = new MutationObserver(schedule);
    mutation.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden", "data-reading-object", "data-choice-option-id", "data-choice-option-index"] });
    resize?.observe(parent); document.addEventListener("scroll", schedule, true); view.addEventListener("resize", schedule);
    void document.fonts?.ready.then(schedule); schedule();
    return () => { disposed = true; cancelAnimationFrame(scheduled); mutation.disconnect(); resize?.disconnect(); document.removeEventListener("scroll", schedule, true); view.removeEventListener("resize", schedule); };
  }, [frame, host, revision, scale]);
  const visibleHits=choiceBatch?hits.filter(hit=>hit.choice?.target==="choice"):choicePresetsOnly?hits.filter(hit=>hit.choice):hits;
  const selected=visibleHits.find(hit=>hit.target===target);
  const choiceKeys = new Set(choiceBatch?.selected.map(webChoiceOptionScopeKey));
  return <div className="reading-object-canvas" data-choice-batch={!!choiceBatch || undefined} role="group" aria-label={choiceBatch?"从分支画面多选按钮":choicePresetsOnly?"从实际画面选择预设目标":"从实际画面选择阅读对象"}>{visibleHits.map(hit => {
    const key = hit.choice ? webChoiceOptionScopeKey(hit.choice.scope) : hit.index;
    const text = WEB_READING_OBJECT_LABELS[hit.target] + (hit.target === "choice" || hit.target === "choiceNumber" ? ` ${hit.index}` : "");
    const pressed = choiceBatch ? choiceKeys.has(String(key)) : selectedTargets ? selectedTargets.includes(hit.target)
      : hit.target === target && (!selectedOptionId || hit.choice?.scope.optionId===selectedOptionId);
    return <button key={`${hit.target}:${key}`} type="button" className="reading-object-hit"
      aria-label={`${choiceBatch?"画面多选":choicePresetsOnly?"画面取用预设":"画面选择"}：${text}`}
      aria-pressed={pressed} style={{ left: hit.x, top: hit.y, width: hit.width, height: hit.height, zIndex: hit.target === "dialogue" ? 1 : hit.target === "choice" ? 2 : 3 }}
      onClick={event => {
        if (choiceBatch && hit.choice) choiceBatch.onToggle(hit.choice.scope);
        else if (hit.choice && onSelectChoice) onSelectChoice(hit.choice,event.currentTarget);
        else onSelect(hit.target);
      }}><span>{choiceBatch ? hit.index : text}</span></button>;
  })}{selected && !selected.choice && !choicePresetsOnly && onTakePreset && <button type="button" className="native-stage-preset"
    style={{left:selected.x,top:selected.y+Math.max(0,selected.height-28)}}
    aria-label={`舞台取用阅读预设：${WEB_READING_OBJECT_LABELS[target]}`} onClick={event=>onTakePreset(target,event.currentTarget)}>预设</button>}{!visibleHits.length && <p role="status">{choicePresetsOnly?"未定位到作品选项。可从左侧图层选择分支与选项。":"正在定位画面中的对象；隐藏的对象可从左侧列表选择。"}</p>}</div>;
}
