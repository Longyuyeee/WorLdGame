import { defaultWebChoiceStateMotion, type WebChoiceEffectState, type WebReadingObject } from "@world-studio/project-domain";

export const CHOICE_STATE_REUSE_FIELDS = { choiceStateEnabled: "各状态效果启用方式", choiceStatePriority: "各状态优先级", choiceStateHover: "悬停独立效果与响应", choiceStateFocus: "焦点独立效果与响应", choiceStateCurrent: "高亮独立效果与响应", choiceStateIdle: "空闲独立效果与响应" } as const;
const slots = { choiceStateHover: "hover", choiceStateFocus: "focus", choiceStateCurrent: "current", choiceStateIdle: "idle" } as const;
export function applyChoiceStateFields(current: WebReadingObject, source: WebReadingObject, fields: ReadonlySet<string>, keep: boolean): WebReadingObject {
  const selected = Object.keys(CHOICE_STATE_REUSE_FIELDS).filter(key => fields.has(key));
  if (!selected.length) return current;
  const next = structuredClone(current), from = source.choiceStateMotion;
  if (!from && (keep || !next.choiceStateMotion)) return next;
  if (!from && selected.length === Object.keys(CHOICE_STATE_REUSE_FIELDS).length) { const { choiceStateMotion: _profile, ...rest } = next; return rest; }
  const profile = next.choiceStateMotion ?? { ...defaultWebChoiceStateMotion(), enabled: false };
  const states = { ...profile.states };
  for (const [field, state] of Object.entries(slots) as [string, WebChoiceEffectState][]) if (fields.has(field)) {
    if (from?.states[state]) states[state] = structuredClone(from.states[state]!);
    else if (!keep) delete states[state];
  }
  return { ...next, choiceStateMotion: { ...profile,
    enabled: fields.has("choiceStateEnabled") ? from?.enabled ?? false : profile.enabled,
    priority: fields.has("choiceStatePriority") ? structuredClone(from?.priority ?? defaultWebChoiceStateMotion().priority) : profile.priority,
    states } };
}
