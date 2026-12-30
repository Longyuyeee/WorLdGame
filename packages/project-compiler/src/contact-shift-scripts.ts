import {activityWeekForPlace,relationshipUnlocks,activityCostProblem,activityShiftProblem,readActivityBoard,readActivityCalendar,type CanonicalProject,type JsonObject,type JsonValue,type ScriptDocument} from "@world-studio/project-domain";

// Keep the author's input available for validation after adding the generated timetable guard.
const authoredVisibility=new WeakMap<JsonObject,JsonValue>();
const authoredConditions=new WeakMap<JsonObject,JsonValue>();
export function authoredChoiceCondition(option:JsonObject, field:"enabledWhen"|"visibleWhen") {
  if(field==="visibleWhen" && authoredVisibility.has(option))return authoredVisibility.get(option);
  return field==="enabledWhen" && authoredConditions.has(option) ? authoredConditions.get(option) : option[field];
}

function hourOperand(source:string) {
  return /^\d{1,2}$/.test(source) ? String(Number(source)) : source;
}

/** Fold the authored timetable into the same choice guard used by all players and exports. */
export function addContactShiftScripts(project:CanonicalProject, scripts:Map<string,ScriptDocument>) {
  const calendar=readActivityCalendar(project);
  const hour=calendar?.hour;
  for (const original of Object.values(project.scripts)) {
    if (!original.preservedFields?.activityBoards) continue;
    const script=scripts.get(original.sceneId) ?? original;
    let changed=false;
    const statements=script.statements.map(statement=>{
      if (statement.kind!=="choice" || typeof statement.id!=="string" || !Array.isArray(statement.options)) return statement;
      const board=readActivityBoard(project,{sceneId:script.sceneId,choiceId:statement.id},true);
      if (board?.layout!=="map" || !board.contacts) return statement;
      const options=statement.options.map(option=>{
        if (!option || typeof option!=="object" || Array.isArray(option) || typeof option.id!=="string") return option;
        const contact=board.contacts?.[option.id];
        const costs=contact?.costs;
        if (costs?.length) {
          const problem=activityCostProblem(project,costs);
          if (problem) throw Error(problem);
          changed=true;
        }
        const shift=contact?.shift;
        const scheduled=contact && (contact.weekdays || contact.exceptions?.length || (board.uniqueShifts && shift));
        const extras:JsonObject = {
          ...(costs?.length ? {activityCosts:costs} : {}),
          ...(scheduled && calendar ? {activityWeek:activityWeekForPlace(board,calendar,
            {optionId:option.id,label:String(option.label ?? option.id)},contact)} : {})
        };
        if (scheduled && (!board.sharedCalendar || !calendar?.day)) throw Error("每周开放日缺少作品日历。");
        if (scheduled) changed=true;
        if (!shift) return costs?.length || scheduled ? {...option,...extras} : option;
        const problem=activityShiftProblem(project,shift);
        if (problem || !board.sharedCalendar || !hour) throw Error(problem ?? "地图排班缺少作品时钟。");
        if (shift.firstDay && !calendar?.day) throw Error("地图预约缺少作品日历的已过天数。");
        const start=hourOperand(shift.start),end=hourOperand(shift.end);
        const dateGuard=shift.firstDay
          ? ` && ${shift.firstDay} >= 0 && ${calendar!.day} >= ${shift.firstDay} && (${calendar!.day} > ${shift.firstDay} || ${start} <= ${end} || ${hour} >= ${start})`
          : "";
        const range=`(${start} < ${end} && ${hour} >= ${start} && ${hour} < ${end}) || (${start} > ${end} && (${hour} >= ${start} || ${hour} < ${end}))`;
        const valid=`${hour} >= 0 && ${hour} < 24 && ${start} >= 0 && ${start} < 24 && ${end} >= 0 && ${end} <= 24`;
        changed=true;
        const authored=option.enabledWhen===undefined ? "true" : option.enabledWhen;
        if (typeof authored!=="string") return option;
        const expanded={...option,...extras,enabledWhen:`(${authored}) && (${valid}) && (${range})${dateGuard}`};
        authoredConditions.set(expanded,authored);
        return expanded;
      });
      return {...statement,options};
    });
    if(changed) scripts.set(original.sceneId,{...script,statements});
  }
}

/** Combine relationship gates with the original story. The source script stays
 * editable, and all players evaluate the same ordinary choice conditions. */
export function addRelationshipScripts(project:CanonicalProject,scripts:Map<string,ScriptDocument>){
  const gates=relationshipUnlocks(project);
  for(const sceneId of new Set(gates.map(g=>g.link.sceneId))){
    const script=scripts.get(sceneId) ?? project.scripts[sceneId]!;
    const statements=script.statements.map(step=>{
      if(step.kind!=="choice" || !Array.isArray(step.options))return step;
      const options=step.options.map(option=>{
        if(!option || typeof option!=="object" || Array.isArray(option))return option;
        const gate=gates.find(({link})=>link.sceneId===sceneId && link.choiceId===step.id && link.optionId===option.id);
        if(!gate)return option;
        const condition=option.visibleWhen===undefined ? "true" : option.visibleWhen;
        if(typeof condition!=="string")return option;
        const expanded={...option,visibleWhen:`(${condition}) && (${gate.variable} >= ${gate.minimum})`};
        authoredVisibility.set(expanded,condition);
        return expanded;
      });
      return {...step,options};
    });
    scripts.set(sceneId,{...script,statements});
  }
}
