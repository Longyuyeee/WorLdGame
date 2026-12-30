import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { ItemFeedbackCue, ItemFeedbackLook } from "@world-studio/project-domain";
import "./item-result-feedback.css";
import { fitStageDialog } from "./fit-stage-dialog";
import { ReadingTextSlice, usePacedReading } from "./OrderedReadingText";
import { InterjectionGraphic } from "./ChoiceInterjection";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
export { InterjectionGraphic };

const marks: Record<ItemFeedbackLook["tone"], string> = {
  neutral: "•",
  success: "✓",
  reject: "!",
  notice: "i",
};
export type ItemResultMeterChange = { readonly label: string; readonly before: number; readonly after: number; readonly maximum?: number };
export type ItemReceiptCard = { name: string; detail: string; art?: PlayerMediaAssetSourceV1 | undefined };
export type ReplyShotPhase = "intro" | "leave" | "enter" | "hold" | "reply";
export interface ReplyPerformance { line: number; speaker: string; speaking: boolean; phraseCues?: readonly string[] }

export function ItemResultFeedback({
  cue,
  reducedMotion,
  instantText = false,
  stageAdvanceDefault = false,
  readingSpeed = 30,
  speedMultiplier = 1,
  punctuationPause = 0,
  locale = "zh-CN",
  suspended = false,
  inlinePreview = false,
  meterChange,
  retry,
  itemCard,
  actionButtonRef,
  onShotPhaseChange,
  onReplyChange,
  onDismiss,
}: {
  cue: ItemFeedbackCue;
  reducedMotion?: boolean | undefined;
  instantText?: boolean;
  stageAdvanceDefault?: boolean;
  readingSpeed?: number;
  speedMultiplier?: number;
  punctuationPause?: number;
  locale?: string;
  suspended?: boolean;
  inlinePreview?: boolean;
  meterChange?: ItemResultMeterChange | undefined;
  retry?: {label:string;open:()=>void} | undefined;
  itemCard?: ItemReceiptCard | undefined;
  actionButtonRef?: RefObject<HTMLButtonElement | null>;
  onShotPhaseChange?: ((phase: ReplyShotPhase) => void) | undefined;
  onReplyChange?: (reply: ReplyPerformance | undefined) => void;
  onDismiss: () => void;
}) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  const dialog = useRef<HTMLDialogElement>(null);
  const localButton = useRef<HTMLButtonElement>(null);
  const continueButton = actionButtonRef ?? localButton;
  const title = useId();
  const description = useId();
  const meterDescription = useId();
  const { look, message } = cue;
  const acknowledgement = look?.acknowledgement === true;
  const interjection = acknowledgement ? look.interjection?.trim() : undefined;
  const shot = look?.replyShot;
  const leadIn = look?.dialogue?.leadInMs ?? 0;
  const afterMove = leadIn ? "hold" : "reply";
  const firstMove = shot && shot.motion !== "cut" ? "leave" : afterMove;
  const [phase, setPhase] = useState<ReplyShotPhase>(() => reducedMotion ? "reply" : interjection ? "intro" : firstMove);
  const shownPhase = reducedMotion ? "reply" : phase;
  const showIntro = shownPhase === "intro";
  const moving = shownPhase === "leave" || shownPhase === "enter";
  const holding = shownPhase === "hold";
  const inPerformance = showIntro || moving || holding;
  const nextPhase = shownPhase === "intro" ? firstMove : shownPhase === "leave" ? "enter" : shownPhase === "enter" ? afterMove : "reply";
  const phaseMs = showIntro ? look?.interjectionMs ?? 900 : moving ? (shot?.durationMs ?? 0) / 2 : holding ? leadIn : 0;
  const clock = useRef({ phase: shownPhase, remaining: phaseMs });
  useLayoutEffect(() => {
    if (reducedMotion && phase !== "reply") setPhase("reply");
    if (shot || leadIn) onShotPhaseChange?.(shownPhase);
  }, [shot, leadIn, shownPhase, reducedMotion, phase, onShotPhaseChange]);
  const [replyIndex, setReplyIndex] = useState(0);
  const dialogue = shownPhase === "reply" && acknowledgement ? look.dialogue : undefined;
  const reply = dialogue && (replyIndex === 0 ? { speaker: dialogue.speaker, text: message || look?.title } : dialogue.replies[replyIndex - 1]);
  const moreReplies = !!dialogue && replyIndex < dialogue.replies.length;
  const meterPending = dialogue?.meterAtLastReply && moreReplies;
  const trailMaximum = meterChange?.maximum;
  const trailStyle = meterChange && trailMaximum && trailMaximum > 0 && meterChange.before > meterChange.after &&
    dialogue?.meterTrailMs && !meterPending && !reducedMotion ? {
      left: (Math.max(0, Math.min(trailMaximum, meterChange.after)) / trailMaximum * 100) + "%",
      right: ((1 - Math.max(0, Math.min(trailMaximum, meterChange.before)) / trailMaximum) * 100) + "%",
      animationDuration: dialogue.meterTrailMs + "ms",
    } : undefined;
  const stageAdvance = !!dialogue && (dialogue.advanceOnStage ?? stageAdvanceDefault);
  const words = reply?.text ?? "";
  const lineKey = JSON.stringify([replyIndex, words]);
  const rate = dialogue?.pace === "project" ? readingSpeed : dialogue?.pace && dialogue.pace * speedMultiplier;
  const {revealing, boundary, reveal} = usePacedReading(words, locale, lineKey, instantText || reducedMotion ? 0 : rate ?? 0, punctuationPause, suspended);
  const speaker = reply?.speaker;
  const phraseMarks = useMemo(() => (cue.stage?.cues ?? []).flatMap(action => {
    if (action.command !== "show" || action.onReply?.when !== "phrase" || action.onReply.line !== replyIndex + 1) return [];
    const start = words.indexOf(action.onReply.phrase);
    return start < 0 ? [] : [{start, id:action.id}];
  }).sort((a,b) => a.start - b.start), [cue.stage, replyIndex, words]);
  const reached = phraseMarks.filter(mark => mark.start < boundary).map(mark => mark.id).join(" ");
  useLayoutEffect(() => {
    onReplyChange?.(speaker === undefined ? undefined : {line:replyIndex + 1, speaker, speaking:revealing,
      ...(reached ? {phraseCues:reached.split(" ")} : {})});
  }, [onReplyChange, speaker, replyIndex, revealing, reached]);
  useEffect(() => {
    if (clock.current.phase !== shownPhase) clock.current = { phase: shownPhase, remaining: phaseMs };
    if (!phaseMs || suspended) return;
    const segment = clock.current;
    const start = performance.now();
    const timer = window.setTimeout(() => setPhase(nextPhase), segment.remaining);
    return () => { clearTimeout(timer); segment.remaining = Math.max(0, segment.remaining - (performance.now() - start)); };
  }, [shownPhase, phaseMs, suspended, nextPhase]);
  function advance() {
    if (suspended) return;
    if (showIntro) setPhase(firstMove);
    else if (moving) setPhase(afterMove);
    else if (holding) setPhase("reply");
    else if (revealing) reveal();
    else if (moreReplies) setReplyIndex(index => index + 1);
    else onDismiss();
  }
  const modal = acknowledgement && !inlinePreview;
  useLayoutEffect(() => {
    const panel = dialog.current;
    const stage = panel?.closest(".player-shell")?.querySelector<HTMLElement>(".player-stage");
    if ((dialogue || inPerformance) && modal && !suspended && panel && stage) return fitStageDialog(panel, stage);
  }, [dialogue, inPerformance, modal, suspended]);
  const duration = acknowledgement ? 0 : look?.durationMs ?? 0;
  useEffect(() => {
    if (!duration) return;
    const timer = globalThis.setTimeout(() => dismiss.current(), duration);
    return () => globalThis.clearTimeout(timer);
  }, [duration]);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!modal || suspended || !panel) return;
    if (typeof panel.showModal === "function") panel.showModal();
    else panel.setAttribute("open", "");
    continueButton.current?.focus({ preventScroll: true });
    return () => { if (panel.open && typeof panel.close === "function") panel.close(); };
  }, [modal, suspended, continueButton]);
  const readingReply = !!reply;
  useLayoutEffect(() => {
    if (readingReply && modal && !suspended) continueButton.current?.focus({ preventScroll: true });
  }, [readingReply, modal, suspended, continueButton]);
  const style = look?.accent ? ({ "--item-result-custom-accent": look.accent } as CSSProperties) : undefined;
  const attributes = {
    "data-item-feedback": look?.tone ?? "plain",
    "data-item-feedback-position": acknowledgement ? "center" : look?.position ?? "top",
    "data-item-feedback-suspended": suspended || undefined,
    "data-item-feedback-acknowledgement": acknowledgement || undefined,
    "data-item-interjection": showIntro || undefined,
    "data-item-turning": moving || holding || undefined,
    "data-reply-phase": shot || leadIn ? shownPhase : undefined,
    "data-reply-shot": shot?.motion,
    "data-stage-reply": !!reply || undefined,
  };
  const content = (
      <div
        className="player-item-result"
        data-item-feedback-motion={reducedMotion ? "none" : look?.motion}
        data-stage-advance={stageAdvance || undefined}
        onClick={stageAdvance ? event => {
          if (event.target instanceof Element && !event.target.closest("button, .player-receipt-card, .player-witness-gauge")) {
            continueButton.current?.focus({preventScroll:true});
            advance();
          }
        } : undefined}
        style={style}
      >
        {inPerformance ? <button type="button" ref={continueButton} className="player-reaction-skip"
          aria-label={showIntro ? "查看结果" : holding ? "开始听台词" : "跳过转镜"} onClick={advance}>
          {showIntro && interjection && <InterjectionGraphic id={title} text={interjection}/>}
        </button> : reply ? <>
          {look?.showItemCard && itemCard && <aside className="player-receipt-card"
            data-corner={look.showItemCard === true ? undefined : look.showItemCard}
            data-has-art={!!itemCard.art || undefined} aria-label={itemCard.name}>
            {itemCard.art && <NativeAtlasImage src={itemCard.art.url} atlas={itemCard.art.atlas} canvasSampling={itemCard.art.canvasSampling} alt=""/>}
            <div><strong>{itemCard.name}</strong><p>{itemCard.detail}</p></div>
          </aside>}
          <div className="player-result-reply" data-frame={dialogue?.frame} aria-live="polite" aria-atomic="true">
            <strong id={title}>{reply.speaker}</strong>
            {reducedMotion && interjection && replyIndex === 0 && <small>{interjection}</small>}
            <button type="button" className="player-reply-text" ref={continueButton} onClick={advance}
              aria-label={revealing ? "显示完整台词" : moreReplies ? "继续" : look?.dismissLabel || "继续"}>
              <span id={description}>{dialogue?.pace ? <ReadingTextSlice text={words} locale={locale}
                boundary={boundary}/> : reply.text}</span>{!revealing && <i aria-hidden="true">{!moreReplies && dialogue?.showDismissLabel && look?.dismissLabel && <span className="reply-return-label">{look.dismissLabel} </span>}{dialogue?.frame === "subtitle" ? "▾" : "»"}</i>}
            </button>
          </div>
          {retry && !moreReplies && <button className="item-retry" type="button" disabled={revealing} onClick={retry.open}>
            {retry.label}<span aria-hidden="true"> ›</span>
          </button>}
          {meterChange && <div className="player-witness-gauge" id={meterDescription}>
            <span className="player-testimony-meter"><span>{meterChange.label} {meterPending
              ? meterChange.before : `${meterChange.before} → ${meterChange.after}`}</span>
              {meterChange.maximum && <span className="reply-meter-track">
                <meter min={0} max={meterChange.maximum} value={meterPending ? meterChange.before : meterChange.after} aria-label={meterChange.label}/>
                {trailStyle && <i aria-hidden="true" className="reply-meter-loss" style={trailStyle}/>}
              </span>}
            </span>
          </div>}
        </> : <>
        {look && <span className="player-item-result__mark" aria-hidden="true">
          {marks[look.tone]}
        </span>}
        <div className="player-item-result__content" role={acknowledgement ? undefined : "status"}>
          {reducedMotion && interjection && <small>{interjection}</small>}
          {(acknowledgement || look?.title) && <strong id={title}>{look?.title || "操作结果"}</strong>}
          {message && <span id={description}>{message}</span>}
          {acknowledgement && meterChange && <dl id={meterDescription} className="player-item-result__change">
            <dt>{meterChange.label}</dt><dd>{meterChange.before} → {meterChange.after}</dd>
          </dl>}
        </div></>}
        {!reply && !inPerformance && <button type="button" ref={continueButton} aria-label={acknowledgement ? undefined : "关闭提示"} onClick={advance}>
          {acknowledgement ? look?.dismissLabel || "继续" : "关闭"}
        </button>}
        {retry && !reply && !inPerformance && <button type="button" className="item-retry" onClick={retry.open}>{retry.label}</button>}
      </div>
  );
  if (!modal) return <div className="player-item-result-anchor" {...attributes} inert={suspended}>{content}</div>;
  return <dialog ref={dialog} className="player-item-result-dialog" {...attributes}
    aria-label={holding ? "开口前的动作" : moving ? "回应转镜" : reply ? look?.title || reply.speaker : undefined} aria-labelledby={reply || moving || holding ? undefined : title} aria-describedby={inPerformance ? undefined : [message ? description : "", meterChange ? meterDescription : ""].filter(Boolean).join(" ") || undefined}
    onCancel={event => { event.preventDefault(); advance(); }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
    }}>
    {content}
  </dialog>;
}
