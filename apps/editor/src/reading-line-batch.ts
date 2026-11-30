import {WEB_READING_ENSEMBLE_TARGETS,WebReadingTimingConflictError,webReadingTimingFields,mergeWebReadingTiming,type WebReadingEnsembleTrack,type WebReadingEnsembleTarget} from "@world-studio/project-domain";
import {applyWebPlayerAppearance,defaultWebPlayerSkin,isWebPlayerSkin,isWebReadingLineScope,isWebReadingLineValue,readWebPlayerAppearance,resolveWebReadingPerformanceSkin,resolveWebReadingSpeakerSkin,resolveWebReadingLineSkin,resolveWebReadingEnsembleMotion,webReadingLineKey,webReadingLinePerformance,WEB_READING_LINE_LIMIT,DEFAULT_WEB_PLAYER_APPEARANCE,type CanonicalProject,type WebPlayerSkin,type WebReadingDevice,type WebReadingLineScope,type WebReadingLineValue} from "@world-studio/project-domain";
import {READING_LINE_PARTS,readingLinePartValue,readingLineStatements,sameReadingPart,writeReadingPart,type ReadingLinePart} from "./reading-line-performance";
import {READING_ENSEMBLE_STARTS} from "./reading-ensemble";
import {
  applyReadingDeviceBatchEdits,deviceRuleTakes,prepareReadingDeviceTextTakes,readingDeviceBatchEditKey,readingDeviceRuleSources,readingDraftDeviceEdits,
  readingDraftDeviceRuleOperations,readingDraftDeviceTextParameters,takeReadingDeviceRuleFields,takeReadingDeviceTextParameters,validDeviceRuleSelections,
  type ReadingDeviceBatchEdit,type ReadingDeviceRuleSelections,type ReadingDeviceTextSelections,
} from "./reading-line-batch-devices";
import {
  changedReadingBatchRuleFields,mergeReadingBatchRuleFields,replaceReadingBatchRuleFields,validReadingBatchRuleFields,type ReadingBatchRuleFields,
} from "./reading-batch-rules";
import {
  availableReadingTextParameterFields,changedReadingTextParameters,hasReadingTextParameters,isReadingRevealAppearanceField,isReadingTextParameterGroup,
  READING_TEXT_PARAMETER_GROUPS,takeReadingTextParameters,
  type ReadingTextParameterGroup, type ReadingTextParameterSelections,
} from "./reading-text-parameter-reuse";
export type ReadingBatchOperation="keep"|"replace"|"clear"|"inherit";
export type ReadingBatchOperations=Readonly<Record<string,ReadingBatchOperation>>;
export type {ReadingBatchRuleFieldOperation} from "./reading-batch-rules";
export type ReadingBatchRuleOperations=Readonly<Partial<Record<WebReadingEnsembleTarget,ReadingBatchRuleFields>>>;
export interface ReadingBatchRuleConflict {
  readonly scope:WebReadingLineScope;
  readonly target:WebReadingEnsembleTarget;
  readonly device?:WebReadingDevice;
  readonly when:WebReadingTimingConflictError["when"];
  readonly until:WebReadingTimingConflictError["until"];
}
export class ReadingBatchRuleConflictsError extends Error {
  constructor(readonly conflicts:readonly ReadingBatchRuleConflict[]){
    super(`有 ${conflicts.length} 处反馈规则冲突。解决冲突后可再次生成预览。`);
  }
}
export interface ReadingBatchLineException {
  readonly preserve: boolean;
  readonly operations: ReadingBatchOperations;
  readonly keepDeviceEdits?: readonly string[];
  readonly keepTextParameters?: ReadingTextParameterSelections;
  readonly keepDeviceTextParameters?: ReadingDeviceTextSelections;
  readonly ruleOperations?: ReadingBatchRuleOperations;
  readonly deviceRuleOperations?: ReadingDeviceRuleSelections;
}
interface ReadingBatchPartOptions {
  readonly deviceEdits?: readonly ReadingDeviceBatchEdit[];
  readonly textParameters?: ReadingTextParameterSelections;
  readonly deviceTextParameters?: ReadingDeviceTextSelections;
  readonly deviceRuleOperations?: ReadingDeviceRuleSelections;
}
export interface ReadingLineValueUpdate {readonly scope:WebReadingLineScope;readonly value:WebReadingLineValue|undefined;}
export interface ReadingLineCopy {readonly from:WebReadingLineScope;readonly to:WebReadingLineScope;}
export const READING_BATCH_LIMIT=256;
export function readingEditingSkin(project:CanonicalProject):WebPlayerSkin {const appearance=readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;return appearance.skin ?? {...defaultWebPlayerSkin(appearance.theme,appearance.accent),libraryOnly:readWebPlayerAppearance(project)?"base":"native"};}
export function readingBatchPart(source:WebReadingLineValue,part:ReadingLinePart):{present:boolean;value:unknown}{
 if(part.field==="appearance")return {present:Object.hasOwn(source.looks??{},part.target),value:source.looks?.[part.target as keyof NonNullable<typeof source.looks>]};if(part.target==="text")return {present:Object.hasOwn(source.text ?? {},part.field),value:source.text?.[part.field as keyof NonNullable<WebReadingLineValue["text"]>]};
 const track=source.tracks?.find(row=>row.target===part.target);return part.field!=="timing"?{present:Object.hasOwn(track?.phases ?? {},part.field==="effect"?"emphasis":part.field),value:track?.phases[part.field==="effect"?"emphasis":part.field as "entrance"|"exit"]}:{present:Object.hasOwn(track ?? {},"timing"),value:track?.timing};
}
/** Distinguish a newly inherited field from an explicit clear in the draft. */
export function readingDraftBatchOperations(before: WebPlayerSkin, after: WebPlayerSkin, scope: WebReadingLineScope): ReadingBatchOperations {
 const original = webReadingLinePerformance(before, scope)?.value ?? {};
 const draft = webReadingLinePerformance(after, scope)?.value ?? {};
 return Object.fromEntries(READING_LINE_PARTS.flatMap(part => {
  const old = readingBatchPart(original, part), next = readingBatchPart(draft, part);
  if (sameReadingPart(old, next)) return [];
  const operation: ReadingBatchOperation = !next.present ? "inherit" : next.value === null ? "clear" : "replace";
  return [[part.id, operation] as const];
 }));
}

export function readingDraftBatchSelection(before:WebPlayerSkin,after:WebPlayerSkin,scope:WebReadingLineScope,speakerId:string|null){
 const operations=readingDraftBatchOperations(before,after,scope);
 const beforeEffective=resolveWebReadingPerformanceSkin(before,scope,speakerId);
 const afterEffective=resolveWebReadingPerformanceSkin(after,scope,speakerId);
 const beforeText=beforeEffective.readingObjects?.text ?? {},afterText=afterEffective.readingObjects?.text ?? {};
 const textParameters:ReadingTextParameterSelections=Object.fromEntries(READING_TEXT_PARAMETER_GROUPS.flatMap(group=>{
   if(operations[`text:${group}`]!=="replace")return [];
   const fields=changedReadingTextParameters(beforeText,afterText,group);
   return fields ? [[group,fields] as const] : [];
 }));
 const ruleOperations:ReadingBatchRuleOperations=Object.fromEntries(WEB_READING_ENSEMBLE_TARGETS.flatMap(target=>{
   if(operations[`${target}:timing`]!=="replace")return [];
   const old=beforeEffective.readingObjects?.[target]?.motionTiming,next=afterEffective.readingObjects?.[target]?.motionTiming;
   const fields=changedReadingBatchRuleFields(old,next);
   return fields ? [[target,fields] as const] : [];
 }));
 const deviceEdits=readingDraftDeviceEdits(before,after,scope);
 return {
   operations,textParameters,ruleOperations,deviceEdits,
   deviceTextParameters:readingDraftDeviceTextParameters(beforeEffective,afterEffective,deviceEdits),
   deviceRuleOperations:readingDraftDeviceRuleOperations(beforeEffective,afterEffective,deviceEdits),
 };
}
/** Validate once after the whole edit so removals can free capacity for additions. */
export function replaceReadingLineValues(skin:WebPlayerSkin,updates:readonly ReadingLineValueUpdate[]):WebPlayerSkin {
 if(new Set(updates.map(row=>webReadingLineKey(row.scope))).size!==updates.length || updates.some(row=>!isWebReadingLineScope(row.scope) || row.value!==undefined && !isWebReadingLineValue(row.value)))throw Error("台词演出对应或参数无效，整批未写入。");
 const changed=new Map(updates.map(row=>[webReadingLineKey(row.scope),row])),rows=(skin.readingLinePerformances ?? []).flatMap(row=>{const key=webReadingLineKey(row),update=changed.get(key);if(!update)return [row];changed.delete(key);return update.value?[{...update.scope,value:structuredClone(update.value)}]:[];});for(const update of changed.values())if(update.value)rows.push({...update.scope,value:structuredClone(update.value)});
 if(rows.length>WEB_READING_LINE_LIMIT)throw Error(`本句演出最多${WEB_READING_LINE_LIMIT}条，整批未写入。可先恢复部分台词的继承。`);
 const next={...skin} as Record<string,unknown>;if(rows.length)next.readingLinePerformances=rows;else delete next.readingLinePerformances;if(!isWebPlayerSkin(next))throw Error("台词演出参数无效，整批未写入。");return sameReadingPart(next,skin)?skin:next;
}
export function readingBatchSource(project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope,sourceId:string):WebReadingLineValue {
 const row=readingLineStatements(project).find(row=>webReadingLineKey(row.scope)===webReadingLineKey(scope));if(!row)throw Error("来源台词已不存在，请重新打开。");
 if(sourceId==="current" || sourceId==="defaults"){
  const effective=sourceId==="current"?resolveWebReadingPerformanceSkin(skin,scope,row.speakerId):resolveWebReadingSpeakerSkin(skin,row.speakerId);
  const common=READING_LINE_PARTS.reduce((value,part)=>writeReadingPart(value,part,readingLinePartValue(effective,part)),{} as WebReadingLineValue);
  return effective.readingDevices?{...common,devices:effective.readingDevices}:common;
 }
 const textPreset=skin.readingEffectPresets?.find(row=>row.id===sourceId && row.kind==="text");
 if(textPreset?.kind==="text")return {text:structuredClone(textPreset.value)};
 const preset=[...READING_ENSEMBLE_STARTS,...(skin.readingEnsemblePresets ?? [])].find(row=>row.id===sourceId);if(!preset)throw Error("来源搭配或正文预设已不存在，请重新选择。");
 const tracks=structuredClone(preset.tracks);return {...(preset.text?{text:structuredClone(preset.text)}:{}),...(preset.looks?{looks:structuredClone(preset.looks)}:{}),...(tracks.length?{tracks}:{}),...(preset.devices?{devices:preset.devices}:{})};
}
function validReadingBatchOperations(operations: ReadingBatchOperations): boolean {
  return Object.entries(operations).every(([key, value]) =>
    READING_LINE_PARTS.some(part => part.id === key) && ["keep", "replace", "clear", "inherit"].includes(value));
}
function validReadingBatchRuleOperations(operations: ReadingBatchRuleOperations): boolean {
  return Object.entries(operations).every(([target,fields])=>WEB_READING_ENSEMBLE_TARGETS.includes(target as WebReadingEnsembleTarget) &&
    !!fields && validReadingBatchRuleFields(fields));
}

export function readingBatchRuleFieldPlan(
  track:WebReadingEnsembleTrack|undefined,operation:ReadingBatchOperation|undefined,fields:ReadingBatchRuleFields|undefined,
):ReadingBatchRuleFields|undefined{
  if(fields)return fields;
  if(operation==="replace" && track?.timing)return replaceReadingBatchRuleFields(webReadingTimingFields(track));
  return undefined;
}

export function applyReadingLineBatch(project:CanonicalProject,skin:WebPlayerSkin,source:WebReadingLineValue,scopes:readonly WebReadingLineScope[],operations:ReadingBatchOperations,ruleOperations:ReadingBatchRuleOperations={},exceptions:ReadonlyMap<string,ReadingBatchLineException>=new Map(),{deviceEdits=[],textParameters={},deviceTextParameters={},deviceRuleOperations={}}:ReadingBatchPartOptions={}){
 const selectedKeys = new Set(scopes.map(webReadingLineKey));
 if(!scopes.length || scopes.length>READING_BATCH_LIMIT || selectedKeys.size!==scopes.length)throw Error(`请选择1–${READING_BATCH_LIMIT}段不重复的文字。`);
 if(!validReadingBatchOperations(operations))throw Error("套用类别或操作无效，整批未写入。");
 for(const [group,fields] of Object.entries(textParameters)){
   if(!isReadingTextParameterGroup(group) || !hasReadingTextParameters(source.text,group) ||
      availableReadingTextParameterFields(source.text,group,fields).length!==fields.length){
     throw Error("请选择来源已有的正文效果参数，整批未写入。");
   }
 }
 const deviceTextTakes=prepareReadingDeviceTextTakes(deviceEdits,deviceTextParameters);
 const deviceRuleInputs=readingDeviceRuleSources(deviceEdits);
 const wholeDeviceEdits=deviceEdits.filter(edit=>!Object.hasOwn(deviceTextParameters,readingDeviceBatchEditKey(edit)));
 if(!validReadingBatchRuleOperations(ruleOperations) || !validDeviceRuleSelections(deviceRuleOperations,deviceRuleInputs))throw Error("细分反馈规则操作无效，整批未写入。");
 for (const [key, exception] of exceptions) {
   if (!selectedKeys.has(key) || typeof exception.preserve !== "boolean" || !validReadingBatchOperations(exception.operations) ||
       exception.ruleOperations && !validReadingBatchRuleOperations(exception.ruleOperations) ||
       Object.values(exception.deviceRuleOperations ?? {}).some(fields=>!fields || !validReadingBatchRuleFields(fields))) {
     throw Error("单句例外对应的台词、类别或操作无效，整批未写入。");
   }
 }
 const speakers = new Map<string, string | null>();
 const counts = new Map<string, number>();
 for (const row of readingLineStatements(project)) {
   const key = webReadingLineKey(row.scope);
   counts.set(key, (counts.get(key) ?? 0) + 1);
   speakers.set(key, row.speakerId);
 }
 const changedScopes: WebReadingLineScope[] = [];
 const ruleConflicts:ReadingBatchRuleConflict[]=[];
 const ruleSources=new Map(source.tracks?.map(track=>[track.target,track]));
 const skippedTextParameterScopes: Record<ReadingTextParameterGroup,WebReadingLineScope[]> = {textEntrance:[],reveal:[],textMotion:[]};
 const skippedDeviceTextParameterScopes: Record<WebReadingDevice,WebReadingLineScope[]> = {desktop:[],mobile:[]};
 const skippedAppearanceScopes: Record<"common"|WebReadingDevice,WebReadingLineScope[]> = {common:[],desktop:[],mobile:[]};
 const updates = scopes.map(scope => {
   const key = webReadingLineKey(scope);
   if (!isWebReadingLineScope(scope) || counts.get(key) !== 1) throw Error("目标台词已不存在或身份重复，整批未写入。");
   const before = webReadingLinePerformance(skin, scope)?.value;
   const exception = exceptions.get(key);
   if (exception?.preserve) return { scope, value: before };
   const speakerSkin = resolveWebReadingSpeakerSkin(skin, speakers.get(key) ?? null);
   const effective = resolveWebReadingLineSkin(speakerSkin, scope);
   let value = before ?? {};
   for (const part of READING_LINE_PARTS) {
     const individual = exception?.operations[part.id];
     if (individual === undefined && isReadingTextParameterGroup(part.field)) {
       const group=part.field;
       const picked=textParameters[group];
       if(picked){
         const fields=picked.filter(field=>!exception?.keepTextParameters?.[group]?.includes(field));
         if(!fields.length)continue;
         const current=effective.readingObjects?.text ?? {};
         const supported = availableReadingTextParameterFields(current,group,fields);
         if(supported.length!==fields.length){
           if(group === "reveal" && fields.some(isReadingRevealAppearanceField))skippedAppearanceScopes.common.push(scope);
           if(!hasReadingTextParameters(current,group) && (group !== "reveal" || fields.some(field=>!isReadingRevealAppearanceField(field))))skippedTextParameterScopes[group].push(scope);
         }
         const next=takeReadingTextParameters(current,source.text ?? {},group,supported);
         if(next!==current)value=writeReadingPart(value,part,next[group]);
         continue;
       }
     }
     const operation = individual ?? operations[part.id] ?? "keep";
     if(part.field==="timing"){
       const target=part.target as WebReadingEnsembleTarget;
       const track=ruleSources.get(target),available=track?webReadingTimingFields(track):[];
       const local=individual===undefined || individual==="replace"?exception?.ruleOperations?.[target]:undefined;
       const batch=individual===undefined?ruleOperations[target]:undefined;
       const plan=local ? readingBatchRuleFieldPlan(track,operation,batch) : batch;
       if(plan || operation==="replace" && available.length){
         const edits=plan?{...plan,...local}:undefined;
         try{
           const current=effective.readingObjects?.[target]?.motionTiming;
           const timing=edits?mergeReadingBatchRuleFields(current,track?.timing ?? null,edits,available)
             : mergeWebReadingTiming(current,track?.timing ?? null,available);
           if(!edits || !sameReadingPart(current,timing))value=writeReadingPart(value,part,timing);
         }catch(error){
           if(!(error instanceof WebReadingTimingConflictError))throw error;
           ruleConflicts.push({scope,target,when:error.when,until:error.until});
         }
         continue;
       }
     }
     if (operation === "inherit") value = writeReadingPart(value, part, undefined, true);
     else if (operation === "clear") value = writeReadingPart(value, part, null);
     else if (operation === "replace") {
       const item = readingBatchPart(source, part);
       if (!item.present) continue;
       value = writeReadingPart(value, part, item.value);
     }
   }
   const keepDeviceEdits = exception?.keepDeviceEdits;
   const selectedDeviceRules=deviceRuleTakes(deviceRuleInputs,deviceRuleOperations,exception?.deviceRuleOperations,keepDeviceEdits);
   const partialRuleKeys=new Set(selectedDeviceRules.map(rule=>rule.key));
   value=applyReadingDeviceBatchEdits(value,wholeDeviceEdits.filter(edit=>{
     const key=readingDeviceBatchEditKey(edit);
     return !keepDeviceEdits?.includes(key) && !partialRuleKeys.has(key);
   }));
   if(selectedDeviceRules.length){
     const taken=takeReadingDeviceRuleFields(value,speakerSkin,selectedDeviceRules);
     value=taken.line;
     ruleConflicts.push(...taken.conflicts.map(conflict=>({...conflict,scope})));
   }
   if(deviceTextTakes.length){
     const taken=takeReadingDeviceTextParameters(value,speakerSkin,effective,deviceTextTakes,keepDeviceEdits,exception?.keepDeviceTextParameters);
     value=taken.line;
     for(const device of taken.skipped)skippedDeviceTextParameterScopes[device].push(scope);
     for(const device of taken.skippedAppearance)skippedAppearanceScopes[device].push(scope);
   }
   const after = Object.keys(value).length ? value : undefined;
   if (!sameReadingPart(before, after)) changedScopes.push(scope);
   return { scope, value: after };
 });
 if(ruleConflicts.length)throw new ReadingBatchRuleConflictsError(ruleConflicts);
 return {skin:replaceReadingLineValues(skin,updates),changedScopes,skippedTextParameterScopes,skippedDeviceTextParameterScopes,skippedAppearanceScopes};
}
export function readingBatchPreview(project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope):CanonicalProject {
 const row=readingLineStatements(project).find(row=>webReadingLineKey(row.scope)===webReadingLineKey(scope));if(!row)throw Error("试读台词已不存在。");const effective=resolveWebReadingPerformanceSkin(skin,scope,row.speakerId),objects={...effective.readingObjects};for(const target of ["dialogue","name","indicator"] as const)objects[target]={...objects[target],motion:resolveWebReadingEnsembleMotion(effective,target)};const {readingLinePerformances:_lines,readingSpeakerPerformances:_speakers,libraryOnly:_library,...base}=effective;return applyWebPlayerAppearance(project,{...(readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE),skin:{...base,readingObjects:objects}});
}
function withSkin(project:CanonicalProject,skin:WebPlayerSkin){return applyWebPlayerAppearance(project,{...(readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE),skin});}
export function copyReadingLinePerformances(project:CanonicalProject,copies:readonly ReadingLineCopy[]):CanonicalProject {
 const rows=readingLineStatements(project),keys=new Set(rows.map(row=>webReadingLineKey(row.scope)));if(copies.some(row=>!keys.has(webReadingLineKey(row.from)) || !keys.has(webReadingLineKey(row.to)) || webReadingLineKey(row.from)===webReadingLineKey(row.to)))throw Error("复制台词的演出对应无效，未复制。");
 const skin=readWebPlayerAppearance(project)?.skin;if(!skin)return project;const next=replaceReadingLineValues(skin,copies.map(row=>({scope:row.to,value:webReadingLinePerformance(skin,row.from)?.value})));return next===skin?project:withSkin(project,next);
}
export function removeCopiedReadingBindings(project:CanonicalProject,targets:readonly WebReadingLineScope[]){const skin=readWebPlayerAppearance(project)?.skin,restore=targets.map(scope=>({scope,value:skin?webReadingLinePerformance(skin,scope)?.value:undefined}));if(!skin)return {project,restore};const next=replaceReadingLineValues(skin,targets.map(scope=>({scope,value:undefined})));return {project:next===skin?project:withSkin(project,next),restore};}
export function restoreCopiedReadingBindings(project:CanonicalProject,restore:readonly ReadingLineValueUpdate[]){if(!restore.some(row=>row.value))return project;return withSkin(project,replaceReadingLineValues(readingEditingSkin(project),restore));}
