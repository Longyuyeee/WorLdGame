import { useState } from "react";
import {
  STORY_EVENT_TRIGGERS, storyBindingKey, readStoryEvents, storyEventIssues,
  type StorySource, type StoryEvent, type CanonicalProject, type JsonObject,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import {
  LAYOUT_VARIABLE_TYPE_LABELS, layoutVariableReferences, layoutVariableMappingError, mapVariableActions,
  suggestLayoutVariableMapping, type LayoutVariableReference,
} from "./layout-interaction-reuse";
import { variableOptionLabels } from "./variable-option-labels";

export const RULE_GROUP_FORMAT="world-story-group-v1";
export type StoryRuleGroup = {
  rows:readonly StoryEvent[]; names:Map<string,string>; refs:LayoutVariableReference[];
};

function references(rows:readonly StoryEvent[],variables:readonly JsonObject[]) {
  const found=new Map<string,LayoutVariableReference>();
  for (const row of rows) {
    for (const ref of layoutVariableReferences(row,variables)) {
      if (found.has(ref.id) && found.get(ref.id)?.type!==ref.type) throw Error("变量类型冲突");
      found.set(ref.id,ref);
    }
  }
  return [...found.values()];
}

export function groupData(rows:readonly StoryEvent[], project:CanonicalProject, sources:readonly StorySource[]) {
  const names=new Map(sources.map(s=>[storyBindingKey(s.binding),s.label]));
  return {format:RULE_GROUP_FORMAT, rows, labels:rows.map(r=>names.get(storyBindingKey(r)) ?? "原对象已失效"),
    refs:references(rows,project.variables.variables)};
}

export function parseRuleGroup(project:CanonicalProject, input:JsonObject): StoryRuleGroup {
  const {labels,refs}=input;
  if (!Array.isArray(input.rows) || !input.rows.length || !Array.isArray(labels) || labels.length!==input.rows.length ||
    !labels.every(s=>typeof s==="string") || !Array.isArray(refs) ||
    !refs.every(v=>v && typeof v==="object" && typeof v.name==="string" && typeof v.id==="string")) throw Error();
  const rows=readStoryEvents({...project,variables:{...project.variables,preservedFields:{storyEvents:input.rows}}});
  const ids=new Set(rows.map(r=>r.id));
  if (ids.size!==rows.length || rows.some(r=>!r.name.trim() || r.interaction.then!=="none" ||
    r.interaction.event?.otherwise.then==="action" || (r.followUp && !ids.has(r.followUp)))) throw Error();
  return {rows,names:new Map(rows.map((r,i)=>[storyBindingKey(r),labels[i]!])),refs:references(rows,refs)};
}

export function StoryEventTransfer({pack,project,sources,groups,idFactory,onImport,onClose}: {
  pack:StoryRuleGroup; project:CanonicalProject; sources:readonly StorySource[]; groups:Set<string>;
  idFactory:()=>string; onImport:(rows:readonly StoryEvent[])=>void; onClose:()=>void;
}) {
  const variables=project.variables.variables;
  const labels=variableOptionLabels(variables);
  const [checked,setChecked]=useState(()=>new Set(pack.rows.map(r=>r.id)));
  const [mapping,setMapping]=useState(()=>suggestLayoutVariableMapping(pack.refs,variables));
  const lookup=new Map(sources.map(s=>[storyBindingKey(s.binding),s.binding]));
  const [bindings,setBindings]=useState<Record<string,string>>(()=>Object.fromEntries(
    [...pack.names.keys()].filter(key=>lookup.has(key)).map(key=>[key,key])));
  const selected=pack.rows.filter(r=>checked.has(r.id));
  const objects=new Map(selected.map(row=>[storyBindingKey(row),row.trigger]));
  const used=new Set(references(selected,[]).map(r=>r.id));
  const refs=pack.refs.filter(ref=>used.has(ref.id));
  const orphan=selected.find(row=>row.followUp && !checked.has(row.followUp));
  const missing=[...objects.keys()].find(key=>!lookup.has(bindings[key] ?? ""));
  const conflict=selected.find(r=>r.exclusive?.trim() && groups.has(r.exclusive.trim()));
  const mapped=selected.map(row=>({...row,...lookup.get(bindings[storyBindingKey(row)] ?? ""),
    interaction:mapVariableActions(row.interaction,mapping)}));
  const issue=!selected.length ? "请至少选择一个事件。" :
    orphan ? "「"+orphan.name+"」还需要勾选「"+pack.rows.find(r=>r.id===orphan.followUp)?.name+"」。" :
    missing ? "请选择「"+pack.names.get(missing)+"」在本作品的对应对象。" :
    layoutVariableMappingError(refs,variables,mapping) || storyEventIssues(project,mapped)[0]?.message;
  const add=()=>{
    if (issue) return;
    const ids=new Map(mapped.map(r=>[r.id,"event_"+idFactory()]));
    onImport(mapped.map(r=>({...r,id:ids.get(r.id)!,...(r.followUp?{followUp:ids.get(r.followUp)!}:{})})));
  };
  return <WorkspaceDialog title="导入规则组" className="story-event-dialog" onClose={onClose}>
    <div className="story-event-body story-rule-review">
      <aside><strong>选择事件 · {checked.size} / {pack.rows.length}</strong>
        <nav>{pack.rows.map(row=><label key={row.id} className="story-pick">
          <input type="checkbox" checked={checked.has(row.id)} onChange={e=>{
            const next=new Set(checked);
            if (e.target.checked) next.add(row.id); else next.delete(row.id);
            setChecked(next);
          }}/><span>{row.name}<small>{[row.enabled?"":"已停用",STORY_EVENT_TRIGGERS[row.trigger],
            row.once?"本局一次":"",row.exclusive,row.followUp?"含追加":""].filter(Boolean).join(" · ")}</small></span>
        </label>)}</nav>
      </aside>
      <section>
        <strong>对应触发对象</strong>
        {[...objects].map(([key,trigger])=>{
          const choices=sources.filter(s=>s.binding.trigger===trigger);
          return <label className="story-event-fields" key={key}>
            <span>{STORY_EVENT_TRIGGERS[trigger]}<small>{pack.names.get(key)}</small></span>
            <select value={bindings[key] ?? ""} onChange={e=>setBindings({...bindings,[key]:e.target.value})}>
              <option value="">{choices.length ? "选择本作品的对象" : trigger==="item"?"请先配置可使用的道具":"本作品暂无此类对象"}</option>
              {choices.map(s=><option key={storyBindingKey(s.binding)} value={storyBindingKey(s.binding)}>{s.label}</option>)}
            </select>
          </label>;
        })}
        {!!refs.length && <strong>对应变量</strong>}
        {refs.map(ref=><label className="story-event-fields" key={ref.id}>{ref.name} · {LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}
          <select value={mapping[ref.id]??""} onChange={e=>setMapping({...mapping,[ref.id]:e.target.value})}>
            <option value="">选择同类型变量</option>
            {variables.filter(v=>v.type===ref.type).map(v=><option key={String(v.id)} value={String(v.id)}>{labels[String(v.id)]}</option>)}
          </select>
        </label>)}
      </section>
    </div>
    <footer className="story-event-tools"><small role="status">{issue || (conflict?
      "将与本作品的「"+conflict.exclusive+"」组互斥，加入后可改名。" : "保留顺序、启用状态和追加关系。应用事件后生效。")}</small>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="story-primary" disabled={!!issue} onClick={add}>加入草稿</button>
    </footer>
  </WorkspaceDialog>;
}
