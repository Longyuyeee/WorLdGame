import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {combineArrangementSelection,marqueeArrangement,overlapArrangement,readCharacterSelectionGroups,resolveCharacterSelectionGroup,writeCharacterSelectionGroups,type CharacterSelectionGroup} from "./character-arrangement-selection";
import {DEFAULT_CHARACTER_PLACEMENT as geometry} from "./character-placement";
const polygons=[{slot:"diamond",points:[{x:50,y:0},{x:100,y:50},{x:50,y:100},{x:0,y:50}]},{slot:"back",points:[{x:40,y:40},{x:60,y:40},{x:60,y:60},{x:40,y:60}]}];
const group:CharacterSelectionGroup={name:"主角组",sceneId:"scene",members:[{slot:"a",assetId:"art_a"},{slot:"b",assetId:"art_b"}],reference:"b"};
const actors=[{slot:"a",assetId:"art_a",label:"甲",z:1,geometry},{slot:"b",assetId:"replacement",label:"乙",z:0,geometry}];
it("uses convex artwork rather than its axis-aligned box, supports reverse drags and complete containment",()=>{
 expect(marqueeArrangement(polygons,{x:0,y:0},{x:10,y:10})).toEqual([]);
 expect(marqueeArrangement(polygons,{x:65,y:65},{x:35,y:35})).toEqual(["diamond","back"]);
 expect(marqueeArrangement(polygons,{x:65,y:65},{x:35,y:35},true)).toEqual(["back"]);
 expect(marqueeArrangement(polygons,{x:100,y:100},{x:0,y:0},true)).toEqual(["diamond","back"]);
 expect(overlapArrangement(polygons,{x:50,y:50})).toEqual(["diamond","back"]);
 expect(overlapArrangement(polygons,{x:0,y:0})).toEqual([]);
 expect(overlapArrangement(polygons,{x:50,y:0})).toEqual(["diamond"]);
});
it("combines selection without mutating inputs or losing relative order",()=>{
 const before=["b","a"] as const;expect(combineArrangementSelection(before,["a","c","c"],"add")).toEqual(["b","a","c"]);expect(combineArrangementSelection(before,["a"],"subtract")).toEqual(["b"]);expect(combineArrangementSelection(before,[],"replace")).toEqual([]);expect(before).toEqual(["b","a"]);
});
it("round trips scene-scoped named groups while preserving all prior project data",()=>{
 const base=createProjectTemplate("人物组","018f08d8-71a1-7bc2-a627-2f4a843ee155"),project={...base,ui:{...base.ui,preservedFields:{customData:{keep:true}}}};const before=JSON.stringify(project),next=writeCharacterSelectionGroups(project,[group,{...group,sceneId:"other"}]);expect(readCharacterSelectionGroups(project)).toEqual([]);expect(JSON.stringify(project)).toBe(before);expect(next.scripts).toBe(project.scripts);expect(next.ui.preservedFields?.customData).toEqual({keep:true});expect(readCharacterSelectionGroups(loadProject(saveProject(next)))).toEqual([group,{...group,sceneId:"other"}]);
});
it("skips absent or replaced identities and never selects a different scene by reused slot",()=>{
 expect(resolveCharacterSelectionGroup(group,"scene",actors)).toEqual({slots:["a"],reference:"a",missing:["b"]});expect(resolveCharacterSelectionGroup(group,"other",actors)).toEqual({slots:[],reference:"",missing:["a","b"]});
});
it("rejects malformed, duplicate and oversized libraries without rewriting their contents",()=>{
 const p=createProjectTemplate("组","018f08d8-71a1-7bc2-a627-2f4a843ee155");for(const bad of [[group,group],[{...group,reference:"missing"}],[{...group,members:[group.members[0],group.members[0]]}],[{...group,name:" spaced "}],[{...group,unexpected:true}],Array.from({length:65},(_,i)=>({...group,name:`组${i}`}))])expect(()=>writeCharacterSelectionGroups(p,bad as CharacterSelectionGroup[])).toThrow();
 for(const value of [null,undefined,{},[{...group,members:[]}]] as const){expect(()=>readCharacterSelectionGroups({...p,ui:{...p.ui,preservedFields:{characterSelectionGroups:value as never}}})).toThrow();}
});
