import { useMemo, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject, type CanonicalProject } from "@world-studio/project-domain";
import { CharacterGroupPerformanceDialog } from "./CharacterGroupPerformanceDialog";
import { createStudioSessionFromCanonical } from "./studio-session";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";
import { writeCharacterSelectionGroups } from "./character-arrangement-selection";
import { readCharacterArrangementLocks, writeCharacterArrangementLocks } from "./character-arrangement-locks";
import { readGroupPerformances } from "./character-group-performance";
import {commitGroupEdit,readGroupEdits} from "./character-group-editing";
import {selectedObjectMotion} from "./motion-presets";
vi.mock("./player-skin-preview",async importOriginal=>({...await importOriginal<typeof import("./player-skin-preview")>(),PlayerSkinPreview:({storyPreview}:{storyPreview:CanonicalProject|null})=><pre data-testid="group-preview">{JSON.stringify(storyPreview?.scripts)}</pre>}));
function fixture(){const p=createProjectTemplate("人物组","018f08d8-71a1-7bc2-a627-2f4a843ee155"),sceneId=p.manifest.entrySceneId;
 const project={...p,assets:{...p.assets,assets:[{assetId:"art",kind:"character",displayName:"小夏"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[
 ...["a","b","c"].map((slot,i)=>({id:`show_${slot}`,kind:"direction",command:"show",summary:`action=show asset=art slot=${slot} x=${20+i*30} y=80 z=${30-i*10} motion=${i === 2?"none":"float"}${i === 2?"":" motionDuration=3000ms motionLoop=true"}`})),{id:"line",kind:"narration",textId:"words",text:"一起回应。"},{id:"end",kind:"end",endingName:"完成"}]}}};
 return writeCharacterSelectionGroups(writeCharacterArrangementLocks(project,[{sceneId,slot:"a",assetId:"art"}]),[{name:"全员",sceneId,members:["a","b","c"].map(slot=>({slot,assetId:"art"})),reference:"a"}]);}
function host(initialSlots?: readonly string[]){const apply=vi.fn(),save=vi.fn();let serial=0;function Host(){const [project,setProject]=useState<CanonicalProject>(fixture()),rows=useMemo(()=>createStudioSessionFromCanonical(project).project.scenes[0]!.statements,[project.scripts]);return <CharacterGroupPerformanceDialog project={project} statements={rows} sceneId={project.manifest.entrySceneId} selectedId="line" initialSlot={initialSlots?.[0] ?? "a"} {...(initialSlots ? {initialSlots} : {})} sourceMotion={BUILTIN_MOTION_PRESETS.find(p=>p.name === "持续呼吸")!.motion} reader={null} createId={p=>`${p}_${++serial}`} onApply={apply} onProjectChange={p=>{save(p);setProject(p);}} onClose={()=>{}}/>;}render(<Host/>);return {apply,save};}
const press=(name:string)=>fireEvent.click(screen.getByRole("button",{name})),field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it("uses the stage selection immediately and compares one actor's original and candidate before applying", () => {
 const h = host(["c", "b"]);
 expect(screen.getByRole("button", {name:"共同效果"})).toHaveAttribute("aria-pressed", "true");
 expect(screen.getByText("2人参与")).toBeInTheDocument();
 field("多人共同效果来源", "current");
 press("逐人检查");
 expect(screen.getByLabelText("多人检查人物")).toHaveValue("c");
 field("c单独持续表现", "keep");
 field("多人检查人物", "b");
 fireEvent.click(screen.getByLabelText("仅试看检查人物"));
 expect(screen.getByTestId("group-preview")).not.toHaveTextContent("slot=c");
 expect(screen.getByTestId("group-preview")).toHaveTextContent("motion_cue_group_preview");
 press("原演出");
 expect(screen.getByTestId("group-preview")).not.toHaveTextContent("motion_cue_group_preview");
 expect(screen.getByTestId("group-preview")).toHaveTextContent("motion=float");
 expect(h.apply).not.toHaveBeenCalled();
 press("取用结果");
 press("应用多人演出");
 const [operations] = h.apply.mock.lastCall!;
 expect(operations).toHaveLength(1);
 expect(JSON.stringify(operations)).toContain("slot=b");
});
it("takes a saved group, skips locks, diagnoses one incompatible member, overrides locally and reuses a saved plan",()=>{
 const h=host();expect(screen.getByLabelText("演出选择：小夏 · a")).toBeDisabled();fireEvent.click(screen.getByText("常用人物组 · 1组"));press("选取人物组：全员");expect(screen.getByLabelText("演出选择：小夏 · b")).toBeChecked();expect(screen.getByLabelText("演出选择：小夏 · c")).toBeChecked();press("共同效果");field("多人共同效果来源","current");fireEvent.click(screen.getByRole("button",{name:"多人取用持续表现"}));field("多人阶段取用内容","rhythm");expect(screen.getByRole("alert")).toHaveTextContent("小夏 · c");expect(screen.getByRole("button",{name:"应用多人演出"})).toBeDisabled();expect(h.apply).not.toHaveBeenCalled();
 press("逐人检查");field("多人检查人物","c");field("c单独持续表现","keep");expect(screen.queryByRole("alert")).not.toBeInTheDocument();expect(screen.getByRole("button",{name:"应用多人演出"})).toBeEnabled();fireEvent.click(screen.getByLabelText("仅试看检查人物"));expect(screen.getByTestId("group-preview").textContent).not.toContain("slot=b");fireEvent.click(screen.getByLabelText("仅试看检查人物"));
 press("保存复用");field("多人演出方案名称","共同节奏");press("保存多人演出方案");expect(readGroupPerformances(h.save.mock.lastCall![0])).toMatchObject([{name:"共同节奏",rules:{idle:{content:"rhythm"}}}]);expect(readCharacterArrangementLocks(h.save.mock.lastCall![0])).toHaveLength(1);expect(h.apply).not.toHaveBeenCalled();press("取用多人演出方案：共同节奏");press("应用多人演出");expect(h.apply).toHaveBeenCalledOnce();expect(h.apply.mock.lastCall![0]).toHaveLength(1);expect(JSON.stringify(h.apply.mock.lastCall![0])).toContain("slot=b");expect(JSON.stringify(h.apply.mock.lastCall![0])).not.toContain("slot=a");expect(screen.getByRole("status")).toHaveTextContent("已一次应用1人");
});
it("retains all draft rules and personal overrides after a rejected atomic apply",()=>{
 const h=host();h.apply.mockImplementationOnce(()=>{throw Error("事务被拒绝");});press("选择全部可编辑人物");press("共同效果");field("多人共同效果来源",String(BUILTIN_MOTION_PRESETS.filter(p=>p.target === "character").findIndex(p=>p.name === "呼吸中的轻轻点头")));field("多人演出作用范围","line");press("逐人检查");field("多人检查人物","b");field("b单独人物反应","cancel");press("应用多人演出");expect(screen.getByRole("status")).toHaveTextContent("事务被拒绝");expect(screen.getByLabelText("b单独人物反应")).toHaveValue("cancel");expect(screen.getByRole("button",{name:"放弃多人草稿并返回"})).toBeInTheDocument();press("应用多人演出");expect(h.apply).toHaveBeenCalledTimes(2);expect(h.apply.mock.lastCall![0]).toHaveLength(4);expect(h.save).not.toHaveBeenCalled();
});
it("edits common timing, reorders actors, retains personal overrides when reusing a plan and rejects invalid timing before apply",()=>{
 const h=host();press("选择全部可编辑人物");press("共同效果");field("多人共同效果来源",String(BUILTIN_MOTION_PRESETS.filter(p=>p.target === "character").findIndex(p=>p.name === "呼吸中的轻轻点头")));press("节奏顺序");field("多人共同播放速度","120");press("依次错开200ms");press("调整演出顺序与个人节奏 →");field("b演出时间偏移","100");field("b个人速度方式","custom");field("b演出播放速度","150");press("提前演出顺序：c");expect(screen.getByLabelText("b阶段时间计划")).toHaveTextContent("300–1900ms");expect(screen.getByLabelText("c阶段时间计划")).toHaveTextContent("0–2000ms");
 field("c演出时间偏移","-1");expect(screen.getByRole("alert")).toHaveTextContent("小夏 · c");expect(screen.getByRole("button",{name:"应用多人演出"})).toBeDisabled();expect(h.apply).not.toHaveBeenCalled();field("c演出时间偏移","0");
 press("保存复用");field("多人演出方案名称","错峰与共同速度");press("保存多人演出方案");expect(readGroupPerformances(h.save.mock.lastCall![0])[0]!.timing).toEqual({speed:120,stagger:200,phases:["entrance","idle","reaction","exit"]});expect(JSON.stringify(readGroupPerformances(h.save.mock.lastCall![0]))).not.toContain('"offset"');press("取用多人演出方案：错峰与共同速度");press("节奏顺序");press("调整演出顺序与个人节奏 →");expect(screen.getByLabelText("b演出时间偏移")).toHaveValue(100);expect(screen.getByLabelText("b演出播放速度")).toHaveValue(150);expect(screen.getByLabelText("b阶段时间计划")).toHaveTextContent("300–1900ms");press("应用多人演出");expect(h.apply).toHaveBeenCalledOnce();expect(JSON.stringify(h.apply.mock.lastCall![0])).toContain("motionDuration=1600ms");expect(JSON.stringify(h.apply.mock.lastCall![0])).toContain("motionIdleDelay=300ms");
});
it("reopens the applied scene with ordered people, local stage timing and overrides, then edits only one phase",()=>{
 let canonical=fixture(),session=createStudioSessionFromCanonical(canonical),serial=0;
 function Host(){const [,refresh]=useState(0);return <CharacterGroupPerformanceDialog project={canonical} statements={session.project.scenes[0]!.statements} sceneId={canonical.manifest.entrySceneId} selectedId="line" initialSlot="b" sourceMotion={BUILTIN_MOTION_PRESETS.find(p=>p.name==="持续呼吸")!.motion} reader={null} createId={p=>`${p}_${++serial}`} onApply={(operations,edit)=>{if(!edit)throw Error("Missing editing record");const result=commitGroupEdit(canonical,session,{type:"p0-batch",commandId:`cmd_${++serial}`,operations,selectedStatementId:"line",groupPerformanceEdit:edit});canonical=result.project;session=result.session;refresh(v=>v+1);}} onProjectChange={p=>{canonical=p;refresh(v=>v+1);}} onClose={()=>{}}/>;}
 const first=render(<Host/>);press("选择全部可编辑人物");press("共同效果");field("多人共同效果来源",String(BUILTIN_MOTION_PRESETS.filter(p=>p.target==="character").findIndex(p=>p.name==="呼吸中的轻轻点头")));press("节奏顺序");field("多人共同播放速度","125");press("依次错开200ms");press("调整演出顺序与个人节奏 →");press("提前演出顺序：c");field("b演出时间偏移","100");field("b个人速度方式","custom");field("b演出播放速度","150");field("b人物反应速度方式","custom");field("b人物反应播放速度","200");field("b人物反应额外偏移","50");press("逐人检查");field("多人检查人物","c");field("c单独人物反应","cancel");press("应用多人演出");expect(screen.getByRole("status")).toHaveTextContent("本句编排已记住");expect(readGroupEdits(canonical)[0]!.actors.map(a=>a.slot)).toEqual(["c","b"]);
 const before=selectedObjectMotion(session.project.scenes[0]!.statements,"line","character","b")!;first.unmount();canonical=loadProject(saveProject(canonical));session=createStudioSessionFromCanonical(canonical);render(<Host/>);expect(screen.getByRole("note")).toHaveTextContent("已恢复本句编排");expect(screen.getByLabelText("演出选择：小夏 · b")).toBeChecked();expect(screen.getByLabelText("演出选择：小夏 · c")).toBeChecked();press("节奏顺序");expect(screen.getByLabelText("多人共同播放速度")).toHaveValue(125);press("调整演出顺序与个人节奏 →");expect(screen.getByLabelText("b演出播放速度")).toHaveValue(150);expect(screen.getByLabelText("b人物反应播放速度")).toHaveValue(200);expect(screen.getByLabelText("b人物反应额外偏移")).toHaveValue(50);
 field("b人物反应播放速度","0");expect(screen.getByRole("button",{name:"应用多人演出"})).toBeDisabled();expect(screen.getByLabelText("b人物反应播放速度")).toBeEnabled();field("b人物反应播放速度","250");expect(screen.queryByRole("alert")).not.toBeInTheDocument();press("应用多人演出");const after=selectedObjectMotion(session.project.scenes[0]!.statements,"line","character","b")!;expect(after.duration).toBe(before.duration);expect(after.composition?.reaction?.duration).toBe(240);expect(readGroupEdits(canonical)).toHaveLength(2);press("逐人检查");field("多人检查人物","c");expect(screen.getByLabelText("c单独人物反应")).toHaveValue("cancel");
});
