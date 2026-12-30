import { useRef, useState, type PointerEvent } from "react";
import {
  defaultReadingFrame, fitReadingRect, readingFrameLabels, readingFrameParts, webPlayerCoverAssets,
  type CanonicalProject, type WebPlayerSkin, type FramePart, type JsonObject, type ReadingFrame, type ReadingPanel, type ReadingRect,
} from "@world-studio/project-domain";
import { readingIndicatorLabel } from "../../player-shell/src/PlayerReadingIndicator";
import { readingBar, readingPanelStyle, readingRectStyle } from "../../player-shell/src/reading-frame";
import { ReadingTextSlice, usePacedReading } from "../../player-shell/src/OrderedReadingText";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import "../../player-shell/src/reading-frame.css";
import "./styles/reading-frame-dialog.css";

const axes={x:"左",y:"上",width:"宽",height:"高"};
const examples=["长姓名","多行对白","无名旁白","双人换句"];
const sampleLines=[
  "签字的时间，我不会记错。",
  "我先看看左边桌上的红皮登记簿，再去站台核对进站时间。要是这两份记录真的对不上，我们就得弄清楚，那晚到底是哪一只钟走慢了。",
  "灯光落在摊开的登记簿上。",
  "你看到墨迹了吗？雨是从窗边飘进来的。",
  "窗边的字已经模糊了。我们还得再找一份记录。",
];

function NumberBox({title,value,min=0,max=100,step=1,apply}:{
  title:string;value:number;min?:number;max?:number;step?:number;apply:(n:number)=>void;
}) {
  const [input,setInput]=useState<string>();
  return <label>{title}<input type="number" min={min} max={max} step={step} value={input ?? value}
    onChange={e=>setInput(e.target.value)}
    onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}}}
    onBlur={()=>{
      if(input && Number.isFinite(+input)) apply(Math.min(max,Math.max(min,step===1?Math.round(+input):+input)));
      setInput(undefined);
    }}/></label>;
}

function overlap(a:ReadingRect,b:ReadingRect) {
  return a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height;
}

export function ReadingFrameDialog({skin,project,reader,onApply,onClose}:{
  skin:WebPlayerSkin;project:CanonicalProject;reader:AssetLibraryReader|null;
  onApply:(value:ReadingFrame|undefined)=>void;onClose:()=>void;
}) {
  const initial=skin.readingFrame;
  const [history,setHistory]=useState([initial ?? defaultReadingFrame]);
  const [cursor,setCursor]=useState(0);
  const [selected,select]=useState<FramePart>("name");
  const [sample,setSample]=useState(0);
  const [preview,setPreview]=useState(false);
  const [run,setRun]=useState(0);
  const [shown,setShown]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  const drag=useRef<{id:number;key:FramePart;x:number;y:number;rect:ReadingRect;scale:boolean}|null>(null);
  const [moving,setMoving]=useState<ReadingRect>();
  const base=history[cursor]!;
  const frame=moving ? {...base,[selected]:moving} : base;
  const row=frame[selected];
  const panel=selected==="cast" ? undefined : frame[selected];
  const assets=webPlayerCoverAssets(project);
  const backgrounds=assets.filter(a=>a.kind==="background");
  const people=assets.filter(a=>a.kind==="character");
  const names=project.characters.characters.map(c=>String(c.displayName ?? c.id));
  const [bg,setBg]=useState(0);
  const pick=(i:number)=>{
    const match=people.findIndex(asset=>{
      const info=(asset.assetIndexMetadata as JsonObject|undefined)?.inspection as JsonObject|undefined;
      return names[i] && String(asset.displayName).includes(names[i]!) && Number(info?.height)>Number(info?.width);
    });
    return match>=0 ? match : i;
  };
  const [a,setA]=useState(()=>pick(0)),[b,setB]=useState(()=>pick(1));
  const background=useWipeArtwork(backgrounds[bg]?.source as JsonObject|undefined,reader);
  const first=useWipeArtwork(people[a]?.source as JsonObject|undefined,reader);
  const second=useWipeArtwork(people[b]?.source as JsonObject|undefined,reader);
  const [left,right]=[names[0] || "值班员",names[1] || "调查员"];
  const name=sample===0 ? (frame.namePrefix || "海岬站夜班交接复核负责人 · ")+left :
    frame.namePrefix+(sample===1||sample===4?right:left);
  const text=sampleLines[sample]!;
  const pace=usePacedReading(text,"zh-CN",run+"-"+sample,preview ? 22 : 0,70,!preview || shown);
  const revealing=preview && !shown && pace.revealing;
  const bar=readingBar(frame,skin);
  const indicator=skin.readingObjects?.indicator?.indicator;
  const prompt=readingIndicatorLabel(skin,!revealing,false,false);
  const clashes=readingFrameParts.filter(k=>k!=="cast").flatMap((k,i,parts)=>parts.slice(i+1)
    .filter(other=>overlap(frame[k],frame[other])).map(other=>readingFrameLabels[k]+"与"+readingFrameLabels[other]));
  function commit(next:ReadingFrame) {
    if (JSON.stringify(next)===JSON.stringify(base)) return;
    const updates=[...history.slice(0,cursor+1),next].slice(-80);
    setHistory(updates);setCursor(updates.length-1);
  }
  function replace(key:FramePart,value:ReadingRect) {
    commit({...base,[key]:fitReadingRect(key,value)});
  }
  function editPanel(patch:Partial<Pick<ReadingPanel,"size"|"opacity"|"ink"|"fill"|"align">>) {
    if(panel)replace(selected,{...panel,...patch});
  }
  function choose(key:FramePart) {
    select(key);
    if(sample===2 && (key==="name" || key==="cast"))setSample(key==="cast"?3:0);
  }
  function begin(e:PointerEvent<HTMLButtonElement>,key:FramePart) {
    if(e.button!==0 || drag.current)return;
    choose(key);
    drag.current={id:e.pointerId,key,x:e.clientX,y:e.clientY,rect:base[key],scale:(e.target as Element).hasAttribute("data-grip")};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function motion(e:PointerEvent<HTMLButtonElement>) {
    const start=drag.current;
    if(!start || start.id!==e.pointerId || !stage.current)return;
    const box=stage.current.getBoundingClientRect(),r=start.rect;
    const dx=(e.clientX-start.x)*100/box.width,dy=(e.clientY-start.y)*100/box.height;
    return fitReadingRect(start.key,start.scale ?
      {...r,width:Math.min(100-r.x,r.width+dx),height:Math.min(100-r.y,r.height+dy)} :
      {...r,x:r.x+dx,y:r.y+dy});
  }
  function stop(){drag.current=null;setMoving(undefined);}
  function nextExample(){
    if(revealing){setShown(true);return;}
    showSample((sample+1)%sampleLines.length);
  }
  function showSample(i:number){
    if (i===2 && (selected==="name" || selected==="cast")) select("body");
    setSample(i);setShown(false);setRun(r=>r+1);
  }
  const cast=frame.cast;
  const picture=(url:string|undefined,x:number)=>url ?
    <img alt="" draggable={false} src={url} style={{left:x+"%",height:cast.zoom*.9+"%",filter:"brightness("+cast.brightness+"%)"}}/> :
    <span style={{left:x+"%"}}>立绘示意</span>;
  const previewAsset=(label:string,rows:JsonObject[],idx:number,set:(i:number)=>void)=>
    rows.length>0 && <label>{label}<select value={idx} onChange={e=>set(+e.target.value)}>
      {rows.map((item,i)=><option key={String(item.assetId ?? i)} value={i}>{String(item.displayName)}</option>)}
    </select></label>;
  return <WorkspaceDialog title="布置阅读画面" location="全作横屏 · 普通对白与旁白" className="rf-dialog"
    initialFocusLabel="图层 · 姓名牌" onClose={onClose}
    footer={<footer>
      {initial && <button type="button" onClick={()=>onApply(undefined)}>还原原版式</button>}
      <small>先使用构图，再应用外观。特殊旁白卡和调查对白沿用各自的演出。</small>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={()=>onApply(base)}>使用构图</button>
    </footer>}>
    <div className="rf-editor">
      <aside><strong>图层</strong>
        {readingFrameParts.map(key=><button type="button" key={key} aria-label={"图层 · "+readingFrameLabels[key]}
          aria-pressed={key===selected} onClick={()=>{setPreview(false);choose(key);}}>{readingFrameLabels[key]}</button>)}
        <small>仅供试读</small>
        {previewAsset("背景",backgrounds,bg,setBg)}
        {previewAsset("人物一",people,a,setA)}
        {previewAsset("人物二",people,b,setB)}
      </aside>
      <section>
        <div className="rf-tools">{examples.map((item,i)=>
          <button key={item} type="button" aria-pressed={Math.min(3,sample)===i} onClick={()=>{
            showSample(i===3 && sample===3 ? 4 : i);
          }}>{item}</button>)}
          <button type="button" disabled={!cursor} onClick={()=>setCursor(cursor-1)}>撤销</button>
          <button type="button" disabled={cursor===history.length-1} onClick={()=>setCursor(cursor+1)}>重做</button>
          <button type="button" aria-pressed={preview} onClick={()=>{showSample(sample);setPreview(!preview);}}>{preview?"返回编辑":"试读"}</button>
        </div>
        <div className="rf-preview" ref={stage} style={{backgroundImage:background?"url("+background+")":undefined}}>
          {sample!==2 && <div data-rf="cast" style={readingRectStyle(cast)}>
            {sample!==1 && picture(first,sample===0?50:68)}
            {sample!==0 && picture(second,sample===1?50:32)}
          </div>}
          <div data-rf="body" style={readingPanelStyle(frame.body)}>
            <span className="player-dialogue__text">{revealing ?
              <ReadingTextSlice text={text} locale="zh-CN" boundary={pace.boundary}/> : text}</span>
          </div>
          {sample!==2 && <div data-rf="name" style={readingPanelStyle(frame.name,name)}>{name}</div>}
          {indicator?.visible!==false && <div data-rf="next" style={readingPanelStyle(frame.next,prompt)}>{indicator?.symbol}{prompt}</div>}
          <div data-rf="bar" style={bar.style}>{frame.showHistory && <span>历史</span>}<span>{bar.label}</span></div>
          {preview ? <button type="button" className="rf-play" aria-label="试读推进" onClick={nextExample}/> :
            readingFrameParts.map(key=>sample===2 && (key==="name"||key==="cast") ? null :
              <button type="button" className="rf-handle" aria-label={"画面 · "+readingFrameLabels[key]} key={key}
                style={{...readingRectStyle(frame[key]),zIndex:key==="cast"?7:selected===key?10:8}}
                aria-pressed={selected===key} onClick={()=>choose(key)}
                onPointerDown={e=>begin(e,key)} onPointerMove={e=>{const result=motion(e);if(result)setMoving(result);}}
                onPointerUp={e=>{const result=motion(e);if(result){stop();replace(key,result);}}} onLostPointerCapture={stop}
                onKeyDown={e=>{
                  if(!e.key.startsWith("Arrow"))return;
                  e.preventDefault();e.stopPropagation();choose(key);
                  const step=e.shiftKey?5:1, r=frame[key];
                  replace(key,{...r,x:r.x+(e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0),
                    y:r.y+(e.key==="ArrowDown"?step:e.key==="ArrowUp"?-step:0)});
                }}>{selected===key && <i data-grip=""/>}</button>)}
        </div>
        <small>{preview?"点击先补全，再看下一句。仅试读示例，正式演出请用外观连贯试玩。":"拖动定位，拉右下角缩放。方向键微调，按住 Shift 加速。再次点双人换句可切换说话人。"}</small>
        {clashes.length>0 && <small className="rf-warning" role="status">{clashes.join("、")}有重叠，请检查文字和点击范围。</small>}
      </section>
      <fieldset key={selected} disabled={preview}>
        <strong>{readingFrameLabels[selected]}</strong>
        <div className="rf-pairs">{(Object.keys(axes) as (keyof typeof axes)[]).map(axis=>
          <NumberBox key={axis} title={axes[axis]+" %"} step={0.1} value={row[axis]} apply={n=>replace(selected,{...row,[axis]:n})}/>)}</div>
        {panel ? <>
          <div className="rf-pairs">
            <label>文字色<input type="color" value={panel.ink} onChange={e=>editPanel({ink:e.target.value})}/></label>
            <label>底色<input type="color" value={panel.fill} onChange={e=>editPanel({fill:e.target.value})}/></label>
            <NumberBox title="字号" min={14} max={42} value={panel.size} apply={n=>editPanel({size:n})}/>
            <label>对齐<select value={panel.align} onChange={e=>editPanel({align:e.target.value as ReadingPanel["align"]})}>
              <option value="left">居左</option><option value="center">居中</option><option value="right">居右</option>
            </select></label>
          </div>
          <NumberBox title="底色不透明度 %" value={panel.opacity} apply={n=>editPanel({opacity:n})}/>
          {selected==="name" && <label>姓名前缀<input maxLength={16} placeholder="可选，接在角色名前" value={base.namePrefix}
            onChange={e=>commit({...base,namePrefix:e.target.value})}/></label>}
          {selected==="next" && indicator?.visible===false && <small className="rf-warning">继续标记已隐藏。请在阅读对象中打开显示。</small>}
          {selected==="bar" && <label className="rf-check"><input type="checkbox" checked={base.showHistory}
            onChange={e=>commit({...base,showHistory:e.target.checked})}/>显示历史按钮</label>}
          <small>字号以 1366 宽为准，随画面缩放。文字效果沿用阅读对象设置。</small>
        </> : <>
          <NumberBox title="立绘缩放 %" value={cast.zoom} min={50} max={150} apply={zoom=>replace("cast",{...cast,zoom})}/>
          <NumberBox title="亮度 %" value={cast.brightness} min={50} max={130} apply={brightness=>replace("cast",{...cast,brightness})}/>
          <small>将场景已有立绘放进这个区域，保留彼此站位。角色和动作在写作中安排。</small>
        </>}
        <button type="button" onClick={()=>commit({...base,[selected]:defaultReadingFrame[selected],
          ...(selected==="name"?{namePrefix:""}:{}),...(selected==="bar"?{showHistory:true}:{})})}>复原此层</button>
      </fieldset>
    </div>
  </WorkspaceDialog>;
}
