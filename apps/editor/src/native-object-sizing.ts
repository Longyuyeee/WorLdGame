import {WEB_NATIVE_LAYOUT_NUMBERS,type WebNativeLayoutNumberField,type WebNativeObjectDescriptor, type WebNativePartLayout, type WebNativeRegionSurface, type WebPlayerScreens} from '@world-studio/project-domain';

export type NativeSizeAxis = 'width' | 'height' | 'both';
export type NativeSpacingAxis = Exclude<WebNativeLayoutNumberField,'width'|'minHeight'|'order'>;
export interface NativeSizeOrigin {width: number; height: number; basis: number;}
const bounded = (value: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, value)));

/** Pointer deltas are unscaled player pixels; only the axes actually edited become overrides. */
export function nativeSizeChange(origin: NativeSizeOrigin, axis: NativeSizeAxis, dx: number, dy: number): WebNativePartLayout {
  return {
    ...(axis !== 'height' ? {width: bounded((origin.width + dx) / origin.basis * 100, 12, 100)} : {}),
    ...(axis !== 'width' ? {minHeight: bounded(origin.height + dy, 0, 800)} : {}),
  };
}
export function nativeSpacingChange(value: number, field: NativeSpacingAxis, delta: number): WebNativePartLayout {
  const range=WEB_NATIVE_LAYOUT_NUMBERS[field];return {[field]: bounded(value + delta, range.min, range.max)};
}

/** Keep spacing, appearance, other devices and other objects intact, including inherited fields. */
export function replaceNativeObjectSize(screens: WebPlayerScreens, surface: WebNativeRegionSurface, object: WebNativeObjectDescriptor, device: 'desktop' | 'mobile', change: Partial<Record<WebNativeLayoutNumberField,number|undefined>>): WebPlayerScreens {
  const key = device === 'mobile' ? 'mobileLayout' : 'layout';
  const objects = {...screens.objects}, page = {...objects[surface]}, row = {...page[object.id]}, layout = {...row[key]};
  for (const field of Object.keys(WEB_NATIVE_LAYOUT_NUMBERS) as WebNativeLayoutNumberField[]) {
    if (!Object.hasOwn(change, field)) continue;
    const value = change[field];
    if (value === undefined) delete layout[field];
    else if (Number.isFinite(value)) layout[field] = bounded(value, WEB_NATIVE_LAYOUT_NUMBERS[field].min, WEB_NATIVE_LAYOUT_NUMBERS[field].max);
  }
  if (Object.keys(layout).length) row[key] = layout; else delete row[key];
  if (row.common || row.mobile || row.layout || row.mobileLayout || row.content || row.mobileContent) page[object.id] = {...row, part: object.part, label: object.label};
  else delete page[object.id];
  if (Object.keys(page).length) objects[surface] = page; else delete objects[surface];
  const {objects: _objects, ...rest} = screens;
  return Object.keys(objects).length ? {...rest, objects} : rest;
}
