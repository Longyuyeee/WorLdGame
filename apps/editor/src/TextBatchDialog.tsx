import { useEffect, useRef, useState } from "react";
import type { Character } from "@world-studio/story-core";
import type { P0BatchOperation } from "@world-studio/story-language";
import type { AssetIndexEntry } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { useWipeArtwork } from "./WipeRegionDialog";
import { conversationOperations, parseConversation, parseTextBatch, textBatchOperations, type ConversationFraming, type ConversationLine, type SpeakerShot } from "./text-batch";

function ShotPortrait({asset, reader, shot}: {asset: AssetIndexEntry | undefined; reader: AssetLibraryReader | null; shot: SpeakerShot}) {
  const url = useWipeArtwork(asset ? {...asset.source} : undefined, reader);
  return url ? <img alt={asset?.displayName} src={url} style={{left:shot.x+"%", width:shot.scale*27+"%"}}/> : null;
}

export function TextBatchDialog({ characters, assets = [], reader = null, afterId, createId, onApply, onClose, onDirtyChange }: {
  readonly characters: readonly Character[]; readonly afterId: string; readonly createId: (prefix: "stmt" | "txt") => string;
  readonly assets?: readonly AssetIndexEntry[]; readonly reader?: AssetLibraryReader | null;
  readonly onApply: (operations: readonly P0BatchOperation[], selectedStatementId: string) => void; readonly onClose: () => void; readonly onDirtyChange: (dirty: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(""), [kind, setKind] = useState<"narration" | "dialogue" | "conversation">("narration");
  const [speaker, setSpeaker] = useState(characters[0]?.id ?? ""), [notice, setNotice] = useState("");
  const [framing, setFraming] = useState<ConversationFraming>("keep");
  const [shots, setShots] = useState<ReadonlyMap<string, SpeakerShot>>(new Map());
  const [positions, setPositions] = useState<ReadonlyMap<string, number>>(new Map());
  const [previewIndex, setPreviewIndex] = useState(0);
  const portraits = assets.filter(asset => asset.kind === "character" && asset.source.mimeType.startsWith("image/"));
  let conversation: ConversationLine[] = [];
  let lines: readonly string[] = [], error = "";
  try {
    lines = parseTextBatch(text);
    if (kind === "conversation") conversation = parseConversation(lines, characters);
  } catch (failure) { error = (failure as Error).message; }
  const cast = [...new Map(conversation.map(row => [row.speaker.id,row.speaker])).values()];
  const shotFor = (actor: Character): SpeakerShot => ({
    portrait:"", scale:1.25, ...shots.get(actor.id),
    x:positions.get(framing+"/"+actor.id) ?? (framing === "pair" ? (actor.id === cast[0]?.id ? 32 : 68) : 50),
  });
  const setShot = (actor: Character, patch: Partial<SpeakerShot>) => {
    if (patch.x !== undefined) setPositions(new Map(positions).set(framing+"/"+actor.id,patch.x));
    else setShots(new Map(shots).set(actor.id, {...shotFor(actor), ...patch}));
  };
  const currentLine = Math.min(previewIndex, conversation.length - 1);
  const preview = conversation[currentLine];
  if (!error && kind === "conversation" && framing !== "keep") {
    const missing = cast.find(actor => !portraits.some(asset => asset.assetId === shotFor(actor).portrait));
    if (framing === "pair" && cast.length !== 2) error = "双人同屏需要两位说话人。";
    else if (missing) error = portraits.length ? `请为「${missing.displayName}」选择立绘。` : "请先在素材库导入人物立绘，或选「沿用当前舞台」。";
  }
  useEffect(() => { dialog.current?.showModal(); return () => onDirtyChange(false); }, []);
  useEffect(() => { onDirtyChange(text.length > 0); }, [text]);
  return <dialog ref={dialog} className="entity-edit-dialog text-batch-dialog" data-conversation={kind === "conversation" || undefined} aria-label="添加成段文字" onCancel={event => {
    if (text.length > 0) { event.preventDefault(); setNotice("文字尚未添加，请添加或明确放弃。"); } else onClose();
  }}><form onSubmit={event => {
    event.preventDefault(); if (error) return;
    try {
      const operations = kind === "conversation"
        ? conversationOperations(conversation, framing, shotFor, afterId, createId)
        : textBatchOperations(lines, kind, speaker, afterId, createId);
      const last = operations.at(-1);
      if (last?.kind !== "insert" || (last.node.kind !== "narration" && last.node.kind !== "dialogue") || last.node.statementId === undefined) return;
      onApply(operations, last.node.statementId); onClose();
    }
    catch (failure) { setNotice((failure as Error).message); }
  }}>
    <h2>把成段文字加入故事</h2><p>每个非空行作为一句，按原顺序插入。可一次撤销整批文字。</p>
    <label>文字类型<select aria-label="成段文字类型" value={kind} onChange={event => setKind(event.target.value as typeof kind)}><option value="narration">旁白</option><option value="dialogue">角色对白</option><option value="conversation">多人对白</option></select></label>
    {kind === "dialogue" && <label>说话人<select aria-label="成段文字说话人" value={speaker} onChange={event => setSpeaker(event.target.value)}>{characters.map(character => <option key={character.id} value={character.id}>{character.displayName}</option>)}</select></label>}
    <label>{kind === "conversation" ? "每行输入角色名或 ID、冒号和台词" : "粘贴或输入文字"}<textarea aria-label="成段文字" value={text} rows={kind === "conversation" ? 4 : 12} placeholder={kind === "conversation" ? (characters[0]?.displayName ?? "角色名") + "：你签的是哪份记录？" : undefined} onChange={event => setText(event.target.value)} /></label>
    {kind === "conversation" && <section className="batch-conversation">
      <label>镜头安排<select value={framing} aria-label="镜头安排" onChange={event => setFraming(event.target.value as ConversationFraming)}>
        <option value="keep">沿用当前舞台</option><option value="reverse">随说话人切换</option><option value="pair">双人同屏</option>
      </select></label>
      {framing !== "keep" && cast.map(actor => <fieldset key={actor.id}><legend>{actor.displayName}</legend>
        <label>人物立绘<select aria-label={actor.displayName+"的立绘"} value={shotFor(actor).portrait} onChange={e=>setShot(actor,{portrait:e.target.value})}>
          <option value="">选择立绘</option>{portraits.map(asset=><option key={asset.assetId} value={asset.assetId}>{asset.displayName}</option>)}</select></label>
        <label>横向位置<input aria-label={actor.displayName+"的横向位置"} type="range" min="0" max="100" value={shotFor(actor).x} onChange={e=>setShot(actor,{x:e.target.valueAsNumber})}/><output>{shotFor(actor).x}%</output></label>
        <label>景别<select aria-label={actor.displayName+"的景别"} value={shotFor(actor).scale} onChange={e=>setShot(actor,{scale:Number(e.target.value)})}>
          <option value="1">全身</option><option value="1.25">中景</option><option value="1.35">近景</option></select></label>
      </fieldset>)}
      {framing !== "keep" && preview && <><div className="batch-shot-preview" aria-label="对白分镜预览">
        {(framing === "pair" ? cast : [preview.speaker]).map(actor=><ShotPortrait key={actor.id} reader={reader} shot={shotFor(actor)} asset={portraits.find(asset=>asset.assetId===shotFor(actor).portrait)}/>)}
        <div><strong>{preview.speaker.displayName}</strong><span>{preview.text}</span></div>
      </div><div className="batch-shot-paging"><button type="button" disabled={currentLine<=0} onClick={()=>setPreviewIndex(currentLine-1)}>上一句</button><span>{currentLine+1} / {conversation.length}</span><button type="button" disabled={currentLine>=conversation.length-1} onClick={()=>setPreviewIndex(currentLine+1)}>下一句</button></div></>}
    </section>}
    <p role="status">{error || `即将添加 ${lines.length} 句 · ${lines.join("").length} 字`}</p>
    {notice && <p role="alert">{notice}</p>}
    <footer><button type="button" onClick={onClose}>{text.length > 0 ? "放弃文字" : "取消"}</button><button type="submit" disabled={!!error || kind === "dialogue" && !speaker}>添加到故事</button></footer>
  </form></dialog>;
}
