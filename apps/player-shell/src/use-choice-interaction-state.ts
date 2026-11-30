import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

export interface ChoiceInteractionState { readonly hovered: number | null; readonly focused: number | null; readonly current: number | null; readonly pressed?:number|null; readonly disabled?:number|null; }
export const EMPTY_CHOICE_INTERACTION: ChoiceInteractionState = { hovered: null, focused: null, current: null };
export function useChoiceInteractionState(root: RefObject<HTMLDivElement | null>, key: string, enabled: boolean, count: number, current: number, test?: ChoiceInteractionState) {
  const [state, setState] = useState({ key: "", hovered: null as number | null, focused: null as number | null,pressed:null as number|null });
  useLayoutEffect(() => { setState({ key, hovered: null, focused: null,pressed:null }); }, [key, enabled, !!test]);
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled || test || !key) return;
    let touch = false;
    const index = (target: EventTarget | null) => {
      const button = target instanceof Element ? target.closest<HTMLButtonElement>('[data-reading-object="choice"]') : null;
      if (!button || !element.contains(button) || button.disabled) return null;
      const value = [...element.querySelectorAll('[data-reading-object="choice"]')].indexOf(button);
      return value >= 0 && value < count ? value : null;
    };
    const hover = (event: PointerEvent) => { if (event.pointerType === "touch") return; touch = false; const hovered = index(event.target); setState(value => value.hovered === hovered ? value : { ...value, key, hovered }); };
    const leave = (event: PointerEvent) => { if (event.pointerType === "touch") return; const hovered = index(event.relatedTarget); setState(value => value.hovered === hovered ? value : { ...value, key, hovered }); };
    const focus = (event: FocusEvent) => { if (!touch) { const focused = index(event.target); setState(value => value.focused === focused ? value : { ...value, key, focused }); } };
    const blur = (event: FocusEvent) => { const focused = touch ? null : index(event.relatedTarget); setState(value => value.focused === focused ? value : { ...value, key, focused }); };
    const down = (event: PointerEvent) => { touch = event.pointerType === "touch"; const pressed=event.button>0?null:index(event.target);setState(value=>({...value,key,pressed,...(touch?{hovered:null,focused:null}:{})})); };
    const up=()=>setState(value=>value.pressed===null?value:{...value,pressed:null});
    const keyboard = (event:KeyboardEvent) => { touch = false;if(event.key === "Escape" || event.key === "Tab" || event.key.startsWith("Arrow")){up();return;}if(["Enter"," "].includes(event.key) && !event.repeat){const pressed=index(event.target);if(pressed!==null)setState(value=>({...value,key,pressed}));} };
    const keyup=(event:KeyboardEvent)=>{if(["Enter"," "].includes(event.key))up();};
    const clear = () => { touch = false; setState({ key, hovered: null, focused: null,pressed:null }); };
    const visibility = () => { if (element.ownerDocument.hidden) clear(); };
    element.addEventListener("pointerover", hover); element.addEventListener("pointerout", leave); element.addEventListener("pointerdown", down);
    element.addEventListener("focusin", focus); element.addEventListener("focusout", blur);
    element.ownerDocument.addEventListener("keydown", keyboard, true);element.ownerDocument.addEventListener("keyup",keyup,true);element.ownerDocument.addEventListener("pointerup",up);element.ownerDocument.addEventListener("pointercancel",up); element.ownerDocument.addEventListener("visibilitychange", visibility); element.ownerDocument.defaultView?.addEventListener("blur", clear);
    return () => {
      element.removeEventListener("pointerover", hover); element.removeEventListener("pointerout", leave); element.removeEventListener("pointerdown", down);
      element.removeEventListener("focusin", focus); element.removeEventListener("focusout", blur);
      element.ownerDocument.removeEventListener("keydown", keyboard, true);element.ownerDocument.removeEventListener("keyup",keyup,true);element.ownerDocument.removeEventListener("pointerup",up);element.ownerDocument.removeEventListener("pointercancel",up); element.ownerDocument.removeEventListener("visibilitychange", visibility); element.ownerDocument.defaultView?.removeEventListener("blur", clear);
    };
  }, [root, key, enabled, count, !!test]);
  const valid = (value: number | null) => value !== null && value >= 0 && value < count ? value : null;
  return test ? { hovered: valid(test.hovered), focused: valid(test.focused), current: valid(test.current),pressed:valid(test.pressed ?? null),disabled:valid(test.disabled ?? null) } : { hovered: enabled && state.key === key ? valid(state.hovered) : null, focused: enabled && state.key === key ? valid(state.focused) : null, current: valid(current),pressed:enabled && state.key === key?valid(state.pressed):null };
}
