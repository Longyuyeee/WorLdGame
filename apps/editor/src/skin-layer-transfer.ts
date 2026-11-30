import {
  defaultWebPlayerLayout, WEB_LAYOUT_MOTION_PHASE_LABELS, WEB_LAYOUT_VISUAL_STATES,
  type CanonicalProject, type WebLayoutComponent, type WebLayoutContainer, type WebLayoutContainerSettings, type WebLayoutMotionPhase,
} from "@world-studio/project-domain";
import { componentLabel } from "./layout-component-authoring";
import { LAYOUT_BATCH_STYLE_KEYS, LAYOUT_BATCH_STYLE_LABELS } from "./layout-batch-plan";
import type { SkinAssetChoice, SkinBundle } from "./player-skin-bundle";
import { aliasSkinTransferSource, currentSkinAppearance, finishSkinTransfer, skinPageStyleFields, skinTransferPages, type SkinTransferContext, type SkinTransferPage } from "./skin-page-transfer";
import { takeStateStyles } from "./skin-transfer-style";

export type SkinLayerTarget = {
  readonly pageId: string;
  readonly layers: readonly { readonly kind: "component" | "container"; readonly id: string }[];
};

export type SkinLayerSelection = {
  readonly sourceId: string;
  readonly keep: boolean;
  readonly excluded: readonly string[];
  readonly device: "both" | "desktop" | "mobile";
};
export type SkinLayer = { kind: "component"; row: WebLayoutComponent } | { kind: "container"; row: WebLayoutContainer };
export type SkinLayerTakeOptions = {
  readonly sourceId: string;
  readonly selections: Readonly<Record<string, SkinLayerSelection>>;
  readonly activeLayer: string;
  readonly choices: Readonly<Record<string, SkinAssetChoice>>;
  readonly includeCredits: boolean;
};
export type SkinLayerTakeRevision = {
  readonly target: SkinLayerTarget;
  readonly edits: readonly { readonly before: SkinLayer; readonly after: SkinLayer }[];
};

export function skinLayerTargetKey(target: SkinLayerTarget) {
  return JSON.stringify([target.pageId, target.layers.map(layer => `${layer.kind}:${layer.id}`).sort()]);
}
const motionPhases = Object.keys(WEB_LAYOUT_MOTION_PHASE_LABELS) as WebLayoutMotionPhase[];
const directions = { column: "纵列", row: "横排", grid: "网格" };
const containerFields = {
  arrange: "排列与间距", inset: "内边距", overflow: "溢出与滚动", decoration: "背景与圆角",
} as const;
type ContainerField = keyof typeof containerFields;

export function skinTransferLayers(page: SkinTransferPage | undefined): readonly SkinLayer[] {
  if (!page?.layout.enabled) return [];
  return [
    ...page.layout.components.map(row => ({ kind: "component" as const, row })),
    ...(page.layout.containers ?? []).map(row => ({ kind: "container" as const, row })),
  ];
}

export const skinLayerName = (layer: SkinLayer) => layer.kind === "component" ? componentLabel(layer.row) : layer.row.name;
export const compatibleSkinLayer = (target: SkinLayer, source: SkinLayer) => target.kind === "container"
  ? source.kind === "container" : source.kind === "component" && source.row.kind === target.row.kind;

export function defaultSkinLayerSelection(target: SkinLayer, sources: readonly SkinLayer[]): SkinLayerSelection {
  const named = sources.filter(source => compatibleSkinLayer(target, source) && skinLayerName(source) === skinLayerName(target));
  return { sourceId: named.length === 1 ? named[0]!.row.id : "", keep: false, excluded: [], device: "both" };
}

export function skinLayerFields(layer: SkinLayer) {
  if (layer.kind === "container") return Object.entries(containerFields).map(([key, label]) => ({ key, label }));
  const fields = skinPageStyleFields(layer.row, ["appearance", "fonts"]);
  return [
    ...fields.map(key => ({ key, label: LAYOUT_BATCH_STYLE_LABELS[key] })),
    ...motionPhases.filter(phase => layer.row.motion?.[phase]).map(key => ({ key, label: WEB_LAYOUT_MOTION_PHASE_LABELS[key] + "动效" })),
  ];
}

function takeComponent(target: WebLayoutComponent, source: WebLayoutComponent, excluded: readonly string[]): WebLayoutComponent {
  const appearance = takeStateStyles(target.appearance, source.appearance, true, true, LAYOUT_BATCH_STYLE_KEYS.filter(key => excluded.includes(key)));
  const sameStyle = appearance && WEB_LAYOUT_VISUAL_STATES.every(state =>
    LAYOUT_BATCH_STYLE_KEYS.every(key => JSON.stringify(appearance[state]?.[key]) === JSON.stringify(target.appearance?.[state]?.[key])));
  const phases = motionPhases.flatMap(phase => source.motion?.[phase] && !excluded.includes(phase) ? [[phase, source.motion[phase]]] : []);
  return { ...target, ...(appearance && !sameStyle ? { appearance } : {}), ...(phases.length ? { motion: { ...target.motion, ...Object.fromEntries(phases) } } : {}) };
}

function takeContainerSettings(target: WebLayoutContainerSettings, source: WebLayoutContainerSettings, fields: readonly ContainerField[]): WebLayoutContainerSettings {
  const { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap,
    paddingTop, paddingRight, paddingBottom, paddingLeft, background, radius } = source;
  const { overflowAxes: _axes, ...targetBase } = target;
  return {
    ...(fields.includes("overflow") ? targetBase : target),
    ...(fields.includes("arrange") ? { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap } : {}),
    ...(fields.includes("inset") ? { paddingTop, paddingRight, paddingBottom, paddingLeft } : {}),
    ...(fields.includes("overflow") ? { overflow: source.overflow, ...(source.overflowAxes ? { overflowAxes: source.overflowAxes } : {}) } : {}),
    ...(fields.includes("decoration") ? { background, radius } : {}),
  };
}

function takeContainer(target: WebLayoutContainer, source: WebLayoutContainer, selection: SkinLayerSelection): WebLayoutContainer {
  const fields = (Object.keys(containerFields) as ContainerField[]).filter(key => !selection.excluded.includes(key));
  const desktop = selection.device === "mobile" ? target.desktop : takeContainerSettings(target.desktop, source.desktop, fields);
  const originalMobile = target.mobile ?? target.desktop;
  const proposedMobile = selection.device === "desktop" ? originalMobile : takeContainerSettings(originalMobile, source.mobile ?? source.desktop, fields);
  // Pin the old inherited settings if a desktop-only take would otherwise change the phone layout.
  const mobile = target.mobile || JSON.stringify(proposedMobile) !== JSON.stringify(desktop) ? proposedMobile : null;
  return { ...target, desktop, mobile };
}

export function takeSkinLayer(target: SkinLayer, source: SkinLayer, selection: SkinLayerSelection): SkinLayer {
  if (target.kind === "component" && source.kind === "component") {
    return { kind: "component", row: takeComponent(target.row, source.row, selection.excluded) };
  }
  if (target.kind === "container" && source.kind === "container") {
    return { kind: "container", row: takeContainer(target.row, source.row, selection) };
  }
  throw Error("请为图层选择同类来源。");
}

export function skinLayerSummary(layer: SkinLayer) {
  if (layer.kind === "component") {
    const style = layer.row.appearance?.normal;
    const status = [
      ...(style?.color ? [style.color] : []), ...(style?.background ? [style.background] : []),
      ...(style?.fontSize !== undefined ? [style.fontSize + " px"] : []), ...(style?.radius !== undefined ? ["圆角 " + style.radius] : []),
      ...motionPhases.filter(phase => layer.row.motion?.[phase]).map(phase => WEB_LAYOUT_MOTION_PHASE_LABELS[phase]),
    ];
    return status.length ? status.join(" · ") : "默认样式";
  }
  const label = (settings: WebLayoutContainerSettings) =>
    `${directions[settings.direction]} · 间距 ${settings.gap} · 内边距 ${settings.paddingTop}/${settings.paddingRight}/${settings.paddingBottom}/${settings.paddingLeft} · 圆角 ${settings.radius}`;
  return layer.row.mobile ? `桌面 ${label(layer.row.desktop)}；手机 ${label(layer.row.mobile)}` : label(layer.row.desktop);
}

type SkinAppearance = ReturnType<typeof currentSkinAppearance>;
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
const transferState = (layer: SkinLayer) => layer.kind === "component"
  ? [layer.row.kind, layer.row.appearance, layer.row.motion] : [layer.row.desktop, layer.row.mobile];

function withSkinLayerRows(current: SkinAppearance, page: SkinTransferPage, changes: ReadonlyMap<string, SkinLayer>): SkinAppearance {
  const nextPage = {
    ...page.layout,
    components: page.layout.components.map(row => {
      const change = changes.get(row.id);
      return change?.kind === "component" ? change.row : row;
    }),
    ...(page.layout.containers ? { containers: page.layout.containers.map(row => {
      const change = changes.get(row.id);
      return change?.kind === "container" ? change.row : row;
    }) } : {}),
  };
  const layout = current.skin.layout ?? defaultWebPlayerLayout();
  const nextLayout = page.custom
    ? { ...layout, pages: layout.pages!.map(row => row.id === page.id ? { ...row, layout: nextPage } : row) }
    : { ...layout, [page.surface]: nextPage };
  return { ...current, skin: { ...current.skin, layout: nextLayout } };
}

export function captureSkinLayerRevision(before: SkinAppearance, after: SkinAppearance, target: SkinLayerTarget): SkinLayerTakeRevision {
  const start = skinTransferLayers(skinTransferPages(before.skin).find(page => page.id === target.pageId));
  const end = skinTransferLayers(skinTransferPages(after.skin).find(page => page.id === target.pageId));
  const edits = target.layers.flatMap(layer => {
    const before = start.find(row => row.kind === layer.kind && row.row.id === layer.id);
    const after = end.find(row => row.kind === layer.kind && row.row.id === layer.id);
    return before && after && !same(transferState(before), transferState(after)) ? [{ before, after }] : [];
  });
  return { target, edits };
}

export function restoreSkinLayerRevision(current: SkinAppearance, revision: SkinLayerTakeRevision): SkinAppearance {
  if (!revision.edits.length) return current;
  const page = skinTransferPages(current.skin).find(row => row.id === revision.target.pageId);
  const rows = skinTransferLayers(page);
  const changes = new Map<string, SkinLayer>();
  for (const { before, after } of revision.edits) {
    const live = rows.find(row => row.kind === after.kind && row.row.id === after.row.id);
    if (!page || !live || !same(transferState(live), transferState(after))) {
      throw Error("本次取用涉及的图层设置后来已修改，无法直接回改或撤回。");
    }
    if (live.kind === "component" && before.kind === "component") {
      const { appearance: _appearance, motion: _motion, ...rest } = live.row;
      changes.set(live.row.id, { kind: "component", row: { ...rest,
        ...(before.row.appearance ? { appearance: before.row.appearance } : {}),
        ...(before.row.motion ? { motion: before.row.motion } : {}),
      } });
    } else if (live.kind === "container" && before.kind === "container") {
      changes.set(live.row.id, { kind: "container", row: { ...live.row, desktop: before.row.desktop, mobile: before.row.mobile } });
    }
  }
  return withSkinLayerRows(current, page!, changes);
}

export function buildSkinLayerCandidate(bundle: SkinBundle, project: CanonicalProject, target: SkinLayerTarget,
  sourceId: string, selections: Readonly<Record<string, SkinLayerSelection>>, revision?: SkinLayerTakeRevision, context?: SkinTransferContext) {
  const current = context?.current ?? currentSkinAppearance(project);
  const baseline = revision ? restoreSkinLayerRevision(current, revision) : current;
  const { source, aliases } = context ?? aliasSkinTransferSource(bundle, project, current);
  const from = skinTransferPages(source.skin).find(page => page.id === sourceId);
  const to = skinTransferPages(baseline.skin).find(page => page.id === target.pageId);
  const live = skinTransferPages(current.skin).find(page => page.id === target.pageId);
  if (!from || !to || !live || (to.custom ? !from.custom : from.id !== to.id || !!from.custom)) throw Error("请选择对应的来源页面。");
  const incoming = skinTransferLayers(from), targets = skinTransferLayers(to), currentRows = skinTransferLayers(live);
  const changes = new Map<string, SkinLayer>();
  for (const layer of target.layers) {
    const original = targets.find(row => row.kind === layer.kind && row.row.id === layer.id);
    const currentRow = currentRows.find(row => row.kind === layer.kind && row.row.id === layer.id);
    if (!original || !currentRow) throw Error("试玩中的目标图层已变化，请返回重新选择。");
    const selection = selections[layer.id];
    let next = original;
    if (!selection?.keep) {
      const origin = incoming.find(row => row.row.id === selection?.sourceId && compatibleSkinLayer(original, row));
      if (!origin || !selection) throw Error(`为「${skinLayerName(original)}」选一个来源，或保留当前设置。`);
      if (skinLayerFields(origin).some(field => !selection.excluded.includes(field.key))) next = takeSkinLayer(original, origin, selection);
    }
    if (!same(transferState(next), transferState(currentRow))) changes.set(layer.id, next);
  }
  if (!changes.size) throw Error("所选设置和当前作品相同。");
  const updated = withSkinLayerRows(current, live, changes);
  const { libraryOnly: _libraryOnly, ...skin } = updated.skin;
  const candidate = finishSkinTransfer(bundle, { ...updated, skin }, aliases, [to.name]);
  return { ...candidate, count: changes.size };
}
