export interface InvestigationArea {
  width: number;
  height: number;
}

export const MIN_INVESTIGATION_AREA_PERCENT = 4;

export interface InvestigationPoint {
  x: number;
  y: number;
  area?: InvestigationArea;
}

export const investigationLayouts = ['both', 'stage', 'scan', 'dialog', 'list'] as const;
export type InvestigationLayout = (typeof investigationLayouts)[number];

export interface InvestigationPanorama {
  widthPercent: number;
  startPercent: number;
}

export const MIN_INVESTIGATION_PANORAMA_WIDTH = 110;
export const MAX_INVESTIGATION_PANORAMA_WIDTH = 300;
export const investigationPanoramaAspect = (value: InvestigationPanorama) => 16 / 9 * value.widthPercent / 100;

export function readInvestigationPanorama(value: unknown): InvestigationPanorama | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const { widthPercent, startPercent } = value as Record<string, unknown>;
  if (typeof widthPercent !== 'number' || !Number.isInteger(widthPercent) ||
    widthPercent < MIN_INVESTIGATION_PANORAMA_WIDTH || widthPercent > MAX_INVESTIGATION_PANORAMA_WIDTH ||
    typeof startPercent !== 'number' || !Number.isInteger(startPercent) || startPercent < 0 || startPercent > 100) return;
  return { widthPercent, startPercent };
}

export interface InvestigationMenuAppearance {
  layout: 'list' | 'cards';
  title: string;
  closeLabel: string;
  showLocation: boolean;
}

export const DEFAULT_INVESTIGATION_MENU_APPEARANCE: Readonly<InvestigationMenuAppearance> = {
  layout: 'list', title: '', closeLabel: '', showLocation: true,
};

export function readInvestigationMenuAppearance(value: unknown): InvestigationMenuAppearance | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const { layout, title, closeLabel, showLocation } = value as Record<string, unknown>;
  if ((layout !== 'list' && layout !== 'cards') || typeof showLocation !== 'boolean' ||
    typeof title !== 'string' || typeof closeLabel !== 'string' ||
    [title, closeLabel].some(text => text.length > 48 || /[\r\n\u0000]/u.test(text))) return;
  return { layout, title: title.trim(), closeLabel: closeLabel.trim(), showLocation };
}

export const INVESTIGATION_MENU_ITEM_SUBTITLE_LIMIT = 120;

export interface InvestigationMenuItemAppearance {
  subtitle: string;
  accent: string;
  fullWidth: boolean;
}

export function readInvestigationMenuItemAppearance(value: unknown): InvestigationMenuItemAppearance | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const { subtitle, accent, fullWidth } = value as Record<string, unknown>;
  if (typeof subtitle !== 'string' || subtitle.length > INVESTIGATION_MENU_ITEM_SUBTITLE_LIMIT || /[\r\n\u0000]/u.test(subtitle) ||
    typeof accent !== 'string' || (accent !== '' && !/^#[0-9a-f]{6}$/iu.test(accent)) || typeof fullWidth !== 'boolean') return;
  return { subtitle: subtitle.trim(), accent, fullWidth };
}

export function caseLocationPresentationOrigin(sceneId: string | undefined) {
  if (!sceneId || !/^scene_play_[a-z0-9]+_place_[a-z0-9]+$/u.test(sceneId)) return;
  const menu = sceneId.slice('scene_play_'.length) + '_menu';
  return { sceneId, stepId: 'step_' + menu, optionId: 'option_' + menu + '_present' };
}

export function isInvestigationLayout(value: unknown): value is InvestigationLayout {
  return investigationLayouts.some((layout) => layout === value);
}

export function readInvestigationPoint(value: unknown): InvestigationPoint | undefined {
  if (!value || typeof value !== 'object' || !('x' in value) || !('y' in value)) return undefined;
  const { x, y } = value;
  if (typeof x !== 'number' || !(x >= 0 && x <= 100) || typeof y !== 'number' || !(y >= 0 && y <= 100)) return;
  if (!('area' in value) || value.area === undefined) return { x, y };
  const area = value.area;
  if (!area || typeof area !== 'object' || !('width' in area) || !('height' in area)) return;
  const { width, height } = area;
  if (typeof width !== 'number' || !(width >= MIN_INVESTIGATION_AREA_PERCENT && width <= 100) ||
      typeof height !== 'number' || !(height >= MIN_INVESTIGATION_AREA_PERCENT && height <= 100)) return;
  return { x, y, area: { width, height } };
}
