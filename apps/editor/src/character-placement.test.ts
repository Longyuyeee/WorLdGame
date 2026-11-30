import { expect, it } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { inspectDirectiveArguments } from "@world-studio/story-language";
import { DEFAULT_CHARACTER_PLACEMENT as base,placementAnchor,placementArt,placementStageDelta,readCharacterPlacements,validCharacterPlacement,writeCharacterPlacements } from "./character-placement";
import { createStudioSessionFromCanonical } from "./studio-session";
import { motionApplication,motionPreviewProject } from "./motion-presets";
import { compileProject } from "@world-studio/project-compiler";
import type { CharacterStageGeometry } from "./use-character-stage-geometry";
const g:CharacterStageGeometry={path:{originX:200,originY:300,xx:0,xy:.5,yx:-.5,yy:0,stageWidth:1000,stageHeight:500,characterWidth:200,characterHeight:400},art:{originX:100,originY:100,xx:0,xy:1,yx:-2,yy:0},rest:{width:200,height:400,originX:50,originY:100}};
it("compensates anchor translation in unscaled pixels and keeps rotated art fixed, rejecting out-of-stage compensation",()=>{
 const from={...base,x:30,y:70,scale:.8,rotation:30},next=placementAnchor(from,1,.5,g,true);expect(next).toMatchObject({x:40,y:30,anchorX:1,anchorY:.5});expect(placementArt(g,from,next)).toEqual(g.art);
 expect(placementAnchor({...from,x:99},1,.5,g,true)).toEqual({...from,x:99});expect(placementAnchor(from,1,.5,g,false)).toMatchObject({x:30,y:70});
});
it("projects camera-relative movement, doubles art around its CSS origin and rotates without losing its pivot",()=>{
 expect(placementStageDelta(g,{x:-5,y:10})).toEqual({x:20,y:10});expect(placementArt(g,base,{...base,x:60})).toMatchObject({originX:100,originY:150});
 const doubled=placementArt(g,base,{...base,scale:2});expect(doubled).toEqual({originX:300,originY:50,xx:0,xy:2,yx:-4,yy:0});
 const rotated=placementArt(g,base,{...base,rotation:90});expect(rotated.xx).toBeCloseTo(-1);expect(rotated.xy).toBeCloseTo(0);expect(rotated.originX+rotated.xx*50+rotated.yx*100).toBeCloseTo(-100);expect(rotated.originY+rotated.xy*50+rotated.yy*100).toBeCloseTo(150);
});
it("stores reusable placement values across project save/load, rejects invalid libraries and leaves unrelated fields",()=>{
 const p=createProjectTemplate("站位","018f08d8-71a1-7bc2-a627-2f4a843ee150"),next=writeCharacterPlacements(p,[{name:"左侧回应",geometry:{...base,x:20,scale:.8}}]);
 expect(readCharacterPlacements(loadProject(saveProject(next)))).toEqual([{name:"左侧回应",geometry:{...base,x:20,scale:.8}}]);expect(next.scripts).toBe(p.scripts);expect(validCharacterPlacement({...base,x:NaN})).toBe(false);expect(validCharacterPlacement({...base,extra:1})).toBe(false);
 expect(()=>writeCharacterPlacements(p,[{name:"重复",geometry:base},{name:"重复",geometry:base}])).toThrow();expect(()=>readCharacterPlacements({...p,ui:{...p.ui,preservedFields:{characterPlacements:[{name:"坏参数",geometry:{...base,scale:0}}]}}})).toThrow();
});
it("applies geometry with independent phases and restores the original complete actor after a line",()=>{
 const p=createProjectTemplate("placement","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId;
 const statements=createStudioSessionFromCanonical({...p,scripts:{[sceneId]:{schemaVersion:1,sceneId,statements:[{id:"actor",kind:"direction",command:"show",summary:"action=show asset=portrait slot=main x=20 y=90 scale=0.8 motion=breathe motionDuration=2400ms motionStrength=1 motionEasing=linear motionRepeat=1 motionLoop=true"},{id:"line",kind:"narration",textId:"words",text:"line"},{id:"end",kind:"end",endingName:"end"}]}}}).project.scenes[0]!.statements;
 const motion={kind:"none",duration:700,strength:1,easing:"linear",repeat:1,handoff:"phases",phaseModes:{entrance:"keep",idle:"keep",reaction:"cancel",exit:"keep"}} as const;
 const operations=motionApplication(statements,"line",{name:"局部",target:"character",motion},"main",p=>p,"scene",{scope:"line",geometry:{...base,x:65,scale:1.2,rotation:12,anchorX:.3}});
 const insert=operations[0]!,reset=operations[1]!;expect(insert.kind).toBe("insert");if(insert.kind !== "insert" || insert.node.kind !== "directive" || reset.kind !== "insert" || reset.node.kind !== "directive")throw Error("missing cues");
 expect(inspectDirectiveArguments(insert.node.argumentsRaw).parameters).toMatchObject({x:"65",scale:"1.2",rotation:"12",anchorX:"0.3",motionIdleMode:"keep",motionReactionMode:"cancel"});expect(inspectDirectiveArguments(reset.node.argumentsRaw).parameters).toMatchObject({asset:"portrait",x:"20",y:"90",scale:"0.8",motion:"breathe"});
 expect(()=>motionApplication(statements,"line",{name:"局部",target:"character",motion},"main",p=>p,"scene",{geometry:{...base,x:NaN}})).toThrow();
});
it("turns a selected movement into an explicit final placement and retains the scene camera in the muted preview",()=>{
 const p=createProjectTemplate("placement","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId,project={...p,assets:{...p.assets,assets:[{assetId:"portrait",kind:"character"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"actor",kind:"direction",command:"show",summary:"action=show asset=portrait slot=main position=left"},{id:"camera",kind:"direction",command:"camera",summary:"action=move zoom=1.2 rotation=12 duration=0ms"},{id:"move",kind:"direction",command:"show",summary:"action=move slot=main x=40 y=90 duration=800ms transition=slide"},{id:"line",kind:"narration",textId:"words",text:"line"},{id:"end",kind:"end",endingName:"end"}]}}};
 const statements=createStudioSessionFromCanonical(project).project.scenes[0]!.statements,operations=motionApplication(statements,"move",{name:"pose",target:"character",motion:{kind:"none",duration:700,strength:1,easing:"linear",repeat:1}},"main",p=>p,sceneId,{geometry:{...base,x:61.1234,anchorX:.3145}}),first=operations[0]!;
 if(first.kind !== "update")throw Error("expected update");const parameters=inspectDirectiveArguments(String(first.patch.argumentsRaw)).parameters;expect(parameters).toMatchObject({action:"show",asset:"portrait",x:"61.1234",anchorX:"0.3145"});expect(parameters.duration).toBeUndefined();expect(parameters.position).toBeUndefined();
 const preview=motionPreviewProject(project,statements,"move",operations,"character","main")!;expect(preview.scripts[sceneId]!.statements).toContainEqual(expect.objectContaining({id:"camera",command:"camera"}));expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
});
