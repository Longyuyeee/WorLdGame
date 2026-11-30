import {expect,it} from "vitest";
import {createProjectTemplate} from "@world-studio/project-domain";
import {arrangementActors} from "./character-arrangement";
import {BUILTIN_MOTION_PRESETS} from "./motion-presets";
import {groupPerformanceApplication,groupPerformanceRules} from "./character-group-performance";
import {createStudioSessionFromCanonical} from "./studio-session";
import {exportGroupCasts,importGroupCasts,reuseGroupCast,DEFAULT_CAST_REUSE,validGroupCast,type CharacterGroupCast} from "./character-group-cast";
import {addCastRole,castEditIssues,castEditKey,castRoleChanges,cloneCast,createEmptyGroupCast,moveCastRole,removeCastRole,saveEditedGroupCast} from "./group-cast-editing";
const source=BUILTIN_MOTION_PRESETS.find(p=>p.name==="呼吸中的轻轻点头")!.motion;
const base:CharacterGroupCast={version:1,name:"双人回应",recipe:{name:"共同回应",source,rules:groupPerformanceRules(source),scope:"keep",timing:{speed:125,stagger:200,phases:["entrance","idle","reaction","exit"]}},roles:[{key:"one",label:"应答",timing:{offset:100,speed:150,phases:{reaction:{speed:200,offset:50}}},effects:{source,sourceName:"独立回应",rules:groupPerformanceRules(source)}},{key:"two",label:"旁观"}]};
it("adds a portable empty role, independently copies nested settings, moves stable keys, and guards role count",()=>{
 let value=createEmptyGroupCast(base.recipe,"new","新演出");expect(value.roles).toEqual([{key:"new",label:"角色位1"}]);value=addCastRole(value,"extra");expect(validGroupCast(value)).toBe(true);
 const copy=addCastRole(base,"copy","one");expect(copy.roles.map(r=>r.key)).toEqual(["one","copy","two"]);expect(copy.roles[1]!.label).toBe("应答（副本1）");expect(copy.roles[1]!.effects).toEqual(base.roles[0]!.effects);expect(copy.roles[1]!.effects).not.toBe(base.roles[0]!.effects);
 expect(moveCastRole(copy,"copy",-1).roles.map(r=>r.key)).toEqual(["copy","one","two"]);expect(removeCastRole(copy,"one").roles.map(r=>r.key)).toEqual(["copy","two"]);expect(base.roles.map(r=>r.key)).toEqual(["one","two"]);
 expect(()=>removeCastRole(createEmptyGroupCast(base.recipe,"single"),"single")).toThrow("至少");expect(()=>addCastRole(base,"one")).toThrow("冲突");expect(()=>addCastRole({...base,roles:Array.from({length:24},(_,i)=>({key:`key${i}`,label:`人物${i}`}))},"new")).toThrow("最多24");
});
it("retains incomplete numbers during copy and reports invalid names and settings before saving",()=>{
 const invalid={...base,roles:[{...base.roles[0]!,timing:{offset:NaN}},{...base.roles[1]!,label:"应答"}]},copied=addCastRole(invalid,"copy","one");expect(Number.isNaN(copied.roles[1]!.timing!.offset)).toBe(true);expect(castEditKey(NaN)).not.toBe(castEditKey(null));expect(castEditIssues(invalid)).toContain("角色位名称“应答”重复。");expect(()=>saveEditedGroupCast([base],base,invalid)).toThrow();expect(base.roles[0]!.timing!.offset).toBe(100);
});
it("saves updates or named copies atomically, handles reordered object keys, collisions and stale library content",()=>{
 const normalized=JSON.parse(JSON.stringify(base,(_k,v)=>v && typeof v==="object" && !Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v));expect(castEditKey(normalized)).toBe(castEditKey(base));
 const edited={...cloneCast(base),name:"新的双人回应"},saved=saveEditedGroupCast([normalized],base,edited);expect(saved.library).toEqual([edited]);expect(base.name).toBe("双人回应");
 const copy=saveEditedGroupCast([base],base,base,true);expect(copy.stored.name).toBe("双人回应（副本1）");expect(copy.library[0]).toBe(base);
 expect(()=>saveEditedGroupCast([{...base,name:"已改名"}],base,edited)).toThrow("已变化");expect(()=>saveEditedGroupCast([base,{...base,name:edited.name}],base,edited)).toThrow("同名");expect(saveEditedGroupCast([],base,edited,true).stored.name).toBe(edited.name);
 expect(()=>saveEditedGroupCast(Array.from({length:32},(_,i)=>({...base,name:`方案${i}`})),null,edited)).toThrow("32");
});
it("compares additions, removal, order and per-role changes by stable key",()=>{
 let value=moveCastRole(base,"two",-1);value=addCastRole(value,"copy","one");value=removeCastRole(value,"two");value={...value,roles:value.roles.map(r=>r.key==="one"?{...r,label:"新的应答",timing:{offset:250}}:r)};
 const changes=castRoleChanges(base,value);expect(changes.find(c=>c.key==="two")!.changes).toEqual(["移除"]);expect(changes.find(c=>c.key==="copy")!.changes).toEqual(["新增"]);expect(changes.find(c=>c.key==="one")!.changes).toEqual(["名称","个人节奏"]);
});
it("round trips edited keys through files and uses the new role order for native staggered cues without changing actor identities",()=>{
 const p=createProjectTemplate("角色位","018f08d8-71a1-7bc2-a627-2f4a843ee155"),id=p.manifest.entrySceneId,project={...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[...["left","right"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`action=show asset=art slot=${slot} x=${20+i*50} y=80 motion=none`})),{id:"line",kind:"narration",textId:"words",text:"回应。"},{id:"end",kind:"end",endingName:"完成"}]}}},rows=createStudioSessionFromCanonical(project).project.scenes[0]!.statements;
 const reordered=importGroupCasts(exportGroupCasts([moveCastRole(base,"two",-1)]))[0]!,taken=reuseGroupCast(reordered,{one:{slot:"left",assetId:"art"},two:{slot:"right",assetId:"art"}},arrangementActors(project,rows,"line"),[],DEFAULT_CAST_REUSE,{recipe:base.recipe,slots:["left","right"],overrides:{},timing:{}});
 expect(taken.slots).toEqual(["right","left"]);let serial=0;const plan=groupPerformanceApplication(project,rows,"line",id,taken.slots,taken.recipe,taken.overrides,p=>`${p}_${++serial}`,taken.timing,[],taken.effects);expect(plan.results.map(r=>r.rank)).toEqual([0,1]);expect(plan.results[1]!.motion.composition?.idleDelay).toBe(300);expect(JSON.stringify(plan.operations)).toContain("asset=art slot=left");expect(JSON.stringify(plan.operations)).not.toContain("slot=one");
});
