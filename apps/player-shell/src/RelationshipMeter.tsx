import {activityText, relationshipProgress, type ActivityRelationship, type WebLayoutVariableValues} from "@world-studio/project-domain";
import "./relationship-meter.css";

export function RelationshipMeter({relation,name,values}:{
  relation:ActivityRelationship; name?:string; values:WebLayoutVariableValues;
}){
  const progress=relationshipProgress(relation,values);
  if(!progress)return null;
  const {score,stage,next,fraction}=progress;
  return <section className="relationship-meter" aria-label={relation.label}>
    <div><b>{name && activityText(name,values)+" · "}{relation.label}</b>
      <strong>{stage.name}</strong></div>
    <div className="relationship-line" aria-hidden="true"><span style={{width:fraction*100+"%"}}/></div>
    <div><b>{score}{next ? " / "+next.minimum : " · 最高阶段"}</b>
      {stage.hint && <span>{activityText(stage.hint,values)}</span>}
    </div>
  </section>;
}
