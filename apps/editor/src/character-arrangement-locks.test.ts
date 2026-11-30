import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {activeArrangementLocks,changeArrangementLocks,protectArrangementDraft,readCharacterArrangementLocks,writeCharacterArrangementLocks} from "./character-arrangement-locks";
import {arrangementLayers,orderedArrangementActors,reorderArrangement,setArrangementOrder} from "./character-arrangement-layers";
import {alignArrangement,arrangementPositions} from "./character-arrangement";
import {arrangementTransformOrigin,DEFAULT_ARRANGEMENT_TRANSFORM,transformArrangement} from "./character-arrangement-transform";
import {DEFAULT_CHARACTER_PLACEMENT as base} from "./character-placement";
const actors=["a","b","c"].map((slot,i)=>({slot,assetId:"art_"+slot,label:slot,z:30-i*10,geometry:{...base,x:30+i*20,y:60}}));
const project=()=>createProjectTemplate("锁定参考","018f08d8-71a1-7bc2-a627-2f4a843ee155");
it("persists scene and material identities, keeps other scenes and replaces stale identities explicitly",()=>{
 const p=project(),next=changeArrangementLocks(changeArrangementLocks(p,"other",actors,["a"],true),"scene",actors,["b"],true),saved=loadProject(saveProject(next)),list=readCharacterArrangementLocks(saved);expect(readCharacterArrangementLocks(p)).toEqual([]);expect(saved.scripts).toEqual(p.scripts);expect(activeArrangementLocks(list,"scene",actors)).toEqual(["b"]);expect(activeArrangementLocks(list,"scene",actors.map(a=>({...a,assetId:"new"})))).toEqual([]);const unlocked=changeArrangementLocks(saved,"scene",actors,["b"],false);expect(readCharacterArrangementLocks(unlocked)).toEqual([{sceneId:"other",slot:"a",assetId:"art_a"}]);
});
it("refuses malformed or duplicate lock metadata and unknown current slots without losing data",()=>{
 const p=project(),good={sceneId:"scene",slot:"a",assetId:"art_a"};for(const value of [null,undefined,[good,good],[{...good,extra:true}],[{...good,assetId:" "}],Array.from({length:513},(_,i)=>({...good,slot:"a"+i}))])expect(()=>readCharacterArrangementLocks({...p,ui:{...p.ui,preservedFields:{characterArrangementLocks:value as never}}})).toThrow();expect(()=>changeArrangementLocks(p,"scene",actors,["missing"],true)).toThrow();expect(()=>writeCharacterArrangementLocks(p,[good,good])).toThrow();
});
it("protects all six geometry fields and exact z at the time of locking, including during history restoration",()=>{
 const original={values:arrangementPositions(actors),layers:arrangementLayers(actors)},current={values:{...original.values,b:{...original.values.b!,x:55,rotation:17,anchorX:.3}},layers:{...original.layers,b:23}},candidate={values:{...original.values,a:{...original.values.a!,x:42}},layers:{...original.layers,a:40}},next=protectArrangementDraft(current,candidate,["b"]);expect(next.values.b).toEqual(current.values.b);expect(next.layers.b).toBe(23);expect(next.values.a!.x).toBe(42);expect(next.layers.a).toBe(40);expect(protectArrangementDraft(current,original,["b"]).values.b).toEqual(current.values.b);expect(original.values.b!.x).toBe(50);
});
it("reorders around fixed integer layers, handles tied layers using Player order and refuses an impossible boundary",()=>{
 const layers=arrangementLayers(actors),next=reorderArrangement(actors,layers,["c"],"front",["b"]);expect(next.b).toBe(20);expect(orderedArrangementActors(actors,next).map(a=>a.slot)).toEqual(["c","a","b"]);expect(()=>reorderArrangement(actors,layers,["b"],"front",["b"])).toThrow();const tied={a:0,b:0,c:0},tie=setArrangementOrder(actors,tied,["c","b","a"],["b"]);expect(tie.b).toBe(0);expect(orderedArrangementActors(actors,tie).map(a=>a.slot)).toEqual(["c","b","a"]);expect(()=>setArrangementOrder(actors,{a:100,b:99,c:98},["b","a","c"],["a"])).not.toThrow();expect(()=>setArrangementOrder(actors,{a:100,b:99,c:98},["c","a","b"],["a"])).not.toThrow();expect(()=>setArrangementOrder(actors,{a:100,b:100,c:98},["a","b","c"],["b"])).toThrow();expect(layers).toEqual({a:30,b:20,c:10});
});
it("aligns and transforms editable people against an external locked reference without modifying it",()=>{
 const values=arrangementPositions(actors),bounds=Object.fromEntries(actors.map(a=>[a.slot,{left:a.geometry.x-5,right:a.geometry.x+5,top:30,bottom:60}])),aligned=alignArrangement(values,["a"],bounds,"b","center-x");expect(aligned.a!.x).toBe(50);expect(aligned.b).toBe(values.b);const pivot=arrangementTransformOrigin(values,["a","c"],bounds,"b",{...DEFAULT_ARRANGEMENT_TRANSFORM,origin:"reference"}),scaled=transformArrangement(values,["a","c"],{ratio:1,offsets:{a:{x:0,y:0},c:{x:0,y:0}}},pivot,.5,0,{scalePortraits:true,rotatePortraits:true});expect(pivot).toEqual({x:50,y:60});expect(scaled.a!.x).toBe(40);expect(scaled.c!.x).toBe(60);expect(scaled.b).toBe(values.b);
});
