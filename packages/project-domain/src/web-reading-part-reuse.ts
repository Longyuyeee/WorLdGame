import { DEFAULT_WEB_READING_SEQUENCE, isWebReadingRevealPartStyle, type WebReadingRevealPart, type WebReadingRevealPartStyle, type WebReadingTypography } from "./web-player-reading-objects";
import { applyWebReadingTextMotionFields, type WebReadingTextMotion } from "./web-reading-text-effects";

export const WEB_READING_PART_FIELDS = {
  effect: "出现方式", x: "横向位移", y: "纵向位移", scale: "缩放", rotate: "旋转", blur: "模糊",
  arrivalOpacity: "入场起始不透明度", arrivalOrigin: "旋转与缩放中心", easing: "缓动",
  duration: "动效时长", delay: "额外延迟", at: "固定开始时间", stagger: "逐字错开", glyphOrder: "组内出现顺序", sequence: "入场逐字节奏", color: "文字颜色", bold: "加粗", underline: "下划线",
  sequenceCurve: "入场节奏曲线", sequenceBatchSize: "入场每批步数", sequenceBatchPause: "入场批间等待", sequencePauses: "入场局部停顿", sequenceSegments: "入场局部速度段",
  font: "字体", fontScale: "字号比例", letterSpacing: "局部字距", background: "强调底色", stroke: "描边", shadow: "阴影",
  strokeWidth: "描边宽度", strokeColor: "描边颜色", shadowX: "阴影横向", shadowY: "阴影纵向", shadowBlur: "阴影模糊", shadowColor: "阴影颜色", shadowOpacity: "阴影不透明度",
  textMotionEffect: "连续动效类型", textMotionAmplitude: "连续动效幅度", textMotionPeriod: "连续动效周期", textMotionStagger: "连续动效错开",
  textMotionStart: "连续动效开始时机", textMotionDelay: "连续动效延迟", textMotionRepeat: "连续动效播放次数",
  exit: "完整停留与退出", exitEffect: "退出方式", exitHold: "整组停留", exitDuration: "退出时长", exitStagger: "退出逐字错开", exitX: "退出横向位移", exitY: "退出纵向位移", exitScale: "退出缩放", exitRotate: "退出旋转", exitBlur: "退出模糊", exitEasing: "退出缓动", exitOrder: "退出顺序", exitSequence: "退出逐字节奏", exitSequenceCurve: "退出节奏曲线", exitSequenceBatchSize: "退出每批步数", exitSequenceBatchPause: "退出批间等待", exitSequencePauses: "退出局部停顿", exitSequenceSegments: "退出局部速度段"
} as const;
export type WebReadingPartField = keyof typeof WEB_READING_PART_FIELDS;
export const WEB_READING_PART_GROUPS = {
  motion: { label: "入场动效", fields: ["effect", "x", "y", "scale", "rotate", "blur", "arrivalOpacity", "arrivalOrigin", "easing"] },
  timing: { label: "出现节奏", fields: ["duration", "delay", "at", "stagger", "glyphOrder", "sequence", "sequenceCurve", "sequenceBatchSize", "sequenceBatchPause", "sequencePauses", "sequenceSegments"] },
  decoration: { label: "文字装饰", fields: ["color", "bold", "underline", "background", "stroke", "shadow", "strokeWidth", "strokeColor", "shadowX", "shadowY", "shadowBlur", "shadowColor", "shadowOpacity"] },
  font: { label: "字体与字号", fields: ["font", "fontScale"] },
  spacing: { label: "字距", fields: ["letterSpacing"] },
  continuous: { label: "连续动效", fields: ["textMotionEffect", "textMotionAmplitude", "textMotionPeriod", "textMotionStagger", "textMotionStart", "textMotionDelay", "textMotionRepeat"] },
  lifecycle: { label: "停留与退出", fields: ["exit", "exitEffect", "exitHold", "exitDuration", "exitStagger", "exitX", "exitY", "exitScale", "exitRotate", "exitBlur", "exitEasing", "exitOrder", "exitSequence", "exitSequenceCurve", "exitSequenceBatchSize", "exitSequenceBatchPause", "exitSequencePauses", "exitSequenceSegments"] }
} as const satisfies Record<string, { label: string; fields: readonly WebReadingPartField[] }>;
const motionFields = { textMotionEffect: "effect", textMotionAmplitude: "amplitude", textMotionPeriod: "period", textMotionStagger: "stagger", textMotionStart: "start", textMotionDelay: "delay", textMotionRepeat: "repeat" } as const;
const exitFields = { exitEffect: "effect", exitHold: "hold", exitDuration: "duration", exitStagger: "stagger", exitX: "x", exitY: "y", exitScale: "scale", exitRotate: "rotate", exitBlur: "blur", exitEasing: "easing", exitOrder: "order", exitSequence: "sequence" } as const;
const decorationFields = { strokeWidth: ["stroke", "width"], strokeColor: ["stroke", "color"], shadowX: ["shadow", "x"], shadowY: ["shadow", "y"], shadowBlur: ["shadow", "blur"], shadowColor: ["shadow", "color"], shadowOpacity: ["shadow", "opacity"] } as const;
const sequenceFields = { sequenceCurve: ["entrance", "curve"], sequenceBatchSize: ["entrance", "batchSize"], sequenceBatchPause: ["entrance", "batchPause"], sequencePauses: ["entrance", "pauses"], sequenceSegments: ["entrance", "segments"], exitSequenceCurve: ["exit", "curve"], exitSequenceBatchSize: ["exit", "batchSize"], exitSequenceBatchPause: ["exit", "batchPause"], exitSequencePauses: ["exit", "pauses"], exitSequenceSegments: ["exit", "segments"] } as const;
export function webReadingPartFieldValue(value: WebReadingRevealPartStyle | undefined, key: WebReadingPartField): unknown {
  if (Object.hasOwn(sequenceFields, key)) { const [phase, field] = sequenceFields[key as keyof typeof sequenceFields], sequence = phase === "entrance" ? value?.sequence : value?.exit?.sequence; return sequence?.[field]; }
  if (Object.hasOwn(exitFields, key)) return key === "exitOrder" && value?.exit ? value.exit.order ?? "forward" : value?.exit?.[exitFields[key as keyof typeof exitFields]];
  if (Object.hasOwn(decorationFields, key)) { const [group, field] = decorationFields[key as keyof typeof decorationFields]; const style = value?.[group]; return style ? Reflect.get(style, field) : undefined; }
  return Object.hasOwn(motionFields, key) ? value?.textMotion?.[motionFields[key as keyof typeof motionFields]] : value?.[key];
}

/** Only the selected local fields travel; the target literal and other overrides stay independent. */
export function applyWebReadingPartFields(part: WebReadingRevealPart, source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], keepUnset = false, inheritedMotion?: WebReadingTextMotion, inheritedTypography?: WebReadingTypography): WebReadingRevealPart {
  if (!isWebReadingRevealPartStyle(source) || !isWebReadingRevealPartStyle(part.value ?? {}) || !fields.length || fields.some(key => !Object.hasOwn(WEB_READING_PART_FIELDS, key))) throw new Error("请选择有效的局部表现参数。");
  const value = structuredClone(part.value ?? {});
  for (const key of fields) {
    if (Object.hasOwn(motionFields, key) || Object.hasOwn(decorationFields, key) || Object.hasOwn(exitFields, key) || Object.hasOwn(sequenceFields, key)) continue;
    if (source[key] !== undefined) Object.assign(value, { [key]: structuredClone(source[key]) });
    else if (!keepUnset) Reflect.deleteProperty(value, key);
  }
  for (const group of ["stroke", "shadow"] as const) {
    if (fields.includes(group)) continue;
    const nested = Object.entries(decorationFields).filter(([key, path]) => path[0] === group && fields.includes(key as WebReadingPartField));
    if (!nested.length) continue;
    const sourceStyle = source[group];
    if (!sourceStyle) { if (keepUnset) continue; throw new Error(`来源未设置${group === "stroke" ? "描边" : "阴影"}；请勾选完整项恢复继承或关闭，或只叠加已设置参数。`); }
    const current = value[group] === undefined ? inheritedTypography?.[group] : value[group];
    if (!current) throw new Error(`目标${group === "stroke" ? "描边" : "阴影"}未启用；请先开启，或勾选完整项一并取用。`);
    Object.assign(value, { [group]: { ...structuredClone(current), ...Object.fromEntries(nested.map(([, path]) => [path[1], structuredClone(Reflect.get(sourceStyle, path[1]))])) } });
  }
  const chosen = Object.entries(motionFields).filter(([key]) => fields.includes(key as WebReadingPartField));
  if (chosen.length) {
    const current = source.textMotion ? value.textMotion ?? inheritedMotion : value.textMotion;
    const motion = applyWebReadingTextMotionFields(current, source.textMotion, chosen.map(([, key]) => key), keepUnset);
    if (motion) Object.assign(value, { textMotion: motion });
    else Reflect.deleteProperty(value, "textMotion");
  }
  const exitChosen = Object.entries(exitFields).filter(([key]) => fields.includes(key as WebReadingPartField));
  if (!fields.includes("exit") && exitChosen.length) {
    if (!source.exit) { if (!keepUnset) throw new Error("来源未设置退出；请勾选完整停留与退出以取消退出，或只叠加已设置参数。"); }
    else {
      if (!value.exit) throw new Error("目标退出未启用；请先开启，或勾选完整停留与退出一并取用。");
      const next = { ...value.exit };
      for (const [field, key] of exitChosen) { const selected = webReadingPartFieldValue(source, field as WebReadingPartField); if (selected !== undefined) Object.assign(next, { [key]: structuredClone(selected) }); else if (!keepUnset) Reflect.deleteProperty(next, key); }
      Object.assign(value, { exit: next });
    }
  }
  for (const phase of ["entrance", "exit"] as const) {
    if (fields.includes(phase === "entrance" ? "sequence" : "exitSequence") || phase === "exit" && fields.includes("exit")) continue;
    const selected = Object.entries(sequenceFields).filter(([key, path]) => path[0] === phase && fields.includes(key as WebReadingPartField)); if (!selected.length) continue;
    const input = phase === "entrance" ? source.sequence : source.exit?.sequence;
    if (!input && keepUnset) continue;
    if (phase === "exit" && !source.exit) throw new Error("来源未设置退出；请勾选完整停留与退出以取消退出，或只叠加已设置参数。");
    if (phase === "exit" && !value.exit) throw new Error("目标退出未启用；请先开启，或勾选完整停留与退出一并取用。");
    const current = phase === "entrance" ? value.sequence : value.exit?.sequence, next = { ...(current ?? DEFAULT_WEB_READING_SEQUENCE) }; let applied = false;
    for (const [, path] of selected) { const selectedValue = (input ?? DEFAULT_WEB_READING_SEQUENCE)[path[1]]; if (selectedValue === undefined && keepUnset) continue; applied = true; if (selectedValue === undefined) Reflect.deleteProperty(next, path[1]); else Object.assign(next, { [path[1]]: structuredClone(selectedValue) }); }
    if (!applied) continue;
    if (phase === "entrance") Object.assign(value, { sequence: next }); else Object.assign(value, { exit: { ...value.exit!, sequence: next } });
  }
  if (!isWebReadingRevealPartStyle(value)) throw new Error("局部表现参数超出范围。");
  const { value: _old, ...identity } = part;
  return Object.keys(value).length ? { ...identity, value } : identity;
}

/** Diff only edited subfields; explicit off/inherit changes travel as whole decoration modes. */
export function webReadingPartChangedFields(before: WebReadingRevealPartStyle | undefined, after: WebReadingRevealPartStyle | undefined): readonly WebReadingPartField[] {
  return (Object.keys(WEB_READING_PART_FIELDS) as WebReadingPartField[]).filter(key => {
    if (key === "exit") return (!before?.exit || !after?.exit) && JSON.stringify(before?.exit) !== JSON.stringify(after?.exit);
    if (key === "sequence") return (!before?.sequence || !after?.sequence) && JSON.stringify(before?.sequence) !== JSON.stringify(after?.sequence);
    if (key === "exitSequence") return !!before?.exit && !!after?.exit && (!before.exit.sequence || !after.exit.sequence) && JSON.stringify(before.exit.sequence) !== JSON.stringify(after.exit.sequence);
    if (Object.hasOwn(sequenceFields, key)) { const [phase] = sequenceFields[key as keyof typeof sequenceFields], previous = phase === "entrance" ? before?.sequence : before?.exit?.sequence, next = phase === "entrance" ? after?.sequence : after?.exit?.sequence; if (!previous || !next) return false; }
    if (Object.hasOwn(exitFields, key) && (!before?.exit || !after?.exit)) return false;
    if (key === "stroke" || key === "shadow") return (!before?.[key] || !after?.[key]) && JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key]);
    if (Object.hasOwn(decorationFields, key)) { const [group] = decorationFields[key as keyof typeof decorationFields]; if (!before?.[group] || !after?.[group]) return false; }
    return JSON.stringify(webReadingPartFieldValue(before, key)) !== JSON.stringify(webReadingPartFieldValue(after, key));
  });
}
