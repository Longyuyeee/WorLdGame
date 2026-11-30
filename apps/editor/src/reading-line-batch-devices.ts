import {
  WEB_READING_DEVICE_APPEARANCE_FIELDS, WEB_READING_DEVICE_PARTS, WEB_READING_DEVICES, webReadingLinePerformance,
  isWebReadingObject, isWebReadingMotionTiming,resolveWebReadingDeviceSkin, resolveWebReadingValue,
  WEB_READING_ENSEMBLE_TARGETS,WebReadingTimingConflictError,
  type JsonObject, type WebPlayerSkin, type WebReadingDevice, type WebReadingDeviceAppearanceField,
  type WebReadingDevicePart, type WebReadingDevicePatch, type WebReadingDevices, type WebReadingLineScope, type WebReadingLineValue,
  type WebReadingObject,type WebReadingMotionTiming,type WebReadingEnsembleTarget,
} from "@world-studio/project-domain";
import { sameReadingPart } from "./reading-line-performance";
import {
  availableReadingTextParameterFields,changedReadingTextParameters,hasReadingTextParameters,isReadingRevealAppearanceField,
  isReadingTextParameterGroup,takeReadingTextParameters,
  type ReadingTextParameterGroup,
} from "./reading-text-parameter-reuse";
import {
  changedReadingBatchRuleFields,mergeReadingBatchRuleFields,replaceReadingBatchRuleFields,validReadingBatchRuleFields,
  type ReadingBatchRuleFields,
} from "./reading-batch-rules";

type ReadingObjectPart = Exclude<WebReadingDevicePart, "layout">;
type AppearancePart = Extract<ReadingObjectPart, `${string}:appearance`>;
export type ReadingDeviceBatchEdit =
  | { readonly device: WebReadingDevice; readonly part: ReadingObjectPart; readonly field?: undefined; readonly value: WebReadingDevicePatch[ReadingObjectPart] }
  | { readonly device: WebReadingDevice; readonly part: AppearancePart; readonly field: WebReadingDeviceAppearanceField; readonly value: JsonObject[string] | undefined };
export type ReadingDeviceTextSelections = Readonly<Partial<Record<string, readonly string[]>>>;
export type ReadingDeviceRuleSelections = Readonly<Partial<Record<string,ReadingBatchRuleFields>>>;
interface ReadingDeviceRuleSource {
  readonly device:WebReadingDevice;
  readonly part:`${WebReadingEnsembleTarget}:timing`;
  readonly target:WebReadingEnsembleTarget;
  readonly timing:WebReadingMotionTiming;
}
interface ReadingDeviceRuleTake extends ReadingDeviceRuleSource {
  readonly key:string;
  readonly fields:ReadingBatchRuleFields;
}
interface ReadingDeviceTextSource {
  readonly device: WebReadingDevice;
  readonly part: ReadingObjectPart;
  readonly group: ReadingTextParameterGroup;
  readonly text: WebReadingObject;
}
interface ReadingDeviceTextTake extends ReadingDeviceTextSource {
  readonly key: string;
  readonly fields: readonly string[];
}

const objectParts = (Object.keys(WEB_READING_DEVICE_PARTS) as WebReadingDevicePart[])
  .filter((part): part is ReadingObjectPart => part !== "layout");
const isAppearancePart = (part: ReadingObjectPart): part is AppearancePart => part.endsWith(":appearance");
const isAppearanceObject = (value: WebReadingDevicePatch[ReadingObjectPart]): value is JsonObject =>
  !!value && typeof value === "object" && !Array.isArray(value);

export const readingDeviceBatchEditKey = ({ device, part, field }: ReadingDeviceBatchEdit) =>
  field ? `${device}:${part}:${field}` : `${device}:${part}`;

export function readingDeviceRuleSource(edit:ReadingDeviceBatchEdit):ReadingDeviceRuleSource|undefined {
  if(!isWebReadingMotionTiming(edit.value))return undefined;
  const target=WEB_READING_ENSEMBLE_TARGETS.find(target=>edit.part===`${target}:timing`);
  return target ? {device:edit.device,part:`${target}:timing`,target,timing:edit.value} : undefined;
}

export function readingDeviceRuleSources(edits:readonly ReadingDeviceBatchEdit[]):ReadonlyMap<string,ReadingDeviceRuleSource>{
  return new Map(edits.flatMap(edit=>{
    const source=readingDeviceRuleSource(edit);
    return source ? [[readingDeviceBatchEditKey(edit),source] as const] : [];
  }));
}

export function deviceRuleTakes(
  sources:ReadonlyMap<string,ReadingDeviceRuleSource>, batch:ReadingDeviceRuleSelections, local:ReadingDeviceRuleSelections = {},
  keepItems:readonly string[] = [],
):readonly ReadingDeviceRuleTake[]{
  const result:ReadingDeviceRuleTake[]=[];
  for(const [key,source] of sources){
    const planned=batch[key],override=local[key];
    if(keepItems.includes(key) || !planned && !override)continue;
    result.push({...source,key,fields:{...(planned ?? replaceReadingBatchRuleFields()),...override}});
  }
  return result;
}

export function validDeviceRuleSelections(values:ReadingDeviceRuleSelections,sources:ReadonlyMap<string,ReadingDeviceRuleSource>):boolean {
  return Object.entries(values).every(([key,fields])=>sources.has(key) && !!fields && validReadingBatchRuleFields(fields));
}

export function takeReadingDeviceRuleFields(
  line:WebReadingLineValue,speakerSkin:WebPlayerSkin,takes:readonly ReadingDeviceRuleTake[],
){
  const conflicts:{device:WebReadingDevice;target:WebReadingEnsembleTarget;when:WebReadingTimingConflictError["when"];until:WebReadingTimingConflictError["until"]}[]=[];
  if(!takes.length)return {line,conflicts};
  const effective=resolveWebReadingValue(speakerSkin,line);
  const changes:ReadingDeviceBatchEdit[]=[];
  for(const device of WEB_READING_DEVICES){
    const planned=takes.filter(take=>take.device===device);
    if(!planned.length)continue;
    const objects=resolveWebReadingDeviceSkin(effective,device).readingObjects;
    for(const take of planned){
      const current=objects?.[take.target]?.motionTiming;
      try{
        const timing=mergeReadingBatchRuleFields(current,take.timing,take.fields);
        if(!sameReadingPart(current,timing))changes.push({device,part:take.part,value:timing});
      }catch(error){
        if(!(error instanceof WebReadingTimingConflictError))throw error;
        conflicts.push({device,target:take.target,when:error.when,until:error.until});
      }
    }
  }
  return {line:applyReadingDeviceBatchEdits(line,changes),conflicts};
}

export function readingDeviceTextSource(edit: ReadingDeviceBatchEdit): ReadingDeviceTextSource | undefined {
  if (edit.field || !edit.part.startsWith("text:") || !edit.value) return undefined;
  const group = edit.part.slice(5);
  if (!isReadingTextParameterGroup(group)) return undefined;
  const text = { [group]: edit.value };
  if (!isWebReadingObject(text, "text") || !hasReadingTextParameters(text, group)) return undefined;
  return { device: edit.device, part: edit.part, group, text };
}

export function prepareReadingDeviceTextTakes(
  edits: readonly ReadingDeviceBatchEdit[], selected: ReadingDeviceTextSelections,
): readonly ReadingDeviceTextTake[] {
  const byKey = new Map(edits.map(edit => [readingDeviceBatchEditKey(edit), edit]));
  return Object.entries(selected).map(([key, fields]) => {
    const edit = byKey.get(key);
    const source = edit && readingDeviceTextSource(edit);
    if (!source || !fields || availableReadingTextParameterFields(source.text, source.group, fields).length !== fields.length) {
      throw Error("请选择来源已有的分端正文参数，整批未写入。");
    }
    return { ...source, key, fields };
  });
}

/** Resolve after shared edits so unselected fields inherit their new effective values for this device. */
export function takeReadingDeviceTextParameters(
  line: WebReadingLineValue, speakerSkin: WebPlayerSkin, original: WebPlayerSkin, selections: readonly ReadingDeviceTextTake[],
  keepItems: readonly string[] = [], keepParameters: ReadingDeviceTextSelections = {},
) {
  const skipped = new Set<WebReadingDevice>();
  const skippedAppearance = new Set<WebReadingDevice>();
  if (!selections.length) return { line, skipped, skippedAppearance };
  const effective = resolveWebReadingValue(speakerSkin, line);
  const changes: ReadingDeviceBatchEdit[] = [];
  for (const device of WEB_READING_DEVICES) {
    const choices = selections.filter(item => item.device === device && !keepItems.includes(item.key));
    if (!choices.length) continue;
    const current = resolveWebReadingDeviceSkin(effective, device).readingObjects?.text ?? {};
    for (const choice of choices) {
      const group = choice.group;
      const protectedFields = choice.fields.filter(field => keepParameters[choice.key]?.includes(field));
      const fields = choice.fields.filter(field => !protectedFields.includes(field));
      const supported = availableReadingTextParameterFields(current, group, fields);
      if (supported.length !== fields.length) {
        if (group === "reveal" && fields.some(isReadingRevealAppearanceField)) skippedAppearance.add(device);
        if (!hasReadingTextParameters(current, group) && (group !== "reveal" || fields.some(field=>!isReadingRevealAppearanceField(field)))) skipped.add(device);
      }
      const next = takeReadingTextParameters(current, choice.text, group, supported);
      const prior = protectedFields.length ? resolveWebReadingDeviceSkin(original, device).readingObjects?.text : undefined;
      const candidate = prior ? takeReadingTextParameters(next, prior, group, protectedFields) : next;
      if (!sameReadingPart(candidate[group], current[group])) changes.push({ device, part: choice.part, value: candidate[group] });
    }
  }
  return { line: applyReadingDeviceBatchEdits(line, changes), skipped, skippedAppearance };
}

export function readingDraftDeviceEdits(before: WebPlayerSkin, after: WebPlayerSkin, scope: WebReadingLineScope): ReadingDeviceBatchEdit[] {
  const original = webReadingLinePerformance(before, scope)?.value.devices;
  const draft = webReadingLinePerformance(after, scope)?.value.devices;
  return readingDeviceBatchEdits(draft, original);
}

export function readingDraftDeviceTextParameters(
  before: WebPlayerSkin, after: WebPlayerSkin, edits: readonly ReadingDeviceBatchEdit[],
): ReadingDeviceTextSelections {
  // Compare against the final shared values with the old device layers still in place.
  const baseline = readingDraftDeviceBaseline(before,after);
  const selections: Partial<Record<string,readonly string[]>> = {};
  for (const device of WEB_READING_DEVICES) {
    const sources = edits.filter(edit=>edit.device===device).flatMap(edit=>{
      const source=readingDeviceTextSource(edit);
      return source ? [{key:readingDeviceBatchEditKey(edit),source}] : [];
    });
    if (!sources.length) continue;
    const oldText = resolveWebReadingDeviceSkin(baseline,device).readingObjects?.text ?? {};
    for (const {key,source} of sources) {
      const fields=changedReadingTextParameters(oldText,source.text,source.group);
      if(fields)selections[key]=fields;
    }
  }
  return selections;
}

function readingDraftDeviceBaseline(before:WebPlayerSkin,after:WebPlayerSkin):WebPlayerSkin {
  const {readingDevices:_newDevices,...common}=after;
  return before.readingDevices?{...common,readingDevices:before.readingDevices}:common;
}

export function readingDraftDeviceRuleOperations(
  before:WebPlayerSkin,after:WebPlayerSkin,edits:readonly ReadingDeviceBatchEdit[],
):ReadingDeviceRuleSelections{
  const baseline=readingDraftDeviceBaseline(before,after);
  return Object.fromEntries([...readingDeviceRuleSources(edits)].flatMap(([key,source])=>{
    const prior=resolveWebReadingDeviceSkin(baseline,source.device).readingObjects?.[source.target]?.motionTiming;
    const fields=changedReadingBatchRuleFields(prior,source.timing);
    return fields ? [[key,fields] as const] : [];
  }));
}

export function readingDeviceBatchEdits(draft: WebReadingDevices | undefined, original?: WebReadingDevices): ReadingDeviceBatchEdit[] {
  const edits: ReadingDeviceBatchEdit[] = [];
  for (const device of WEB_READING_DEVICES) {
    for (const part of objectParts) {
      const old = original?.[device]?.[part], next = draft?.[device]?.[part];
      if (sameReadingPart({ value: old }, { value: next })) continue;
      if (isAppearancePart(part) && (isAppearanceObject(next) || next === undefined && isAppearanceObject(old))) {
        const oldFields = isAppearanceObject(old) ? old : {};
        const newFields = isAppearanceObject(next) ? next : {};
        for (const field of WEB_READING_DEVICE_APPEARANCE_FIELDS) {
          if (!sameReadingPart({ value: oldFields[field] }, { value: newFields[field] })) {
            edits.push({ device, part, field, value: newFields[field] });
          }
        }
      } else {
        edits.push({ device, part, value: next });
      }
    }
  }
  return edits;
}

export function applyReadingDeviceBatchEdits(line: WebReadingLineValue, edits: readonly ReadingDeviceBatchEdit[]): WebReadingLineValue {
  if (!edits.length) return line;
  const { devices: oldDevices, ...common } = line;
  const devices = { ...oldDevices };
  for (const { device, part, field, value } of edits) {
    const row = { ...devices[device] };
    if (field !== undefined) {
      const old = row[part];
      let fields: Record<string, JsonObject[string]> = {};
      if (isAppearanceObject(old)) fields = { ...old };
      else if (old === false || old === null) {
        fields = Object.fromEntries(WEB_READING_DEVICE_APPEARANCE_FIELDS.map(key => [key, old]));
      }
      if (value === undefined) delete fields[field];
      else fields[field] = value;
      if (Object.keys(fields).length) row[part] = fields;
      else delete row[part];
    } else if (value === undefined) delete row[part];
    else row[part] = value;
    if (Object.keys(row).length) devices[device] = row;
    else delete devices[device];
  }
  return Object.keys(devices).length ? { ...common, devices } : common;
}
