import type { ReadingMotionState } from "./use-reading-motion-signal";
import type { WebPlayerSkin } from "@world-studio/project-domain";
import { useRef, type CSSProperties } from "react";
import { useReadingObjectMotion } from "./PlayerReadingWindow";
import { readingObjectProps, type ReadingObjectPreview } from "./player-reading-objects";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export function readingIndicatorLabel(skin: WebPlayerSkin | undefined, ready: boolean, unread: boolean, auto: boolean, compact = false, waitingForVoice = false) {
  if (ready && !unread && waitingForVoice) return "配音中…";
  const config = skin?.readingObjects?.indicator?.indicator;
  if (config) return !ready ? config.revealingLabel : unread ? config.unreadLabel : auto ? config.autoLabel : config.label;
  if (compact) return !ready ? auto ? "自动显示中，点文字切回手动" : "点击文字显示全文" : unread ? auto ? "自动等待：下滑或点文字读完本段" : "下滑或点文字，读本段下一屏" : auto ? "自动阅读中，点文字切回手动" : "点击文字继续故事";
  return !ready ? auto ? "显示全文并切回手动" : "点击显示全文" : unread ? auto ? "读完本段后自动继续 ⌄" : "向下阅读 ⌄" : auto ? "自动阅读中 · 点按切回手动" : "点击继续 →";
}
export function PlayerReadingIndicator({ skin, media, preview, ready, unread, auto, waitingForVoice = false, compact = false, motionEnabled = true, motionState }: { skin: WebPlayerSkin | undefined; media: readonly PlayerMediaAssetSourceV1[]; preview?: ReadingObjectPreview | undefined; ready: boolean; unread: boolean; auto: boolean; waitingForVoice?: boolean; compact?: boolean; motionEnabled?: boolean; motionState?: ReadingMotionState }) {
  const config = skin?.readingObjects?.indicator?.indicator, props = readingObjectProps("indicator", skin, media, preview);
  const root = useRef<HTMLElement | null>(null);
  useReadingObjectMotion(root, "indicator", skin, preview, motionEnabled && config?.visible !== false, compact ? "compact" : "indicator", motionState);
  const label = readingIndicatorLabel(skin, ready, unread, auto, compact, waitingForVoice);
  const content = <>{config?.symbol && <span className="player-reading-indicator-symbol" aria-hidden="true">{config.symbol}</span>}<span>{label}</span></>;
  const attributes = { ...props, hidden: config?.visible === false, "data-indicator-align": config?.align, "data-indicator-motion": skin?.readingObjects?.indicator?.motion ? "none" : config?.motion, style: { ...props.style, "--reading-indicator-period": `${config?.period ?? 1200}ms` } as CSSProperties };
  return compact ? <p ref={root as React.RefObject<HTMLParagraphElement | null>} {...attributes} className="player-reading-caption">{content}</p> : <i ref={root} {...attributes} aria-hidden="true">{content}</i>;
}
export function readingChoiceNumber(index: number, format: "decimal" | "padded" | "letters" = "decimal") {
  if (format === "padded") return String(index + 1).padStart(2, "0");
  if (format !== "letters") return String(index + 1);
  let value = index + 1, result = "";
  while (value > 0) { value--; result = String.fromCharCode(65 + value % 26) + result; value = Math.floor(value / 26); }
  return result;
}
