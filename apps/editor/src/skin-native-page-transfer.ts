import {
  defaultWebPlayerScreens, isWebNativeObjectId, type WebNativeObjectAppearance, type WebNativePartAppearance,
  type WebNativeRegionSurface, type WebNativeRegions, type WebPlayerScreens, type WebPlayerSkin,
} from "@world-studio/project-domain";
import { REVIEW_SKIN_PAGE_MAPPING, SKIP_SKIN_PAGE_OBJECT, takeStateStyles, takeStyle } from "./skin-transfer-style";
import type { SkinPageScope } from "./skin-page-transfer";

const storyObject = /^(?:gallery_|music_|replay_|ending_|person_\d|role_\d|name_\d)/u;
export const defaultNativeSkinTarget = (id: string): string => storyObject.test(id) ? SKIP_SKIN_PAGE_OBJECT : id;

function takeNativeLayer(target: WebNativePartAppearance | undefined, source: WebNativePartAppearance, scopes: readonly SkinPageScope[]): WebNativePartAppearance {
  const style = scopes.includes("appearance"), fonts = scopes.includes("fonts"), layout = scopes.includes("layout");
  const common = takeStateStyles(target?.common, source.common, style, fonts);
  const mobile = takeStateStyles(target?.mobile, source.mobile, style, fonts);
  return {
    ...target,
    ...(common ? { common } : {}),
    ...(mobile ? { mobile } : {}),
    ...(layout && source.layout ? { layout: { ...target?.layout, ...source.layout } } : {}),
    ...(layout && source.mobileLayout ? { mobileLayout: { ...target?.mobileLayout, ...source.mobileLayout } } : {}),
  };
}

function takeRegions(target: WebNativeRegions | undefined, source: WebNativeRegions | undefined, style: boolean, fonts: boolean) {
  if (!source || !style && !fonts) return target;
  const layer = (original: WebNativeRegions | undefined, incoming: WebNativeRegions) => {
    const primary = takeStyle(original?.primary, incoming.primary, style, fonts);
    const secondary = takeStyle(original?.secondary, incoming.secondary, style, fonts);
    return { ...(primary ? { primary } : {}), ...(secondary ? { secondary } : {}) };
  };
  const mobile = source.mobile ? layer(target?.mobile, source.mobile) : target?.mobile;
  const next = { ...layer(target, source), ...(mobile && Object.keys(mobile).length ? { mobile } : {}) };
  return Object.keys(next).length ? next : target;
}

export function takeNativeScreen(
  current: WebPlayerSkin, source: WebPlayerSkin, surface: WebNativeRegionSurface, scopes: readonly SkinPageScope[],
  mapping: Readonly<Record<string,string>> = {}, panelScopes: readonly SkinPageScope[] = scopes,
): WebPlayerSkin {
  const incoming = source.screens;
  if (!incoming) return current;
  const builtin = defaultWebPlayerScreens(), saved = current.screens ?? builtin;
  const style = scopes.includes("appearance"), fonts = scopes.includes("fonts"), layout = scopes.includes("layout");
  let next = saved;
  if (panelScopes.length && Object.hasOwn(incoming.panels,surface)) {
    const id = surface as keyof WebPlayerScreens["panels"];
    const panel = incoming.panels[id];
    // A page edited on the built-in panel can carry objects without opting into themed panel chrome.
    if (!incoming.nativeObjectCustomization?.preserveBuiltinPanels || JSON.stringify(panel) !== JSON.stringify(builtin.panels[id])) {
      const original = saved.panels[id];
      next = { ...next, panels: { ...saved.panels, [id]: {
        ...original,
        ...(panelScopes.includes("appearance") ? { radius: panel.radius, opacity: panel.opacity, fontSize: panel.fontSize } : {}),
        ...(panelScopes.includes("layout") ? { width: panel.width, padding: panel.padding, placement: panel.placement } : {}),
        ...(panelScopes.includes("motion") ? { motion: panel.motion } : {}),
      } } };
    }
  }
  if (layout && surface === "save") next = { ...next, saveColumns: incoming.saveColumns };
  const regions = takeRegions(saved.regions?.[surface], incoming.regions?.[surface], style, fonts);
  if (regions) next = { ...next, regions: { ...saved.regions, [surface]: regions } };

  const sourceActive = source.layout?.[surface]?.enabled || incoming.nativeObjectCustomization?.defaultLayoutSurfaces.includes(surface);
  if (sourceActive && (style || fonts || layout)) {
    const oldParts = saved.parts?.[surface];
    const parts = { ...oldParts };
    for (const [key, row] of Object.entries(incoming.parts?.[surface] ?? {})) {
      const part = key as keyof typeof parts;
      const result = takeNativeLayer(oldParts?.[part], row, scopes);
      if (Object.keys(result).length) parts[part] = result;
    }
    const oldObjects = saved.objects?.[surface] ?? {};
    const objects: Record<string,WebNativeObjectAppearance> = { ...oldObjects };
    const used = new Set<string>();
    for (const [id, row] of Object.entries(incoming.objects?.[surface] ?? {})) {
      const targetId = mapping[id] ?? defaultNativeSkinTarget(id);
      if (targetId === SKIP_SKIN_PAGE_OBJECT) continue;
      if (targetId === REVIEW_SKIN_PAGE_MAPPING) throw Error(`请确认「${row.label}」在当前作品中对应的部件。`);
      if (!isWebNativeObjectId(targetId) || targetId !== id && !Object.hasOwn(oldObjects,targetId) ||
        oldObjects[targetId] && oldObjects[targetId].part !== row.part) throw Error(`「${row.label}」需要对应同类目标部件或跳过。`);
      if (used.has(targetId)) throw Error("同一个目标原生部件只能对应一次。");
      used.add(targetId);
      const original = oldObjects[targetId];
      const patch = takeNativeLayer(original, row, scopes);
      if (Object.keys(patch).length) objects[targetId] = { ...patch, label: original?.label ?? row.label, part: row.part };
    }
    const objectsChanged = JSON.stringify(objects) !== JSON.stringify(oldObjects);
    if (JSON.stringify(parts) !== JSON.stringify(oldParts ?? {})) next = { ...next, parts: { ...saved.parts, [surface]: parts } };
    if (objectsChanged) {
      const options = saved.nativeObjectCustomization ?? { defaultLayoutSurfaces: [], preserveBuiltinPanels: !current.screens };
      const enabled = current.layout?.[surface]?.enabled || layout && source.layout?.[surface]?.enabled;
      const defaultLayoutSurfaces = enabled || options.defaultLayoutSurfaces.includes(surface)
        ? options.defaultLayoutSurfaces : [...options.defaultLayoutSurfaces, surface];
      next = { ...next, objects: { ...saved.objects, [surface]: objects }, nativeObjectCustomization: { ...options, defaultLayoutSurfaces } };
    }
  }
  if (JSON.stringify(next) === JSON.stringify(saved)) return current;
  if (!current.screens && !next.nativeObjectCustomization) next = {
    ...next, nativeObjectCustomization: { defaultLayoutSurfaces: [], preserveBuiltinPanels: true },
  };
  return { ...current, screens: next };
}
