import { WEB_LAYOUT_VISUAL_STATES, type WebLayoutComponentAppearance, type WebLayoutComponentStyle } from "@world-studio/project-domain";

export const SKIP_SKIN_PAGE_OBJECT = "@skip";
export const REVIEW_SKIN_PAGE_MAPPING = "@review";

export function takeStyle(target: WebLayoutComponentStyle | undefined, source: WebLayoutComponentStyle | undefined, appearance: boolean, fonts: boolean, excluded: readonly string[] = []) {
  if (!source || !appearance && !fonts) return target;
  const { font, ...style } = source;
  const selected = { ...(appearance ? style : {}), ...(fonts && font !== undefined ? { font } : {}) };
  const incoming = excluded.length ? Object.fromEntries(Object.entries(selected).filter(([key]) => !excluded.includes(key))) : selected;
  return Object.keys(incoming).length ? { ...target, ...incoming } : target;
}

export function takeStateStyles(target: WebLayoutComponentAppearance | undefined, source: WebLayoutComponentAppearance | undefined, appearance: boolean, fonts: boolean, excluded: readonly string[] = []) {
  if (!source || !appearance && !fonts) return target;
  const layers = WEB_LAYOUT_VISUAL_STATES.flatMap(state => {
    const layer = takeStyle(target?.[state], source[state], appearance, fonts, excluded);
    return layer ? [[state, layer] as const] : [];
  });
  return layers.length ? Object.fromEntries(layers) as WebLayoutComponentAppearance : target;
}
