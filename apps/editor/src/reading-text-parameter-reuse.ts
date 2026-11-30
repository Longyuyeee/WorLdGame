import {
  applyWebReadingTextMotionFields, DEFAULT_WEB_READING_REVEAL_TRANSFORM, WEB_READING_REVEAL_EASINGS,
  WEB_READING_REVEAL_ORIGINS, WEB_READING_TEXT_MOTION_STARTS,
  type WebReadingObject, type WebReadingReveal, type WebReadingTextMotionField,
} from "@world-studio/project-domain";
import { sameReadingPart } from "./reading-line-performance";
import {
  READING_ENTRANCE_TIME_FIELDS, READING_ENTRANCE_VISUAL_FIELDS, READING_TEXT_ENTRANCE_FIELDS,
  readingTextEntranceValue, takeReadingTextEntranceFields, type ReadingTextEntranceField,
} from "./reading-text-entrance-reuse";

export const READING_TEXT_PARAMETER_GROUPS = ["textEntrance", "reveal", "textMotion"] as const;
export type ReadingTextParameterGroup = typeof READING_TEXT_PARAMETER_GROUPS[number];
export type ReadingTextParameterSelections = Readonly<Partial<Record<ReadingTextParameterGroup, readonly string[]>>>;
type ReadingTextParameterSource = { readonly [Group in ReadingTextParameterGroup]?: WebReadingObject[Group] | null };
export const isReadingTextParameterGroup = (field: string): field is ReadingTextParameterGroup =>
  READING_TEXT_PARAMETER_GROUPS.some(group => group === field);

const pauseFields = { comma: "逗号停顿", sentence: "句末停顿", newline: "换行停顿" } as const;
const noPauses = { comma: 0, sentence: 0, newline: 0 };
const revealFields = { interval: "逐字间隔", duration: "单字动效时长", groupInterval: "文字组间隔", ...pauseFields } as const;
const revealAppearanceFields = {
  arrivalOpacity: "起始不透明度", arrivalOrigin: "旋转与缩放中心", x: "横向位移", y: "纵向位移",
  scale: "缩放", rotate: "旋转", blur: "柔焦", easing: "缓动",
} as const;
type RevealAppearanceField = keyof typeof revealAppearanceFields;
export const isReadingRevealAppearanceField = (field: string): field is RevealAppearanceField => Object.hasOwn(revealAppearanceFields, field);
export const READING_REVEAL_APPEARANCE_SETTINGS = {
  label: "单字入场外观", fields: revealAppearanceFields, defaultFields: ["arrivalOpacity", "arrivalOrigin"],
  shortcuts: [["只取不透明度与中心", ["arrivalOpacity", "arrivalOrigin"]], ["全选入场外观", Object.keys(revealAppearanceFields)]],
} as const;
const motionFields = {
  period: "周期", amplitude: "幅度", stagger: "相邻字错开", start: "开始时机", delay: "额外延迟", repeat: "播放次数",
} as const;
type ParameterGroupSettings = {
  label: string;
  fields: Readonly<Record<string, string>>;
  shortcuts: readonly (readonly [label: string, fields: readonly string[]])[];
  defaultFields: readonly string[];
  inactive: string;
  help: string;
};

export const READING_TEXT_PARAMETER_SETTINGS: Readonly<Record<ReadingTextParameterGroup, ParameterGroupSettings>> = {
  textEntrance: { label: "整段入场", fields: READING_TEXT_ENTRANCE_FIELDS,
    shortcuts: [["只取等待与时长", READING_ENTRANCE_TIME_FIELDS], ["只取画面与缓动", READING_ENTRANCE_VISUAL_FIELDS]],
    defaultFields: READING_ENTRANCE_TIME_FIELDS, inactive: "未开启",
    help: "已开启整段入场的台词会保留其余参数，未开启的台词会跳过。" },
  reveal: { label: "逐字节奏", fields: { ...revealFields, ...revealAppearanceFields },
    shortcuts: [["只取出现速度", ["interval", "duration", "groupInterval"]], ["只取标点与换行停顿", Object.keys(pauseFields)]],
    defaultFields: ["interval"], inactive: "沿用作品设置／立即显示",
    help: "保留各句的出现方式、分组和局部词组。沿用作品设置或立即显示的台词会跳过。逐字间隔和组间隔分别用于逐字和分组出现。" },
  textMotion: { label: "连续动效", fields: motionFields,
    shortcuts: [["只取周期、幅度与错开", ["period", "amplitude", "stagger"]], ["只取播放时机", ["start", "delay", "repeat"]]],
    defaultFields: ["period"], inactive: "静止",
    help: "保留各句的动效类型，静止的台词会跳过。选中播放次数也可以取用来源的持续循环。" },
};

export function hasReadingTextParameters(value: ReadingTextParameterSource | undefined, group: ReadingTextParameterGroup): boolean {
  if (group === "reveal") return !!value?.reveal && value.reveal.effect !== "instant";
  if (group === "textMotion") return !!value?.textMotion && value.textMotion.effect !== "none";
  return !!value?.textEntrance;
}

export function availableReadingTextParameterFields(
  value: ReadingTextParameterSource | undefined, group: ReadingTextParameterGroup,
  fields: readonly string[] = Object.keys(READING_TEXT_PARAMETER_SETTINGS[group].fields),
): readonly string[] {
  if (!hasReadingTextParameters(value, group)) return [];
  return fields.filter(field => Object.hasOwn(READING_TEXT_PARAMETER_SETTINGS[group].fields, field) &&
    (group !== "reveal" || !isReadingRevealAppearanceField(field) || value?.reveal?.effect === "custom"));
}

function revealAppearanceValue(reveal: WebReadingReveal, field: RevealAppearanceField): string {
  const actual = { ...DEFAULT_WEB_READING_REVEAL_TRANSFORM, ...reveal };
  const suffix = reveal[field] === undefined ? " · 默认" : "";
  if (field === "arrivalOrigin") return WEB_READING_REVEAL_ORIGINS[actual.arrivalOrigin] + suffix;
  if (field === "easing") return WEB_READING_REVEAL_EASINGS[actual.easing] + suffix;
  const unit = field === "arrivalOpacity" || field === "scale" ? "%" : field === "rotate" ? "°" : " px";
  return `${actual[field]}${unit}${suffix}`;
}

export function readingTextParameterValue(value: ReadingTextParameterSource | undefined, group: ReadingTextParameterGroup, field: string): string {
  if (!hasReadingTextParameters(value, group)) return READING_TEXT_PARAMETER_SETTINGS[group].inactive;
  if (group === "textEntrance") return readingTextEntranceValue(value!.textEntrance!, field as ReadingTextEntranceField);
  if (group === "reveal") {
    const reveal = value!.reveal!;
    if (isReadingRevealAppearanceField(field)) return reveal.effect === "custom" ? revealAppearanceValue(reveal, field) : "未使用自定单字入场";
    const time = Object.hasOwn(pauseFields, field) ? reveal.rhythm?.[field as keyof typeof pauseFields] ?? 0
      : field === "groupInterval" ? reveal.groupInterval ?? 400 : reveal[field as "interval" | "duration"];
    return `${time} ms`;
  }
  const motion = value!.textMotion!;
  if (field === "start") return motion.start ? WEB_READING_TEXT_MOTION_STARTS[motion.start] : "默认节奏";
  if (field === "repeat") return motion.repeat === undefined ? "持续循环" : `${motion.repeat} 次`;
  if (field === "amplitude") return `${motion.amplitude} px`;
  return `${motion[field as "period" | "stagger" | "delay"] ?? 0} ms`;
}

export function takeReadingTextParameters(
  current: WebReadingObject, source: ReadingTextParameterSource, group: ReadingTextParameterGroup, fields: readonly string[],
): WebReadingObject {
  if (!fields.length || !hasReadingTextParameters(current, group) || !hasReadingTextParameters(source, group)) return current;
  if (group === "textEntrance") {
    const textEntrance = takeReadingTextEntranceFields(current.textEntrance, source.textEntrance ?? undefined, fields as ReadingTextEntranceField[]);
    return textEntrance && textEntrance !== current.textEntrance ? { ...current, textEntrance } : current;
  }
  if (group === "textMotion") {
    const textMotion = applyWebReadingTextMotionFields(current.textMotion, source.textMotion ?? undefined, fields as WebReadingTextMotionField[]);
    return textMotion && !sameReadingPart(current.textMotion, textMotion) ? { ...current, textMotion } : current;
  }
  const reveal = current.reveal!, from = source.reveal!;
  const rhythm = { ...(reveal.rhythm ?? noPauses) };
  const next = { ...reveal };
  for (const field of fields) {
    if (isReadingRevealAppearanceField(field)) {
      if (reveal.effect !== "custom" || from.effect !== "custom") continue;
      if (from[field] === undefined) Reflect.deleteProperty(next, field);
      else Object.assign(next, { [field]: from[field] });
    } else if (Object.hasOwn(pauseFields, field)) {
      const key = field as keyof typeof pauseFields;
      rhythm[key] = from.rhythm?.[key] ?? 0;
    } else if (field === "groupInterval") {
      const interval = from.groupInterval ?? 400;
      if ((reveal.groupInterval ?? 400) !== interval) Object.assign(next, { groupInterval: interval });
    } else if (field === "interval" || field === "duration") {
      Object.assign(next, { [field]: from[field] });
    }
  }
  if (!sameReadingPart(rhythm, reveal.rhythm ?? noPauses)) Object.assign(next, { rhythm });
  return sameReadingPart(reveal, next) ? current : { ...current, reveal: next };
}

/** Use field reuse only when it reproduces the exact change to the source group. */
export function changedReadingTextParameters(
  before: WebReadingObject, after: WebReadingObject, group: ReadingTextParameterGroup,
): readonly string[] | undefined {
  if (!hasReadingTextParameters(before, group) || !hasReadingTextParameters(after, group)) return undefined;
  const fields = Object.keys(READING_TEXT_PARAMETER_SETTINGS[group].fields)
    .filter(field => takeReadingTextParameters(before, after, group, [field]) !== before);
  if (!fields.length) return undefined;
  const reconstructed = takeReadingTextParameters(before, after, group, fields);
  return sameReadingPart(reconstructed[group], after[group]) ? fields : undefined;
}
