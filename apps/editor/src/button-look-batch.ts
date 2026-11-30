import {
  resolveWebChoiceOptionLook, WEB_LAYOUT_VISUAL_STATES, WEB_READING_TOOLBAR_STATES, webChoiceOptionScopeKey, webSaveButtonScopeKey,
  type WebButtonLook, type WebChoiceOptionScope, type WebCustomPage, type WebLayoutVisualState, type WebPlayerSkin, type WebSaveButtonScope,
} from "@world-studio/project-domain";
import { applyButtonLookFields, buttonLookSource, BUTTON_LOOK_FIELDS, selectButtonLookFields, type ButtonLookTarget } from "./button-look-authoring";
import { replaceChoiceOptionLook } from "./choice-option-looks";
import type { ChoiceEffectBranch } from "./choice-option-effects";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { componentLabel } from "./layout-component-authoring";

export const EMPTY_BUTTON_FIELDS: ReadonlySet<string> = new Set();

export interface ButtonStateTake {
  readonly sourceState: WebLayoutVisualState;
  readonly fields: ReadonlySet<string>;
}

export type ContextButtonTarget =
  | { readonly target: "choiceOption"; readonly scope: WebChoiceOptionScope; readonly label: string; readonly branchLabel: string; readonly optionIndex: number }
  | { readonly target: "customButton"; readonly pageId: string; readonly componentId: string; readonly label: string };

export type BatchButtonTarget = ContextButtonTarget | { readonly target: ButtonLookTarget; readonly scope: WebSaveButtonScope };

export type ButtonTargetTake = BatchButtonTarget & {
  readonly states: Partial<Record<WebLayoutVisualState, ButtonStateTake>>;
  readonly feedback: ReadonlySet<string>;
};
export const choiceButtonTakeKey = (scope: WebChoiceOptionScope): string => "choice:" + webChoiceOptionScopeKey(scope);

export function choiceButtonBatchTargets(branches: readonly ChoiceEffectBranch[]): readonly ContextButtonTarget[] {
  return branches.flatMap(branch => branch.options.map((entry, optionIndex): ContextButtonTarget => ({
    target: "choiceOption", scope: { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId: entry.id }, optionIndex,
    label: `${optionIndex + 1}. ${entry.label}`, branchLabel: `${branch.title} · ${branch.prompt}`,
  })));
}

export function customButtonBatchTargets(page: WebCustomPage): readonly ContextButtonTarget[] {
  return page.layout.components.flatMap((component,index): ContextButtonTarget[] => component.kind === "button"
    ? [{target:"customButton",pageId:page.id,componentId:component.id,label:`${index+1}. ${componentLabel(component)}`}]
    : []);
}

export function buttonTargetTakeKey(row: BatchButtonTarget): string {
  if (row.target === "choiceOption") return choiceButtonTakeKey(row.scope);
  if (row.target === "customButton") return "custom:" + JSON.stringify([row.pageId, row.componentId]);
  return row.target === "saveAction" ? webSaveButtonScopeKey(row.scope) : row.target;
}

export function emptyButtonTargetTake(target: BatchButtonTarget): ButtonTargetTake {
  return { ...target, states: {}, feedback: EMPTY_BUTTON_FIELDS };
}

export function matchingButtonStateTakes(source: WebButtonLook | undefined, states: readonly WebLayoutVisualState[] = WEB_READING_TOOLBAR_STATES): ButtonTargetTake["states"] {
  return Object.fromEntries(states.flatMap(state => {
    const fields = Object.keys(source?.appearance?.[state] ?? {}).filter(field => Object.hasOwn(BUTTON_LOOK_FIELDS, field));
    return fields.length ? [[state, { sourceState: state, fields: new Set(fields) }]] : [];
  }));
}

export function batchButtonSource(skin: WebPlayerSkin, row: BatchButtonTarget): WebButtonLook {
  if (row.target === "choiceOption") {
    const appearance = resolveWebChoiceOptionLook(skin.readingObjects?.choice, row.scope)?.appearance;
    return appearance ? { appearance } : {};
  }
  if (row.target === "customButton") {
    const component = skin.layout?.pages?.find(page => page.id === row.pageId)?.layout.components.find(entry => entry.id === row.componentId);
    if (!component || component.kind !== "button") return {};
    const { appearance, motion } = component;
    const feedback = { ...(motion?.hover ? { hover: motion.hover } : {}), ...(motion?.click ? { click: motion.click } : {}) };
    return { ...(appearance ? { appearance } : {}), ...(feedback.hover || feedback.click ? { feedback } : {}) };
  }
  return buttonLookSource(skin, row.target, row.scope);
}

export function contextButtonStylePreview(row: ContextButtonTarget, state: WebLayoutVisualState, motionPreview?: LayoutMotionPreview) {
  if (row.target === "customButton") return { surface: "menu" as const, customPageId: row.pageId,
    componentState: { componentId: row.componentId, state, ...(motionPreview ? { motionPreview } : {}) } };
  return { surface: "choice" as const, selectedOptionId: row.scope.optionId, readingObject: {
    target: "choice" as const, state, appearanceOnly: true, motionInstance: row.optionIndex,
    choiceScope: { sceneId: row.scope.sceneId, choiceId: row.scope.choiceId },
  } };
}

function mergeChanged<T extends object>(base: T | undefined, patch: Partial<T> | undefined): T | undefined {
  if (!patch || Object.entries(patch).every(([key, value]) => JSON.stringify(value) === JSON.stringify(base?.[key as keyof T]))) return base;
  return { ...base, ...patch } as T;
}

function applyContextButtonTake(skin: WebPlayerSkin, row: ContextButtonTarget, state: WebLayoutVisualState, patch: WebButtonLook): WebPlayerSkin {
  if (row.target === "choiceOption") {
    const object = skin.readingObjects?.choice;
    const key = webChoiceOptionScopeKey(row.scope);
    const local = object?.choiceOptionLooks?.find(entry => webChoiceOptionScopeKey(entry) === key);
    const style = mergeChanged(local?.appearance?.[state], patch.appearance?.[state]);
    if (!style || style === local?.appearance?.[state]) return skin;
    const appearance = { ...local?.appearance, [state]: style };
    const choiceOptionLooks = replaceChoiceOptionLook(object?.choiceOptionLooks, row.scope, { ...row.scope, ...local, appearance });
    return { ...skin, readingObjects: { ...skin.readingObjects, choice: { ...object, choiceOptionLooks } } };
  }
  const layout = skin.layout, pages = layout?.pages;
  const page = pages?.find(entry => entry.id === row.pageId);
  const component = page?.layout.components.find(entry => entry.id === row.componentId);
  if (!layout || !pages || !page || component?.kind !== "button") return skin;
  const style = mergeChanged(component.appearance?.[state], patch.appearance?.[state]);
  const motion = mergeChanged(component.motion, patch.feedback);
  if (style === component.appearance?.[state] && motion === component.motion) return skin;
  const next = { ...component, ...(style ? { appearance: { ...component.appearance, [state]: style } } : {}), ...(motion ? { motion } : {}) };
  const components = page.layout.components.map(entry => entry === component ? next : entry);
  return { ...skin, layout: { ...layout, pages: pages.map(entry => entry === page ? { ...page, layout: { ...page.layout, components } } : entry) } };
}

export function applyButtonLookBatch(skin: WebPlayerSkin, source: WebButtonLook | undefined, selection: readonly ButtonTargetTake[]) {
  let next = skin;
  let changed = 0;
  for (const entry of selection) {
    const { target, states, feedback } = entry;
    const original = next;
    for (const state of WEB_LAYOUT_VISUAL_STATES) {
      const take = states[state];
      if (!take?.fields.size) continue;
      const patch = selectButtonLookFields(source, take.sourceState, state, take.fields);
      if (target === "choiceOption" || target === "customButton") next = applyContextButtonTake(next, entry, state, patch);
      else if (state !== "selected") next = applyButtonLookFields(next, target, state, patch, entry.scope);
    }
    if (target !== "choiceOption" && feedback.size) {
      const patch = selectButtonLookFields(source, "normal", "normal", feedback);
      next = target === "customButton" ? applyContextButtonTake(next, entry, "normal", patch) : applyButtonLookFields(next, target, "normal", patch, entry.scope);
    }
    if (next !== original) changed++;
  }
  return { skin: next, changed };
}
