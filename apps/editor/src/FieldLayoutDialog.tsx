import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import {
  defaultFieldLayers, fitFieldLayer, syncFieldLayout, visibleFieldLayer,
  type BranchInvestigation, type FieldLayer, type FieldLayout, type FieldTarget,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "../../player-shell/src/field-layout.css";
import "./styles/field-layout-dialog.css";

type Named = { id:string; name:string };
const axes = { x:"中心 X", y:"中心 Y", width:"宽度", height:"高度" };
type Axis = keyof typeof axes;

function Coordinate({axis, value, onChange}:{axis:Axis; value:number; onChange:(n:number)=>void}) {
  const [draft,setDraft] = useState<string>();
  return <label>{axes[axis]} %
    <input type="number" value={draft ?? value} step={0.1} min={0} max={100}
      onChange={e=>setDraft(e.target.value)}
      onKeyDown={e=>{ if(e.key==="Enter"){ e.preventDefault(); e.currentTarget.blur(); } }}
      onBlur={()=>{
        if (draft && Number.isFinite(Number(draft))) onChange(Number(draft));
        setDraft(undefined);
      }}/>
  </label>;
}

export function FieldLayoutDialog({source, image, options, flags, items, name, renderProp, onApply, onClose}:{
  source:BranchInvestigation; image:string | undefined; options:readonly {id:string;label:string}[];
  renderProp:(id:string)=>ReactNode;
  flags:readonly Named[]; items:readonly Named[]; name:string;
  onApply:(value:FieldLayout)=>void; onClose:()=>void;
}) {
  const defaults = defaultFieldLayers(source);
  const [history,setHistory] = useState<FieldLayout[]>(()=>[source.fieldLayout
    ? syncFieldLayout(source,source.fieldLayout) : {mode:"scene",layers:defaults}]);
  const [cursor,setCursor] = useState(0);
  const layout = history[cursor]!;
  const [selected,select] = useState<FieldTarget>(layout.layers[0]!.target);
  const [preview,setPreview] = useState(false);
  const [simulate,setSimulate] = useState(false);
  const [dragged,setDragged] = useState<FieldLayer>();
  const drag = useRef<{id:number; row:FieldLayer; x:number; y:number; resize:boolean} | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const index = layout.layers.findIndex(row=>row.target===selected);
  const active = dragged ?? layout.layers[index]!;
  const labels = new Map(options.map(o=>[o.id,o.label]));
  function title(target:FieldTarget) {
    switch(target) {
      case "inspect": return layout.mode==="scene" ? "调查清单" : source.inspectLabel || "调查";
      case "move": return source.directMove && source.routes?.length===1 ? "去"+labels.get(source.routes[0]!) : source.moveLabel || "移动";
      case "talk": return source.talkLabel || "交谈";
      case "present": return labels.get(source.presentOption!) || "出示";
      case "evidence": return labels.get(source.evidenceOption!) || "证物册";
      default: return labels.get(target.slice(6)) || "未命名物件";
    }
  }
  function commit(value:FieldLayout) {
    if (JSON.stringify(value)===JSON.stringify(layout)) return;
    const next=[...history.slice(0,cursor+1),value].slice(-80);
    setHistory(next);setCursor(next.length-1);
  }
  function update(row:FieldLayer) {
    commit({...layout,layers:layout.layers.map(l=>l.target===row.target ? fitFieldLayer(row) : l)});
  }
  function order(offset:number) {
    const rows=[...layout.layers];
    rows.splice(index,1);rows.splice(index+offset,0,active);
    commit({...layout,layers:rows});
  }
  function rebind(target:FieldTarget) {
    // Exchange bindings, preserving both slots and every underlying action.
    const rows=layout.layers.map(row=>{
      if (row.target!==target && row.target!==selected) return row;
      const other = layout.layers.find(l=>l.target===(row.target===selected ? target : selected))!;
      const {target:_old,caption:_caption,visibility:_visibility,when:_when,...geometry}=row;
      return {...other,...geometry};
    });
    select(target);commit({...layout,layers:rows});
  }
  function begin(e:PointerEvent<HTMLButtonElement>,row:FieldLayer) {
    if (preview || e.button!==0 || drag.current) return;
    select(row.target);
    drag.current={id:e.pointerId,row,x:e.clientX,y:e.clientY,resize:(e.target as Element).hasAttribute("data-resize")};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e:PointerEvent<HTMLButtonElement>) {
    const start=drag.current;
    if (!start || start.id!==e.pointerId || !stage.current) return;
    const rect=stage.current.getBoundingClientRect();
    const dx=(e.clientX-start.x)*100/rect.width, dy=(e.clientY-start.y)*100/rect.height;
    const row=start.row;
    if (!start.resize) return fitFieldLayer({...row,x:row.x+dx,y:row.y+dy});
    const left=row.x-row.width/2, top=row.y-row.height/2;
    const width=Math.max(5,Math.min(100-left,row.width+dx)),height=Math.max(6,Math.min(90-top,row.height+dy));
    return fitFieldLayer({...row,width,height,x:left+width/2,y:top+height/2});
  }
  function endDrag(){drag.current=null;setDragged(undefined);}
  const gates = [
    ...items.map(i=>({name:"持有 · "+i.name,when:{itemId:i.id}})),
    ...flags.map(i=>({name:"开关 · "+i.name,when:{variableId:i.id}})),
  ];
  const onStage=(r:FieldLayer)=>visibleFieldLayer(r,layout.mode,true,()=>preview && simulate);
  const hint=source.guidance?.steps[0];
  const overlap=layout.layers.some(l=>l.target!==selected && onStage(l) &&
    Math.abs(active.x-l.x)*2<active.width+l.width && Math.abs(active.y-l.y)*2<active.height+l.height);
  return <WorkspaceDialog title="布置调查界面" location={name} className="field-layout-dialog" onClose={onClose}
    footer={<footer><small>只改变入口与显示方式，沿用分支的条件、对白和结算。</small>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={()=>onApply(layout)}>使用此布局</button>
    </footer>}>
    <div className="fl-editor">
      <aside aria-label="图层"><strong>图层</strong>
        {layout.layers.map(row=><button type="button" key={row.target} aria-pressed={selected===row.target}
          data-layer={row.target} onClick={()=>{select(row.target);setPreview(false);}}>
          <span aria-hidden="true">{row.target.startsWith("point:") ? "◉" : "▤"}</span>
          <span>{row.caption || title(row.target)}</span>{!onStage(row) && <small>清单</small>}
        </button>)}
      </aside>
      <section>
        <div className="fl-tools">{(["scene","list"] as const).map(mode=>
          <button key={mode} type="button" aria-pressed={layout.mode===mode} onClick={()=>commit({...layout,mode})}>
            {mode==="scene"?"现场直点":"指令选物"}</button>)}
          <button type="button" disabled={!cursor} onClick={()=>setCursor(cursor-1)}>撤销</button>
          <button type="button" disabled={cursor===history.length-1} onClick={()=>setCursor(cursor+1)}>重做</button>
          <button type="button" aria-pressed={preview} onClick={()=>setPreview(!preview)}>{preview?"继续编辑":"预览"}</button>
        </div>
        <div className="fl-canvas" ref={stage} aria-label="布局舞台" role="group" style={{backgroundImage:image ? "url("+image+")" : undefined}}>
          {layout.layers.map(layer=>{
            const r=layer.target===selected ? active : layer;
            const prop=r.target.startsWith("point:") && renderProp(r.target.slice(6));
            return prop && <div key={r.target} aria-hidden="true" style={{position:"absolute",pointerEvents:"none",
              transform:"translate(-50%,-50%)",left:r.x+"%",top:r.y+"%",width:r.width+"%",height:r.height+"%"}}>{prop}</div>;
          })}
          {hint && source.guidance?.pinToScene && <div className="fl-hint"><strong>{name}　/　{source.guidance.title}</strong>{hint.text}</div>}
          {layout.layers.map((original,i)=>{
            const row=original.target===selected ? active : original;
            const visible=onStage(row);
            if (!visible && (preview || row.target!==selected)) return null;
            const label=row.caption || title(row.target);
            return <button type="button" title={label} key={row.target} aria-label={"舞台 · "+label}
              className="fl-layer" data-face={row.face} data-ghost={!visible || undefined} disabled={preview}
              aria-pressed={!preview && row.target===selected}
              style={{left:row.x+"%",top:row.y+"%",width:row.width+"%",height:row.height+"%",zIndex:layout.layers.length-i,"--accent":row.color} as CSSProperties}
              onPointerDown={e=>begin(e,row)} onPointerMove={e=>{const next=move(e);if(next)setDragged(next);}}
              onPointerUp={e=>{const next=move(e);if(next){endDrag();update(next);}}}
              onLostPointerCapture={endDrag} onClick={()=>select(row.target)}
              onKeyDown={e=>{
                if (!e.key.startsWith("Arrow")) return;
                e.preventDefault();e.stopPropagation();select(row.target);
                const step=e.shiftKey ? 5 : 1;
                update({...row,x:row.x+(e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0),
                  y:row.y+(e.key==="ArrowDown"?step:e.key==="ArrowUp"?-step:0)});
              }}>
              <span style={{"--units":Array.from(label).length+(row.face==="tag"?2.4:1.4)} as CSSProperties}>{label}</span>{row.target===selected && !preview && <i data-resize="" aria-hidden="true"/>}
            </button>;
          })}
        </div>
        {preview && <label className="fl-simulate"><input type="checkbox" checked={simulate} onChange={e=>setSimulate(e.target.checked)}/>模拟已持有道具、开关开启</label>}
        <small>{preview ? "仅预览入口布局，按分支可用显示，不执行剧情。" :
          !onStage(active) ? "虚框只在编辑时显示。玩家从调查清单选择此项。" :
          "拖动定位，拉右下角缩放。方向键微调，按住 Shift 每次移动 5%。"}</small>
        {overlap && onStage(active) && <small className="fl-warning">与其他图层重叠，请检查前后顺序和点击范围。</small>}
      </section>
      <fieldset key={selected} disabled={preview} aria-label="图层属性">
        <strong>{title(selected)}</strong>
        <label>绑定操作<select value={selected} onChange={e=>rebind(e.target.value as FieldTarget)}>
          {layout.layers.filter(l=>l.target.startsWith("point:")===selected.startsWith("point:")).map(l=>
            <option key={l.target} value={l.target}>{title(l.target)}</option>)}
        </select></label>
        <small>更换绑定会互换位置和外观。</small>
        <label>显示文字<input maxLength={24} placeholder={title(selected)} value={active.caption ?? ""}
          onChange={e=>{const {caption:_old,...rest}=active; update(e.target.value.trim()?{...rest,caption:e.target.value}:rest);}}/></label>
        <div className="fl-pairs">{(Object.keys(axes) as Axis[]).map(k=>
          <Coordinate key={selected+k} axis={k} value={active[k]} onChange={n=>update({...active,[k]:n})}/>)}
          <label>外观<select value={active.face} onChange={e=>update({...active,face:e.target.value as FieldLayer["face"]})}>
            <option value="tag">名称牌</option><option value="pin">光点</option><option value="panel">实底按钮</option><option value="line">描边</option>
          </select></label>
          <label>强调色<input type="color" value={active.color} onChange={e=>update({...active,color:e.target.value})}/></label>
        </div>
        <label>出现在舞台上<select disabled={selected==="inspect"} value={active.visibility} onChange={e=>{
          const visibility=e.target.value as FieldLayer["visibility"];
          const {when,...rest}=active;
          update({...rest,visibility,...(visibility==="if"||visibility==="unless"?{when:when ?? gates[0]!.when}:{})});
        }}>
          <option value="always">跟随原分支</option><option value="available">可操作时</option>
          <option value="list">仅在清单中</option>
          <option value="if" disabled={!gates.length}>满足条件时</option><option value="unless" disabled={!gates.length}>不满足条件时</option>
        </select></label>
        {active.when && <label>显示条件<select value={gates.findIndex(g=>JSON.stringify(g.when)===JSON.stringify(active.when))}
          onChange={e=>update({...active,when:gates[Number(e.target.value)]!.when})}>
          {gates.map((g,i)=><option key={i} value={i}>{g.name}</option>)}</select></label>}
        <small>{selected==="inspect" ? "保留清单入口，确保可以用键盘选物。" : "未显示的操作仍可从清单找到。锁定行为请设置分支条件。"}</small>
        <div className="fl-tools">
          <button type="button" disabled={!index} onClick={()=>order(-1)}>上移</button>
          <button type="button" disabled={index===layout.layers.length-1} onClick={()=>order(1)}>下移</button>
          <button type="button" onClick={()=>update(defaults.find(r=>r.target===selected)!)}>复原此层</button>
        </div>
      </fieldset>
    </div>
  </WorkspaceDialog>;
}
