import { applyWebReadingStyleSelection, type WebReadingStyleSelection } from "./web-reading-style-selection";
import type { JsonObject } from "./types";
import type { WebPlayerSkin } from "./web-player-skin";
import { WEB_READING_OBJECT_LABELS, isWebReadingObjects, isWebReadingBaseStyle, webChoiceOptionScopeKey, webReadingObjectHasNativeMotion, type WebReadingObject, type WebReadingObjects, type WebReadingObjectTarget, type WebReadingBaseStyle } from "./web-player-reading-objects";
import { defaultWebPlayerSkinTemplate, isWebPlayerSkinTemplate, type WebPlayerSkinTemplate } from "./web-player-skin-template";
import { defaultWebPlayerLayout, defaultWebPageLayout, isWebPlayerLayout, type WebPageLayout } from "./web-player-layout";
import { applyWebReadingGroupFieldEdits, webReadingGroupFieldValue, webReadingGroupFieldValues } from './web-reading-group-fields';

export const WEB_READING_PART_LABELS = { style: "外观、图片与字体", motion: "文字效果与动效", content: "提示文字与编号", options: "具体选项的局部外观、编号与演出" } as const;
export type WebReadingPart = keyof typeof WEB_READING_PART_LABELS;
export const WEB_READING_GROUP_PART_LABELS = { ...WEB_READING_PART_LABELS, base: "基础布局与排版", placement: "窗体位置（桌面与手机）" } as const;
export type WebReadingGroupPart = keyof typeof WEB_READING_GROUP_PART_LABELS;
export const WEB_READING_TARGETS = Object.keys(WEB_READING_OBJECT_LABELS) as WebReadingObjectTarget[];
const fields = { style: ["appearance", "typography"], motion: ["choiceButtonStateMotion","motion", "motionTiming", "choiceMotionTiming", "choiceStateMotion", "choiceOptionStates", "entrance", "duration", "distance", "reveal", "stagger", "feedback", "emphasis", "textMotion"], content: ["prompt", "number", "indicator"], options:["choiceBranchMotions","choiceOptionLooks","choiceOptionMotions","choiceOptionButtonStates"] } as const;
type Placement = Pick<WebPageLayout, "enabled" | "inset" | "desktop" | "mobile">;
export interface WebReadingGroupScope extends JsonObject { readonly targets: readonly WebReadingObjectTarget[]; readonly parts: readonly WebReadingGroupPart[]; }
export interface WebReadingGroupRecipe extends JsonObject {
  readonly merge: boolean;
  readonly fields: Readonly<Partial<Record<WebReadingObjectTarget, readonly string[]>>>;
}
export interface WebReadingGroupPreset extends JsonObject {
  readonly id: string; readonly name: string; readonly objects: WebReadingObjects; readonly reading: WebReadingBaseStyle;
  readonly template: { readonly windowFrame: WebPlayerSkinTemplate["frames"]["window"]; readonly nameFrame: WebPlayerSkinTemplate["frames"]["name"]; readonly name: WebPlayerSkinTemplate["name"] };
  readonly placement: Placement;
  readonly scope?: WebReadingGroupScope;
  readonly recipe?: WebReadingGroupRecipe;
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> => record(v) && Object.keys(v).length === keys.length && keys.every(key => Object.hasOwn(v,key));
const styleFields = ['color','background','borderColor','fontSize','fontWeight','align','radius','padding','borderWidth','opacity','font'];
const styleReadingFields: Partial<Record<WebReadingObjectTarget, readonly string[]>> = { dialogue: ['opacity','radius','padding','windowAssetId'], choice: ['choiceRadius'] };
const baseReadingFields: Partial<Record<WebReadingObjectTarget, readonly string[]>> = { dialogue: ['position','width'], text: ['fontSize','lineHeight','letterSpacing'], name: ['nameSize'], choice: ['choiceLayout'] };

export function webReadingGroupFieldPart(target: WebReadingObjectTarget, key: string): WebReadingGroupPart | undefined {
  const path = key.split('.');
  if (path.length > 4 || path.some(segment => !segment)) return undefined;
  const [area, field, section, leaf] = path;
  if (area === 'object') {
    if (field === 'appearance' && leaf && (section === 'normal' || target === 'choice' && ['hover','selected','pressed','disabled'].includes(section ?? '')) &&
      (styleFields.includes(leaf) || target === 'choice' && ['imageAssetId','imageFit','frame'].includes(leaf))) return 'style';
    if (field === 'typography' && !leaf && target !== 'dialogue' && (section === 'stroke' || section === 'shadow')) return 'style';
    if (field === 'motion') return webReadingObjectHasNativeMotion(target) && !leaf && (!section || ['entrance','emphasis','exit'].includes(section)) ? 'motion' : undefined;
    if (field === 'feedback' && target === 'choice' && !leaf && section && ['hover','click','exit'].includes(section)) return 'motion';
    if (section || leaf || !field) return undefined;
    if (field === 'choiceOptionStates') return target === 'choiceNumber' ? 'options' : undefined;
    if ((fields.options as readonly string[]).includes(field)) return ['choicePrompt','choice','choiceNumber'].includes(target) ? 'options' : undefined;
    if ((fields.motion as readonly string[]).includes(field)) return 'motion';
    if ((fields.content as readonly string[]).includes(field)) return 'content';
  }
  if (area === 'reading' && field && !section && !leaf) {
    if (styleReadingFields[target]?.includes(field)) return 'style';
    if (baseReadingFields[target]?.includes(field)) return 'base';
  }
  if (target === 'dialogue' && (['placement','placement.enabled','placement.inset','placement.mobile'].includes(key) ||
    /^placement\.(desktop|mobile)\.(primary|secondary)$/u.test(key))) return 'placement';
  if (target === 'dialogue' && key === 'template.frames.window') return 'style';
  if (target === 'name') {
    if (['template.frames.name','template.name.backgroundAssetId','template.name.padding','template.name.radius'].includes(key)) return 'style';
    if (['template.name.mode','template.name.align'].includes(key)) return 'base';
  }
  return undefined;
}

export function isWebReadingGroupRecipe(value: unknown, scope: WebReadingGroupScope): value is WebReadingGroupRecipe {
  if (!exact(value, ['merge','fields']) || typeof value.merge !== 'boolean' || !record(value.fields)) return false;
  const entries = Object.entries(value.fields);
  return entries.length > 0 && entries.every(([id, paths]) => {
    const target = id as WebReadingObjectTarget;
    if (!scope.targets.includes(target) || !Array.isArray(paths) || !paths.length || paths.length > 128 || new Set(paths).size !== paths.length) return false;
    return paths.every(path => {
      if (typeof path !== 'string') return false;
      const part = webReadingGroupFieldPart(target, path);
      return part !== undefined && scope.parts.includes(part) && !paths.some(other => typeof other === 'string' && other.startsWith(path + '.'));
    });
  });
}
export function isWebReadingGroupScope(value: unknown): value is WebReadingGroupScope {
  const keys = (rows: unknown, allowed: object) => Array.isArray(rows) && rows.length > 0 && new Set(rows).size === rows.length && rows.every(key => typeof key === 'string' && Object.hasOwn(allowed, key));
  return exact(value, ['targets', 'parts']) && keys(value.targets, WEB_READING_OBJECT_LABELS) && keys(value.parts, WEB_READING_GROUP_PART_LABELS);
}
export function isWebReadingGroupPresets(value: unknown): value is readonly WebReadingGroupPreset[] {
  return Array.isArray(value) && value.length <= 8 && new Set(value.map(row=>row?.id)).size === value.length && value.every(row => {
    if (!exact(row,["id","name","objects","reading","template","placement",...(record(row)&&Object.hasOwn(row,'scope')?['scope']:[]),...(record(row)&&Object.hasOwn(row,'recipe')?['recipe']:[])]) || Object.hasOwn(row,'scope') && !isWebReadingGroupScope(row.scope) || typeof row.id !== "string" || !/^readinggroup_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) || typeof row.name !== "string" || !row.name.trim() || row.name.length > 48 || !isWebReadingObjects(row.objects) || Object.keys(row.objects).length !== WEB_READING_TARGETS.length || !isWebReadingBaseStyle(row.reading) || !exact(row.template,["windowFrame","nameFrame","name"]) || !exact(row.placement,["enabled","inset","desktop","mobile"])) return false;
    if (Object.hasOwn(row,'recipe') && (!isWebReadingGroupScope(row.scope) || !isWebReadingGroupRecipe(row.recipe,row.scope)
      || (row.placement.mobile === null && row.recipe.fields.dialogue?.some(key=>key.startsWith('placement.mobile.'))))) return false;
    const template=defaultWebPlayerSkinTemplate();
    return isWebPlayerSkinTemplate({ ...template, frames:{...template.frames, window:row.template.windowFrame, name:row.template.nameFrame}, name:row.template.name }) && isWebPlayerLayout({ ...defaultWebPlayerLayout(), reading:{...row.placement,components:[]} });
  });
}
export const WEB_READING_GROUP_LOCAL_FIELDS = ['choiceBranchMotions','choiceOptionLooks','choiceOptionMotions','choiceOptionButtonStates','choiceOptionStates'] as const;

function applyScopedChoiceRows(next: WebReadingObject, current: WebReadingObject, source: WebReadingObject, take: boolean, merge: boolean) {
  const writable: Record<string, unknown> = next;
  for (const key of WEB_READING_GROUP_LOCAL_FIELDS) {
    const existing = current[key] ?? [], incoming = take ? source[key] ?? [] : [];
    const scope = key === 'choiceBranchMotions' ? (row: { sceneId: string; choiceId: string }) => JSON.stringify([row.sceneId, row.choiceId])
      : (row: { sceneId: string; choiceId: string; optionId?: string }) => webChoiceOptionScopeKey({ sceneId:row.sceneId, choiceId:row.choiceId, optionId:row.optionId! });
    const combined = new Map(existing.map(row => [scope(row), row]));
    for (const row of incoming) {
      const id = scope(row), previous = merge ? combined.get(id) : undefined;
      const copy = structuredClone(row);
      if (previous) {
        const merged = { ...previous, ...copy };
        const values: Record<string, unknown> = merged;
        for (const field of ['states', 'phases', 'typography', 'number'] as const) {
          if (record(previous[field]) && record(copy[field])) values[field] = { ...previous[field], ...copy[field] };
        }
        if (record(previous.appearance) && record(copy.appearance)) {
          const appearance = { ...previous.appearance };
          for (const [state, style] of Object.entries(copy.appearance)) {
            const from = appearance[state];
            appearance[state] = { ...(record(from) ? from : {}), ...(record(style) ? style : {}) };
          }
          values.appearance = appearance;
        }
        combined.set(id, merged);
      } else combined.set(id, copy);
    }
    if (combined.size || Object.hasOwn(current,key)) Object.assign(next,{[key]:[...combined.values()]});
    else delete writable[key];
  }
}
export function captureWebReadingGroup(skin: WebPlayerSkin, id: string, name: string): WebReadingGroupPreset {
  const template=skin.template ?? defaultWebPlayerSkinTemplate(), page=skin.layout?.reading ?? defaultWebPageLayout("reading");
  return structuredClone({ id, name:name.trim(), objects:Object.fromEntries(WEB_READING_TARGETS.map(target=>[target,skin.readingObjects?.[target] ?? {}])), reading:skin.reading, template:{windowFrame:template.frames.window,nameFrame:template.frames.name,name:template.name}, placement:{enabled:page.enabled,inset:page.inset,desktop:page.desktop,mobile:page.mobile} });
}
export function applyWebReadingObjectParts(current: WebReadingObject, source: WebReadingObject, parts: readonly WebReadingPart[], merge=false, styleSelection?: WebReadingStyleSelection): WebReadingObject {
  const next: Record<string, unknown> = parts.includes("style") && styleSelection ? applyWebReadingStyleSelection(current,source,styleSelection,merge) : structuredClone(current);
  for (const part of parts) for (const key of fields[part]) {
    if(part === "style" && styleSelection)continue;
    if (!merge) delete next[key];
    if (!Object.hasOwn(source,key)) continue;
    if (merge && key === "appearance") {
      const appearance: Record<string, unknown> = { ...current.appearance };
      for (const [state, values] of Object.entries(source.appearance ?? {})) appearance[state]={...(record(appearance[state])?appearance[state]:{}),...(record(values)?structuredClone(values):{})};
      next[key]=appearance;
    } else if (merge && key === "typography") next[key]={...current.typography,...structuredClone(source.typography)};
    else next[key]=structuredClone(source[key]);
  }
  return next as WebReadingObject;
}
export function applyWebReadingGroup(skin: WebPlayerSkin, preset: WebReadingGroupPreset, targets: readonly WebReadingObjectTarget[], parts: readonly WebReadingGroupPart[], merge=preset.recipe?.merge ?? false, styleSelection?: WebReadingStyleSelection): WebPlayerSkin {
  if(preset.scope){targets=targets.filter(target=>preset.scope!.targets.includes(target));parts=parts.filter(part=>preset.scope!.parts.includes(part));}
  if (!targets.length || !parts.length) return skin;
  const objects={...skin.readingObjects}, reading={...skin.reading}, template=structuredClone(skin.template ?? defaultWebPlayerSkinTemplate());
  let templateChanged=false;
  for (const target of targets) {
    const objectParts=parts.filter((part): part is WebReadingPart=>Object.hasOwn(WEB_READING_PART_LABELS,part));
    if (objectParts.length) {
      const current=objects[target]??{}, source=preset.objects[target]??{};
      const next=applyWebReadingObjectParts(current,source,objectParts,merge,styleSelection?{...styleSelection,states:styleSelection.states.filter(state=>target === "choice" || state === "normal")}:undefined);
      if(preset.scope)applyScopedChoiceRows(next,current,source,parts.includes('options'),merge);
      if(Object.keys(next).length) objects[target]=next; else delete objects[target];
    }
    const keys: (keyof WebReadingBaseStyle)[] = [];
    if(parts.includes("style") && (!styleSelection || styleSelection.states.includes("normal"))) {
      const images=!styleSelection || styleSelection.parts.includes("images"),shape=!styleSelection || styleSelection.parts.includes("shape");
      if(target === "dialogue" && shape) keys.push("opacity","radius","padding");
      if(target === "dialogue" && images) keys.push("windowAssetId");
      if(target === "choice" && shape) keys.push("choiceRadius");
      if(target === "dialogue" && images) { Object.assign(template.frames,{window:structuredClone(preset.template.windowFrame)}); templateChanged=true; }
      if(target === "name" && images) { Object.assign(template.frames,{name:structuredClone(preset.template.nameFrame)}); Object.assign(template.name,{backgroundAssetId:preset.template.name.backgroundAssetId});templateChanged=true; }
      if(target === "name" && shape) { Object.assign(template.name,{padding:preset.template.name.padding,radius:preset.template.name.radius});templateChanged=true; }
    }
    if(parts.includes("base")) {
      if(target === "dialogue") keys.push("position","width");
      if(target === "text") keys.push("fontSize","lineHeight","letterSpacing");
      if(target === "name") { keys.push("nameSize"); Object.assign(template.name,{mode:preset.template.name.mode,align:preset.template.name.align}); templateChanged=true; }
      if(target === "choice") keys.push("choiceLayout");
    }
    for (const key of keys) Object.assign(reading,{[key]:preset.reading[key]});
  }
  const placement=targets.includes("dialogue") && parts.includes("placement"), layout=skin.layout ?? defaultWebPlayerLayout();
  const result = {...skin,reading,readingObjects:objects,...(templateChanged?{template}:{}),...(placement?{layout:{...layout,reading:{...layout.reading,...structuredClone(preset.placement)}}}:{})};
  if (!preset.recipe) return result;
  return targets.reduce((current, target) => {
    const before = webReadingGroupFieldValues(skin,target), after = webReadingGroupFieldValues(result,target);
    const edits = (preset.recipe!.fields[target] ?? []).flatMap(key => {
      const part = webReadingGroupFieldPart(target,key);
      if (!part || !parts.includes(part)) return [];
      const path = key.split('.'), value = webReadingGroupFieldValue(after,path);
      return JSON.stringify(webReadingGroupFieldValue(before,path)) === JSON.stringify(value) ? [] : [{ path, after: value }];
    });
    return applyWebReadingGroupFieldEdits(current,target,edits);
  }, skin);
}
