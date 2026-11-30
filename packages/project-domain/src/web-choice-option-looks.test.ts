import { expect,it } from "vitest";
import { applyWebPlayerAppearance,applyWebReadingObjectParts,captureWebReadingGroup,createProjectTemplate,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,isWebReadingObject,isWebPlayerSkin,loadProject,readWebPlayerAppearance,remapWebPlayerSkinReferences,resolveWebChoiceOptionLook,saveProject,webPlayerSkinReferences,type WebReadingObject,type WebChoiceOptionLook } from "./index";
const scope={sceneId:"garden",choiceId:"letter",optionId:"reply"};
const patch:WebChoiceOptionLook={...scope,appearance:{normal:{font:"asset:local_font",background:"#336688"},hover:{imageAssetId:"local_image",radius:8}},typography:{stroke:null},number:{format:"letters",size:48}};
const base:WebReadingObject={appearance:{normal:{color:"#eeeeee",radius:12},hover:{background:"#abcdef"}},typography:{stroke:{width:1,color:"#111111"},shadow:{x:0,y:0,blur:4,color:"#222222",opacity:80}},choiceOptionLooks:[patch]};
it("resolves sparse properties with live inheritance, explicit decoration removal and stable three-part identity",()=>{
  const resolved=resolveWebChoiceOptionLook(base,scope)!;expect(resolved.appearance).toEqual({normal:{color:"#eeeeee",radius:12,font:"asset:local_font",background:"#336688"},hover:{background:"#abcdef",imageAssetId:"local_image",radius:8}});expect(resolved.typography?.stroke).toBeUndefined();expect(resolved.typography?.shadow).toEqual(base.typography!.shadow);expect(resolved.number).toMatchObject({format:"letters",size:48,gap:16});
  expect(resolveWebChoiceOptionLook({...base,appearance:{normal:{color:"#112233"}}},scope)!.appearance!.normal!.color).toBe("#112233");
  for(const other of [{...scope,sceneId:"elsewhere"},{...scope,choiceId:"elsewhere"},{...scope,optionId:"elsewhere"}])expect(resolveWebChoiceOptionLook(base,other)).toBe(base);
  expect(base.typography!.stroke).toBeDefined();expect(resolveWebChoiceOptionLook(undefined,scope)).toBeUndefined();
});
it("strictly validates target, sparse nested properties, meaningful patches, identity and capacity",()=>{
  expect(isWebReadingObject(base,"choiceNumber")).toBe(false); // Number is a text object, without button-state artwork.
  expect(isWebReadingObject({choiceOptionLooks:[{...patch,appearance:{normal:{font:"serif"}}}]},"choiceNumber")).toBe(true);
  const button={...scope,appearance:{hover:{imageAssetId:"local_image",font:"serif"}},typography:{shadow:null}};
  expect(isWebReadingObject({choiceOptionLooks:[button]},"choice")).toBe(true);
  for(const value of [scope,{...scope,appearance:{}},{...scope,appearance:{normal:{}}},{...button,unknown:true},{...button,optionId:"\n"},{...button,number:{size:40}},{...button,appearance:{hover:{fontSize:999}}},{...button,typography:{stroke:{width:8,color:"#ffffff"}}}])expect(isWebReadingObject({choiceOptionLooks:[value]},"choice")).toBe(false);
  expect(isWebReadingObject({choiceOptionLooks:[button,button]},"choice")).toBe(false);expect(isWebReadingObject({choiceOptionLooks:[button]},"name")).toBe(false);
  expect(isWebReadingObject({choiceOptionLooks:Array.from({length:257},(_,i)=>({...button,optionId:String(i)}))},"choice")).toBe(false);
  expect(isWebReadingObject({choiceOptionLooks:[{...scope,number:{gap:33}}]},"choiceNumber")).toBe(false);expect(isWebReadingObject({choiceOptionLooks:[{...scope,number:{foo:1}}]},"choiceNumber")).toBe(false);
});
it("collects and remaps local font/image references in active objects, styles and groups",()=>{
  const object:WebReadingObject={choiceOptionLooks:[{...scope,appearance:patch.appearance!}]},skin={...defaultWebPlayerSkin(),readingObjects:{choice:object},readingObjectPresets:[{id:"reading_local",name:"本项",target:"choice" as const,object}]};
  const full={...skin,readingGroupPresets:[captureWebReadingGroup(skin,"readinggroup_local","局部组")]};
  expect(isWebPlayerSkin(full)).toBe(true);expect(webPlayerSkinReferences(full)).toEqual(expect.arrayContaining(["local_font","local_image"]));
  const mapped=remapWebPlayerSkinReferences(full,id=>`new_${id}`);expect(webPlayerSkinReferences(mapped)).toEqual(expect.arrayContaining(["new_local_font","new_local_image"]));expect(JSON.stringify(mapped)).not.toContain('"local_image"');expect(mapped.readingObjects!.choice!.choiceOptionLooks![0]!.optionId).toBe(scope.optionId);
  expect(isWebPlayerSkin(remapWebPlayerSkinReferences(full,()=>""))).toBe(true);
});
it("saves and independently reuses bound local appearance without changing uniform style, motion or story",()=>{
  const object:WebReadingObject={appearance:{normal:{font:"serif"}},choiceOptionLooks:[{...scope,number:patch.number!}],motion:{}};
  const skin={...defaultWebPlayerSkin(),readingObjects:{choiceNumber:object}},project=applyWebPlayerAppearance(createProjectTemplate("本项外观","018f08d8-71a1-7bc2-a627-2f4a843ee583"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin});
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(skin);
  expect(applyWebReadingObjectParts(object,{},["options"]).choiceOptionLooks).toBeUndefined();expect(applyWebReadingObjectParts(object,{},["options"],true).choiceOptionLooks).toEqual(object.choiceOptionLooks);
  expect(applyWebReadingObjectParts(object,{},["style"]).choiceOptionLooks).toEqual(object.choiceOptionLooks);expect(applyWebReadingObjectParts({},object,["options"])).toEqual({choiceOptionLooks:object.choiceOptionLooks});
});
