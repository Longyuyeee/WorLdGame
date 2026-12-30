import { expect, it } from "vitest";
import { activityWeekClosure, activityScheduleChoices, applyActivityBoard, applyActivityCalendar, readActivityBoard, saveProject, loadProject, migrateS0Project, onShift, type ActivityBoard } from "@world-studio/project-domain";
import { evaluateRuntimeExpressionV1 } from "@world-studio/runtime";
import { compileProjectIncremental } from "@world-studio/project-compiler";

it("keeps the contact book and compiled map entrance in agreement across midnight", () => {
  const sceneId="map";
  const base=loadProject(migrateS0Project({schemaVersion:0,id:"duty_hours",title:"排班检查",entrySceneId:sceneId,characters:[],
    scenes:[
      {id:sceneId,title:"地图",statements:[{kind:"choice",id:"places",prompt:"去哪儿",options:[
        {id:"window",label:"收件窗",targetSceneId:"handover",enabledWhen:"orders == 1 || orders == 2"}]}]},
      {id:"handover",title:"签收",statements:[{id:"finish",kind:"end",endingName:"签收"}]}
    ]
  }).files);
  const project=applyActivityCalendar({...base,
    characters:{...base.characters,characters:[{id:"clerk",displayName:"值班员"}]},
    variables:{...base.variables,variables:["hour","start","end","orders","day","appointment"].map(id=>({id,name:id,type:"number",defaultValue:0}))}
  },{day:"",startDate:"2026-04-30",hour:"hour"});
  const scheduled=applyActivityBoard(project,{sceneId,choiceId:"places"},{
    layout:"map",day:"",funds:"",back:"",currency:"",notes:{},startDate:"",sharedCalendar:true,
    contacts:{window:{name:"值班员",task:"收件",schedule:"",remaining:"orders",shift:{person:"clerk",start:"start",end:"end"}}}
  });
  const result=compileProjectIncremental(scheduled);
  expect(result.diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  const [option]=result.cache.scenes[sceneId]!.scene.instructions[0]!.operands.options as {enabledWhenAst:unknown}[];
  for (const [start,end,hour,orders,open] of [
    [20,6,20,1,true],[20,6,0,2,true],[20,6,5.5,1,true],[20,6,6,2,false],
    [20,6,21,0,false],[8,24,23.5,1,true],[8,24,24,1,false],[8,8,8,1,false],[8,25,12,1,false]
  ] as const) {
    expect(onShift(hour,start,end) && orders>0).toBe(open);
    expect(evaluateRuntimeExpressionV1(option!.enabledWhenAst,{hour,start,end,orders})).toMatchObject({ok:true,value:open});
  }
  const futureBoard = {
    layout:"map" as const, day:"", funds:"", back:"", currency:"", notes:{}, startDate:"", sharedCalendar:true as const,
    contacts:{window:{name:"值班员",task:"归档",schedule:"",remaining:"orders",shift:{person:"clerk",start:"start",end:"end",firstDay:"appointment"}}}
  };
  expect(()=>applyActivityBoard(project,{sceneId,choiceId:"places"},futureBoard)).toThrow(/已过天数/);
  const calendar=applyActivityCalendar(project,{day:"day",hour:"hour",startDate:"2026-04-30"});
  const scope={sceneId,choiceId:"places"};
  const portrait={...futureBoard.contacts.window,portraitZoom:2.5,portraitCrop:{x:25,y:0}};
  const board:ActivityBoard={...futureBoard,contacts:{window:portrait},mapMarkers:"building",mapSigns:"schedule",
    contactBookLayout:"missions",missionBrief:true,mapPeople:true};
  const restored=readActivityBoard(loadProject(saveProject(applyActivityBoard(calendar,scope,board))),scope,true);
  expect(restored?.mapPeople).toBe(true);
  expect(restored?.contacts?.window?.portraitCrop).toEqual({x:25,y:0});
  expect(readActivityBoard(applyActivityBoard(calendar,scope,{...board,mapSigns:"names"}),scope)?.mapPeople).toBeUndefined();
  expect(()=>applyActivityBoard(calendar,scope,{...board,contacts:{window:{...portrait,portraitCrop:{x:101,y:0}}}})).toThrow(/取景/);
  const dated=applyActivityBoard(calendar,{sceneId,choiceId:"places"},futureBoard);
  const compiled=compileProjectIncremental(dated);
  expect(compiled.diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  const [entrance]=compiled.cache.scenes[sceneId]!.scene.instructions[0]!.operands.options as {enabledWhenAst:unknown}[];
  for(const [day,appointment,hour,orders,open] of [[1,2,8,1,false],[2,2,8,1,true],[3,2,11,1,true],[2,2,12,1,false],[2,2,8,0,false],[3,-1,8,1,false]] as const){
    expect(evaluateRuntimeExpressionV1(entrance!.enabledWhenAst,{day,appointment,hour,orders,start:8,end:12})).toMatchObject({ok:true,value:open});
  }
  for(const [day,hour,open] of [[2,5,false],[2,20,true],[3,5,true],[3,6,false]] as const){
    expect(evaluateRuntimeExpressionV1(entrance!.enabledWhenAst,{day,appointment:2,hour,orders:1,start:20,end:6})).toMatchObject({ok:true,value:open});
  }
});

it("compares the time left on an overnight shift with the selected activity's cost",()=>{
  const board:ActivityBoard={layout:"map",day:"",funds:"",back:"",currency:"",notes:{},startDate:"",contacts:{
    ferry:{name:"渡口",task:"取信",remaining:"letters",schedule:"",shift:{person:"clerk",start:"20",end:"2",durationHours:"1"}},
    desk:{name:"值班室",task:"值班",remaining:"",schedule:"",shift:{person:"cashier",start:"20",end:"6",durationHours:"hours"}}
  }};
  const ferry={optionId:"ferry",label:"渡口"}, desk={optionId:"desk",label:"值班室"};
  const compare=(hours:number,letters=1,disabled=false)=>activityScheduleChoices(board,[ferry,{...desk,disabled}],{hours,letters},23,"ferry");
  expect(compare(2)).toEqual([]);
  expect(compare(3).map(x=>[x.optionId,x.misses])).toEqual([["ferry",[]],["desk",["取信"]]]);
  expect(compare(3,0)).toEqual([]);
  expect(compare(3,1,true)).toEqual([]);
});

it("attributes a Friday night shift to Friday across the April month boundary",()=>{
  const rule={weekdays:[5],startDate:"2026-04-30",day:"day",hour:"clock",start:"20",end:"6"};
  const closed=(day:number,clock:number)=>activityWeekClosure(rule,{day,clock});
  expect(closed(0,22)).toContain("05/01");
  expect(closed(1,2)).toContain("今天 20:00");
  expect(closed(1,20)).toBeUndefined();
  expect(closed(2,5)).toBeUndefined();
  expect(closed(2,6)).toContain("05/08");
});
