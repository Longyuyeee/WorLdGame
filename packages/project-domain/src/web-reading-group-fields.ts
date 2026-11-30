import { defaultWebLayoutPair, defaultWebPageLayout, defaultWebPlayerLayout } from './web-player-layout';
import type { WebPlayerSkin } from './web-player-skin';
import { defaultWebPlayerSkinTemplate } from './web-player-skin-template';
import type { WebReadingObject, WebReadingObjectTarget } from './web-player-reading-objects';

type Values = Record<string, unknown>;
export interface WebReadingGroupFieldEdit { readonly path: readonly string[]; readonly after: unknown }
const record = (value: unknown): Values => value && typeof value === 'object' && !Array.isArray(value) ? value as Values : {};

export function webReadingGroupFieldValues(skin: WebPlayerSkin, target: WebReadingObjectTarget): Values {
  const { enabled, inset, desktop, mobile } = skin.layout?.reading ?? defaultWebPageLayout('reading');
  return { object: skin.readingObjects?.[target], reading: skin.reading, template: skin.template ?? defaultWebPlayerSkinTemplate(),
    placement: { enabled, inset, desktop, mobile } };
}

export function webReadingGroupFieldValue(values: Values, path: readonly string[]): unknown {
  let result: unknown = values;
  for (const key of path) {
    const parent = record(result);
    if (!Object.hasOwn(parent, key)) return undefined;
    result = parent[key];
  }
  return result;
}

/** Apply only editor-generated or validated recipe paths, including deliberate removal of a local override. */
export function applyWebReadingGroupFieldEdits(skin: WebPlayerSkin, target: WebReadingObjectTarget, edits: readonly WebReadingGroupFieldEdit[]): WebPlayerSkin {
  if (!edits.length) return skin;
  const values = structuredClone(webReadingGroupFieldValues(skin, target));
  for (const { path, after } of edits) {
    if (path.length === 3 && path[0] === 'placement' && path[1] === 'mobile') {
      const placement = record(values.placement);
      if (placement.mobile === null) placement.mobile = defaultWebLayoutPair('reading', true);
    }
    let parent = values;
    const parents: { parent: Values; key: string }[] = [];
    for (const key of path.slice(0, -1)) {
      parents.push({ parent, key });
      const child = record(parent[key]);
      parent[key] = child;
      parent = child;
    }
    const key = path.at(-1)!;
    if (after !== undefined) parent[key] = structuredClone(after);
    else {
      delete parent[key];
      for (const entry of parents.reverse()) {
        if (Object.keys(record(entry.parent[entry.key])).length) break;
        delete entry.parent[entry.key];
      }
    }
  }
  let next = skin;
  const areas = new Set(edits.map(edit => edit.path[0]));
  if (areas.has('object')) {
    const readingObjects = { ...next.readingObjects };
    if (values.object) readingObjects[target] = values.object as WebReadingObject;
    else delete readingObjects[target];
    next = { ...next, readingObjects };
  }
  if (areas.has('reading')) next = { ...next, reading: values.reading as WebPlayerSkin['reading'] };
  if (areas.has('template')) next = { ...next, template: values.template as NonNullable<WebPlayerSkin['template']> };
  if (areas.has('placement')) {
    const layout = next.layout ?? defaultWebPlayerLayout();
    const placement = values.placement as Pick<typeof layout.reading, 'enabled' | 'inset' | 'desktop' | 'mobile'>;
    next = { ...next, layout: { ...layout, reading: { ...layout.reading, ...placement } } };
  }
  return next;
}
