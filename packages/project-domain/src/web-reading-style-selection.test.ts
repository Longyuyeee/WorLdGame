import {expect,it} from "vitest";
import {applyWebReadingObjectParts,applyWebReadingGroup,captureWebReadingGroup} from "./web-reading-group-presets";
import {webReadingStyleSelectionActive} from "./web-reading-style-selection";
import {defaultWebPlayerSkin,isWebPlayerSkin} from "./web-player-skin";
const current={appearance:{normal:{color:"#112233",font:"serif" as const,fontSize:25},hover:{color:"#aabbcc",background:"#223344",font:"sans" as const,imageAssetId:"hover"},pressed:{imageAssetId:"pressed"}},typography:{stroke:{width:1,color:"#223344"}},entrance:"rise" as const,duration:650};
it("replaces only hover colors, preserving fonts, images, all other states and motion",()=>{
 const source={appearance:{normal:{font:"sans" as const},hover:{color:"#ffcc88",font:"serif" as const,imageAssetId:"another"}}};
 const next=applyWebReadingObjectParts(current,source,["style"],false,{parts:["colors"],states:["hover"]});expect(next.appearance?.hover).toEqual({color:"#ffcc88",font:"sans",imageAssetId:"hover"});expect(next.appearance?.normal).toEqual(current.appearance.normal);expect(next.appearance?.pressed).toEqual(current.appearance.pressed);expect(next.typography).toEqual(current.typography);expect(next.entrance).toBe("rise");
 const merged=applyWebReadingObjectParts(current,source,["style"],true,{parts:["colors"],states:["hover"]});expect(merged.appearance?.hover?.background).toBe("#223344");expect(current.appearance.hover.color).toBe("#aabbcc");
});
it("copies an explicit empty image and only shadow decoration without replacing stroke, geometry or color",()=>{
 const source={appearance:{hover:{imageAssetId:"",imageFit:"contain" as const}},typography:{shadow:{x:0,y:0,blur:10,color:"#aabbcc",opacity:80}}};const next=applyWebReadingObjectParts(current,source,["style"],false,{parts:["images","shadow"],states:["hover"]});expect(next.appearance?.hover).toMatchObject({color:"#aabbcc",font:"sans",imageAssetId:"",imageFit:"contain"});expect(next.typography).toMatchObject({stroke:{width:1},shadow:{blur:10}});expect(next.appearance?.pressed?.imageAssetId).toBe("pressed");
 expect(applyWebReadingObjectParts(current,source,["style"],false,{parts:[],states:[]})).toEqual(current);
});
it("filters group base appearance and nonbutton states while preserving reading assets and layout",()=>{
 const skin=defaultWebPlayerSkin(),source={...skin,reading:{...skin.reading,opacity:20,windowAssetId:"new_window"},readingObjects:{choice:{appearance:{hover:{color:"#ffeecc"}}},name:{appearance:{normal:{color:"#cc6688"}}}}},group=captureWebReadingGroup(source,"readinggroup_a","来源"),target={...skin,readingObjects:{choice:current,name:{appearance:{normal:{color:"#445566"}}}}};
 const next=applyWebReadingGroup(target,group,["choice","name","dialogue"],["style"],false,{parts:["colors"],states:["hover"]});expect(next.readingObjects?.choice?.appearance?.hover?.color).toBe("#ffeecc");expect(next.readingObjects?.name).toEqual(target.readingObjects.name);expect(next.reading).toEqual(target.reading);expect(next.template).toBeUndefined();expect(next.layout).toBeUndefined();expect(isWebPlayerSkin(next)).toBe(true);
 const normal=applyWebReadingGroup(target,group,["dialogue"],["style"],false,{parts:["colors"],states:["normal"]});expect(normal.reading.windowAssetId).toBe("");expect(normal.reading.opacity).toBe(88);
});
it("distinguishes available states from state independent decorations and rejects empty effective choices",()=>{
 expect(webReadingStyleSelectionActive({parts:["colors"],states:["hover"]},["name"])).toBe(false);expect(webReadingStyleSelectionActive({parts:["colors"],states:["hover"]},["choice"])).toBe(true);expect(webReadingStyleSelectionActive({parts:["shadow"],states:[]},["text"])).toBe(true);expect(webReadingStyleSelectionActive({parts:[],states:["normal"]},["text"])).toBe(false);expect(webReadingStyleSelectionActive({parts:["stroke"],states:["normal"]},["dialogue"])).toBe(false);expect(webReadingStyleSelectionActive({parts:["images"],states:["normal"]},["text"])).toBe(false);expect(webReadingStyleSelectionActive({parts:["images"],states:["normal"]},["name"],true)).toBe(true);
});
