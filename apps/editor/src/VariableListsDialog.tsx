import { useState } from "react";
import { defaultListLayout, isVariableLayouts, listKinds, listLabels, listLimits, webPlayerCoverAssets,
  type CanonicalProject, type JsonObject, type ListKind, type VariableLayouts, type VariableListLayout } from "@world-studio/project-domain";
import { VariableList } from "../../player-shell/src/VariableList";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import "./styles/reading-frame-dialog.css";
import "./styles/variable-lists-dialog.css";

const samples = ["空列表","单条","多页","长名称"] as const;
const names = {
  records:["登记簿","车票","车钥匙","值班表"],
  contacts:["核票员","售货员","邮务员","值班员"],
  tasks:["取回车票","整理票据","领取包裹","记录班次"],
  items:["折页地图","票纸","热茶","短铅笔"],
  shelf:["票纸","铅笔","邮票","手套"]
};
function previewRows(kind:ListKind,sample:typeof samples[number],capacity:number) {
  const count=sample==="空列表"?0:sample==="单条"?1:capacity+1;
  return Array.from({length:count},(_,i)=>{
    const unavailable=i===Math.min(2,count-1) && i!==0;
    const title=(sample==="长名称"?"北方沿海地区铁路线路及站点联合服务中心 · ":"")
      + names[kind][i%4]+(i>=4?" "+(i+1):"");
    return {id:String(i),title,unavailable,
      meta:unavailable?{records:"只读",contacts:"待上班",tasks:"材料不足",items:"未持有",shelf:"售罄"}[kind]:
        {records:"可查",contacts:"值班中",tasks:"可办理",items:"持有 × "+(i+1),shelf:"余 "+(i+1)}[kind],
      detail:<p>此处展示完整名称及详细说明。</p>};
  });
}

export function VariableListsDialog({initial,project,reader,onApply,onClose}:{
  initial:VariableLayouts|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;
  onApply:(config:VariableLayouts|undefined)=>void;onClose:()=>void;
}) {
  const [all,setAll]=useState<VariableLayouts>(initial ?? {});
  const [kind,select]=useState<ListKind>(listKinds.find(key=>all[key]) ?? "items");
  const [sample,switchSample]=useState<typeof samples[number]>("多页");
  const [past,setPast]=useState<VariableLayouts[]>([]);
  const [future,setFuture]=useState<VariableLayouts[]>([]);
  const limit=listLimits(kind);
  const layout=all[kind] ?? defaultListLayout(kind);
  const enabled=!!all[kind];
  const count=Object.keys(all).length;
  const art=webPlayerCoverAssets(project).find(a=>a.kind==="background");
  const background=useWipeArtwork(art?.source as JsonObject|undefined,reader);
  function apply(next:VariableLayouts) {
    setPast([...past.slice(-49),all]);setFuture([]);setAll(next);
  }
  function edit(patch:Partial<VariableListLayout>) {
    apply({...all,[kind]:{...layout,...patch}} as VariableLayouts);
  }
  function sync() {
    const {gap,selected,disabled}=layout;
    const next={...all};
    for (const key of listKinds)if(all[key])next[key]={...all[key]!,gap,selected,disabled};
    apply(next);
  }
  function numberChoice(label:string,property:"width"|"columns"|"rows"|"gap",values:number[],suffix:string) {
    return <label>{label}<select aria-label={label} value={layout[property]} onChange={e=>edit({[property]:Number(e.target.value)})}>
      {values.map(v=><option value={v} key={v}>{v}{suffix}</option>)}
    </select></label>;
  }
  const invalid=listKinds.find(key=>all[key] && !isVariableLayouts({[key]:all[key]}));
  const first=listKinds.find(key=>initial?.[key]) ?? "items";
  return <WorkspaceDialog title="布置可变列表" location="按页面分别设置" initialFocusLabel={"布置"+listLabels[first]}
    className="rf-dialog vl-editor" onClose={onClose}
    footer={<footer>
      <small>{invalid ? listLabels[invalid]+"的空列表提示不能为空" : "使用布局后，应用玩家外观并保存工程。"}</small>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!invalid} onClick={()=>onApply(count?all:undefined)}>使用布局</button>
    </footer>}>
    <div className="rf-editor">
      <aside>
        <strong>列表类型</strong>
        {listKinds.map(key=><button type="button" key={key} aria-pressed={key===kind}
          aria-label={"布置"+listLabels[key]} onClick={()=>select(key)}>{listLabels[key]}{all[key] && <span aria-label="已启用"> ✓</span>}</button>)}
        <button type="button" disabled={!enabled || count<2} onClick={sync}>同步间距与配色</button>
        <small>仅同步到其他已启用的列表。</small>
      </aside>
      <section>
        <div className="rf-tools">
          {samples.map(value=><button type="button" aria-pressed={sample===value} key={value} onClick={()=>switchSample(value)}>{value}</button>)}
          <button type="button" disabled={!past.length} onClick={()=>{
            setFuture([all,...future]);setAll(past.at(-1)!);setPast(past.slice(0,-1));
          }}>撤销</button>
          <button type="button" disabled={!future.length} onClick={()=>{
            setPast([...past,all]);setAll(future[0]!);setFuture(future.slice(1));
          }}>重做</button>
        </div>
        <div className="rf-preview" style={{backgroundImage:background?"url("+background+")":undefined}}>
          <div className="vl-preview" data-kind={kind}>
            <strong>{listLabels[kind]} · 布局预览</strong>
            <VariableList preview adjacent={kind==="records" || kind==="shelf" ? kind : undefined} key={kind+sample} layout={layout} scope="preview" name={listLabels[kind]}
              entries={previewRows(kind,sample,layout.columns*layout.rows)}/>
          </div>
        </div>
        <small>预览使用示例数据。{kind==="records"?"作用于证物条和普通清单，自由摆放的图块保持原样。":
          kind==="shelf"?"作用于分页货架，选中商品后可在旁边查看详情。":"点开条目查看详情，返回列表会保留选中项。"}
          {!enabled && " 当前仅预览，启用后生效。"}</small>
      </section>
      <fieldset>
        <strong>{listLabels[kind]}</strong>
        <label className="rf-check"><input type="checkbox" checked={enabled} onChange={e=>{
          if(e.target.checked)edit({});
          else {const next={...all};delete next[kind];apply(next);}
        }}/>启用此布局</label>
        <div className="rf-pairs">
          {numberChoice("容器宽度","width",Array.from({length:41},(_,i)=>60+i),"%")}
          <label>停靠位置<select aria-label="停靠位置" value={layout.align} onChange={e=>edit({align:e.target.value as VariableListLayout["align"]})}>
            <option value="start">靠左</option><option value="center">居中</option><option value="end">靠右</option>
          </select></label>
          {numberChoice("每行列数","columns",Array.from({length:limit.columns},(_,i)=>i+1)," 列")}
          {numberChoice("每页行数","rows",Array.from({length:limit.rows},(_,i)=>i+1)," 行")}
        </div>
        {numberChoice("间距","gap",Array.from({length:17},(_,i)=>i)," px")}
        <div className="rf-pairs">
          <label>选中态<input type="color" value={layout.selected} onChange={e=>edit({selected:e.target.value})}/></label>
          <label>禁用态<input type="color" value={layout.disabled} onChange={e=>edit({disabled:e.target.value})}/></label>
        </div>
        <label>空列表提示<input maxLength={48} value={layout.empty} onChange={e=>edit({empty:e.target.value})}/></label>
        <button type="button" disabled={!enabled} onClick={()=>edit(defaultListLayout(kind))}>恢复本页默认值</button>
        <small>修改参数会自动启用本页。取消勾选可沿用原页面。</small>
      </fieldset>
    </div>
  </WorkspaceDialog>;
}
