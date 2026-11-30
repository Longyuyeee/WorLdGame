import {
  applyWebReadingGroup, applyWebReadingGroupFieldEdits, applyWebReadingObjectParts, captureWebReadingGroup, defaultWebLayoutPair, defaultWebPlayerSkin, isWebReadingGroupPresets,
  webReadingGroupFieldPart, webReadingGroupFieldValue, webReadingGroupFieldValues, WEB_READING_GROUP_LOCAL_FIELDS, WEB_READING_PART_LABELS, WEB_READING_TARGETS,
  type WebPlayerSkin, type WebReadingGroupPart, type WebReadingGroupPreset, type WebReadingObjectPreset, type WebReadingObjectTarget, type WebReadingPart,
} from '@world-studio/project-domain';
import { applyReadingLook, readingLooks } from './reading-look-presets';
import { readingEffectFieldLabel } from './reading-effect-selection';

export type ReadingSelectionSource = { group: WebReadingGroupPreset } | { look: typeof readingLooks[number] } | { objectPreset: WebReadingObjectPreset };
export type ReadingSelectionExceptions = Partial<Record<WebReadingObjectTarget, { keep?: boolean; fields?: readonly string[] }>>;
export const READING_SELECTION_TARGETS = ['dialogue', 'name', 'choice'] as const;

type Values = Record<string, unknown>;
interface ReadingSelectionField {
  key: string;
  path: readonly string[];
  label: string;
  before: unknown;
  after: unknown;
}
const labels: Readonly<Record<string, string>> = {
  reading: '基础排版', name: '姓名框', window: '对白边框', frames: '九宫格', placement: '桌面与手机窗体布局',
  position: '位置', lineHeight: '行高', letterSpacing: '字距', choiceLayout: '选项排列', choiceRadius: '按钮圆角',
  nameSize: '字号', windowAssetId: '窗体背景图', backgroundAssetId: '背景图', mode: '显示方式',
  entrance: '入场', emphasis: '强调', exit: '退场', choiceBranchMotions: '分支局部演出',
  choiceOptionMotions: '具体选项动效', choiceOptionButtonStates: '具体按钮各状态动作', choiceButtonStateMotion: '按钮各状态动作',
  'placement.enabled': '启用阅读自由布局', 'placement.inset': '阅读安全间距', 'placement.mobile': '手机阅读布局',
  'placement.desktop.primary': '桌面 · 对白区位置', 'placement.desktop.secondary': '桌面 · 快捷栏位置',
  'placement.mobile.primary': '手机 · 对白区位置', 'placement.mobile.secondary': '手机 · 快捷栏位置',
};

const record = (value: unknown): Values => value && typeof value === 'object' && !Array.isArray(value) ? value as Values : {};

export function readingSelectionFieldLabel(key: string) {
  if (labels[key]) return labels[key];
  const path = key.split('.');
  const displayPath = path[0] === 'object' || path[0] === 'template' ? path.slice(1) : path;
  return displayPath.map(segment => labels[segment] ?? readingEffectFieldLabel([segment])).join(' · ');
}

export function readingSelectionFieldText(value: unknown, key: string, assets: ReadonlyMap<string, string>) {
  if (value === undefined) return '继承／未设置';
  if (typeof value === 'boolean') return value ? '开启' : '关闭';
  if (typeof value === 'string' && value.startsWith('asset:')) return assets.get(value.slice(6)) ?? '未找到字体';
  if (typeof value === 'string' && key.endsWith('AssetId')) return value ? assets.get(value) ?? '未找到图片' : '无图片';
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return `${value.length} 项`;
  if (value && 'width' in value && 'height' in value && 'anchor' in value) return `${value.width} × ${value.height}% · 偏移 ${'x' in value ? value.x : 0}, ${'y' in value ? value.y : 0}`;
  return '已设置';
}

export function readingSelectionFieldValue(values: Values, path: readonly string[]) {
  if (path.length === 3 && path[0] === 'placement' && path[1] === 'mobile'
    && webReadingGroupFieldValue(values, ['placement','mobile']) === null) {
    return webReadingGroupFieldValue(defaultWebLayoutPair('reading', true), path.slice(2));
  }
  return webReadingGroupFieldValue(values, path);
}

// Effects, frame assets and placement remain whole where their parts have to validate together.
export function readingSelectionFieldChanges(before: unknown, after: unknown, recipeFields: readonly string[], path: readonly string[] = [], splitFeedback = false): ReadingSelectionField[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  const branch = path.join('.');
  const expand = !path.length || ['object', 'object.appearance', 'object.typography', 'object.motion', 'reading', 'template', 'template.frames', 'template.name'].includes(branch)
    || (path.length === 3 && path[0] === 'object' && path[1] === 'appearance')
    || splitFeedback && branch === 'object.feedback';
  const explicitEmptyMotion = branch === 'object.motion' && !recipeFields.some(key => key.startsWith('object.motion.'))
    && [before, after].some(value => value !== undefined && !Object.keys(record(value)).length);
  if (expand && !explicitEmptyMotion && !recipeFields.includes(branch)) {
    const previous = record(before), next = record(after);
    return [...new Set([...Object.keys(previous), ...Object.keys(next)])].flatMap(key => readingSelectionFieldChanges(previous[key], next[key], recipeFields, [...path, key], splitFeedback));
  }
  return [{ key: branch, path, label: readingSelectionFieldLabel(branch), before, after }];
}

export function buildReadingSelection(
  skin: WebPlayerSkin, source: ReadingSelectionSource | undefined, targets: readonly WebReadingObjectTarget[],
  parts: readonly WebReadingGroupPart[], exceptions: ReadingSelectionExceptions, merge: boolean,
) {
  let candidate = skin;
  const rows = targets.map(target => {
    const before = webReadingGroupFieldValues(skin, target);
    let proposed = skin;
    if (source && 'group' in source) proposed = applyWebReadingGroup(skin, source.group, [target], parts, merge);
    else if (source && 'objectPreset' in source && source.objectPreset.target === target) {
      const picked = parts.filter((part): part is WebReadingPart => part !== 'options' && Object.hasOwn(WEB_READING_PART_LABELS, part));
      const object = applyWebReadingObjectParts(skin.readingObjects?.[target] ?? {}, source.objectPreset.object, picked, merge);
      proposed = { ...skin, readingObjects: { ...skin.readingObjects, [target]: object } };
    } else if (source && 'look' in source && parts.includes('style')) proposed = { ...skin, readingObjects: {
      ...skin.readingObjects, [target]: applyReadingLook(skin.readingObjects?.[target] ?? {}, target, source.look),
    } };
    const exact = source && 'group' in source && source.group.recipe;
    const after = webReadingGroupFieldValues(proposed, target);
    const fields = exact ? (exact.fields[target] ?? []).flatMap(key => {
      const part = webReadingGroupFieldPart(target, key);
      if (!part || !parts.includes(part)) return [];
      const path = key.split('.'), previous = readingSelectionFieldValue(before, path), next = readingSelectionFieldValue(after, path);
      return JSON.stringify(previous) === JSON.stringify(next) ? [] : [{ key, path, label: readingSelectionFieldLabel(key), before: previous, after: next }];
    }) : readingSelectionFieldChanges(before, after, []).filter(field => parts.includes('options') || field.key !== 'object.choiceOptionStates');
    const exception = exceptions[target];
    const taken = exception?.keep ? [] : fields.filter(field => !exception?.fields?.includes(field.key));
    candidate = applyWebReadingGroupFieldEdits(candidate, target, taken);
    return { target, fields, taken, count: taken.length };
  });
  return { skin: candidate, rows };
}

export function captureReadingSelectionRecipe(review: ReturnType<typeof buildReadingSelection>, id: string, name: string,
  merge: boolean, source: WebReadingGroupPreset | undefined): WebReadingGroupPreset | undefined {
  const snapshot = captureWebReadingGroup(review.skin, id, name), objects = { ...snapshot.objects };
  const parts = new Set<WebReadingGroupPart>();
  const entries = review.rows.flatMap(({ target, taken }) => {
    const fields: string[] = [];
    const object = { ...objects[target] };
    for (const { key } of taken) {
      const part = webReadingGroupFieldPart(target, key);
      if (!part) continue;
      if (part === 'options') {
        const local = WEB_READING_GROUP_LOCAL_FIELDS.find(field => key === `object.${field}`);
        const incoming = local && source?.objects[target]?.[local];
        // A recipe carries explicit option settings, never the destination's other options or a blanket removal.
        if (!local || !incoming?.length) continue;
        Object.assign(object, { [local]: incoming });
      }
      parts.add(part); fields.push(key);
    }
    objects[target] = object;
    return fields.length ? [{ target, fields }] : [];
  });
  if (!entries.length) return undefined;
  return { ...snapshot, objects, scope: { targets: entries.map(row => row.target), parts: [...parts] },
    recipe: { merge, fields: Object.fromEntries(entries.map(row => [row.target, row.fields])) } };
}

type RecipeFieldChoice = { source: 'saved' | 'current' } | { source: 'custom'; value: number | string };
export type ReadingRecipeChoices = Partial<Record<WebReadingObjectTarget, Readonly<Record<string, RecipeFieldChoice>>>>;

export function readingRecipeFields(group: WebReadingGroupPreset, current: WebPlayerSkin) {
  const base = defaultWebPlayerSkin();
  const stored = applyWebReadingGroup(base, group, group.scope!.targets, group.scope!.parts, true);
  return WEB_READING_TARGETS.map(target => {
    const saved = group.recipe?.fields[target] ?? [];
    const currentValues = webReadingGroupFieldValues(current, target), storedValues = webReadingGroupFieldValues(stored, target);
    const authored = readingSelectionFieldChanges(webReadingGroupFieldValues(base, target), currentValues, []).map(field => field.key);
    const fields = [...new Set([...saved, ...authored])].flatMap(key => {
      const part = webReadingGroupFieldPart(target, key);
      if (!part) return [];
      const path = key.split('.');
      return [{ key, path, part, label: readingSelectionFieldLabel(key), saved: saved.includes(key),
        stored: readingSelectionFieldValue(storedValues, path), current: readingSelectionFieldValue(currentValues, path) }];
    });
    return { target, fields };
  });
}

export function buildEditedReadingRecipe(group: WebReadingGroupPreset, rows: ReturnType<typeof readingRecipeFields>, choices: ReadingRecipeChoices, merge: boolean): WebReadingGroupPreset {
  let skin = defaultWebPlayerSkin();
  const parts = new Set<WebReadingGroupPart>();
  const entries = rows.flatMap(({ target, fields }) => {
    const taken = fields.flatMap(field => {
      const choice = choices[target]?.[field.key];
      if (!choice) return [];
      parts.add(field.part);
      const after = choice.source === 'custom' ? choice.value : choice.source === 'saved' ? field.stored : field.current;
      if (typeof after === 'number' && !Number.isFinite(after)) throw Error(`请填写「${field.label}」的有效数值。`);
      return [{ key: field.key, path: field.path, after }];
    });
    if (!taken.length) return [];
    skin = applyWebReadingGroupFieldEdits(skin, target, taken);
    return [{ target, fields: taken.map(field => field.key) }];
  });
  if (!entries.length) throw Error('请至少保留或加入一个配方字段。');
  const next = { ...captureWebReadingGroup(skin, group.id, group.name), scope: { targets: entries.map(row => row.target), parts: [...parts] },
    recipe: { merge, fields: Object.fromEntries(entries.map(row => [row.target, row.fields])) } };
  if (!isWebReadingGroupPresets([next])) throw Error('有字段超出允许范围，请检查当前参数。');
  return next;
}
