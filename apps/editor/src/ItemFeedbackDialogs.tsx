import { useMemo, useState } from "react";
import { createGalSettingsApplicationV1 } from "@world-studio/gal-settings";
import {
  defaultItemFeedbackLook,
  formatItemSourceFeedback,
  hasItemFeedback,
  hasItemFeedbackText,
  isItemSceneFeedback,
  isItemFeedbackDialogue,
  maxItemReplyLines,
  itemFeedbackMotions,
  itemFeedbackPositions,
  itemFeedbackTones,
  itemSourceFeedbackStatuses,
  type CanonicalProject,
  type ItemFeedbackCue,
  type ItemFeedbackLook,
  type ItemReplyShot,
  type ItemSceneFeedback,
  type ItemSourceFeedback,
  type ItemSourceStatus,
  type SharedItem,
  type JsonObject,
  webPlayerCoverAssets,
  readWebPlayerAppearance,
} from "@world-studio/project-domain";
import { ItemResultFeedback, type ItemReceiptCard } from "@world-studio/player-shell/item-feedback";
import { useWipeArtwork } from "./WipeRegionDialog";
import { WorkspaceDialog } from "./WorkspaceDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import { ItemFeedbackStageSettings, feedbackPreviewProject, itemFeedbackStageProblem, type ItemFeedbackStageLocation } from "./ItemFeedbackStageSettings";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/item-feedback-authoring.css";

const tones: Record<ItemFeedbackLook["tone"], string> = {
  neutral: "中性",
  success: "成功",
  reject: "驳回",
  notice: "提醒",
};
const motions: Record<ItemFeedbackLook["motion"], string> = {
  none: "直接出现",
  fade: "淡入",
  rise: "浮入",
  pop: "轻弹入场",
};
const positions: Record<ItemFeedbackLook["position"], string> = {
  top: "画面上方",
  center: "画面中间",
  bottom: "画面下方",
};
const accents: Record<ItemFeedbackLook["tone"], string> = {
  neutral: "#d1c5fb",
  success: "#a4e8bf",
  reject: "#ffb4a6",
  notice: "#ffdc9c",
};
const durations = [0, 1000, 1500, 2500, 4000, 6000, 8000];
const shotLabels: Record<ItemReplyShot["motion"], string> = {
  cut: "直接切镜", "pan-left": "向左横移", "pan-right": "向右横移", fade: "淡出再淡入",
  "track-left": "同一现场 · 转向左席", "track-right": "同一现场 · 转向右席",
};

function FeedbackEditor({
  value,
  onChange,
  project,
  reader,
  previewLocation,
  formatPreview,
  tokens,
  previewItem,
}: {
  value: ItemFeedbackCue;
  onChange: (cue: ItemFeedbackCue) => void;
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  previewLocation?: ItemFeedbackStageLocation | undefined;
  formatPreview?: ((cue: ItemFeedbackCue) => ItemFeedbackCue) | undefined;
  tokens?: readonly string[] | undefined;
  previewItem?: Pick<SharedItem,"name"|"detail"|"image"> | undefined;
}) {
  const asset = previewItem && webPlayerCoverAssets(project).find(row => (row.assetId ?? row.id) === previewItem.image);
  const source = asset?.source as JsonObject | undefined;
  const artUrl = useWipeArtwork(source, reader);
  const itemCard: ItemReceiptCard | undefined = previewItem && { name:previewItem.name, detail:previewItem.detail,
    art:artUrl ? { assetId:previewItem.image, displayName:previewItem.name, mimeType:String(source?.mimeType ?? "image/png"), url:artUrl } : undefined };
  const [section, setSection] = useState<"text" | "stage">("text");
  const [mobile, setMobile] = useState(false);
  const [previousSceneId, setPreviousSceneId] = useState("");
  const [replay, setReplay] = useState({ id: 0, active: false });
  const reading = useMemo(() => createGalSettingsApplicationV1(project.settings, "web"), [project.settings]);
  const look = value.look;
  function update(next: ItemFeedbackCue) {
    // Switching away from spoken dialogue also removes its line-specific poses.
    const cues = !next.look?.dialogue && next.stage?.cues.filter(cue => !(cue.command !== "audio" && cue.onReply));
    onChange(cues && next.stage && cues.length !== next.stage.cues.length
      ? {...next, stage:cues.length ? {...next.stage,cues} : undefined} : next);
    setReplay((past) => ({ id: past.id + 1, active: false }));
  }
  function updateLook(
    change: Partial<Pick<ItemFeedbackLook, "tone" | "motion" | "position" | "durationMs" | "title" | "accent" | "acknowledgement" | "dismissLabel" | "interjection" | "interjectionMs" | "dialogue" | "replyShot">>,
  ) {
    update({ ...value, look: { ...(look ?? defaultItemFeedbackLook), ...change } });
  }
  const resolved = formatPreview?.(value) ?? value;
  const hasPreview = hasItemFeedbackText(resolved);
  const preview = { ...resolved, look: resolved.look && !replay.active ? { ...resolved.look, durationMs: 0 } : resolved.look };
  const previewShot = !!(look?.replyShot || look?.dialogue?.leadInMs || value.stage?.cues.some(cue => cue.command !== "audio" && cue.onReply)) && replay.active;
  const sample = useMemo(() => previewShot ? feedbackPreviewProject(project, previewLocation, previousSceneId) : null,
    [previewShot, project, previewLocation?.sceneId, previewLocation?.stepId, previousSceneId]);
  const previewOrigin = <label className="item-preview-origin">预览前场
    <select aria-label="预览前场" value={previousSceneId} onChange={event => {
      setPreviousSceneId(event.target.value);
      setReplay(previous => ({ id: previous.id + 1, active: true }));
    }}>
      <option value="">仅使用当前场景</option>
      {project.scenes.filter(scene => scene.id !== previewLocation?.sceneId).map(scene =>
        <option value={scene.id} key={scene.id}>{scene.title}</option>)}
    </select>
    <small>如果当前句沿用了前场的背景或人物，可在这里选取前场预演。</small>
  </label>;
  const times = [...new Set([...durations, ...(look ? [look.durationMs] : [])])].sort((a, b) => a - b);
  return (
    <>
    <nav aria-label="反馈演出设置" className="item-feedback-tabs">
      <button type="button" aria-pressed={section === "text"} onClick={() => setSection("text")}>提示样式</button>
      <button type="button" aria-pressed={section === "stage"} onClick={() => setSection("stage")}>舞台动作{value.stage ? ` · ${value.stage.cues.length}` : ""}</button>
    </nav>
    {section === "stage" ? <ItemFeedbackStageSettings previousSceneId={previousSceneId} previewOrigin={previewOrigin} project={project} reader={reader} location={previewLocation} value={value} previewValue={resolved} previewItem={previewItem} onChange={update}/> :
    <div className="item-feedback-author-grid">
      <section aria-label="反馈设置">
        <h3>玩家看到的内容</h3>
        <label>
          {look?.dialogue ? "首句台词" : "反馈文字"}
          <textarea
            rows={3}
            maxLength={220}
            aria-label="反馈文字"
            value={value.message}
            onChange={(event) => update({ ...value, message: event.target.value })}
          />
        </label>
        {tokens && <div className="item-feedback-preview-tools" aria-label="插入结算数据">
          {tokens.map((token) => <button type="button" key={token} disabled={value.message.length + token.length > 220}
            onClick={() => update({ ...value, message: value.message + token })}>{token}</button>)}
        </div>}
        <div className="item-feedback-fields">
          <label>
            反馈样式
            <select
              aria-label="反馈样式"
              value={look?.tone ?? ""}
              onChange={(event) => {
                if (event.target.value) updateLook({ tone: event.target.value as ItemFeedbackLook["tone"] });
                else update({ ...value, look: undefined });
              }}
            >
              <option value="">普通文字</option>
              {itemFeedbackTones.map((tone) => (
                <option key={tone} value={tone}>
                  {tones[tone]}
                </option>
              ))}
            </select>
          </label>
          {look && (
            <>
              <label>
                反馈标题
                <input
                  maxLength={60}
                  aria-label="反馈标题"
                  value={look.title ?? ""}
                  onChange={(event) => updateLook({ title: event.target.value })}
                />
              </label>
              <label>反馈方式
                <select aria-label="反馈方式" value={look.dialogue ? "dialogue" : look.acknowledgement ? "acknowledge" : "notice"} onChange={event => {
                  const { dialogue, showItemCard: _card, replyShot: _shot, ...rest } = look;
                  if (event.currentTarget.value === "dialogue") updateLook({ acknowledgement: true, durationMs: 0, dialogue: dialogue ?? {speaker:"证人", replies:[]} });
                  else if (event.currentTarget.value === "acknowledge") update({ ...value, look: { ...rest, acknowledgement:true, durationMs:0 } });
                  else {
                    const { acknowledgement: _acknowledgement, dismissLabel: _dismissLabel, interjection: _interjection, interjectionMs: _ms, ...style } = rest;
                    update({ ...value, look: style });
                  }
                }}>
                  <option value="notice">剧情上的提示</option>
                  <option value="acknowledge">确认后继续</option>
                  <option value="dialogue">角色逐句回应</option>
                </select>
              </label>
              {look.dialogue && <ReplyFields dialogue={look.dialogue} change={(dialogue, removedLine) => {
                if (!value.stage || removedLine === undefined) return updateLook({dialogue});
                const cues = value.stage.cues.filter(cue => !(cue.command !== "audio" && cue.onReply?.line === removedLine)).map(cue =>
                  cue.command !== "audio" && cue.onReply && cue.onReply.line > removedLine
                    ? {...cue, onReply:{...cue.onReply, line:cue.onReply.line - 1}} : cue);
                update({...value, look:{...look,dialogue}, stage:cues.length ? {...value.stage,cues} : undefined});
              }}/>}
              {look.dialogue && <details className="item-reply-shot">
                <summary>回应镜头 · {look.replyShot ? shotLabels[look.replyShot.motion] : "沿用舞台"}</summary>
                <label>开场镜头<select aria-label="开场镜头" value={look.replyShot?.motion ?? ""} onChange={event => {
                  const motion = event.currentTarget.value as ItemReplyShot["motion"] | "";
                  const { replyShot, ...rest } = look;
                  if (!motion) update({ ...value, look: rest });
                  else updateLook({ replyShot: { motion, durationMs: motion === "cut" ? 0 : replyShot?.durationMs || 480 } });
                }}>
                  <option value="">沿用舞台</option>
                  {Object.entries(shotLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></label>
                {look.replyShot && look.replyShot.motion !== "cut" && <label>转镜用时<select aria-label="转镜用时" value={look.replyShot.durationMs}
                  onChange={event => updateLook({ replyShot: { ...look.replyShot!, durationMs: Number(event.currentTarget.value) } })}>
                  {[...new Set([240, 480, 800, 1200, 1800, look.replyShot.durationMs])].sort((a,b) => a-b).map(ms => <option key={ms} value={ms}>{ms} 毫秒</option>)}
                </select></label>}
                {(look.replyShot?.motion === "track-left" || look.replyShot?.motion === "track-right") && <small>两人共用背景时，镜头沿现场移向发言人。更换场景时以淡移衔接。</small>}
                {look.replyShot && <small>{look.interjection?.trim() ? "原画面 → 大字打断 → 回应镜头 → 首句台词" : "原画面 → 回应镜头 → 首句台词"}</small>}
              </details>}
              {itemCard && look.dialogue && <label>随台词展示道具<select aria-label="随台词展示道具"
                value={look.showItemCard === true ? "card" : look.showItemCard ?? "none"}
                onChange={event => {
                  const {showItemCard:previous,...style} = look;
                  const mode = event.currentTarget.value;
                  update({...value, look:mode === "none" ? style : {...style, showItemCard:mode === "card" ? true : mode as "top-left" | "top-right"}});
                }}><option value="none">不展示</option><option value="card">中央图文卡</option><option value="top-left">左上角缩略图</option><option value="top-right">右上角缩略图</option></select></label>}
              {look.acknowledgement && <label>继续按钮文字
                <input aria-label="继续按钮文字" maxLength={32} value={look.dismissLabel ?? ""} placeholder="继续"
                  onChange={event => updateLook({ dismissLabel: event.currentTarget.value })} />
              </label>}
              {look.acknowledgement && <label>结果前的大字演出
                <input aria-label="结果前的大字演出" maxLength={16} placeholder="留空直接显示结果" value={look.interjection ?? ""}
                  onChange={event => updateLook({ interjection: event.currentTarget.value })}/>
              </label>}
              {look.acknowledgement && look.interjection?.trim() && <label>大字停留时间
                <select aria-label="大字停留时间" value={look.interjectionMs ?? 900}
                  onChange={event => updateLook({ interjectionMs: Number(event.currentTarget.value) })}>
                  {[...new Set([600, 900, 1400, 2000, look.interjectionMs ?? 900])].sort((a, b) => a - b)
                    .map(ms => <option key={ms} value={ms}>{ms / 1000} 秒</option>)}
                </select>
              </label>}
              <label>
                进入动效
                <select
                  aria-label="进入动效"
                  value={look.motion}
                  onChange={(event) => updateLook({ motion: event.target.value as ItemFeedbackLook["motion"] })}
                >
                  {itemFeedbackMotions.map((motion) => (
                    <option key={motion} value={motion}>
                      {motions[motion]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                提示位置
                <select
                  aria-label="提示位置"
                  disabled={!!look.acknowledgement}
                  value={look.acknowledgement ? "center" : look.position}
                  onChange={(event) =>
                    updateLook({ position: event.target.value as ItemFeedbackLook["position"] })
                  }
                >
                  {itemFeedbackPositions.map((position) => (
                    <option key={position} value={position}>
                      {positions[position]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                停留时间
                <select
                  aria-label="停留时间"
                  disabled={!!look.acknowledgement}
                  value={look.durationMs}
                  onChange={(event) => updateLook({ durationMs: Number(event.target.value) })}
                >
                  {times.map((time) => (
                    <option key={time} value={time}>
                      {time ? time / 1000 + " 秒" : look.acknowledgement ? "等待玩家确认" : "跟随当前剧情"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="item-feedback-accent">
                <label>
                  强调色
                  <input
                    type="color"
                    aria-label="强调色"
                    value={look.accent ?? accents[look.tone]}
                    onChange={(event) => updateLook({ accent: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  disabled={!look.accent}
                  onClick={() => {
                    const { accent: _accent, ...defaultAccent } = look;
                    update({ ...value, look: defaultAccent });
                  }}
                >
                  默认色
                </button>
              </div>
            </>
          )}
        </div>
      </section>
      <section aria-label="反馈预览">
        <h3>玩家预览</h3>
        {look?.replyShot && previewOrigin}
        <div className="item-feedback-preview-tools">
          <button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>
            横屏
          </button>
          <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>
            手机
          </button>
          <button
            type="button"
            disabled={!hasPreview}
            onClick={() => setReplay((row) => ({ id: row.id + 1, active: true }))}
          >
            重播效果
          </button>
        </div>
        {sample ? <PlayerSkinPreview key={replay.id} project={project} storyPreview={sample} reader={reader}
          surface="reading" setSurface={() => {}} fixedSurface hideStateExperiment hideObjectPicker fitHeight readOnlyStage
          previewDevice={mobile ? "mobile" : "desktop"} onPreviewDevice={device => setMobile(device === "mobile")} itemFeedback={preview} itemFeedbackItem={previewItem}/>
        : <div className="item-feedback-stage" data-device={mobile ? "mobile" : "desktop"}>
          {hasPreview && replay.id >= 0 ? (
            <ItemResultFeedback
              key={replay.id}
              cue={preview}
              itemCard={itemCard}
              meterChange={preview.look?.dialogue?.meterTrailMs ? {label:"预览量表",before:3,after:2,maximum:3} : undefined}
              inlinePreview
              stageAdvanceDefault={readWebPlayerAppearance(project)?.skin?.template?.advanceOnStage === true}
              reducedMotion={!replay.active || reading.accessibility.reduceMotion || reading.accessibility.reduceFlashing}
              readingSpeed={reading.text.charactersPerSecond} punctuationPause={reading.text.punctuationDelayMilliseconds}
              instantText={preview.look?.dialogue?.pace === "project" && reading.text.revealMode === "instant"}
              onDismiss={() => setReplay((row) => ({ ...row, id: -1, active: false }))}
            />
          ) : (
            <p>{hasPreview ? "反馈已关闭。" : "填写文字或标题后可预览。"}</p>
          )}
        </div>}
        <small>{look?.acknowledgement ? "正式试玩时，确认后才继续操作。如果核对次数有变化，结果窗会显示前后数值。"
          : tokens ? "预览使用示例数量。各类库存可在领取规则中试算。" : "修改时可持续查看。重播使用设定的停留时间。"}</small>
      </section>
    </div>}
    </>
  );
}

function ReplyFields({dialogue, change}: {dialogue: NonNullable<ItemFeedbackLook["dialogue"]>; change: (dialogue: NonNullable<ItemFeedbackLook["dialogue"]>, removedLine?: number) => void}) {
  const {replies} = dialogue;
  const replace = (index: number, field: "speaker" | "text", value: string) =>
    change({...dialogue, replies:replies.map((line,i) => i === index ? {...line,[field]:value} : line)});
  return <fieldset className="item-reply-fields"><legend>回应顺序</legend>
    <label>首句说话人<input maxLength={32} value={dialogue.speaker} onChange={e=>change({...dialogue,speaker:e.target.value})}/></label>
    <label>对白外观<select aria-label="对白外观" value={dialogue.frame ?? "plate"} onChange={event => {
      const {frame, ...rest} = dialogue;
      change(event.currentTarget.value === "subtitle" ? {...rest, frame:"subtitle"} : rest);
    }}><option value="plate">独立姓名牌</option><option value="subtitle">透明现场字幕</option></select></label>
    <label>点击继续的区域<select aria-label="点击继续的区域" value={dialogue.advanceOnStage === undefined ? "inherit" : dialogue.advanceOnStage ? "stage" : "text"} onChange={event => {
      const {advanceOnStage, ...rest} = dialogue;
      const mode = event.currentTarget.value;
      change(mode === "inherit" ? rest : {...rest,advanceOnStage:mode === "stage"});
    }}><option value="inherit">跟随作品</option><option value="stage">场景和台词框</option><option value="text">仅台词框</option></select></label>
    <label>开口前停顿<select aria-label="开口前停顿" value={dialogue.leadInMs ?? 0} onChange={event => {
      const {leadInMs, ...rest} = dialogue;
      const ms = Number(event.currentTarget.value);
      change(ms ? {...rest, leadInMs:ms} : rest);
    }}>{[...new Set([0,250,500,800,1200,2000,dialogue.leadInMs ?? 0])].sort((a,b)=>a-b).map(ms =>
      <option key={ms} value={ms}>{ms ? ms / 1000 + " 秒" : "直接开口"}</option>)}</select></label>
    <label>台词出字<select aria-label="台词出字" value={typeof dialogue.pace === "number" ? "custom" : dialogue.pace ?? "instant"} onChange={event => {
      const {pace, ...rest} = dialogue;
      const mode = event.currentTarget.value;
      change(mode === "instant" ? rest : {...rest, pace: mode === "project" ? "project" : 24});
    }}><option value="instant">整句显示</option><option value="project">跟随作品阅读速度</option><option value="custom">自定速度</option></select></label>
    {typeof dialogue.pace === "number" && <label>每秒字数<input aria-label="每秒字数" type="number" min={1} max={120} value={dialogue.pace}
      onChange={event => { const speed = event.currentTarget.valueAsNumber; if (Number.isInteger(speed) && speed >= 1 && speed <= 120) change({...dialogue, pace:speed}); }}/></label>}
    <label>扣减量表的显示时间<select aria-label="扣减量表的显示时间" value={dialogue.meterTrailMs ?? 0} onChange={event => {
      const {meterTrailMs, ...rest} = dialogue;
      const duration = Number(event.currentTarget.value);
      change(duration ? {...rest, meterTrailMs:duration} : rest);
    }}><option value={0}>即时更新</option>
      {[...new Set([500, 1000, 1800, ...(dialogue.meterTrailMs ? [dialogue.meterTrailMs] : [])])].sort((a,b)=>a-b)
        .map(ms=><option key={ms} value={ms}>{ms / 1000} 秒</option>)}</select></label>
    <label><input type="checkbox" checked={!!dialogue.showDismissLabel} onChange={event => {
      const {showDismissLabel, ...rest} = dialogue;
      change(event.currentTarget.checked ? {...rest, showDismissLabel:true} : rest);
    }}/>读完台词时显示结束按钮的文字</label>
    {replies.length > 0 && <label><input type="checkbox" checked={!!dialogue.meterAtLastReply} onChange={event => {
      const {meterAtLastReply, ...rest} = dialogue;
      change(event.currentTarget.checked ? {...rest, meterAtLastReply:true} : rest);
    }}/>到最后一句才显示机会数变化</label>}
    {replies.map((line,i) => <div key={i}>
      <label>第 {i+2} 句说话人<input maxLength={32} value={line.speaker} onChange={e=>replace(i,"speaker",e.target.value)}/></label>
      <label>第 {i+2} 句台词<textarea rows={2} maxLength={220} value={line.text} onChange={e=>replace(i,"text",e.target.value)}/></label>
      <button type="button" onClick={()=>change({...dialogue,replies:replies.filter((_,j)=>j!==i)}, i + 2)}>移除第 {i+2} 句</button>
    </div>)}
    <button type="button" disabled={replies.length>=maxItemReplyLines} onClick={()=>change({...dialogue,replies:[...replies,{speaker:"",text:""}]})}>添加下一句</button>
  </fieldset>;
}

function feedbackProblem(project: CanonicalProject, cue?: ItemFeedbackCue) {
  if (cue?.look?.dialogue && (!isItemFeedbackDialogue(cue.look.dialogue) || !cue.message.trim())) return "请填写每句台词和对应的说话人。";
  const lines = cue?.look?.dialogue ? [cue.message, ...cue.look.dialogue.replies.map(row => row.text)] : [];
  return itemFeedbackStageProblem(project, cue?.stage, lines);
}

function cleanCue({ message, look, stage }: ItemFeedbackCue) {
  const base = { message: message.trim(), ...(stage ? { stage } : {}) };
  if (!look) return base;
  const { title, dismissLabel, interjection, interjectionMs, ...style } = look;
  return { ...base, look: { ...style, ...(title?.trim() ? { title: title.trim() } : {}),
    ...(interjection?.trim() && look.acknowledgement ? { interjection: interjection.trim(), ...(interjectionMs ? { interjectionMs } : {}) } : {}),
    ...(dismissLabel?.trim() ? { dismissLabel: dismissLabel.trim() } : {}) } };
}

const sourceLabels: Record<ItemSourceStatus, string> = {
  granted: "领取成功", condition: "条件未满足", capacity: "库存空间不足", claimed: "已经领取",
};

export function ItemSourceFeedbackDialog({ project, item, amount, location, previewLocation, reader, initial, onApply, onClose }: {
  project: CanonicalProject;
  item: SharedItem;
  amount: number;
  location: string;
  previewLocation: ItemFeedbackStageLocation;
  reader: AssetLibraryReader | null;
  initial: ItemSourceFeedback | undefined;
  onApply: (next: ItemSourceFeedback | undefined) => void;
  onClose: () => void;
}) {
  const [status, select] = useState<ItemSourceStatus>("granted");
  const [draft, setDraft] = useState<Partial<Record<ItemSourceStatus, ItemFeedbackCue>>>(initial ?? {});
  const value = draft[status] ?? { message: "" };
  const issue = itemSourceFeedbackStatuses.map((key) => feedbackProblem(project, draft[key])).find(Boolean);
  const count = Math.min(item.limit, Math.max(1, Math.trunc(amount) || 1));
  const granted = status === "granted" ? count : 0;
  const holding = status === "capacity" ? item.limit : status === "condition" ? 0 : count;
  return <WorkspaceDialog title="领取反馈" location={`${item.name} · ${location}`} className="item-feedback-author-dialog"
    onClose={onClose} initialFocusLabel="领取成功" footer={<footer className="item-feedback-author-footer">
      {issue && <small role="status">{issue}</small>}
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!issue} onClick={() => {
        const cues: ItemSourceFeedback = {};
        for (const key of itemSourceFeedbackStatuses) {
          const current = draft[key];
          if (hasItemFeedback(current)) cues[key] = cleanCue(current!);
        }
        onApply(Object.keys(cues).length ? cues : undefined);
      }}>采用领取反馈</button>
    </footer>}>
    <nav className="item-feedback-scene-tabs" aria-label="领取结果">
      {itemSourceFeedbackStatuses.map((key) => <button key={key} type="button" aria-label={sourceLabels[key]}
        aria-pressed={key === status} onClick={() => select(key)}>{sourceLabels[key]}{hasItemFeedback(draft[key]) ? " ✓" : ""}</button>)}
      <button type="button" disabled={!draft[status]} onClick={() => setDraft(({ [status]: _current, ...rest }) => rest)}>清除当前反馈</button>
    </nav>
    <FeedbackEditor key={status} project={project} reader={reader} previewLocation={previewLocation} value={value}
      tokens={["{道具}", "{发放数量}", "{持有数量}"]} previewItem={item}
      formatPreview={(cue) => formatItemSourceFeedback(cue, item.name, { granted, holding })}
      onChange={(cue) => setDraft((previous) => ({ ...previous, [status]: cue }))} />
  </WorkspaceDialog>;
}

export function ItemFeedbackDialog({
  location,
  initial,
  previewItem,
  project,
  reader,
  previewLocation,
  onApply,
  onClose,
}: {
  location: string;
  initial: ItemFeedbackCue;
  previewItem?: SharedItem | undefined;
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  previewLocation?: ItemFeedbackStageLocation | undefined;
  onApply: (cue: ItemFeedbackCue) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const issue = feedbackProblem(project, draft);
  return (
    <WorkspaceDialog
      title="结果反馈演出"
      location={location}
      className="item-feedback-author-dialog"
      onClose={onClose}
      footer={
        <footer className="item-feedback-author-footer">
          {issue && <small role="status">{issue}</small>}
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button type="button" className="studio-primary" disabled={!!issue} onClick={() => onApply(cleanCue(draft))}>
            采用到结果草稿
          </button>
        </footer>
      }
    >
      <FeedbackEditor value={draft} project={project} reader={reader} previewLocation={previewLocation} previewItem={previewItem} onChange={setDraft} />
    </WorkspaceDialog>
  );
}

export function ItemSceneFeedbackDialog({
  label,
  project,
  reader,
  initial,
  onApply,
  onClose,
}: {
  label: string;
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  initial: readonly ItemSceneFeedback[];
  onApply: (rows: ItemSceneFeedback[]) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<ItemSceneFeedback[]>(() => [...initial]);
  const [index, setIndex] = useState(0);
  const selected = rows[index];
  const available = project.scenes.filter(
    (scene) => !rows.some((row, n) => n !== index && row.sceneId === scene.id),
  );
  const issue = rows.map(row => feedbackProblem(project, row)).find(Boolean);
  const error = !!issue || rows.some(
    (row) => !isItemSceneFeedback(row) || !project.scenes.some((scene) => scene.id === row.sceneId),
  );
  return (
    <WorkspaceDialog
      title="回应场景反馈"
      location={label}
      className="item-feedback-author-dialog"
      onClose={onClose}
      footer={
        <footer className="item-feedback-author-footer">
          {error && <small role="status">{issue || "为每条反馈选择场景，并设置提示文字或舞台动作。"}</small>}
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="studio-primary"
            disabled={error}
            onClick={() => onApply(rows.map((row) => ({ sceneId: row.sceneId, ...cleanCue(row) })))}
          >
            采用到命令草稿
          </button>
        </footer>
      }
    >
      <p>按提交道具后抵达的首个回应场景播放。某条使用结果已有反馈时，优先播放那条结果的反馈。</p>
      <div className="item-feedback-scene-tabs" aria-label="回应反馈列表">
        {rows.map((row, n) => (
          <button type="button" key={n} aria-pressed={n === index} onClick={() => setIndex(n)}>
            {project.scenes.find((scene) => scene.id === row.sceneId)?.title || "待选场景"}
          </button>
        ))}
        <button
          type="button"
          disabled={rows.length >= 40 || rows.length >= project.scenes.length}
          onClick={() => {
            setIndex(rows.length);
            setRows([...rows, { sceneId: "", message: "", look: { ...defaultItemFeedbackLook } }]);
          }}
        >
          添加回应反馈
        </button>
      </div>
      {selected && (
        <>
          <div className="item-feedback-scene-row">
            <label>
              回应反馈场景
              <select
                aria-label="回应反馈场景"
                value={selected.sceneId}
                onChange={(event) => {
                  const sceneId = event.target.value;
                  setRows((current) => current.map((row, n) => (n === index ? { ...row, sceneId } : row)));
                }}
              >
                <option value="">选择实际到达的回应场景</option>
                {available.map((scene) => (
                  <option key={scene.id} value={scene.id}>
                    {scene.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setRows(rows.filter((_, n) => n !== index));
                setIndex(Math.max(0, index - 1));
              }}
            >
              移除这条反馈
            </button>
          </div>
          <FeedbackEditor
            key={index}
            value={selected}
            project={project}
            reader={reader}
            previewLocation={{ sceneId: selected.sceneId }}
            onChange={(next) =>
              setRows((current) =>
                current.map((row, n) => {
                  if (n !== index) return row;
                  return {
                    sceneId: row.sceneId,
                    message: next.message,
                    ...(next.look ? { look: next.look } : {}),
                    ...(next.stage ? { stage: next.stage } : {}),
                  };
                }),
              )
            }
          />
        </>
      )}
    </WorkspaceDialog>
  );
}
