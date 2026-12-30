import {readActivityBoard,readActivityCalendar,storyDestinations,storyGate,storyGateReason,type CanonicalProject} from "@world-studio/project-domain";
import type {RuntimeHistorySessionV1,RuntimeStateV1} from "@world-studio/runtime";

// Reconstruct the breakdown from the committed choice, including after a restore.
// A purchase and a quest reward can cancel out in the displayed balance.
export function storyRewards(project:CanonicalProject){
  const rewards=[];
  for(const script of Object.values(project.scripts)){
    if(!script.preservedFields?.activityBoards)continue;
    for(const row of script.statements){
      if(row.kind!=="choice" || typeof row.id!=="string")continue;
      const board=readActivityBoard(project,{sceneId:script.sceneId,choiceId:row.id});
      if(!board?.storyChain)continue;
      for(const c of [board.storyChain,...board.sideStories ?? []]){
        if(c.reward)rewards.push({amount:c.reward,funds:board.funds,progress:c.progress,count:c.steps.length,
          gate:storyGate(board.storyChain,c,c.steps.length-1,board.sharedCalendar?readActivityCalendar(project)!.day:board.day),
          destinations:storyDestinations(c.steps[c.steps.length-1]!)});
      }
    }
  }
  return rewards;
}

export function storyBonus(rewards:ReturnType<typeof storyRewards>,history:RuntimeHistorySessionV1|null,funds:string){
  if(!history || !rewards.length)return 0;
  for(let i=history.cursor-1;i>=0;i--){
    const input=history.entries[i]?.input;
    if(!input || input.kind==="effectCompleted")continue;
    if(input.kind!=="choiceSelected")break;
    const before=history.checkpoints[i]?.state;
    const target=before?.pendingChoice?.options.find(o=>o.optionId===input.optionId)?.targetSceneId;
    if(!before || !target)break;
    const after=history.checkpoints[history.cursor]!.state;
    return rewards.reduce((sum,r)=>r.funds===funds && r.destinations.includes(target) &&
      before.variables[r.progress]===r.count-1 && after.variables[r.progress]===r.count ? sum+r.amount : sum,0);
  }
  return 0;
}

export function checkoutBonus(rewards:ReturnType<typeof storyRewards>,state:RuntimeStateV1|null,funds:string,id:string){
  const option=state?.pendingChoice?.options.find(o=>o.optionId===id && !o.disabled);
  if(!option || !state)return 0;
  return rewards.reduce((sum,r)=>r.funds===funds && r.destinations.includes(option.targetSceneId) &&
    !storyGateReason(r.gate,state.variables)?sum+r.amount:sum,0);
}
