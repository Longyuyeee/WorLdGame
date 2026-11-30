import type { JsonObject } from './types';
import { defaultWebLayoutContainerSettings, isWebLayoutContainerSettings, type WebLayoutContainerSettings } from './web-layout-containers';

const fields = ['direction', 'gap', 'rowGap', 'align', 'justify', 'columns', 'autoColumns', 'minColumnWidth', 'wrap',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'overflow'] as const;
export type WebLayoutContainerPresetSettings = Pick<WebLayoutContainerSettings, typeof fields[number] | 'overflowAxes'>;

export interface WebLayoutContainerPreset extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly settings: WebLayoutContainerPresetSettings;
}

export const WEB_LAYOUT_CONTAINER_PRESET_LIMIT = 24;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const hasKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export function isWebLayoutContainerPresets(value: unknown): value is readonly WebLayoutContainerPreset[] {
  if (!Array.isArray(value) || value.length > WEB_LAYOUT_CONTAINER_PRESET_LIMIT) return false;
  const ids = new Set<string>(), names = new Set<string>();
  return value.every(row => {
    if (!object(row) || !hasKeys(row, ['id', 'name', 'settings'])
      || typeof row.id !== 'string' || !/^container_preset_[A-Za-z0-9_-]{1,40}$/u.test(row.id) || ids.has(row.id)
      || typeof row.name !== 'string' || !row.name || row.name !== row.name.trim() || row.name.length > 60
      || names.has(row.name.toLocaleLowerCase()) || !object(row.settings)) return false;
    const allowed = Object.hasOwn(row.settings, 'overflowAxes') ? [...fields, 'overflowAxes'] : fields;
    if (!hasKeys(row.settings, allowed) || !isWebLayoutContainerSettings({ ...defaultWebLayoutContainerSettings(), ...row.settings }, () => true)) return false;
    ids.add(row.id);
    names.add(row.name.toLocaleLowerCase());
    return true;
  });
}

/** Store appearance-independent values that make sense on any other container. */
export function webLayoutContainerPresetSettings(settings: WebLayoutContainerSettings): WebLayoutContainerPresetSettings {
  const { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap,
    paddingTop, paddingRight, paddingBottom, paddingLeft, overflow, overflowAxes } = settings;
  return { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap,
    paddingTop, paddingRight, paddingBottom, paddingLeft, overflow, ...(overflowAxes ? { overflowAxes: { ...overflowAxes } } : {}) };
}

export function captureWebLayoutContainerPreset(library: readonly WebLayoutContainerPreset[], name: string, settings: WebLayoutContainerSettings) {
  let index = 1;
  while (library.some(row => row.id === 'container_preset_' + index)) index++;
  const preset: WebLayoutContainerPreset = { id: 'container_preset_' + index, name: name.trim(), settings: webLayoutContainerPresetSettings(settings) };
  if (!isWebLayoutContainerPresets([...library, preset])) throw Error('请填写有效且不重名的预设名称，检查参数。最多保存24项。');
  return preset;
}
