import {
  WEB_READING_TOOLBAR_TARGETS, type WebButtonLook, type WebButtonLooks, type WebPlayerSkin,
  type WebReadingToolbarButton, type WebReadingToolbarButtons, type WebReadingToolbarTarget,
} from "@world-studio/project-domain";
import type { SkinPageScope } from "./skin-page-transfer";
import { takeStateStyles } from "./skin-transfer-style";

function takeButton(target: WebReadingToolbarButton | undefined, source: WebReadingToolbarButton | undefined, scopes: readonly SkinPageScope[]) {
  if (!source) return target;
  const style = scopes.includes("appearance");
  const appearance = takeStateStyles(target?.appearance, source.appearance, style, scopes.includes("fonts"));
  const feedback = scopes.includes("motion") && source.feedback ? { ...target?.feedback, ...source.feedback } : target?.feedback;
  const { label: _label, ...incomingContent } = source.content ?? {};
  const content = style && Object.keys(incomingContent).length ? { ...target?.content, ...incomingContent } : target?.content;
  const next = { ...(appearance ? { appearance } : {}), ...(feedback ? { feedback } : {}), ...(content ? { content } : {}) };
  return Object.keys(next).length ? next : target;
}

export function takePanelButtons(target: WebPlayerSkin, source: WebPlayerSkin, surface: "title" | "save", scopes: readonly SkinPageScope[]) {
  const from = source.buttonLooks;
  if (!from) return target;
  const base = target.buttonLooks ?? {};
  let next: WebButtonLooks;
  if (surface === "title") {
    const titleStart = takeButton(base.titleStart, from.titleStart, scopes);
    next = titleStart ? { ...base, titleStart } : base;
  } else {
    const saveAction = takeButton(base.saveAction, from.saveAction, scopes);
    const layers = { ...base.saveScopes };
    for (const [key, row] of Object.entries(from.saveScopes ?? {})) {
      const scope = key as keyof typeof layers;
      const nextLayer: WebButtonLook | undefined = takeButton(layers[scope], row, scopes);
      if (nextLayer) layers[scope] = nextLayer;
    }
    next = { ...base, ...(saveAction ? { saveAction } : {}), ...(Object.keys(layers).length ? { saveScopes: layers } : {}) };
  }
  return Object.keys(next).length ? { ...target, buttonLooks: next } : target;
}

export function takeReadingToolbar(target: WebPlayerSkin, source: WebPlayerSkin, scopes: readonly SkinPageScope[]) {
  if (!source.readingToolbar) return target;
  const base = target.readingToolbar ?? {};
  const buttons: WebReadingToolbarButtons = Object.fromEntries(
    (Object.keys(WEB_READING_TOOLBAR_TARGETS) as WebReadingToolbarTarget[]).flatMap(id => {
      const value = takeButton(base.buttons?.[id], source.readingToolbar?.buttons?.[id], scopes);
      return value ? [[id, value]] : [];
    }),
  );
  const rules = scopes.includes("viewport") && source.readingToolbar.rules ? source.readingToolbar.rules : base.rules;
  const toolbar = { ...base, ...(Object.keys(buttons).length ? { buttons } : {}), ...(rules ? { rules } : {}) };
  return Object.keys(toolbar).length ? { ...target, readingToolbar: toolbar } : target;
}
