import { useLayoutEffect } from "react";
import type { FieldLayer } from "@world-studio/project-domain";
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode, RefObject } from "react";
import "./field-layout.css";

export interface FieldEntry {
  layer: FieldLayer;
  label: string;
  visible: boolean;
  guided: boolean;
  disabled?: boolean | undefined;
  reason?: string | undefined;
  review?: boolean | undefined;
  activate: (event:MouseEvent<HTMLButtonElement>)=>void;
}

function navigate(event:KeyboardEvent<HTMLElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const {key}=event;
  if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(key)) return;
  const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"));
  const index=buttons.indexOf(event.target as HTMLButtonElement);
  if (index<0) return;
  event.preventDefault();
  event.stopPropagation();
  const delta=key==="ArrowLeft" || key==="ArrowUp" ? -1 : 1;
  const next=key==="Home" ? 0 : key==="End" ? buttons.length-1 : (index+delta+buttons.length)%buttons.length;
  buttons[next]?.focus({preventScroll:true});
  if (event.currentTarget.classList.contains("fl-list")) buttons[next]?.scrollIntoView({block:"nearest"});
}

export function FieldLayoutStage({entries, launcher, inspect, hint, hidden, children}:{
  entries:FieldEntry[]; launcher:RefObject<HTMLButtonElement|null>; inspect:RefObject<HTMLButtonElement|null>;
  hint:ReactNode; hidden:boolean; children:ReactNode;
}) {
  const visible=entries.filter(e=>e.visible);
  const primary=visible.find(e=>e.guided && !e.disabled) ?? visible.find(e=>e.layer.target==="inspect");
  useLayoutEffect(()=>{
    if (hidden) return;
    const frame=requestAnimationFrame(()=>{
      const button=launcher.current;
      if (button && button.ownerDocument.activeElement===button.ownerDocument.body &&
          !button.ownerDocument.querySelector("dialog[open]")) button.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[hidden,launcher,primary?.layer.target]);
  return <div className="fl-canvas" data-field-stage="" hidden={hidden} role="group" aria-label="现场操作" onKeyDown={navigate}>
    {children}
    {hint && <div className="fl-hint">{hint}</div>}
    {visible.map((entry,i)=>{
      const {layer,label,disabled,reason}=entry;
      const point=layer.target.startsWith("point:");
      return <button key={layer.target} type="button" className="fl-layer"
        data-face={layer.face} data-field-object={point?layer.target.slice(6):undefined}
        data-investigation-command={point?undefined:layer.target}
        data-primary-step={entry===primary || undefined}
        ref={node=>{
          if (entry===primary) launcher.current=node;
          if (layer.target==="inspect") inspect.current=node;
        }}
        style={{left:layer.x+"%",top:layer.y+"%",width:layer.width+"%",height:layer.height+"%",
          zIndex:visible.length-i,"--accent":layer.color} as CSSProperties}
        aria-label={label} title={disabled ? reason || "暂不可用" : label}
        aria-description={disabled ? reason : undefined} disabled={disabled} onClick={entry.activate}>
        <span style={{"--units":Array.from(label).length+(layer.face==="tag"?2.4:1.4)+(entry.review?1:0)} as CSSProperties}>
          {entry.review && "✓ "}{label}
        </span>
      </button>;
    })}
  </div>;
}

export function FieldObjectList({name, entries, hidden}:{name:string; entries:FieldEntry[]; hidden:boolean}) {
  const choices=entries.filter(e=>e.layer.target.startsWith("point:") || !e.visible);
  return <section className="fl-list" hidden={hidden} aria-label="选择物件" onKeyDown={navigate}>
    <strong>{name}　/　选择物件</strong>
    <div>{choices.map(({layer,label,guided,disabled,reason,review,activate})=>
      <button type="button" key={layer.target} data-investigation-option={layer.target.startsWith("point:") ? layer.target.slice(6) : undefined}
        data-guided={guided || undefined} disabled={disabled} onClick={activate}>
        <span>{label}{disabled && <small>{reason || "暂不可用"}</small>}</span>
        <b aria-hidden="true">{review?"✓":disabled?"—":"›"}</b>
      </button>)}
      {!choices.length && <p>目前没有可调查的物件。</p>}
    </div>
  </section>;
}
