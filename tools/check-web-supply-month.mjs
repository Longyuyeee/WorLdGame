// Replays the public choices in the editable archive. No save or HTML is patched.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer } from "vite";

const base="evidence/web-supply/";
const server=await createServer({
  configFile:false, appType:"custom", logLevel:"error",
  server:{middlewareMode:true,hmr:false,watch:null},ssr:{noExternal:/^@world-studio\//},
  optimizeDeps:{noDiscovery:true}
});
try {
  const load=name=>server.ssrLoadModule("/packages/"+name+"/src/index.ts");
  const {loadProject,importProjectBinaryZip,readActivityBoard,readActivityCalendar,activitySummaryRows,
    contactWeek,dutyDate,resolveActivityRoster,activityMapStatus}=await load("project-domain");
  const {compileProject}=await load("project-compiler");
  const {createRuntimeState,runRuntime,createRuntimeSaveV1,loadRuntimeSaveV1}=await load("runtime");
  const archive=importProjectBinaryZip(new Uint8Array(readFileSync(base+"海岬夜班-动态货架.zip")));
  const project=loadProject(Object.fromEntries(Object.entries(archive).filter(([path])=>!path.startsWith(".world-assets/"))
    .map(([path,bytes])=>[path,new TextDecoder("utf-8",{fatal:true}).decode(bytes)])));
  const compiled=compileProject(project);
  assert.ok(compiled.ok, JSON.stringify(compiled.diagnostics)?.slice(0,300));
  const program=compiled.artifacts.story;
  const calendar=readActivityCalendar(project);
  const map=readActivityBoard(project,{sceneId:"station_map",choiceId:"destinations"},true);
  const summary=readActivityBoard(project,{sceneId:"night",choiceId:"end_day"},true).summary;
  const options=project.scripts.station_map.statements.at(-1).options.map(o=>({optionId:o.id,label:o.label}));
  function start(extra={}) {
    const created=createRuntimeState(program,{executionId:"month",buildId:"supply",...extra});
    assert.ok(created.ok,JSON.stringify(created.diagnostics)?.slice(0,200));
    return untilChoice(created.state);
  }
  function untilChoice(state,input) {
    for(let i=0;i<100;i++){
      const event=runRuntime(program,state,input ? {input} : {});
      assert.equal(event.diagnostics.length,0,JSON.stringify(event.diagnostics).slice(0,240));
      state=event.state;
      if(state.pendingChoice)return state;
      input=undefined;
    }
    throw Error("No choice at "+state.cursor.sceneId);
  }
  function choose(state,...ids){
    for(const optionId of ids){
      const {requestId,instructionId,expectedStateRevision,logicalSequence,options}=state.pendingChoice;
      const valid=options.filter(o=>!o.disabled).map(o=>o.optionId);
      assert.ok(valid.includes(optionId),state.cursor.sceneId+" needs "+optionId+", available "+valid);
      state=untilChoice(state,{schemaVersion:1,kind:"choiceSelected",inputId:"action-"+logicalSequence,executionId:state.executionId,
        requestId,instructionId,expectedStateRevision,logicalSequence,optionId});
    }
    return state;
  }
  function roundTrip(state) {
    const saved=createRuntimeSaveV1(program,state);
    assert.ok(saved.ok,JSON.stringify(saved.diagnostics));
    const loaded=loadRuntimeSaveV1(program,saved.serialized,{expectedBuildId:"supply",currentMetaProgress:state.metaProgress});
    assert.ok(loaded.ok,JSON.stringify(loaded.diagnostics));
    assert.deepEqual(loaded.state.variables,state.variables);
    return loaded.state;
  }

  // Check the authored overnight scene against the capped, surplus and locked cases.
  for(const [before,shifts,after] of [[1,1,2],[3,1,3],[0,0,0],[1,0,1]]) {
    const morning=start({entrySceneId:"morning",initialVariables:{paper_left:before,correct_shifts:shifts}});
    assert.equal(morning.variables.paper_left,after);
    assert.equal(morning.variables.elapsed,1);
  }
  function runMonth(restore) {
    let state=choose(start(),"answer_shift");
    const ledger=[];
    for(let day=0;day<=32;day++){
      if(day===0) state=choose(state,"first_work","north","payday_shop","paper","leave","kiosk","tea","leave","quarters");
      if(day===1) state=choose(state,"open_map","wait_next_shift","kiosk","leave","intake_paper","deliver","turn_in_done","quarters");
      if(day===2) state=choose(state,"open_map","wait_next_shift","kiosk","leave","intake_tea","deliver_tea","hand_tea_story","read_the_note","done_the_note","quarters");
      if(restore && day===15)state=roundTrip(state);
      const v=state.variables;
      const date=new Date(Date.UTC(2026,3,30+day));
      const iso=date.toISOString().slice(0,10);
      const today={...v,hour:12};
      const post=dutyDate({...calendar,...contactWeek(map.contacts.dispatch),start:"",end:""},today);
      const expectedOpen=day===1 ? false : day===2 || ![0,6].includes(date.getUTCDay());
      assert.equal(post.iso,iso);
      assert.equal(post.open,expectedOpen,iso);
      // Test published staffing at both hours without consuming a daily job.
      const roster=hour=>resolveActivityRoster(map,calendar,options,{...v,hour}).contacts;
      const noon=activityMapStatus(roster(12).intake_paper,false,calendar,today,"zh-CN");
      const late=roster(16).intake_paper.onDutyElsewhere;
      assert.equal(roster(16).relay_paper.onDutyElsewhere,undefined);
      assert.equal(noon,"16:00 结束");
      assert.equal(late,"灯塔邮亭");
      const observed=[v.elapsed,v.cash,v.story_step_1,v.story_step_2,v.delivered,v.correct_shifts,v.paper_left,v.tea_left,
        v.tea_order,v.delivery,v.shifts];
      assert.deepEqual(observed,[day,[5,17][day]??31,Math.min(4,day+2),0,Math.min(day,2),1,day===0?0:2,day<2?1:3,
        1-day%2,day===1||day===2?0:1,day===0?0:1],iso);
      ledger.push([iso,post.open?"上班":"休息",noon,late,...observed]);
      if(day===32)break;
      state=choose(state,"sleep");
      const rows=activitySummaryRows(summary,state.variables);
      state=choose(state,"rest");
      const stockRows=rows.filter(r=>r.label.startsWith("商店"));
      assert.equal(stockRows.length,2);
      for(const row of stockRows){
        const id=summary.rows.find(r=>r.label===row.label).variable;
        assert.equal(state.variables[id],row.next??row.current,iso+" "+row.label);
      }
    }
    return ledger;
  }
  const continuous=runMonth(false);
  assert.deepEqual(runMonth(true),continuous);
  const header="日期,邮务员,站台交班,16时转岗,已过天数,余额,主线,支线,累计交付,核票次数,货架票纸,货架热茶,收茶任务,可交付,可上工";
  writeFileSync(base+"逐日核对.csv","\uFEFF"+[header,...continuous.map(r=>r.join(","))].join("\n")+"\n");
  console.log("33 days matched with and without May 15 save/load");
} finally { await server.close(); }
