import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {DEFAULT_CHARACTER_PLACEMENT as base} from "./character-placement";
import {arrangementApplication,arrangementPreview,readCharacterArrangements,writeCharacterArrangements,type ArrangementActor} from "./character-arrangement";
import {ARRANGEMENT_REUSE_FIELDS,DEFAULT_ARRANGEMENT_TRANSFORM,arrangementTransformOrigin,reuseArrangementFields,transformArrangement} from "./character-arrangement-transform";
const values={a:{...base,x:40,y:50},b:{...base,x:60,y:50},unselected:{...base,x:80,y:80}},metrics={ratio:2,offsets:{a:{x:0,y:0},b:{x:0,y:0}}},options=DEFAULT_ARRANGEMENT_TRANSFORM;
it("scales and rotates in stage pixel proportions, independently controls art size/orientation and preserves other actors/anchors",()=>{
 const n=transformArrangement(values,["a","b"],metrics,{x:50,y:50},.5,90,options);
 expect(n).toEqual({a:{...values.a,x:50,y:40,scale:.5,rotation:90},b:{...values.b,x:50,y:60,scale:.5,rotation:90},unselected:values.unselected});expect(values.a.x).toBe(40);expect(n.unselected).toBe(values.unselected);
 const positions=transformArrangement(values,["a","b"],metrics,{x:50,y:50},.5,90,{scalePortraits:false,rotatePortraits:false});expect(positions.a).toEqual({...values.a,x:50,y:40});
 const wrapped=transformArrangement({...values,a:{...values.a,rotation:350}},["a"],metrics,{x:40,y:50},1,20,options);expect(wrapped.a!.rotation).toBe(10);
});
it("compensates an authored anchor that differs from the native art origin, keeping every art point in one affine transform",()=>{
 const shifted={ratio:2,offsets:{a:{x:5,y:-10}}},n=transformArrangement(values,["a"],shifted,{x:50,y:50},1,90,options).a!;
 expect(n).toEqual({...values.a,x:50,y:50,rotation:90});
 // The native transform center is position+offset; another art point follows the same rotation.
 const oldCenter={x:(values.a.x+5)*2,y:values.a.y-10},newCenter={x:(n.x+5)*2,y:n.y-10};
 expect(newCenter).toEqual({x:100-(oldCenter.y-50),y:50+(oldCenter.x-100)});
});
it("selects a measured group center, reference anchor or custom center and rejects invalid batches atomically",()=>{
 const bounds={a:{left:30,right:45,top:10,bottom:50},b:{left:50,right:70,top:20,bottom:60}};
 expect(arrangementTransformOrigin(values,["a","b"],bounds,"a",options)).toEqual({x:50,y:35});expect(arrangementTransformOrigin(values,["a","b"],{},"b",{...options,origin:"reference"})).toEqual({x:60,y:50});expect(arrangementTransformOrigin(values,["a"],{},"a",{...options,origin:"custom",x:20,y:30})).toEqual({x:20,y:30});
 expect(()=>arrangementTransformOrigin(values,["a"],{},"a",options)).toThrow("等待");expect(arrangementTransformOrigin(values,["a"],bounds,"b",{...options,origin:"reference"})).toEqual({x:60,y:50});expect(()=>arrangementTransformOrigin(values,["a"],bounds,"missing",{...options,origin:"reference"})).toThrow("基准");expect(()=>transformArrangement(values,["a","b"],metrics,{x:50,y:50},8,0,options)).toThrow("整组保持");expect(()=>transformArrangement(values,["a","missing"],metrics,{x:50,y:50},.5,0,options)).toThrow();expect(()=>transformArrangement(values,["a"],metrics,{x:50,y:50},NaN,0,options)).toThrow();expect(values.a.scale).toBe(1);
});
it("reuses only chosen formation fields and persists the transformed formation/application without effects or new runtime fields",()=>{
 const source=transformArrangement(values,["a","b"],metrics,{x:50,y:50},.8,15,options),n=reuseArrangementFields(values,source,["scale","rotation"]);expect(n.a).toEqual({...values.a,scale:.8,rotation:15});expect(n.b).toEqual({...values.b,scale:.8,rotation:15});expect(()=>reuseArrangementFields(values,source,[])).toThrow();expect(Object.keys(ARRANGEMENT_REUSE_FIELDS)).toHaveLength(6);
 const p=createProjectTemplate("整组变换","018f08d8-71a1-7bc2-a627-2f4a843ee151"),sceneId=p.manifest.entrySceneId,actors:ArrangementActor[]=["a","b"].map((slot,i)=>({slot,assetId:`art_${slot}`,label:slot,z:i,geometry:values[slot as "a"|"b"]})),rows=[...actors.map(a=>({id:`show_${a.slot}`,kind:"direction" as const,command:"show" as const,summary:`action=show asset=${a.assetId} slot=${a.slot} x=${a.geometry.x} y=50 motion=none`})),{id:"line",kind:"narration" as const,textId:"words",text:"一起转身。"}];
 const saved=writeCharacterArrangements(p,[{name:"双人倾斜",roles:actors.map(a=>({key:a.slot,label:a.label,geometry:source[a.slot]!}))}]);expect(readCharacterArrangements(loadProject(saveProject(saved)))[0]!.roles[0]!.geometry).toEqual(source.a);
 const actorValues={a:source.a!,b:source.b!};let serial=0;const operations=arrangementApplication(rows,"line",sceneId,actors,actorValues,prefix=>`${prefix}_${++serial}`);expect(operations).toHaveLength(2);expect(JSON.stringify(operations)).toContain("motionHandoff=keep");expect(JSON.stringify(operations)).toContain("rotation=15");expect(arrangementPreview(saved,rows,"line",actors,actorValues)!.scripts[sceneId]!.statements.filter(r=>r.kind==="direction" && r.command==="show")).toHaveLength(2);
});
