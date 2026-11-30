import {
  isWebReadingEvents, readingEventFontReferences, remapReadingEvent, sameReadingEventSource, webPlayerFontAssets,
  type CanonicalProject, type VariableDocument, type WebPlayerSkin, type WebReadingEvent, type WebReadingEventScope, type WebReadingEventStageCue,
} from '@world-studio/project-domain';
import { layoutVariableMappingError, layoutVariableReferences, type LayoutVariableReference } from './layout-interaction-reuse';
import {
  makePerformancePresetFile, performanceFileObjects, performanceResourceAssets, remapPerformancePresetFile,
  type PerformanceFileMapping, type PerformanceFileResource,
} from './performance-preset-file';
import { planReadingEvents } from './reading-event-edit';
import { readingEventSources } from './reading-event-source-edit';
import { readingLineStatements } from './reading-line-performance';

export const READING_RULE_FILE_LIMIT = 2 * 1024 * 1024;
type RuleResource = Omit<PerformanceFileResource, 'role'> & { readonly role: PerformanceFileResource['role'] | 'font' };
interface RuleOrigin {readonly id: string; readonly scope: string; readonly source: string | null}
export interface ReadingRuleCombination {
  readonly format: 'world-reading-rule-combination';
  readonly schemaVersion: 1;
  readonly name: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly rules: readonly WebReadingEvent[];
  readonly origins: readonly RuleOrigin[];
  readonly variables: readonly LayoutVariableReference[];
  readonly assets: readonly RuleResource[];
}
export type ReadingRuleSelection = Readonly<Record<string, {readonly cues: readonly string[]; readonly reading: boolean}>>;
export interface ReadingRuleMapping extends PerformanceFileMapping {
  readonly rules: Readonly<Record<string, {readonly scope: string; readonly source: string}>>;
  readonly variables: Readonly<Record<string, string>>;
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const exact = (value: object, keys: readonly string[]) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const label = (value: unknown, limit: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
const textLabel = (value: unknown, fallback: string, limit = 200) => String(value ?? '').trim().slice(0, limit) || fallback;
const stageFile = (rule: WebReadingEvent, project?: CanonicalProject) => rule.stage && makePerformancePresetFile(
  {kind: 'arrangement', preset: {name:rule.name, arrangement:{cues:rule.stage.cues,hold:0,waitForEnd:false,restoreText:false}}},project,
);

function dependencies(rules: readonly WebReadingEvent[], project?: CanonicalProject, variables?: VariableDocument) {
  const assets = new Map<string, RuleResource>();
  const references = new Map<string, LayoutVariableReference>();
  const slots = new Set<string>();
  const layers = new Set<string>();
  for (const rule of rules) {
    if (rule.when) {
      for (const ref of layoutVariableReferences({conditions:{visible:rule.when}},variables?.variables)) {
        if (references.has(ref.id) && references.get(ref.id)?.type !== ref.type) throw Error(`变量“${ref.name}”的类型不一致。`);
        references.set(ref.id,ref);
      }
    }
    const file = stageFile(rule,project);
    if (file) {
      for (const resource of file.resources) {
        assets.set(resource.key,{...resource,optional:resource.optional&&(assets.get(resource.key)?.optional??true)});
      }
      const objects = performanceFileObjects(file.entry);
      objects.slots.forEach(slot => slots.add(slot));
      objects.layers.forEach(layer => layers.add(layer));
    }
    for (const id of readingEventFontReferences(rule)) {
      const asset=project?.assets.assets.find(row=>(row.assetId??row.id)===id);
      assets.set('font:'+id,{key:'font:'+id,id,role:'font',optional:false,label:textLabel(asset?.displayName,id,128)});
    }
  }
  return {variables:[...references.values()],assets:[...assets.values()],slots:[...slots],layers:[...layers]};
}

export function readingRuleScopeOptions(project: CanonicalProject) {
  const scopes = [
    {scope:{kind:'all'} as const,label:'所有阅读台词'},
    {scope:{kind:'speaker',speakerId:null} as const,label:'全部旁白'},
    ...project.characters.characters.map(character=>({scope:{kind:'speaker',speakerId:String(character.id)} as const,label:String(character.displayName??character.id)})),
    ...readingLineStatements(project).map(row=>({scope:{kind:'line',...row.scope} as const,label:`${row.sceneTitle} · ${row.text.slice(0,72)}`})),
  ];
  return scopes.map(row=>({...row,key:readingRuleScopeKey(row.scope)}));
}
export function readingRuleScopeKey(scope: WebReadingEventScope) {
  return JSON.stringify(scope.kind==='line'?[scope.kind,scope.sceneId,scope.textId]:scope.kind==='speaker'?[scope.kind,scope.speakerId]:[scope.kind]);
}
export function readingRuleSourceOptions(skin: WebPlayerSkin) {
  return readingEventSources(skin).map(row=>({...row,key:JSON.stringify(row.source),title:`${row.path} › ${row.label}`}));
}

export function makeReadingRuleCombination(name:string,rules:readonly WebReadingEvent[],project:CanonicalProject,skin:WebPlayerSkin,variables=project.variables) {
  if (!rules.length||!isWebReadingEvents(rules)) throw Error('请选择至少一条有效的条件演出。');
  const scopes=readingRuleScopeOptions(project),sources=readingRuleSourceOptions(skin);
  const origins=rules.map(rule=>{
    const scope=scopes.find(row=>row.key===readingRuleScopeKey(rule.scope));
    const source=sources.find(row=>sameReadingEventSource(row.source,rule.event));
    if(!scope||rule.event&&!source)throw Error(`“${rule.name}”的作用范围或操作已失效，请先重新选择。`);
    return {id:rule.id,scope:textLabel(scope.label,rule.name,300),source:source?textLabel(source.title,rule.name,300):null};
  });
  const {assets,variables:references}=dependencies(rules,project,variables);
  const file:ReadingRuleCombination={format:'world-reading-rule-combination',schemaVersion:1,name:name.trim(),projectId:project.manifest.projectId,
    projectTitle:project.manifest.title,rules,origins,variables:references,assets};
  return readReadingRuleCombination(JSON.stringify(file));
}

export function readReadingRuleCombination(text:string):ReadingRuleCombination {
  if(new TextEncoder().encode(text).length>READING_RULE_FILE_LIMIT)throw Error('规则组合最多 2 MB，请拆分所选规则。');
  let input:unknown;
  try{input=JSON.parse(text);}catch{throw Error('无法读取规则组合，请选择有效的 .worldrules.json 文件。');}
  if(!record(input)||!exact(input,['format','schemaVersion','name','projectId','projectTitle','rules','origins','variables','assets'])
    ||input.format!=='world-reading-rule-combination'||input.schemaVersion!==1||!label(input.name,60)||!label(input.projectId,128)
    ||!label(input.projectTitle,256)||!isWebReadingEvents(input.rules)||!input.rules.length)throw Error('规则组合的格式、版本或规则内容无效。');
  const file=input as unknown as ReadingRuleCombination;
  const expected=dependencies(file.rules);
  if(!Array.isArray(file.origins)||file.origins.length!==file.rules.length||!file.origins.every((row,index)=>record(row)&&exact(row,['id','scope','source'])
    &&row.id===file.rules[index]?.id&&label(row.scope,300)&&(file.rules[index]?.event?label(row.source,300):row.source===null)))throw Error('规则的来源清单与内容不一致。');
  if(!Array.isArray(file.variables)||file.variables.length!==expected.variables.length||new Set(file.variables.map(ref=>ref?.id)).size!==file.variables.length
    ||!file.variables.every(row=>record(row)&&exact(row,['id','name','type'])&&label(row.name,200)&&expected.variables.some(ref=>ref.id===row.id&&ref.type===row.type)))throw Error('规则的变量清单与条件不一致。');
  if(!Array.isArray(file.assets)||file.assets.length!==expected.assets.length||new Set(file.assets.map(ref=>ref?.key)).size!==file.assets.length
    ||!file.assets.every(row=>record(row)&&exact(row,['key','id','role','optional','label'])&&label(row.label,128)
      &&expected.assets.some(ref=>ref.key===row.key&&ref.id===row.id&&ref.role===row.role&&ref.optional===row.optional)))throw Error('规则的素材清单与动作不一致。');
  return file;
}

export const defaultReadingRuleSelection = (file:ReadingRuleCombination):ReadingRuleSelection => Object.fromEntries(
  file.rules.map(rule=>[rule.id,{cues:rule.stage?.cues.map(cue=>cue.id)??[],reading:rule.stage?.takeReading!==false}]),
);
export function selectReadingRuleCombination(file:ReadingRuleCombination,selection:ReadingRuleSelection) {
  const rules=file.rules.flatMap(rule=>{
    const picked=selection[rule.id];
    if(!picked)return [];
    const {stage,...base}=rule;
    const cues=stage?.cues.filter(cue=>picked.cues.includes(cue.id))??[];
    const reading=picked.reading&&stage?.takeReading!==false;
    if(picked.cues.length!==cues.length||!reading&&!cues.length)throw Error(`“${rule.name}”至少要取用一项舞台动作或阅读搭配。`);
    return [{...base,...(stage&&cues.length?{stage:{...stage,cues,takeReading:reading}}:{})}];
  });
  if(!rules.length)throw Error('请选择至少一条规则。');
  const refs=dependencies(rules);
  return {rules,...refs,variables:refs.variables.map(ref=>file.variables.find(original=>original.id===ref.id)!),
    assets:refs.assets.map(ref=>({...ref,label:file.assets.find(original=>original.key===ref.key)!.label}))};
}

export const readingRuleTargetAssets = (project:CanonicalProject,role:RuleResource['role']) =>
  role==='font'?webPlayerFontAssets(project):performanceResourceAssets(project,role);

export function suggestReadingRuleMapping(file:ReadingRuleCombination,project:CanonicalProject,skin:WebPlayerSkin,variables:VariableDocument,scope?:WebReadingEventScope):ReadingRuleMapping {
  const sameProject=file.projectId===project.manifest.projectId,scopes=readingRuleScopeOptions(project),sources=readingRuleSourceOptions(skin);
  const unique=<T,>(rows:readonly T[],test:(row:T)=>boolean)=>{const matches=rows.filter(test);return matches.length===1?matches[0]:undefined;};
  const rules=Object.fromEntries(file.rules.map((rule,index)=>{
    const origin=file.origins[index]!;
    const chosenScope=file.rules.length===1&&rule.scope.kind==='line'&&scope?.kind==='line'?scopes.find(row=>row.key===readingRuleScopeKey(scope))
      :rule.scope.kind==='all'||sameProject?scopes.find(row=>row.key===readingRuleScopeKey(rule.scope))
      :unique(scopes,row=>row.scope.kind===rule.scope.kind&&row.label===origin.scope);
    const source=sameProject?sources.find(row=>sameReadingEventSource(row.source,rule.event))
      :unique(sources,row=>row.source.kind===rule.event?.kind&&row.title===origin.source);
    return [rule.id,{scope:chosenScope?.key??'',source:source?.key??''}];
  }));
  const varMap=Object.fromEntries(file.variables.map(ref=>{
    const matches=variables.variables.filter(row=>row.type===ref.type);
    const match=(sameProject?matches.find(row=>row.id===ref.id):undefined)??unique(matches,row=>row.name===ref.name);
    return [ref.id,String(match?.id??'')];
  }));
  const assets=Object.fromEntries(file.assets.map(ref=>{
    const matches=readingRuleTargetAssets(project,ref.role);
    const asset=(sameProject?matches.find(row=>(row.assetId??row.id)===ref.id):undefined)??unique(matches,row=>row.displayName===ref.label);
    return [ref.key,String(asset?.assetId??asset?.id??'')];
  }));
  const {slots,layers}=dependencies(file.rules);
  return {rules,variables:varMap,assets,slots:Object.fromEntries(slots.map(slot=>[slot,sameProject?slot:''])),
    layers:Object.fromEntries(layers.map(layer=>[layer,layer])),buses:{}};
}

export function prepareReadingRuleImport(file:ReadingRuleCombination,selection:ReadingRuleSelection,mapping:ReadingRuleMapping,project:CanonicalProject,skin:WebPlayerSkin,rules:readonly WebReadingEvent[],variables:VariableDocument) {
  const chosen=selectReadingRuleCombination(file,selection);
  const invalidVariable=layoutVariableMappingError(chosen.variables,variables.variables,mapping.variables);
  if(invalidVariable)throw Error(invalidVariable);
  const scopes=readingRuleScopeOptions(project),sources=readingRuleSourceOptions(skin);
  const ids=new Set(rules.map(rule=>rule.id)),names=new Set(rules.map(rule=>rule.name));
  const eligible=[...rules];
  const speakerByLine=new Map(readingLineStatements(project).map(row=>[readingRuleScopeKey({kind:'line',...row.scope}),row.speakerId]));
  const sameArea=(a:WebReadingEventScope,b:WebReadingEventScope)=>{
    if(a.kind==='all'||b.kind==='all')return true;
    if(a.kind==='line'&&b.kind==='speaker')return speakerByLine.get(readingRuleScopeKey(a))===b.speakerId;
    if(b.kind==='line'&&a.kind==='speaker')return speakerByLine.get(readingRuleScopeKey(b))===a.speakerId;
    return readingRuleScopeKey(a)===readingRuleScopeKey(b);
  };
  let sequence=0;
  const details=chosen.rules.map(rule=>{
    const target=mapping.rules[rule.id],location=scopes.find(row=>row.key===target?.scope&&row.scope.kind===rule.scope.kind);
    const source=sources.find(row=>row.key===target?.source&&row.source.kind===rule.event?.kind);
    if(!location)throw Error(`请为“${rule.name}”对应作用范围。`);
    if(rule.event&&!source)throw Error(`请为“${rule.name}”选择同类操作来源。`);
    const {stage,...base}=rule;
    const requiredFonts=new Set(readingEventFontReferences(rule));
    const converted=remapReadingEvent(base,id=>{
      if(!requiredFonts.has(id))return '';
      const value=mapping.assets['font:'+id];
      if(!webPlayerFontAssets(project).some(asset=>(asset.assetId??asset.id)===value))
        throw Error(`请对应字体“${chosen.assets.find(asset=>asset.key==='font:'+id)?.label??id}”。`);
      return value!;
    });
    let cues:readonly WebReadingEventStageCue[]|undefined;
    if(stage){
      const file=stageFile(rule)!;
      const resources=file.resources.map(asset=>({...asset,label:chosen.assets.find(ref=>ref.key===asset.key)?.label??asset.label}));
      const remapped=remapPerformancePresetFile({...file,resources},mapping,project);
      if(remapped.kind!=='arrangement')throw Error('舞台动作无效。');
      cues=remapped.preset.arrangement.cues as readonly WebReadingEventStageCue[];
    }
    let id:string;
    do{id='reading_event_import_'+(++sequence);}while(ids.has(id));
    ids.add(id);
    let name=rule.name;
    for(let index=2;names.has(name);index++){
      const suffix=`（取用${index}）`;
      name=rule.name.slice(0,60-suffix.length)+suffix;
    }
    names.add(name);
    const next:WebReadingEvent={...converted,id,name,scope:location.scope,...(source?{event:source.source}:{}),
      ...(rule.when?{when:{...rule.when,rules:rule.when.rules.map(check=>({...check,variableId:mapping.variables[check.variableId]!}))}}:{}),
      ...(stage&&cues?{stage:{...stage,cues}}:{})};
    const overlaps=eligible.filter(current=>current.enabled&&next.enabled
      &&(!current.event&&!next.event||sameReadingEventSource(current.event,next.event))
      &&sameArea(current.scope,next.scope));
    eligible.push(next);
    return {rule:next,originalId:rule.id,location:location.label,source:source?.title,overlaps:overlaps.map(row=>row.name)};
  });
  const combined=[...rules,...details.map(row=>row.rule)];
  return {rules:combined,details,plan:planReadingEvents(project,skin,combined,variables)};
}

export function downloadReadingRuleCombination(file:ReadingRuleCombination) {
  const text=JSON.stringify(file);
  readReadingRuleCombination(text);
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),link=document.createElement('a');
  link.href=url;
  link.download=file.name.replace(/[<>:"/\\|?*]/gu,'-')+'.worldrules.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
