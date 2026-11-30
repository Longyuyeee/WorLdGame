import {
  defaultWebPlayerScreens, isWebPlayerScreens, readWebPlayerAppearance, WEB_LAYOUT_SURFACE_LABELS, WEB_NATIVE_REGION_SURFACES, webNativeObjectAppearance, webNativeStyleFieldValues,
  type CanonicalProject, type WebLayoutComponentStyle, type WebLayoutVisualState, type WebNativeObjectAppearance,
  type WebNativeObjectDescriptor, type WebNativePartAppearance, type WebNativeRegionSurface, type WebPlayerSkin,
} from "@world-studio/project-domain";
import type { AppearanceFlowSample } from "@world-studio/player-shell";
import { sameReadingPart } from "./reading-line-performance";
import { compatibleNativeStyle, sparseNativeStyle } from "./native-object-styles";
import type { SkinLayerSelection } from "./skin-layer-transfer";
import type { SkinBundle } from "./player-skin-bundle";
import type { AppearanceFlowLocation } from "./player-skin-preview";
import { aliasSkinTransferSource, currentSkinAppearance, finishSkinTransfer, type SkinTransferContext } from "./skin-page-transfer";

export const isSkinNativeSurface = (surface: string | undefined): surface is WebNativeRegionSurface => WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface);
export function isSkinNativeStoryObject(surface: string, id: string) {
  if (surface === "gallery") return id.startsWith("gallery_");
  if (surface === "music") return id.startsWith("music_");
  if (surface === "replay") return id.startsWith("replay_");
  if (surface === "endings") return id.startsWith("ending_");
  return surface === "credits" && /^(?:person|role|name)_\d+$/u.test(id);
}
type NativeObject = Pick<WebNativeObjectDescriptor, "id" | "label" | "part">;
export type SkinNativeTarget = Pick<AppearanceFlowLocation, "saveIntent" | "savePosition"> & {
  readonly type: "native";
  readonly surface: WebNativeRegionSurface;
  readonly objects: readonly NativeObject[];
  readonly sample?: AppearanceFlowSample;
};
type Source = { id: string; label: string; style: WebNativePartAppearance };
const appearanceFields = (style: WebNativePartAppearance | undefined) => Object.entries(webNativeStyleFieldValues(style))
  .filter(([key]) => key.startsWith("common.") || key.startsWith("mobile."));

export function skinNativeSources(skin: WebPlayerSkin, surface: SkinNativeTarget["surface"], target: NativeObject): readonly Source[] {
  const screens = skin.screens;
  if (!screens) return [];
  const compatible = (row: Pick<NativeObject, "part">) => compatibleNativeStyle(row.part, target.part);
  const parts = screens.parts?.[surface];
  return [
    ...Object.entries(screens.objects?.[surface] ?? {}).filter(([, row]) => compatible(row)).map(([id, row]) => ({
      id: `object:${id}`, label: `${row.label} · 页面对象`, style: row,
    })),
    ...Object.entries(parts ?? {}).filter(([part]) => part === target.part).map(([part, style]) => ({ id: `part:${part}`, label: "本页部件共用样式", style })),
    ...(screens.objectStyles ?? []).filter(compatible).map(row => ({ id: `style:${row.id}`, label: `${row.name} · 命名样式`, style: row })),
    ...(screens.objectGroups ?? []).flatMap(group => group.members.filter(compatible).map(row => ({
      id: `group:${group.id}:${row.key}`, label: `${group.name} · ${row.label}`, style: row,
    }))),
  ].filter(row => appearanceFields(row.style).length);
}

export function defaultSkinNativeSelection(skin: WebPlayerSkin, surface: SkinNativeTarget["surface"], target: NativeObject): SkinLayerSelection {
  const sources = skinNativeSources(skin, surface, target);
  const storyObject = isSkinNativeStoryObject(surface, target.id);
  const named = storyObject && target.label.includes(" · ") ? sources.filter(row => row.id.startsWith("object:") && row.label === `${target.label} · 页面对象`) : [];
  const direct = storyObject ? (named.length === 1 ? named[0] : undefined) : sources.find(row => row.id === `object:${target.id}`);
  const source = direct ?? (sources.length === 1 && (!storyObject || !sources[0]?.id.startsWith("object:")) ? sources[0] : undefined);
  return { sourceId: source?.id ?? "", keep: !sources.length, excluded: [], device: "both" };
}

export function skinNativeFields(style: WebNativePartAppearance | undefined) {
  return appearanceFields(style).map(([key, value]) => ({ key, value: typeof value === "string" || typeof value === "number" ? String(value) : "已设置" }));
}

export function skinNativeStyleValue(skin: WebPlayerSkin, surface: SkinNativeTarget["surface"], id: string, key: string) {
  const screens = skin.screens;
  if (!screens) return "";
  const [area, state, field] = key.split(".");
  const value = webNativeObjectAppearance(screens, surface, id, area === "mobile")[state as WebLayoutVisualState]?.[field as keyof WebLayoutComponentStyle];
  return value === undefined ? "" : typeof value === "object" ? "已设置" : String(value);
}

type NativeEdit = { id: string; before: WebNativeObjectAppearance | undefined; after: WebNativeObjectAppearance | undefined };
export type SkinNativeRevision = {
  target: SkinNativeTarget; edits: readonly NativeEdit[]; hadScreens: boolean; wasActive: boolean;
  originalObjects: Readonly<Record<string, WebNativeObjectAppearance>>;
};
const objectAt = (skin: WebPlayerSkin, surface: SkinNativeTarget["surface"], id: string) => skin.screens?.objects?.[surface]?.[id];
const surfaceEnabled = (skin: WebPlayerSkin, surface: SkinNativeTarget["surface"]) => !!skin.screens?.nativeObjectCustomization?.defaultLayoutSurfaces.includes(surface);
export const skinNativeTargetKey = (target: SkinNativeTarget) => JSON.stringify([target.type, target.surface, target.objects.map(row => row.id).sort()]);

export function captureSkinNativeRevision(before: WebPlayerSkin, after: WebPlayerSkin, target: SkinNativeTarget): SkinNativeRevision {
  return { target, hadScreens: !!before.screens, wasActive: surfaceEnabled(before, target.surface),
    originalObjects: before.screens?.objects?.[target.surface] ?? {}, edits: target.objects.flatMap(({ id }) => {
    const prior = objectAt(before, target.surface, id), applied = objectAt(after, target.surface, id);
    return sameReadingPart(prior, applied) ? [] : [{ id, before: prior, after: applied }];
  }) };
}

function withObjects(skin: WebPlayerSkin, surface: SkinNativeTarget["surface"], rows: Record<string, WebNativeObjectAppearance>, active: boolean) {
  const screens = skin.screens ?? defaultWebPlayerScreens();
  const { objects: previous, nativeObjectCustomization: options, ...rest } = screens;
  const objects = { ...previous };
  if (Object.keys(rows).length) objects[surface] = rows;
  else delete objects[surface];
  const current = options?.defaultLayoutSurfaces ?? [];
  const enabled = active === current.includes(surface) ? current : active ? [...current, surface] : current.filter(id => id !== surface);
  const preserveBuiltinPanels = options?.preserveBuiltinPanels ?? (!skin.screens && !skin.images);
  return { ...skin, screens: { ...rest, ...(Object.keys(objects).length ? { objects } : {}),
    ...(enabled.length || preserveBuiltinPanels ? { nativeObjectCustomization: { defaultLayoutSurfaces: enabled, preserveBuiltinPanels } } : {}) } };
}

export function restoreSkinNativeRevision(skin: WebPlayerSkin, revision: SkinNativeRevision): WebPlayerSkin {
  if (!revision.edits.length) return skin;
  const { surface } = revision.target;
  const rows = { ...skin.screens?.objects?.[surface] };
  for (const edit of revision.edits) {
    if (!sameReadingPart(rows[edit.id], edit.after)) throw Error("本次取用涉及的页面对象后来已修改，无法直接回改或撤回。");
    if (edit.before) rows[edit.id] = edit.before;
    else delete rows[edit.id];
  }
  const otherEdits = Object.entries(rows).some(([id, row]) => !sameReadingPart(row, revision.originalObjects[id]));
  const next = withObjects(skin, surface, rows, revision.wasActive || otherEdits && surfaceEnabled(skin, surface));
  const emptyScreens = { ...defaultWebPlayerScreens(), ...(!skin.images ? { nativeObjectCustomization: { defaultLayoutSurfaces: [], preserveBuiltinPanels: true } } : {}) };
  if (!revision.hadScreens && sameReadingPart(next.screens, emptyScreens)) {
    const { screens: _empty, ...original } = next;
    return original;
  }
  return next;
}

export function buildSkinNativeCandidate(bundle: SkinBundle, project: CanonicalProject, target: SkinNativeTarget,
  selections: Readonly<Record<string, SkinLayerSelection>>, revision?: SkinNativeRevision, context?: SkinTransferContext) {
  const current = context?.current ?? currentSkinAppearance(project);
  const baseline = revision ? restoreSkinNativeRevision(current.skin, revision) : current.skin;
  const { source, aliases } = context ?? aliasSkinTransferSource(bundle, project, current);
  const { surface } = target;
  const rows = { ...baseline.screens?.objects?.[surface] };
  for (const object of target.objects) {
    const selection = selections[object.id] ?? defaultSkinNativeSelection(source.skin, surface, object);
    if (selection.keep) continue;
    const origin = skinNativeSources(source.skin, surface, object).find(row => row.id === selection.sourceId);
    if (!origin) throw Error(`为「${object.label}」选一个来源，或保留当前设置。`);
    const fields = appearanceFields(origin.style).filter(([key]) => !selection.excluded.includes(key) && (
      selection.device === "both" || (selection.device === "mobile") === key.startsWith("mobile.")));
    if (!fields.length) continue;
    const original = rows[object.id];
    if (original && original.part !== object.part) throw Error("试玩中的对象类型已变化，请返回重新选择。");
    rows[object.id] = { ...original, label: original?.label ?? object.label, part: object.part,
      ...sparseNativeStyle(Object.fromEntries([...appearanceFields(original), ...fields])) };
  }
  const activate = surfaceEnabled(baseline, surface) || !baseline.layout?.[surface]?.enabled;
  const skin = sameReadingPart(rows, baseline.screens?.objects?.[surface] ?? {}) ? baseline : withObjects(baseline, surface, rows, activate);
  const count = captureSkinNativeRevision(current.skin, skin, target).edits.length;
  if (!count) throw Error("所选设置和当前作品相同。");
  if (skin.screens && !isWebPlayerScreens(skin.screens)) throw Error("所选对象的外观设置超出支持范围。");
  const raw = readWebPlayerAppearance(project);
  const libraryOnly = current.skin.libraryOnly ?? (raw?.skin ? undefined : raw ? "base" : "native");
  return { ...finishSkinTransfer(bundle, { ...current, skin: libraryOnly ? { ...skin, libraryOnly } : skin }, aliases, [WEB_LAYOUT_SURFACE_LABELS[surface]]), count };
}
