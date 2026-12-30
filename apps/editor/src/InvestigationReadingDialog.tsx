import { useState } from "react";
import {
  BRANCH_INVESTIGATION_DETAIL_LIMIT, BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT, INVESTIGATION_READING_PAGE_LIMIT,
  itemFeedbackStageAssetOptions, type BranchInvestigationPointDetail, type InvestigationReading, type InvestigationReadingPage,
  type InvestigationReadingPortrait, type InvestigationRevisit, type CanonicalProject, type JsonObject,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import type { AssetLibraryReader } from "./asset-library-card";

type RevisitEditor = {
  initial: InvestigationRevisit | undefined;
  items: readonly {id: string; name: string}[];
  flags: readonly {id: string; name: string}[];
  hasCommands: boolean;
  save: (rule: InvestigationRevisit | undefined) => void;
};

export function InvestigationReadingDialog({ name, initial, image, project, reader, onApply, onClose, revisit }: {
  name: string; initial: BranchInvestigationPointDetail | undefined; image: string | undefined | null;
  project: CanonicalProject; reader: AssetLibraryReader | null;
  onClose: () => void;
} & ({ onApply: (detail: BranchInvestigationPointDetail) => void; revisit?: never } | {revisit: RevisitEditor; onApply?: never})) {
  const when = revisit?.initial?.when;
  const [condition, setCondition] = useState(when ? "itemId" in when ? "item:"+when.itemId : "flag:"+when.variableId : "");
  const [label, setLabel] = useState(revisit?.initial?.label ?? "");
  const [pages, setPages] = useState<readonly InvestigationReadingPage[]>([
    { text: initial?.text ?? "", ...(initial?.reading?.speaker ? { speaker: initial.reading.speaker } : {}),
      ...(initial?.reading?.portrait ? {portrait: initial.reading.portrait} : {}) },
    ...(initial?.reading?.pages ?? []),
  ]);
  const [index, select] = useState(0);
  const [finishLabel,setFinishLabel]=useState(initial?.reading?.finishLabel ?? "");
  const [finish, setFinish] = useState<InvestigationReading["finish"]>(initial?.reading?.finish ?? "option");
  const [pace, setPace] = useState<InvestigationReading["pace"]>(initial?.reading?.pace);
  const page = pages[index]!;
  const images = itemFeedbackStageAssetOptions(project, "image");
  const selected = images.find(row => (row.assetId ?? row.id) === page.portrait?.asset);
  const art = useWipeArtwork(selected?.source as JsonObject | undefined, reader);
  function edit(text: string, speaker: string) {
    setPages(pages.map((row, i) => i === index ? { text, ...(speaker ? { speaker } : {}), ...(page.portrait ? {portrait:page.portrait} : {}) } : row));
  }
  function setPortrait(portrait?: InvestigationReadingPortrait) {
    const {portrait: _old, ...words} = page;
    setPages(pages.map((row, i) => i === index ? {...words, ...(portrait ? {portrait} : {})} : row));
  }
  function apply() {
    const [first, ...rest] = pages.map(row => ({ text: row.text.trim(), ...(row.speaker?.trim() ? { speaker: row.speaker.trim() } : {}),
      ...(row.portrait ? {portrait:row.portrait} : {}) }));
    if (first) {
      const {text, ...cast} = first;
      const detail = { text, reading: { finish: revisit ? "return" as const : finish, pages: rest, ...cast, ...(!revisit && finish==="option" && finishLabel.trim() ? {finishLabel:finishLabel.trim()} : {}), ...(pace !== undefined ? {pace} : {}) } };
      if (revisit) {
        if (!condition) return;
        revisit.save({ when: condition.startsWith("item:") ? {itemId:condition.slice(5)} : {variableId:condition.slice(5)}, detail,
          ...(label.trim() ? {label:label.trim()} : {}) });
      } else onApply(detail);
    }
  }
  return <WorkspaceDialog title={revisit ? "复查对白" : "调查对白"} location={name} onClose={onClose} className="inspection-reading-editor"
    footer={<footer>{revisit?.initial && <button type="button" onClick={()=>revisit.save(undefined)}>移除复查</button>}<button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!revisit && !condition || pages.some(row => !row.text.trim()) || typeof pace === "number" && !(Number.isInteger(pace) && pace >= 1 && pace <= 120)} onClick={apply}>采用对白</button></footer>}>
    <div className="inspection-reading-body">
      {revisit && !revisit.items.length && !revisit.flags.length && <p>先在工程中添加共享道具或布尔变量，再选择复查的启用条件。</p>}
      {revisit && <div className="inspection-reading-cast"><label>启用条件<select aria-label="复查启用条件" value={condition} onChange={e=>setCondition(e.target.value)}>
        <option value="">选择道具或剧情开关</option>
        <optgroup label="持有道具">{revisit.items.map(item=><option key={item.id} value={"item:"+item.id}>持有 · {item.name}</option>)}</optgroup>
        <optgroup label="剧情开关已开启">{revisit.flags.map(flag=><option key={flag.id} value={"flag:"+flag.id}>开启 · {flag.name}</option>)}</optgroup>
      </select></label>{revisit.hasCommands && <label>物件指令名称<input value={label} placeholder="复查" maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT}
        onChange={e=>setLabel(e.target.value)}/></label>}</div>}
      <nav aria-label="对白分页">
        <button type="button" aria-label="上一页对白" disabled={!index} onClick={() => select(index - 1)}>‹</button>
        <span>第 {index + 1} / {pages.length} 页</span>
        <button type="button" aria-label="下一页对白" disabled={index === pages.length - 1} onClick={() => select(index + 1)}>›</button>
        <button type="button" disabled={pages.length >= INVESTIGATION_READING_PAGE_LIMIT} onClick={() => {
          setPages([...pages.slice(0, index + 1), { text: "", ...(page.speaker ? { speaker: page.speaker } : {}) }, ...pages.slice(index + 1)]);
          select(index + 1);
        }}>在后面加一页</button>
        <button type="button" disabled={pages.length === 1} onClick={() => {
          setPages(pages.filter((_, i) => i !== index)); select(Math.min(index, pages.length - 2));
        }}>移除本页</button>
      </nav>
      <div className="inspection-reading-cast">
        <label>整段对白显示<select aria-label="整段对白显示" value={typeof pace === "number" ? "custom" : pace ?? "instant"} onChange={event =>
          setPace(event.target.value === "custom" ? 30 : event.target.value === "project" ? "project" : undefined)}>
          <option value="instant">立即显示整页</option><option value="project">跟随作品文字速度</option><option value="custom">指定逐字速度</option></select></label>
        {typeof pace === "number" && <label>每秒字数<input type="number" min={1} max={120} step={1} value={Number.isFinite(pace) ? pace : ""}
          onChange={event => setPace(event.currentTarget.valueAsNumber)} /></label>}
      </div>
      <label>说话人<input aria-label="说话人" value={page.speaker ?? ""} placeholder="留空为旁白" maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT}
        onChange={event => edit(page.text, event.target.value)} /></label>
      <label>本页台词<textarea aria-label="本页台词" rows={3} maxLength={BRANCH_INVESTIGATION_DETAIL_LIMIT} value={page.text}
        onChange={event => edit(event.target.value, page.speaker ?? "")} /></label>
      <div className="inspection-reading-cast">
        <label>本页立绘<select aria-label="本页立绘" value={page.portrait?.asset ?? ""} onChange={event => {
          const asset = event.target.value; setPortrait(asset ? {asset, position:page.portrait?.position ?? "center"} : undefined);
        }}><option value="">只看现场</option>{images.map(row => <option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>
          {String(row.displayName ?? row.assetId ?? row.id)}</option>)}</select></label>
        {page.portrait && <label>人物站位<select aria-label="人物站位" value={page.portrait.position} onChange={event =>
          setPortrait({...page.portrait!,position:event.target.value as InvestigationReadingPortrait["position"]})}>
          <option value="left">左侧</option><option value="center">中央</option><option value="right">右侧</option></select></label>}
      </div>
      <figure aria-label="本页横屏预览">{image && <img src={image} alt="" />}
        {art && page.portrait && <img className="inspection-preview-portrait" src={art} data-position={page.portrait.position} alt="" />}
        <figcaption>{page.speaker && <strong>{page.speaker}</strong>}{page.text}<i aria-hidden="true">»</i></figcaption>
      </figure>
      {!revisit && finish==="option" && <label>末页操作文字<input value={finishLabel} maxLength={10}
        placeholder="例如 收录到证物册，留空显示箭头" onChange={e=>setFinishLabel(e.target.value)}/></label>}
      {revisit ? <small>读完回到原物件。</small> : <label>读完以后<select aria-label="读完以后" value={finish} onChange={event => setFinish(event.target.value === "return" ? "return" : "option")}>
        <option value="option">执行此选项（领取道具或进入剧情）</option>
        <option value="return">返回调查，继续看其他物件</option>
      </select></label>}
    </div>
  </WorkspaceDialog>;
}
