import { useState } from "react";
import { readStageQuestionLayout, applyNarrationCard, defaultHeadlineCard, defaultNarrationCard, readNarrationCard, type CanonicalProject, type NarrationCard } from "@world-studio/project-domain";
import { NarrationHeadline } from "@world-studio/player-shell/narration-headline";
import { WorkspaceDialog } from "./WorkspaceDialog";
import type { AssetIndexEntry } from "@world-studio/project-persistence";
import { useAssetImage, type AssetLibraryReader } from "./asset-library-card";
import "./styles/narration-card-settings.css";

export function NarrationCardSettings({ project, sceneId, textId, text, disabled, reader, findBackground, onApply }: {
  project: CanonicalProject; sceneId: string; textId: string; text: string; disabled: boolean; onApply: (project: CanonicalProject) => void;
  reader: AssetLibraryReader | null; findBackground: () => AssetIndexEntry | undefined;
}) {
  const [open, setOpen] = useState(false);
  const initial = readNarrationCard(project, sceneId, textId);
  const [mode, setMode] = useState<"inherit" | "card" | "headline" | "phone">("inherit");
  const [stamp, setStamp] = useState<NarrationCard>(defaultNarrationCard);
  const [headline, setHeadline] = useState<NarrationCard>(defaultHeadlineCard);
  const [phone,setPhone]=useState<NarrationCard>({backdrop:"scene",placement:"phone",ink:"#242629"});
  const sources=open && mode==="phone" ? Object.entries(project.scripts).flatMap(([id,script])=>
    script.statements.flatMap(step=>{
      if(step.kind!=="choice" || typeof step.id!=="string")return [];
      const scope={sceneId:id,choiceId:step.id},layout=readStageQuestionLayout(project,scope);
      return layout?.call ? [{scope,label:String(step.prompt || step.id)}] : [];
    })) : [];
  const draft = mode==="phone" ? phone : mode === "headline" ? headline : stamp;
  const setDraft = mode==="phone" ? setPhone : mode === "headline" ? setHeadline : setStamp;
  const [background, setBackground] = useState<AssetIndexEntry>();
  const { url } = useAssetImage(background, reader, open && mode !== "inherit" && draft.backdrop === "scene");
  return <><button type="button" disabled={disabled} aria-haspopup="dialog" onClick={() => {
    setPhone(initial?.placement==="phone" ? initial : {backdrop:"scene",placement:"phone",ink:"#242629"});
    setMode(initial?.placement==="phone" ? "phone" : initial?.placement === "headline" ? "headline" : initial ? "card" : "inherit");
    setStamp(initial && initial.placement !== "headline" && initial.placement!=="phone" ? initial : defaultNarrationCard);
    setHeadline(initial?.placement === "headline" ? initial : defaultHeadlineCard);
    setBackground(findBackground()); setOpen(true);
  }}>旁白画面</button>
  {open && <WorkspaceDialog title="旁白画面" onClose={() => setOpen(false)} footer={<footer className="narration-card-actions">
    <button type="button" onClick={() => setOpen(false)}>取消</button>
    <button type="button" className="studio-primary" disabled={mode==="phone" && !phone.phoneSource} onClick={() => {
      onApply(applyNarrationCard(project, sceneId, textId, mode === "inherit" ? undefined : draft)); setOpen(false);
    }}>应用到本句</button></footer>}>
    <div className="narration-card-settings">
      <label>呈现方式<select aria-label="呈现方式" value={mode} onChange={event => setMode(event.target.value as typeof mode)}>
        <option value="inherit">使用作品旁白</option><option value="card">时间地点场记</option><option value="headline">阶段标题</option><option value="phone">通话对白</option>
      </select></label>
      {mode==="phone" ? <><label>沿用来电<select aria-label="沿用来电" value={sources.findIndex(s=>s.scope.sceneId===phone.phoneSource?.sceneId && s.scope.choiceId===phone.phoneSource?.choiceId)}
        onChange={e=>{const source=sources[Number(e.target.value)];if(source)setPhone({...phone,phoneSource:source.scope});}}>
        <option value={-1} disabled>选择来电分支</option>{sources.map((s,i)=><option key={i} value={i}>{s.label}</option>)}</select></label>
        {!sources.length && <small>先在一个两项分支的「分支画面」中配置手机来电。</small>}
        <p>本句显示在手机旁的通话气泡内，点击正文可继续剧情。</p></> : mode !== "inherit" && <><label>舞台背景<select aria-label="舞台背景" value={draft.backdrop} onChange={event => setDraft({ ...draft, backdrop: event.target.value === "scene" ? "scene" : "black" })}>
        <option value="black">黑场</option><option value="scene">保留现场</option></select></label>
        {mode === "card" && <label>字幕位置<select aria-label="字幕位置" value={draft.placement} onChange={event => setDraft({ ...draft, placement: event.target.value === "center" ? "center" : "band" })}>
          <option value="band">底部字幕带</option><option value="center">画面中央</option></select></label>}
        {mode === "card" && <label><input type="checkbox" checked={!!stamp.advanceOnBackdrop}
          onChange={event => setStamp({...stamp, advanceOnBackdrop:event.target.checked})}/>点击舞台空白处也能继续</label>}
        <label>{mode === "headline" ? "标题颜色" : "字幕颜色"}<input type="color" value={draft.ink} onChange={event => setDraft({ ...draft, ink: event.target.value })}/></label>
        {mode === "headline" && <>
          <label>标题版式<select value={draft.rulingDelayMs === undefined ? "band" : "ruling"} onChange={e=>{
            const {rulingDelayMs,...rest}=draft;
            setDraft(e.target.value==="ruling" ? {...rest,rulingDelayMs:280} : rest);
          }}><option value="band">中央标题与字幕带</option><option value="ruling">左右落字，保留中央人物</option></select></label>
          {draft.rulingDelayMs !== undefined && <><label>左右落字间隔（毫秒）<input type="number" min={0} max={1000} step={1} value={draft.rulingDelayMs}
            onChange={e=>setDraft({...draft,rulingDelayMs:Math.max(0,Math.min(1000,Math.round(Number(e.target.value)||0)))})}/></label>
            <small>标题默认从中间分开。在旁白正文中换行，可指定左右两侧的内容。</small></>}
          <label>副标题<input type="text" maxLength={80} placeholder="可选，如本段证言的题目" value={draft.subject ?? ""} onChange={event => setDraft({ ...draft, subject: event.target.value })}/></label>
          <label>副标题颜色<input type="color" value={draft.subjectInk ?? defaultHeadlineCard.subjectInk} onChange={event => setDraft({ ...draft, subjectInk: event.target.value })}/></label></>}
        <div className="narration-card-example" data-backdrop={draft.backdrop} data-placement={draft.placement} aria-label={mode === "headline" ? "阶段标题预览" : "场记版式预览"}>
          {draft.backdrop === "scene" && url && <img src={url} alt=""/>}
          {mode === "headline" ? <NarrationHeadline key={draft.rulingDelayMs ?? "band"} card={draft} text={text}/> : <span className="narration-card-sample-text" style={{ color: draft.ink }}>{text}</span>}
        </div>
      </>}
    </div>
  </WorkspaceDialog>}</>;
}
