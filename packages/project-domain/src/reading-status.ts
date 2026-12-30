import type {CanonicalProject,JsonObject,JsonValue} from "./types";

export type ReadingStatus = {label:string; accent:string; side:"left"|"right"};
const object=(value:JsonValue|undefined):value is JsonObject=>
  !!value && typeof value==="object" && !Array.isArray(value);

function valid(status:JsonValue|undefined):status is ReadingStatus {
  return object(status) && typeof status.label==="string" && !!status.label.trim() && status.label.length<=24 &&
    typeof status.accent==="string" && /^#[0-9a-f]{6}$/i.test(status.accent) && (status.side==="left" || status.side==="right");
}

export function readReadingStatus(project:CanonicalProject,sceneId:string,textId:string){
  const entries=project.scripts[sceneId]?.preservedFields?.readingStatuses;
  const status=object(entries) ? entries[textId] : undefined;
  return valid(status) ? status : undefined;
}

export function consecutiveReadingLines(project:CanonicalProject,sceneId:string,textId:string):string[]{
  const steps=project.scripts[sceneId]?.statements ?? [];
  const start=steps.findIndex(s=>s.textId===textId && (s.kind==="dialogue" || s.kind==="narration"));
  const first=steps[start];
  if(!first) return [];
  const ids=[textId];
  for(const step of steps.slice(start+1)){
    if(step.kind==="direction") continue;
    if(step.kind!==first.kind || (step.speakerId ?? step.speaker)!==(first.speakerId ?? first.speaker) || typeof step.textId!=="string") break;
    ids.push(step.textId);
  }
  return ids;
}

export function applyReadingStatus(project:CanonicalProject,sceneId:string,textId:string,status:ReadingStatus|undefined,consecutive=false):CanonicalProject {
  const script=project.scripts[sceneId];
  const lines=consecutiveReadingLines(project,sceneId,textId);
  if(!script || !lines.length) throw Error("请选择一句台词或旁白。");
  if(status && !valid(status)) throw Error("请检查状态文字、颜色和位置。");
  const {readingStatuses,...rest}=script.preservedFields ?? {};
  const entries={...(object(readingStatuses) ? readingStatuses : {})};
  for(const id of consecutive ? lines : [textId]){
    if(status) entries[id]={...status,label:status.label.trim()};
    else delete entries[id];
  }
  return {...project,scripts:{...project.scripts,[sceneId]:{...script,
    preservedFields:Object.keys(entries).length ? {...rest,readingStatuses:entries} : rest}}};
}
