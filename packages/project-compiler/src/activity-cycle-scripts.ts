import {storyDestinations,storyGate,type StoryGate,readActivityCalendar,readActivityBoard,type CanonicalProject,type JsonObject,type ScriptDocument,type DeliverySchedule} from "@world-studio/project-domain";

const locks=new WeakMap<JsonObject,Map<string,StoryGate>>();
export function storyGateOf(statement:JsonObject,target:string){return locks.get(statement)?.get(target);}
const deliveries=new WeakMap<JsonObject,DeliverySchedule>();
export function deliveryOf(statement:JsonObject){return deliveries.get(statement);}

// Expand milestones only in the compiler's private script map. The project keeps
// the author's scene IDs, labels and original statements for undo and editing.
export function addActivityCycles(project:CanonicalProject,scripts:Map<string,ScriptDocument>) {
  const guards=new Map<string,StoryGate>();
  const owners=new Set<string>();
  const schedules=new Map<string,Map<string,DeliverySchedule>>();
  const entries=new Map<string,JsonObject[]>();
  for(const script of Object.values(project.scripts)) {
    if(!script.preservedFields?.activityBoards)continue;
    for(const row of script.statements){
      if(row.kind!=="choice" || typeof row.id!=="string") continue;
      const board=readActivityBoard(project,{sceneId:script.sceneId,choiceId:row.id},true);
      if(!board)continue;
      if(board.restock?.rules){
        const scene=board.restock.sceneId;
        const rules=schedules.get(scene) ?? new Map<string,DeliverySchedule>();
        for(const good of Object.values(board.shelfGoods ?? {})){
          if(!good.stock || !good.delivery)continue;
          const previous=rules.get(good.stock);
          if(previous && JSON.stringify(previous)!==JSON.stringify(good.delivery))
            throw Error("使用同一补货场景和库存的货架需要相同的进货规则。");
          rules.set(good.stock,good.delivery);
        }
        schedules.set(scene,rules);
      }
      const main=board.storyChain;
      if(!main)continue;
      const day=board.sharedCalendar ? readActivityCalendar(project)!.day : board.day;
      // Evaluate dependents first. A visit unlocking a side quest cannot also complete it.
      for(const chain of [...board.sideStories ?? [],main]){
        const variable=chain.progress;
        if(owners.has(variable))throw Error("长期任务链不能共用进度变量，请为副本重新创建任务。");
        owners.add(variable);
        for(let i=chain.steps.length-1;i>=0;i--){
          const step=chain.steps[i]!;
          const gate=storyGate(main,chain,i,day);
          const tests=[variable+" == "+i,day+" >= "+(gate.from-1)];
          if(gate.endsOn)tests.push(day+" < "+gate.endsOn);
          if(gate.declined)tests.push(gate.declined+" == false");
          if(gate.requiredProgress)tests.push(gate.requiredProgress+" >= "+gate.requiresStep);
          for(const [path,target] of storyDestinations(step).entries()){
            if(step.restrictEntry){
              if(guards.has(target))throw Error("同一场景不能由多个任务限制入口。");
              guards.set(target,gate);
            }
            const key="world_"+variable+"_"+i+(path?"_alt":"");
            const skip=key+"_done";
            const block=entries.get(target) ?? [];
            block.push({kind:"condition",id:key+"_check",targetLabel:skip,expression:"!("+tests.join(" && ")+")"});
            if(i===chain.steps.length-1 && chain.reward)
              block.push({kind:"set",id:key+"_reward",variable:board.funds,expression:board.funds+" + "+chain.reward});
            block.push({kind:"set",id:key+"_advance",variable,expression:String(i+1)},{kind:"label",id:skip,name:skip});
            entries.set(target,block);
          }
        }
      }
    }
  }
  // Keep the authored options intact. Include the effective gates in the scene dependency hash.
  if(guards.size)for(const script of Object.values(project.scripts)){
    const source=scripts.get(script.sceneId) ?? script;
    let changed=false;
    const statements=source.statements.map(row=>{
      if(row.kind!=="choice" || !Array.isArray(row.options))return row;
      const used=new Map<string,StoryGate>();
      for(const option of row.options){
        const id=(option as JsonObject|null)?.targetSceneId;
        if(typeof id==="string" && guards.has(id))used.set(id,guards.get(id)!);
      }
      if(!used.size)return row;
      changed=true;
      const copy={...row,storyGates:Object.fromEntries(used)};
      locks.set(copy,used);
      return copy;
    });
    if(changed)scripts.set(script.sceneId,{...source,statements});
  }
  for(const id of new Set([...entries.keys(),...schedules.keys()])){
    const source=scripts.get(id) ?? project.scripts[id]!;
    const rules=schedules.get(id);
    const rows:JsonObject[]=source.statements.map(row=>{
      const schedule=row.kind==="set" && typeof row.variable==="string" && rules?.get(row.variable);
      if(!schedule)return row;
      const statement={...row,activityDelivery:schedule};
      deliveries.set(statement,schedule);
      return statement;
    });
    const block=entries.get(id);
    if(block)rows.splice(rows[0]?.kind==="label" && rows[0].name===id ? 1 : 0,0,...block);
    scripts.set(id,{...source,statements:rows});
  }
}
