import {
  isWebReadingTextEffect, WEB_READING_DEVICES,
  type CanonicalProject, type JsonObject, type WebReadingDevice, type WebReadingTextEffect, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import type { ReadingBatchOperations } from "./reading-line-batch";
import { readingDeviceBatchEditKey, type ReadingDeviceBatchEdit, type ReadingDeviceTextSelections } from "./reading-line-batch-devices";
import { sameReadingPart } from "./reading-line-performance";
import {
  availableReadingTextParameterFields, isReadingTextParameterGroup, READING_TEXT_PARAMETER_SETTINGS, type ReadingTextParameterSelections,
} from "./reading-text-parameter-reuse";
import type { ReadingTextPreset } from "./reading-text-preset";

export const READING_BATCH_TEXT_PARTS = ["reveal", "textEntrance", "textMotion", "typography", "emphasis"] as const satisfies readonly WebReadingTextEffectPart[];
export type ReadingBatchTextSources = Readonly<Partial<Record<WebReadingTextEffectPart, string>>>;
type TextOperation = "replace" | "clear" | "inherit";
type TextOperations = Readonly<Partial<Record<WebReadingTextEffectPart, TextOperation>>>;
export interface ReadingBatchRecipeLayer {
  readonly sources: ReadingBatchTextSources;
  readonly operations: TextOperations;
  readonly textParameters: ReadingTextParameterSelections;
}
export type ReadingBatchRecipeDevices = Readonly<Partial<Record<WebReadingDevice, ReadingBatchRecipeLayer>>>;
export interface ReadingBatchRecipe extends ReadingBatchRecipeLayer {
  readonly id: string;
  readonly name: string;
  readonly devices?: ReadingBatchRecipeDevices;
}
export type ReadingBatchRecipeScope = "common" | WebReadingDevice;
export const READING_BATCH_RECIPE_SCOPES = ["common", ...WEB_READING_DEVICES] as const;
export const READING_BATCH_RECIPE_SCOPE_LABELS = { common: "共用", desktop: "桌面", mobile: "手机" } as const;
export const EMPTY_READING_BATCH_LAYER: ReadingBatchRecipeLayer = { sources: {}, operations: {}, textParameters: {} };
type ReadingBatchRecipeContent = Omit<ReadingBatchRecipe, "id" | "name">;

export function readingBatchRecipeLayer(recipe: ReadingBatchRecipeContent, scope: ReadingBatchRecipeScope): ReadingBatchRecipeLayer {
  return scope === "common"
    ? { sources: recipe.sources, operations: recipe.operations, textParameters: recipe.textParameters }
    : recipe.devices?.[scope] ?? EMPTY_READING_BATCH_LAYER;
}

export function readingBatchRecipeLayers(recipe: ReadingBatchRecipeContent) {
  return READING_BATCH_RECIPE_SCOPES.map(scope => ({ scope, layer: readingBatchRecipeLayer(recipe, scope) }));
}

export function replaceReadingBatchRecipeLayer(recipe: ReadingBatchRecipe, scope: ReadingBatchRecipeScope, layer: ReadingBatchRecipeLayer): ReadingBatchRecipe {
  if (scope === "common") return { ...recipe, ...layer };
  const { devices, ...common } = recipe;
  const layers = { ...devices };
  if (Object.keys(layer.sources).length) layers[scope] = layer;
  else delete layers[scope];
  return Object.keys(layers).length ? { ...common, devices: layers } : common;
}
export interface ReadingBatchRecipeSetup {
  readonly operations: ReadingBatchOperations;
  readonly textParameters: ReadingTextParameterSelections;
}
export const READING_BATCH_RECIPE_LIMIT = 64;
export const READING_BATCH_RECIPE_NAME_LIMIT = 48;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isPart = (value: string): value is WebReadingTextEffectPart => READING_BATCH_TEXT_PARTS.some(part => part === value);
const isOperation = (value: unknown): value is TextOperation => value === "replace" || value === "clear" || value === "inherit";

export function readingBatchCombinedText(presets: readonly ReadingTextPreset[], sources: ReadingBatchTextSources): {
  choices: readonly { part: WebReadingTextEffectPart; preset: ReadingTextPreset }[];
  text: WebReadingTextEffect | undefined;
} {
  const choices = READING_BATCH_TEXT_PARTS.flatMap(part => {
    const preset = presets.find(row => row.id === sources[part]);
    return preset && Object.hasOwn(preset.value, part) ? [{ part, preset }] : [];
  });
  const text = Object.fromEntries(choices.map(({ part, preset }) => [part, preset.value[part]]));
  return { choices, text: isWebReadingTextEffect(text) ? text : undefined };
}

export const batchTextSourcesForPreset = (preset: ReadingTextPreset): ReadingBatchTextSources => Object.fromEntries(
  READING_BATCH_TEXT_PARTS.filter(part => Object.hasOwn(preset.value, part)).map(part => [part, preset.id]),
);

export function captureReadingBatchRecipe(sources: ReadingBatchTextSources, setup: ReadingBatchRecipeSetup, deviceSetup?: {
  layers: ReadingBatchRecipeDevices;
  edits: readonly ReadingDeviceBatchEdit[];
  fields: ReadingDeviceTextSelections;
}): ReadingBatchRecipeContent {
  const active: [WebReadingTextEffectPart, string][] = [];
  const operations: Partial<Record<WebReadingTextEffectPart, TextOperation>> = {};
  const textParameters: Record<string, readonly string[]> = {};
  for (const part of READING_BATCH_TEXT_PARTS) {
    const source = sources[part];
    if (!source) continue;
    const fields = isReadingTextParameterGroup(part) ? setup.textParameters[part] : undefined;
    const operation = setup.operations[`text:${part}`];
    if (fields !== undefined) {
      if (!fields.length) continue;
      textParameters[part] = [...fields];
    } else {
      if (!isOperation(operation)) continue;
      operations[part] = operation;
    }
    active.push([part, source]);
  }
  const devices = Object.fromEntries(WEB_READING_DEVICES.flatMap(device => {
    const layer = deviceSetup?.layers[device];
    if (!layer || !deviceSetup) return [];
    const sources: Partial<Record<WebReadingTextEffectPart, string>> = {};
    const operations: Partial<Record<WebReadingTextEffectPart, TextOperation>> = {};
    const textParameters: Partial<Record<keyof ReadingTextParameterSelections, readonly string[]>> = {};
    for (const part of READING_BATCH_TEXT_PARTS) {
      const id = layer.sources[part];
      const edit = deviceSetup.edits.find(edit => edit.device === device && edit.part === `text:${part}`);
      if (!id || !edit) continue;
      const fields = deviceSetup.fields[readingDeviceBatchEditKey(edit)];
      if (fields !== undefined) {
        if (!fields.length || !isReadingTextParameterGroup(part)) continue;
        textParameters[part] = [...fields];
      } else operations[part] = "replace";
      sources[part] = id;
    }
    return Object.keys(sources).length ? [[device, { sources, operations, textParameters }]] : [];
  }));
  return { sources: Object.fromEntries(active), operations, textParameters,
    ...(Object.keys(devices).length ? { devices } : {}) };
}

function resolveReadingBatchRecipeLayer(presets: readonly ReadingTextPreset[], recipe: ReadingBatchRecipeLayer) {
  const available = readingBatchCombinedText(presets, recipe.sources);
  const sources: Partial<Record<WebReadingTextEffectPart, string>> = {};
  const operations: Record<string, TextOperation> = {};
  const textParameters: Record<string, readonly string[]> = {};
  const skipped = READING_BATCH_TEXT_PARTS.filter(part => {
    const id = recipe.sources[part];
    if (!id) return false;
    const chosen = available.choices.find(row => row.part === part);
    if (!chosen) return true;
    const fields = isReadingTextParameterGroup(part) ? recipe.textParameters[part] : undefined;
    if (fields && isReadingTextParameterGroup(part)) {
      if (!fields.length || availableReadingTextParameterFields(chosen.preset.value, part, fields).length !== fields.length) return true;
      textParameters[part] = fields;
    }
    const operation = recipe.operations[part];
    if (operation) operations[`text:${part}`] = operation;
    sources[part] = id;
    return false;
  });
  const combined = readingBatchCombinedText(presets, sources);
  return { ...combined, sources, operations, textParameters, skipped };
}

export function resolveReadingBatchRecipe(presets: readonly ReadingTextPreset[], recipe: ReadingBatchRecipeContent) {
  const common = resolveReadingBatchRecipeLayer(presets, recipe);
  const issues = common.skipped.map(part => ({ scope: "common" as ReadingBatchRecipeScope, part }));
  const deviceEdits: ReadingDeviceBatchEdit[] = [];
  const deviceTextParameters: Record<string, readonly string[]> = {};
  for (const device of WEB_READING_DEVICES) {
    const layer = recipe.devices?.[device];
    if (!layer) continue;
    const resolved = resolveReadingBatchRecipeLayer(presets, layer);
    issues.push(...resolved.skipped.map(part => ({ scope: device, part })));
    for (const { part, preset } of resolved.choices) {
      const edit: ReadingDeviceBatchEdit = { device, part: `text:${part}`, value: preset.value[part] };
      deviceEdits.push(edit);
      if (isReadingTextParameterGroup(part) && resolved.textParameters[part]) {
        deviceTextParameters[readingDeviceBatchEditKey(edit)] = resolved.textParameters[part]!;
      }
    }
  }
  return { ...common, issues, deviceEdits, deviceTextParameters, hasEffects: !!common.text || deviceEdits.length > 0 };
}

export function mapReadingBatchRecipeSources(recipe: ReadingBatchRecipe, map: (id: string) => string): ReadingBatchRecipe {
  return readingBatchRecipeLayers(recipe).reduce((next, { scope, layer }) => replaceReadingBatchRecipeLayer(next, scope, {
    ...layer, sources: Object.fromEntries(Object.entries(layer.sources).map(([part, id]) => [part, map(id)])),
  }), recipe);
}

function validLayer(value: unknown, device: boolean): value is ReadingBatchRecipeLayer {
  if (!record(value) || !record(value.sources) || !record(value.operations) || !record(value.textParameters)) return false;
  const { sources, operations, textParameters } = value;
  const parts = Object.keys(sources);
  return parts.every(part => {
    const source = sources[part];
    return isPart(part) && typeof source === "string" && /^readingfx_[a-zA-Z0-9_-]{1,80}$/u.test(source)
      && Object.hasOwn(operations, part) !== Object.hasOwn(textParameters, part);
  }) && Object.entries(operations).every(([part, operation]) => parts.includes(part) && (device ? operation === "replace" : isOperation(operation)))
    && Object.entries(textParameters).every(([group, fields]) => parts.includes(group) && isReadingTextParameterGroup(group)
      && Array.isArray(fields) && fields.length > 0 && new Set(fields).size === fields.length
      && fields.every(field => typeof field === "string" && Object.hasOwn(READING_TEXT_PARAMETER_SETTINGS[group].fields, field)));
}

function isRecipe(value: unknown): value is ReadingBatchRecipe {
  if (!record(value) || typeof value.id !== "string" || !/^rbr_[a-zA-Z0-9_-]{1,64}$/u.test(value.id)
    || typeof value.name !== "string" || !value.name || value.name !== value.name.trim() || value.name.length > READING_BATCH_RECIPE_NAME_LIMIT
    || !validLayer(value, false)) return false;
  const devices = value.devices;
  if (devices === undefined) return Object.keys(value.sources).length > 0;
  return record(devices) && Object.keys(devices).length > 0
    && Object.entries(devices).every(([scope, layer]) => WEB_READING_DEVICES.some(device => scope === device)
      && validLayer(layer, true) && Object.keys(layer.sources).length > 0);
}

export function isReadingBatchRecipeLibrary(value: unknown): value is readonly ReadingBatchRecipe[] {
  return Array.isArray(value) && value.length <= READING_BATCH_RECIPE_LIMIT && value.every(isRecipe)
    && new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name)).size === value.length;
}

export function readReadingBatchRecipes(project: CanonicalProject): readonly ReadingBatchRecipe[] {
  const value = project.ui.preservedFields?.readingBatchTextRecipes;
  if (value === undefined) return [];
  if (!isReadingBatchRecipeLibrary(value)) throw Error("工程中的正文批量方案无法读取。");
  return value;
}

export function writeReadingBatchRecipes(project: CanonicalProject, recipes: readonly ReadingBatchRecipe[]): CanonicalProject {
  if (!isReadingBatchRecipeLibrary(recipes)) throw Error("最多可保存 64 份名称不同的正文批量方案，请检查名称和取用设置。");
  return { ...project, ui: { ...project.ui, preservedFields: {
    ...project.ui.preservedFields, readingBatchTextRecipes: structuredClone(recipes) as unknown as JsonObject[],
  } } };
}

/** The writer can re-project a metadata write into a new object before passing it back to the open dialog. */
export function isReadingBatchRecipeWrite(project: CanonicalProject, expected: CanonicalProject | undefined) {
  return !!expected && (project === expected || sameReadingPart(project, expected));
}
