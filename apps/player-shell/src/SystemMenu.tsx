import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { SystemAction, SystemMenuConfig } from "@world-studio/project-domain";
import { fitStageDialog } from "./fit-stage-dialog";
import "./system-menu.css";

type Props = {
  config: SystemMenuConfig;
  current: string;
  selected?: SystemAction | undefined;
  unavailable?: Partial<Record<SystemAction,string>>;
  onPick: (action: SystemAction) => void;
  cancel?: () => void;
};

function colors(config: SystemMenuConfig) {
  // Keep authored light and dark palettes legible, including focus outlines.
  const linear = (offset: number) => {
    const c = parseInt(config.panel.slice(offset,offset+2),16) / 255;
    return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
  };
  const light = linear(1)*.2126 + linear(3)*.7152 + linear(5)*.0722 > .179;
  return { "--sys-panel":config.panel, "--sys-accent":config.accent, "--sys-ink":light?"#08121f":"#ffffff",
    "--sys-columns":config.columns } as CSSProperties;
}

export function SystemCard({config, current, selected, unavailable, onPick, cancel}:Props) {
  return <div className="sys-card" style={colors(config)} data-anchor={config.anchor}>
    <div className="sys-top"><strong>{config.heading}</strong>
      <button type="button" className="sys-back" disabled={!cancel} onClick={cancel}>
        {config.resume}<kbd aria-hidden="true">Esc</kbd>
      </button>
    </div>
    <div className="sys-actions">{config.entries.map(({action,label},index) =>
      <button type="button" key={action} data-system-action={action} aria-pressed={selected ? selected===action : undefined}
        disabled={!!unavailable?.[action]} onClick={()=>onPick(action)}>
        <span aria-hidden="true">{String(index+1).padStart(2,"0")}</span>
        <b>{label}{unavailable?.[action] && <small>{unavailable[action]}</small>}</b>
        <span aria-hidden="true">›</span>
      </button>)}</div>
    {config.excerpt && current && <div className="sys-current" title={current}>{current}</div>}
  </div>;
}

function SystemDialog({children, label, cancel, focus, columns}:{
  children: ReactNode; label:string; cancel:()=>void; focus?:SystemAction|undefined; columns?:number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current!;
    const stage=el.closest<HTMLElement>(".player-stage");
    const release=stage && fitStageDialog(el,stage);
    if (typeof el.showModal==="function") el.showModal();
    else el.setAttribute("open","");
    const initial=focus && el.querySelector<HTMLButtonElement>('[data-system-action="'+focus+'"]:enabled');
    (initial || el.querySelector<HTMLButtonElement>("button:enabled"))?.focus({preventScroll:true});
    return ()=>{release?.(); if(el.open)el.close?.();};
  },[]);
  return <dialog ref={ref} className="sys-dialog" aria-label={label} aria-modal="true"
    onClick={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();cancel();}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Escape"){e.preventDefault();if(!e.repeat)cancel();return;}
      if(e.repeat && (e.key==="Enter" || e.key===" ")){e.preventDefault();return;}
      const delta = ({ArrowRight:1,ArrowLeft:-1,ArrowDown:columns??1,ArrowUp:-(columns??1)} as Record<string,number>)[e.key];
      if(!delta)return;
      e.preventDefault();
      const buttons=Array.from(e.currentTarget.querySelectorAll("button"));
      const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
      let i=columns && at===0 && delta>0 ? 1 : at+delta;
      while(buttons[i]?.disabled)i+=Math.sign(delta);
      buttons[Math.min(buttons.length-1,Math.max(0,i))]?.focus();
    }}>
    {children}
  </dialog>;
}

export function SystemMenu(props:Props & {cancel:()=>void; focus?:SystemAction|undefined; preview:boolean}) {
  if(props.preview)return <div className="sys-sample"><SystemCard {...props}/></div>;
  return <SystemDialog label={props.config.heading} cancel={props.cancel} focus={props.focus} columns={props.config.columns}>
    <SystemCard {...props}/>
  </SystemDialog>;
}

export function SystemConfirmation({config, heading, children, cancel, accept, action, busy=false}:{
  config:SystemMenuConfig;heading:string;children:ReactNode;cancel:()=>void;accept:()=>void;action:string;busy?:boolean;
}) {
  return <SystemDialog label={heading} cancel={cancel}>
    <div className="sys-card sys-confirm" style={colors(config)}>
      <strong>{heading}</strong>
      <div className="sys-description">{children}</div>
      <div className="sys-buttons">
        <button type="button" className="sys-back" onClick={cancel}>取消</button>
        <button type="button" disabled={busy} onClick={accept}>{action}</button>
      </div>
    </div>
  </SystemDialog>;
}

// Fast restores finish in less than a paint or two. Keep the title controls in place.
export function SystemLoadWait({config, cancel}: {config:SystemMenuConfig; cancel:()=>void}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <SystemDialog label="正在读取存档" cancel={cancel}>
    <div className="sys-card sys-confirm" style={colors(config)}>
      <strong>正在读取存档</strong>
      <div className="sys-description">正在校验并准备故事。取消会保留原记录。</div>
      <div className="sys-buttons">
        <button type="button" className="sys-back" onClick={cancel}>取消读取</button>
      </div>
    </div>
  </SystemDialog>;
}
