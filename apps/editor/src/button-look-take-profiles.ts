import {
  isWebButtonTakeProfile, WEB_BUTTON_TAKE_PROFILE_LIMIT, WEB_LAYOUT_VISUAL_STATES, WEB_SAVE_BUTTON_DEFAULT_SCOPE,
  type WebButtonLook, type WebButtonTakeProfile, type WebButtonTakeRow, type WebLayoutVisualState, type WebPlayerSkin, type WebSaveButtonScope,
} from "@world-studio/project-domain";
import { BUTTON_FEEDBACK_PHASES, buttonLookStateFields } from "./button-look-authoring";
import { buttonTargetTakeKey, type ButtonTargetTake } from "./button-look-batch";

export function readLegacyButtonTakeProfiles(projectId: string): readonly WebButtonTakeProfile[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`world-studio.button-take-profiles.v1:${projectId}`) ?? "[]");
    return Array.isArray(value) ? value.filter(isWebButtonTakeProfile).slice(0, WEB_BUTTON_TAKE_PROFILE_LIMIT) : [];
  } catch { return []; }
}

export function withButtonTakeProfiles(skin: WebPlayerSkin, profiles: readonly WebButtonTakeProfile[]): WebPlayerSkin {
  const { buttonLooks, ...rest } = skin;
  const { takeProfiles: _previous, ...looks } = buttonLooks ?? {};
  return profiles.length ? { ...rest, buttonLooks: { ...looks, takeProfiles: profiles } }
    : Object.keys(looks).length ? { ...rest, buttonLooks: looks } : rest;
}

export function appendButtonTakeProfiles(existing: readonly WebButtonTakeProfile[], incoming: readonly WebButtonTakeProfile[]): readonly WebButtonTakeProfile[] {
  const names = new Set(existing.map(row => row.name.trim().toLowerCase()));
  return [...existing, ...incoming.map(row => {
    const original = row.name.trim();
    let name = original;
    for (let index = 2; names.has(name.toLowerCase()); index++) {
      const suffix = ` (${index})`;
      name = original.slice(0, 48 - suffix.length) + suffix;
    }
    names.add(name.toLowerCase());
    return { ...row, name };
  })];
}

export function captureButtonTakeRow(row: ButtonTargetTake, label: string): WebButtonTakeRow {
  return {
    key: buttonTargetTakeKey(row), label: label.slice(0, 512),
    states: WEB_LAYOUT_VISUAL_STATES.flatMap(state => {
      const take = row.states[state];
      return take?.fields.size ? [{ state, sourceState: take.sourceState, fields: [...take.fields] }] : [];
    }),
    feedback: [...row.feedback],
  };
}

export function restoreButtonTakeRow(row: ButtonTargetTake, template: WebButtonTakeRow, source: WebButtonLook | undefined, states: readonly WebLayoutVisualState[]): ButtonTargetTake {
  return {
    ...row,
    states: Object.fromEntries(template.states.filter(take => states.includes(take.state)).map(take => {
      const available = buttonLookStateFields(source, take.sourceState);
      return [take.state, { sourceState: take.sourceState, fields: new Set(take.fields.filter(field => available[field] !== undefined)) }];
    })),
    feedback: new Set(row.target === "choiceOption" ? [] : BUTTON_FEEDBACK_PHASES.filter(phase => template.feedback.includes(phase) && !!source?.feedback?.[phase])),
  };
}

export function buttonTakeProfileScope(source: string, scope: WebSaveButtonScope): WebButtonTakeProfile["sourceScope"] {
  const { kind, action } = source === "saveAction" ? scope : WEB_SAVE_BUTTON_DEFAULT_SCOPE;
  return { kind, action };
}
