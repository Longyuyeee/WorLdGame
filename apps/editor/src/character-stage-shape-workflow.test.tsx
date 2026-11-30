import {useMemo,useState} from "react";
import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {createProjectTemplate,type CanonicalProject} from "@world-studio/project-domain";
import {CharacterGroupPerformanceDialog} from "./CharacterGroupPerformanceDialog";
import {createStudioSessionFromCanonical} from "./studio-session";
import {BUILTIN_MOTION_PRESETS,selectedObjectMotion} from "./motion-presets";
import {readCharacterMotionFragments} from "./character-motion-fragments";
import type {PlayerSkinPreview} from "./player-skin-preview";
vi.mock("./player-skin-preview",async importOriginal=>({...await importOriginal<typeof import("./player-skin-preview")>(),PlayerSkinPreview:(p:Parameters<typeof PlayerSkinPreview>[0])=><div>{p.storyPathTools}<pre data-testid="preview">{JSON.stringify(p.storyPreview?.scripts)}</pre>{p.stageShape && <button onClick={()=>p.stageShape!.binding.onChange({...p.stageShape!.binding.shape,x:48,y:-12,rotation:15,scale:1.1})}>模拟松开幅度手柄</button>}{p.stagePivot && <button onClick={()=>p.stagePivot!.binding.onChange({pivotX:25,pivotY:75})}>模拟松开中心手柄</button>}{p.stagePath && <button onClick={()=>p.stagePath!.binding.onChange({...p.stagePath!.binding.path,x:40,y:-8})}>模拟松开路径手柄</button>}</div>}));
const press=(name:string)=>fireEvent.click(screen.getByRole("button",{name})),field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it("targets one reaction segment, previews a still scene, keeps native paused inspection, shares sequence history and persists raw phase geometry before personal speed",async()=>{
 const template=createProjectTemplate("舞台动作","018f08d8-71a1-7bc2-a627-2f4a843ee155"),sceneId=template.manifest.entrySceneId;
 let project:CanonicalProject={...template,assets:{...template.assets,assets:[{assetId:"art",kind:"character",displayName:"小夏"}]},scripts:{[sceneId]:{schemaVersion:1,sceneId,statements:[{id:"show_b",kind:"direction",command:"show",summary:"action=show asset=art slot=b x=40 y=80 scale=0.7 rotation=12 anchorX=0.35 anchorY=0.85 motion=none"},{id:"show_c",kind:"direction",command:"show",summary:"action=show asset=art slot=c x=75 y=85 motion=none"},{id:"line",kind:"narration",textId:"words",text:"一起回应。"},{id:"end",kind:"end",endingName:"完成"}]}}};
 const apply=vi.fn();let serial=0;
 function Host(){const [,refresh]=useState(0),rows=useMemo(()=>createStudioSessionFromCanonical(project).project.scenes[0]!.statements,[project]);return <CharacterGroupPerformanceDialog project={project} statements={rows} sceneId={sceneId} selectedId="line" initialSlot="b" sourceMotion={BUILTIN_MOTION_PRESETS.find(p=>p.name==="左右回应与强调")!.motion} reader={null} createId={p=>`${p}_${++serial}`} onApply={apply} onProjectChange={p=>{project=p;refresh(v=>v+1);}} onClose={()=>{}}/>;}
 render(<Host/>);press("共同效果");field("多人共同效果来源","current");press("逐人检查");press("阶段片段与参数");field("b阶段取用方式","custom");
 const details=screen.getByText("精调这个阶段的动作参数").closest("details")!;details.open=true;fireEvent(details,new Event("toggle"));
 press("编辑第2段反应：点头");press("方向与幅度");await screen.findByRole("button",{name:"在舞台上编辑动作幅度"});press("在舞台上编辑动作幅度");
 expect(screen.getByTestId("preview")).toHaveTextContent("motion=none");expect(screen.getByTestId("preview")).not.toHaveTextContent("motion=shake");expect(screen.getByTestId("preview")).toHaveTextContent("motionReaction=nod");press("模拟松开幅度手柄");expect(screen.getByLabelText("第2段反应横向位移")).toHaveValue(48);
 press("撤销反应编辑");expect(screen.getByLabelText("第2段反应横向位移")).toHaveValue(6);press("重做反应编辑");expect(screen.getByLabelText("第2段反应横向位移")).toHaveValue(48);
 press("动作中心");field("第2段反应动作中心","middle");await screen.findByRole("button",{name:"在舞台上编辑动作中心"});press("在舞台上编辑动作中心");press("模拟松开中心手柄");expect(screen.getByLabelText("第2段反应中心横向")).toHaveValue(25);
 // A closed inspector must release its stage handles; draft data remains available to save.
 details.open=false;fireEvent(details,new Event("toggle"));await waitFor(()=>expect(screen.queryByRole("button",{name:"结束动作中心编辑"})).not.toBeInTheDocument());
 press("将此阶段来源另存为动作片段");field("个人阶段新片段名称","舞台点头");press("保存个人阶段动作片段");const fragment=readCharacterMotionFragments(project).find(f=>f.name==="舞台点头")!;expect(JSON.stringify(fragment)).toContain('"x":48');expect(JSON.stringify(fragment)).toContain('"pivotX":25');
 press("应用多人演出");expect(apply).toHaveBeenCalledOnce();const record=apply.mock.lastCall![1];expect(JSON.stringify(record.effects.b)).toContain('"pivotX":25');expect(JSON.stringify(record.effects)).not.toContain('"c"');
 const ops=apply.mock.lastCall![0];expect(JSON.stringify(ops)).toContain("motionReaction2OffsetX=48");expect(JSON.stringify(ops)).toContain("motionReaction2PivotX=25");expect(JSON.stringify(ops)).not.toContain("slot=c");
 expect(selectedObjectMotion(createStudioSessionFromCanonical(project).project.scenes[0]!.statements,"line","character","b")).toBeUndefined();
});
