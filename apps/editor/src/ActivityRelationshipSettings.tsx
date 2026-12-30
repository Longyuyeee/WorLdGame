import {WorkspaceDialog} from "./WorkspaceDialog";
import {useMemo,useState} from "react";
import {
  relationshipProgress,journalUnlockTargets, sameUnlock, relationshipProblem, relationshipSources, type ActivityBoard, type ActivityRelationship,
  type CanonicalProject, type RelationshipStage
} from "@world-studio/project-domain";
import "./activity-relationship-settings.css";

function bindings(rows:ActivityRelationship[] = []){
  return rows.flatMap(row=>row.stages.flatMap(stage=>stage.unlocks ?? []));
}

export function ActivityRelationshipSettings({board,initial,project,update}:{
  board:ActivityBoard; initial:ActivityBoard|undefined; project:CanonicalProject; update:(next:ActivityBoard)=>void;
}){
  const [preview,showPreview]=useState(false);
  const sources=useMemo(()=>board.layout==="journal" ? relationshipSources(project) : [],[board.layout,project]);
  // Replace the saved bindings of this map with the unsaved draft. Other
  // maps may already control options in the same journal.
  const targets=useMemo(()=>{
    if(board.layout!=="map")return [];
    const saved=bindings(initial?.relationships);
    const others=bindings(relationshipSources(project).map(row=>row.relation))
      .filter(link=>!saved.some(item=>sameUnlock(item,link)));
    const locked=[...others,...bindings(board.relationships)];
    return journalUnlockTargets(project,locked).map(target=>({
      ...target, bound:locked.some(link=>sameUnlock(link,target.link))
    }));
  },[board.layout,board.relationships,initial,project]);
  if(board.layout==="journal"){
    if(!sources.length && !board.relationSource)return null;
    const link=board.relationSource;
    const index=sources.findIndex(({source})=>source.sceneId===link?.sceneId && source.choiceId===link.choiceId && source.person===link.person);
    return <label>展示人物关系<select value={index} onChange={e=>{
      const {relationSource,...rest}=board;
      const row=sources[Number(e.currentTarget.value)];
      update(row ? {...rest,relationSource:row.source} : rest);
    }}>
      <option value={-1}>不展示</option>
      {sources.map(({name,relation,source},i)=><option key={i} value={i}>{name} · {relation.label}（{source.sceneId} / {source.choiceId}）</option>)}
    </select><small>在行动手记或签收页显示地图中的同一份进度，解锁门槛在地图的人物关系中设置。</small></label>;
  }
  if(board.layout!=="map")return null;
  const people=new Map<string,string>();
  for(const c of Object.values(board.contacts ?? {}))if(c.shift?.person)people.set(c.shift.person,c.name);
  const rows=board.relationships ?? [];
  const free=[...people.keys()].find(id=>!rows.some(row=>row.person===id));
  const numbers=project.variables.variables.filter(v=>v.type==="number" && typeof v.id==="string");
  const issue=relationshipProblem(project,board.contacts,rows);
  function commit(relationships:ActivityRelationship[]){
    const {relationships:previous,...rest}=board;
    update(relationships.length ? {...rest,relationships} : rest);
  }
  return <>
    {!!rows.length && <div className="roster-entry">
      <button type="button" disabled={!!issue} aria-haspopup="dialog" onClick={()=>showPreview(true)}>试算人物关系</button>
      <small>{issue || "对照门槛前与刚达到时的人物阶段和话题。"}</small>
    </div>}
    {preview && <RelationshipPreview {...{project,rows,people,targets}} close={()=>showPreview(false)}/>}
    <details className="activity-bonds"><summary>人物关系{rows.length ? " · "+rows.length+" 人" : ""}</summary>
    <small>同一人物换岗后保留进度。用剧情中的数值变量计分，在手机班次和关联手记中展示。</small>
    {rows.map((row,i)=>{
      const set=(patch:Partial<ActivityRelationship>)=>commit(rows.map((item,n)=>i===n ? {...row,...patch} as ActivityRelationship : item));
      const setStage=(j:number,patch:Partial<RelationshipStage>)=>set({stages:row.stages.map((stage,n)=>n===j ? {...stage,...patch} as RelationshipStage : stage)});
      return <fieldset key={i}><legend>{people.get(row.person) || "请选择人物"} · {row.label}</legend>
        <div className="bond-line">
          <label>排班人物<select value={people.has(row.person) ? row.person : ""} onChange={e=>set({person:e.currentTarget.value})}>
            <option value="" disabled>选择人物</option>
            {[...people.entries()].map(([id,name])=><option key={id} value={id} disabled={rows.some(r=>r!==row && r.person===id)}>{name} · {id}</option>)}
          </select></label>
          <label>关系名称<input maxLength={10} value={row.label} onChange={e=>set({label:e.currentTarget.value})}/></label>
          <label>进度变量<select value={row.variableId} onChange={e=>set({variableId:e.currentTarget.value})}>
            <option value="">选择数值变量</option>
            {numbers.map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name)} · {String(v.id)}</option>)}
          </select></label>
        </div>
        {row.stages.map((stage,j)=><div key={j}><div className="bond-stage">
          <label>达到<input type="number" min="0" step="1" readOnly={!j} value={Number.isFinite(stage.minimum)?stage.minimum:""}
            onChange={e=>setStage(j,{minimum:e.currentTarget.valueAsNumber})}/></label>
          <label>阶段名<input maxLength={10} value={stage.name} onChange={e=>setStage(j,{name:e.currentTarget.value})}/></label>
          <label>阶段提示<input maxLength={42} placeholder="接下来可以做什么" value={stage.hint} onChange={e=>setStage(j,{hint:e.currentTarget.value})}/></label>
          <button type="button" aria-label={"移除阶段 "+(j+1)} disabled={!j || row.stages.length<=2 || !!stage.unlocks?.length}
            onClick={()=>set({stages:row.stages.filter((_,n)=>n!==j)})}>移除</button>
        </div>
        {j>0 && (!!targets.length || !!stage.unlocks?.length) && <div className="bond-unlock">
          {stage.unlocks?.map((link,n)=>{
            const target=targets.find(t=>sameUnlock(link,t.link));
            const label=target ? target.title+" › "+target.label : "失效选项 · "+link.optionId;
            return <div key={n}><span>{label}</span>
              <button type="button" aria-label={"解除解锁 "+label} onClick={()=>{
                const remaining=stage.unlocks!.filter((_,index)=>n!==index);
                const {unlocks,...plain}=stage;
                set({stages:row.stages.map((s,index)=>j!==index ? s : remaining.length ? {...plain,unlocks:remaining} : plain)});
              }}>解除</button></div>;
          })}
          <label>达到「{stage.name}」时解锁<select value="" onChange={event=>{
            const target=targets[Number(event.currentTarget.value)];
            if(target && event.currentTarget.value)setStage(j,{unlocks:[...(stage.unlocks ?? []),target.link]});
          }}>
            <option value="">＋ 选择手记或签收页的选项</option>
            {targets.map(({title,label,canUnlock,bound},index)=>canUnlock && <option key={index} value={index}
              disabled={bound}>
              {title} › {label}
            </option>)}
          </select></label>
        </div>}</div>)}
        <div className="bond-tools">
          <button type="button" disabled={row.stages.length>=8}
            onClick={()=>set({stages:[...row.stages,{minimum:(row.stages.at(-1)?.minimum || 0)+1,name:"新阶段",hint:""}]})}>＋ 添加阶段</button>
          <button type="button" disabled={row.stages.some(s=>!!s.unlocks?.length)} onClick={()=>commit(rows.filter(item=>item!==row))}>移除此关系</button>
        </div>
      </fieldset>;
    })}
    <button type="button" disabled={!free || !numbers.length} onClick={()=>free && commit([...rows,{
      person:free,variableId:"",label:"信任",stages:[{minimum:0,name:"初识",hint:""},{minimum:1,name:"熟悉",hint:""}]
    }])}>＋ 添加人物关系</button>
    {!people.size && <small>请先在联系人中为人物设置排班和人物编号。</small>}
    {!numbers.length && <small>请先在作品中创建数值变量。</small>}
    {issue && <small role="alert">{issue}</small>}
    {!!rows.length && <small>达到门槛并满足原剧情条件时显示选项。至少保留一个无条件可选的出口。解除后恢复原条件。移除关系前，请先解除解锁和手记引用。</small>}
  </details></>;
}

function RelationshipPreview({project,rows,people,targets,close}:{
  project:CanonicalProject;rows:ActivityRelationship[];people:Map<string,string>;
  targets:ReturnType<typeof journalUnlockTargets>;close:()=>void;
}) {
  const [person,select]=useState(rows[0]!.person);
  const [scores,setScores]=useState<Record<string,number>>({});
  const row=rows.find(r=>r.person===person)!;
  const variable=(r:ActivityRelationship)=>project.variables.variables.find(v=>v.id===r.variableId);
  const value=(r:ActivityRelationship)=>scores[r.variableId] ?? Number(variable(r)?.defaultValue ?? 0);
  const result=(r:ActivityRelationship)=>relationshipProgress(r,{[r.variableId]:value(r)});
  const current=result(row);
  const change=(amount:number)=>setScores({...scores,[row.variableId]:amount});
  return <WorkspaceDialog title="试算人物关系" initialFocusLabel="试算分数" className="roster-editor supply-editor" onClose={close}>
    <div className="roster-work">
      <aside>
        <nav aria-label="关系人物">
          {rows.map(r=><button type="button" key={r.person} aria-pressed={person===r.person} onClick={()=>select(r.person)}>
            {people.get(r.person)} · {result(r)?.stage.name ?? "—"}
            <small>{r.label} {result(r)?.score ?? "—"}</small>
          </button>)}
        </nav>
      </aside>
      <div className="roster-main">
        <section key={person} className="supply-form">
          <div className="supply-row">
            <strong>{people.get(person)} · {row.label}</strong><small>{String(variable(row)?.name)} · {row.variableId}</small>
          </div>
          <div className="supply-row">
            <label>试算分数<input aria-label="试算分数" type="number" value={current?.score ?? ""}
              onChange={e=>change(e.target.valueAsNumber)}/></label>
            <button type="button" onClick={()=>setScores({})}>全部还原</button>
          </div>
          {rows.some(r=>r!==row && r.variableId===row.variableId) &&
            <small role="status">多个人物使用这一变量，分数会同时变化。独立计分请分别选择变量。</small>}
          <div className="supply-preview" role="status">
            {current ? <>{current.stage.name} · {current.next ?
              "距离「"+current.next.name+"」还差 "+(current.next.minimum-current.score) : "已达最后阶段"}
              <p>{current.stage.hint}</p></> : "请输入分数"}
          </div>
          <strong>阶段与话题</strong>
          {row.stages.slice(1).map(stage=><div key={stage.minimum} className="topic" data-active={current?.stage===stage || undefined}>
            <div className="supply-row">
              <strong>{row.label} {stage.minimum}　{stage.name}</strong>
              {value(row)>=stage.minimum ? "已达标" : "未达标"}
              <button type="button" aria-label={stage.name+"门槛前"} onClick={()=>change(stage.minimum-1)}>门槛前</button>
              <button type="button" aria-label={stage.name+"刚达到"} onClick={()=>change(stage.minimum)}>刚达到</button>
            </div>
            {stage.unlocks?.map((link,i)=>{
              const target=targets.find(t=>sameUnlock(link,t.link));
              return <small key={i}>{target ? target.title+" › "+target.label : "找不到选项，请重新绑定"}</small>;
            })}
          </div>)}
        </section>
      </div>
    </div>
    <footer><small>只试算关系门槛，选项仍需满足剧情条件。关闭后不保留试算分数。</small>
      <button type="button" className="studio-primary" onClick={close}>返回编辑</button>
    </footer>
  </WorkspaceDialog>;
}
