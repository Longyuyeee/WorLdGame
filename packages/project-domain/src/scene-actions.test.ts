import {describe,expect,it} from "vitest";
import {applyActivityBoard,readActivityBoard,sceneActionPlacements,sceneActionBox,type ActivityBoard} from "./activity-board";
import {createProjectTemplate} from "./project-lifecycle";

describe("journal scene actions",()=>{
  it("keeps the touch area within the stage, clear of status and objective text",()=>{
    expect(sceneActionBox({x:0,y:100,width:80,height:20})).toEqual({x:16,y:69,width:32,height:20});
    expect(sceneActionBox({x:100,y:0})).toEqual({x:92,y:21,width:16,height:16});
  });
  it("lets mutually exclusive actions share a prop without obscuring a live choice",()=>{
    const board:ActivityBoard={layout:"journal",back:"end",scenePanel:"left",notes:{},currency:"元",day:"",funds:"",
      startDate:"2026-04-30",sceneActions:{work:{x:21,y:55},claim:{x:24,y:50},map:{x:60,y:21}}};
    expect(sceneActionPlacements(board,["claim","map"]).map(p=>p?.x)).toEqual([24,60]);
    expect(sceneActionPlacements(board,["work","claim","map","end"]).map(p=>p?.x)).toEqual([21,undefined,60,undefined]);
  });
  it("persists only current non-return choices on journal panels",()=>{
    const project=createProjectTemplate("手记","018f08d8-71a1-7bc2-9827-2f4a843ee583");
    const sceneId=project.scenes[0]!.id;
    const scope={sceneId,choiceId:"actions"};
    const original=project.scripts[sceneId]!;
    const story={...project,scripts:{...project.scripts,[sceneId]:{...original,statements:[
      {kind:"choice" as const,id:scope.choiceId,prompt:"今天",options:[
        {id:"work",label:"核票"},{id:"end",label:"回家"},{id:"pack",label:"背包"}
      ]}
    ]}}};
    const board:ActivityBoard={layout:"journal",back:"end",scenePanel:"left",notes:{},currency:"元",day:"",funds:"",
      startDate:"2026-04-30",sceneActions:{work:{x:28,y:55},removed:{x:35,y:45},end:{x:70,y:62},pack:{x:202,y:61}}};
    const roundTrip=(b:ActivityBoard)=>readActivityBoard(applyActivityBoard(story,scope,b),scope,true);
    expect(roundTrip(board)?.sceneActions).toEqual({work:{x:28,y:55,width:16,height:16}});
    expect(roundTrip({...board,layout:"counter"})?.sceneActions).toBeUndefined();
    const missions:ActivityBoard={...board,layout:"map",contactBookLayout:"missions",missionDisplay:"overlay"};
    expect(roundTrip(missions)?.missionDisplay).toBe("overlay");
    expect(roundTrip({...board,missionDisplay:"overlay"})?.missionDisplay).toBeUndefined();
    const {scenePanel,...plain}=board;
    expect(roundTrip(plain)?.sceneActions).toBeUndefined();
    expect(story.scripts[sceneId]!.statements[0]!.options).toHaveLength(3);
  });
});
