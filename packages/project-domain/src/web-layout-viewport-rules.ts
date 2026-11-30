import type { JsonObject } from "./types";
import type { WebPageLayout } from "./web-player-layout";
import type { WebLayoutContainerSettings } from "./web-layout-containers";
import { defaultWebLayoutSizeLimits, defaultWebLayoutSizingRules, webLayoutSizingRules, type WebLayoutSizeLimits, type WebLayoutSizingRules, type WebLayoutTextFlow } from "./web-layout-sizing";

export const WEB_LAYOUT_VIEWPORT_RULE_LIMIT = 8;
export const WEB_LAYOUT_VIEWPORT_BOUND_MAX = 10000;
export interface WebLayoutViewportSize { readonly width: number; readonly height: number; }
export interface WebLayoutViewportRange extends JsonObject {
  readonly minWidth: number | null;
  readonly maxWidth: number | null;
  readonly minHeight: number | null;
  readonly maxHeight: number | null;
}
export interface WebLayoutViewportRule extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly range: WebLayoutViewportRange;
  readonly patch: JsonObject;
}

type TargetKind = "container" | "text" | "image" | "button" | "meter";
type RuleField = readonly string[] | readonly [number, number];
const widthModes = ["box", "fill", "content"] as const;
const grow = [1, 12] as const;
const padding = [0, 96] as const;
const gap = [0, 120] as const;
const limitKeys = ["minWidth", "maxWidth", "minHeight", "maxHeight"] as const;
export function isWebLayoutViewportLimitField(key: string): key is typeof limitKeys[number] {
  return limitKeys.some(field => field === key);
}
const sizeBounds = [24, 2000] as const;
export function webLayoutViewportFields(kind: TargetKind): Readonly<Record<string, RuleField>> {
  const bounds = {
    minWidth: sizeBounds, minHeight: sizeBounds,
    maxWidth: [kind === "button" || kind === "meter" ? 88 : 24, 2000] as const,
    maxHeight: [kind === "button" ? 44 : kind === "meter" ? 48 : 24, 2000] as const,
  };
  if (kind === "container") return {
    direction: ["column", "row", "grid"], widthMode: widthModes, grow, heightMode: ["fixed", "fit"],
    gap, rowGap: gap, columns: [1, 6], paddingTop: padding, paddingRight: padding,
    paddingBottom: padding, paddingLeft: padding,
    align: ["start", "center", "end", "stretch"], justify: ["start", "center", "end", "between"],
    ...bounds, overflow: ["scroll", "clip", "visible", "scroll-x", "scroll-y"], visibility: ["hide"],
  };
  const text = kind === "text" || kind === "button";
  return {
    widthMode: text ? widthModes : ["box", "fill"], grow, ...bounds, visibility: ["show", "hide"],
    ...(text ? {
      heightMode: ["box", "content"], textWrap: ["wrap", "nowrap"],
      textOverflow: kind === "text" ? ["scroll", "clip", "ellipsis", "expand"] : ["clip", "ellipsis"], maxLines: [1, 20] as const,
    } : {}),
  };
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const hasKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const integer = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const rangeKeys = ["minWidth", "maxWidth", "minHeight", "maxHeight"] as const;

function validRange(value: unknown): value is WebLayoutViewportRange {
  if (!record(value) || !hasKeys(value, rangeKeys)) return false;
  const values = rangeKeys.map(key => value[key]);
  if (!values.some(bound => bound !== null) || values.some(bound => bound !== null && !integer(bound, 1, WEB_LAYOUT_VIEWPORT_BOUND_MAX))) return false;
  const range = value as WebLayoutViewportRange;
  return (range.minWidth === null || range.maxWidth === null || range.minWidth <= range.maxWidth)
    && (range.minHeight === null || range.maxHeight === null || range.minHeight <= range.maxHeight);
}

function limitsWithViewportPatch(base: WebLayoutSizeLimits, patch: Readonly<Record<string, unknown>>): WebLayoutSizeLimits {
  const read = (key: typeof limitKeys[number]) => Object.hasOwn(patch, key) ? patch[key] as number | null : base[key];
  return { minWidth: read("minWidth"), maxWidth: read("maxWidth"), minHeight: read("minHeight"), maxHeight: read("maxHeight") };
}

export function webLayoutViewportLimitConflict(
  rules: readonly WebLayoutViewportRule[],
  bases: readonly [WebLayoutSizeLimits, WebLayoutSizeLimits],
) {
  for (const rule of rules) {
    for (const [index, base] of bases.entries()) {
      const { minWidth, maxWidth, minHeight, maxHeight } = limitsWithViewportPatch(base, rule.patch);
      const axis = minWidth !== null && maxWidth !== null && minWidth > maxWidth ? "width"
        : minHeight !== null && maxHeight !== null && minHeight > maxHeight ? "height" : undefined;
      if (axis) return { rule, device: index === 0 ? "desktop" : "mobile", axis } as const;
    }
  }
  return undefined;
}

const unlimited = defaultWebLayoutSizeLimits();
export function validateWebLayoutViewportRules(value: unknown, validPatch: (patch: Readonly<Record<string, unknown>>) => boolean): value is readonly WebLayoutViewportRule[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > WEB_LAYOUT_VIEWPORT_RULE_LIMIT) return false;
  const ids = new Set<string>();
  return value.every(rule => {
    if (!record(rule) || !hasKeys(rule, ["id", "name", "range", "patch"])
      || typeof rule.id !== "string" || !/^viewport_[A-Za-z0-9_-]{1,32}$/u.test(rule.id) || ids.has(rule.id)
      || typeof rule.name !== "string" || !rule.name.trim() || rule.name.length > 60
      || !validRange(rule.range) || !record(rule.patch)) return false;
    ids.add(rule.id);
    return Object.keys(rule.patch).length > 0 && validPatch(rule.patch);
  });
}

export function isWebLayoutViewportRules(value: unknown, kind: TargetKind, bases: readonly [WebLayoutSizeLimits, WebLayoutSizeLimits] = [unlimited, unlimited]): value is readonly WebLayoutViewportRule[] {
  const fields = webLayoutViewportFields(kind);
  return validateWebLayoutViewportRules(value, patch =>
    Object.entries(patch).every(([key, value]) => {
      if (!Object.hasOwn(fields, key)) return false;
      const field = fields[key]!;
      return typeof field[0] === "number"
        ? value === null && isWebLayoutViewportLimitField(key) || integer(value, field[0], field[1] as number)
        : typeof value === "string" && (field as readonly string[]).includes(value);
    })) && !webLayoutViewportLimitConflict(value, bases);
}

export function matchesWebLayoutViewport(range: WebLayoutViewportRange, size: WebLayoutViewportSize): boolean {
  return size.width > 0 && size.height > 0
    && size.width >= (range.minWidth ?? 0) && size.width <= (range.maxWidth ?? Infinity)
    && size.height >= (range.minHeight ?? 0) && size.height <= (range.maxHeight ?? Infinity);
}

export function matchingWebLayoutViewportRule(rules: readonly WebLayoutViewportRule[] | undefined, size: WebLayoutViewportSize) {
  return rules?.find(rule => matchesWebLayoutViewport(rule.range, size));
}

/** Project the first matching patch onto the current device's effective rules. */
export function resolveWebLayoutViewport(page: WebPageLayout, size: WebLayoutViewportSize, compact: boolean): WebPageLayout {
  const hidden = new Set<string>();
  const containerRules = new Map((page.containers ?? []).map(container =>
    [container.id, matchingWebLayoutViewportRule(container.viewportRules, size)] as const));
  const hideTree = (id: string) => {
    if (hidden.has(id)) return;
    hidden.add(id);
    for (const member of page.containers?.find(row => row.id === id)?.members ?? []) hideTree(member.id);
  };
  for (const container of page.containers ?? []) {
    const base = compact ? container.mobile ?? container.desktop : container.desktop;
    if (container.enabled && base.active && containerRules.get(container.id)?.patch.visibility === "hide") hideTree(container.id);
  }
  let changed = false;
  const components = page.components.map(component => {
    if (hidden.has(component.id)) {
      changed = true;
      return { ...component, hidden: true };
    }
    const rule = matchingWebLayoutViewportRule(component.viewportRules, size);
    if (!rule) return component;
    changed = true;
    const base = component.sizing ?? { desktop: defaultWebLayoutSizingRules(), mobile: null };
    const inherited = webLayoutSizingRules(component, compact);
    const { visibility, textWrap, textOverflow, maxLines, ...sizingPatch } = rule.patch;
    const settings = { ...inherited, ...sizingPatch } as WebLayoutSizingRules;
    if (textWrap !== undefined || textOverflow !== undefined || maxLines !== undefined && inherited.textFlow) {
      const flow = inherited.textFlow;
      Object.assign(settings, { textFlow: {
        wrap: textWrap ?? flow?.wrap ?? "wrap",
        overflow: textOverflow ?? flow?.overflow ?? (component.kind === "text" ? "scroll" : "clip"),
        maxLines: maxLines ?? flow?.maxLines ?? 2,
      } as WebLayoutTextFlow });
    }
    return {
      ...component, sizing: { ...base, [compact ? "mobile" : "desktop"]: settings },
      ...(visibility === "show" ? { hidden: false, visibility: "all" as const } : visibility === "hide" ? { hidden: true } : {}),
    };
  });
  const containers = page.containers?.map(container => {
    if (hidden.has(container.id)) {
      changed = true;
      return { ...container, enabled: false };
    }
    const rule = containerRules.get(container.id);
    if (!rule) return container;
    changed = true;
    const base = compact ? container.mobile ?? container.desktop : container.desktop;
    const { visibility: _visibility, overflow, minWidth, maxWidth, minHeight, maxHeight, ...arrangement } = rule.patch;
    const settings = { ...base, ...arrangement } as WebLayoutContainerSettings;
    if ([minWidth, maxWidth, minHeight, maxHeight].some(value => value !== undefined)) {
      Object.assign(settings, { limits: limitsWithViewportPatch(base.limits ?? unlimited, rule.patch) });
    }
    if (overflow !== undefined) {
      const { overflowAxes: _axes, ...rest } = settings;
      const scrolling = overflow === "scroll-x" || overflow === "scroll-y";
      return { ...container, [compact ? "mobile" : "desktop"]: {
        ...rest, overflow: scrolling ? "scroll" : overflow,
        ...(scrolling ? { overflowAxes: { x: overflow === "scroll-x" ? "scroll" : "clip", y: overflow === "scroll-y" ? "scroll" : "clip" } } : {}),
      } as WebLayoutContainerSettings };
    }
    return { ...container, [compact ? "mobile" : "desktop"]: settings };
  });
  return changed ? { ...page, components, ...(containers ? { containers } : {}) } : page;
}
