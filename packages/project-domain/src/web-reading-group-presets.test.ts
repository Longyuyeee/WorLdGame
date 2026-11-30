import { expect,it } from "vitest";
import { captureWebReadingGroup, applyWebReadingGroup, applyWebReadingObjectParts, isWebReadingGroupPresets, WEB_READING_TARGETS, WEB_READING_GROUP_PART_LABELS } from "./web-reading-group-presets";
import { defaultWebPlayerSkin,isWebPlayerSkin,webPlayerSkinReferences,remapWebPlayerSkinReferences } from "./web-player-skin";
import { defaultWebPlayerLayout } from "./web-player-layout";
import { defaultWebPlayerSkinTemplate } from "./web-player-skin-template";
const source=()=>{const skin=defaultWebPlayerSkin(),template=defaultWebPlayerSkinTemplate(),layout=defaultWebPlayerLayout();return {...skin,reading:{...skin.reading,fontSize:26,windowAssetId:"window"},template:{...template,name:{...template.name,backgroundAssetId:"badge",mode:"badge" as const}},readingObjects:{text:{appearance:{normal:{font:"asset:font" as const,color:"#ffeedd"}},reveal:{effect:"fade" as const,interval:60,duration:300}},choice:{appearance:{hover:{imageAssetId:"hover"}},entrance:"rise" as const}},layout:{...layout,reading:{...layout.reading,enabled:true,desktop:{...layout.reading.desktop,primary:{...layout.reading.desktop.primary,y:-12}}}}};};
it("captures a full independent reading group and rejects malformed, extra and duplicate library data",()=>{
 const skin=source(), group=captureWebReadingGroup(skin,"readinggroup_a","来信");expect(isWebReadingGroupPresets([group])).toBe(true);expect(isWebPlayerSkin({...skin,readingGroupPresets:[group]})).toBe(true);expect(Object.keys(group.objects)).toHaveLength(7);
 skin.readingObjects.text.appearance.normal.color="#112233";expect(group.objects.text?.appearance?.normal?.color).toBe("#ffeedd");
 for(const invalid of [{...group,extra:true},{...group,id:"bad"},{...group,name:" "},{...group,objects:{text:{}}},{...group,reading:{...group.reading,width:200}},{...group,reading:{...group.reading,position:["bottom"]}},{...group,placement:{...group.placement,desktop:{...group.placement.desktop,primary:{...group.placement.desktop.primary,x:51}}}},{...group,template:{...group.template,name:{...group.template.name,extra:true}}}])expect(isWebReadingGroupPresets([invalid])).toBe(false);
 expect(isWebReadingGroupPresets([group,group])).toBe(false);expect(isWebReadingGroupPresets(Array.from({length:9},(_,i)=>({...group,id:`readinggroup_${i}`})))).toBe(false);
});
it("replaces only selected object categories and restores explicit inheritance without touching unrelated state",()=>{
 const skin=source(), group=captureWebReadingGroup(skin,"readinggroup_a","来信"),target={...skin,readingObjects:{...skin.readingObjects,text:{...skin.readingObjects.text,appearance:{normal:{color:"#123456"}},textMotion:{effect:"wave" as const,amplitude:2,period:1600,stagger:80}}}};
 const next=applyWebReadingGroup(target,group,["text"],["motion"]);expect(next.readingObjects?.text?.appearance?.normal?.color).toBe("#123456");expect(next.readingObjects?.text?.textMotion).toBeUndefined();expect(next.readingObjects?.text?.reveal).toEqual(group.objects.text?.reveal);expect(next.readingObjects?.choice).toEqual(target.readingObjects.choice);expect(next.layout).toBe(target.layout);expect(next.fonts).toBe(target.fonts);expect(target.readingObjects.text.textMotion.effect).toBe("wave");
 expect(applyWebReadingGroup(target,group,[],["style"])).toBe(target);expect(applyWebReadingGroup(target,group,["text"],[])).toBe(target);
});
it("merges appearance by state and typography by decoration while preserving fields absent from a source",()=>{
 const current={appearance:{normal:{color:"#123456",fontSize:24},hover:{background:"#abcdef"}},typography:{stroke:{width:1,color:"#ffffff"}},entrance:"rise" as const};
 const next=applyWebReadingObjectParts(current,{appearance:{normal:{font:"serif"}},typography:{shadow:{x:0,y:0,blur:5,color:"#ffffff",opacity:70}}},["style","motion"],true);
 expect(next).toMatchObject({appearance:{normal:{color:"#123456",font:"serif",fontSize:24},hover:{background:"#abcdef"}},typography:{stroke:{width:1},shadow:{blur:5}},entrance:"rise"});
 expect(applyWebReadingObjectParts(current,{},["style"])).toEqual({entrance:"rise"});
});
it("applies base parameters per selected target and copies optional placement without replacing custom components or portrait bindings",()=>{
 const skin=source(),group=captureWebReadingGroup(skin,"readinggroup_a","来信"),layout=defaultWebPlayerLayout(),component={id:"layout_text",kind:"text" as const,text:"保留组件",assetId:"",fit:"contain" as const,action:"menu" as const,desktop:layout.reading.desktop.primary,mobile:null},target={...defaultWebPlayerSkin(),layout:{...layout,reading:{...layout.reading,components:[component]}}};
 const text=applyWebReadingGroup(target,group,["text"],["base","placement"]);expect(text.reading.fontSize).toBe(26);expect(text.reading.windowAssetId).toBe("");expect(text.layout).toBe(target.layout);
 const next=applyWebReadingGroup(target,group,WEB_READING_TARGETS,Object.keys(WEB_READING_GROUP_PART_LABELS) as (keyof typeof WEB_READING_GROUP_PART_LABELS)[]);expect(next.layout?.reading.desktop.primary.y).toBe(-12);expect(next.layout?.reading.components).toEqual([component]);expect(next.reading.windowAssetId).toBe("window");expect(next.template?.portrait).toEqual(defaultWebPlayerSkinTemplate().portrait);expect(isWebPlayerSkin(next)).toBe(true);
});
it("collects and remaps resources stored only in the group library without activating page styling",()=>{
 const group=captureWebReadingGroup(source(),"readinggroup_a","来信"),skin={...defaultWebPlayerSkin(),libraryOnly:"native" as const,readingGroupPresets:[group]};expect(isWebPlayerSkin(skin)).toBe(true);expect([...webPlayerSkinReferences(skin)].sort()).toEqual(["badge","font","hover","window"]);
 const mapped=remapWebPlayerSkinReferences(skin,id=>`new_${id}`),row=mapped.readingGroupPresets![0]!;expect(row.reading.windowAssetId).toBe("new_window");expect(row.template.name.backgroundAssetId).toBe("new_badge");expect(row.objects.text?.appearance?.normal?.font).toBe("asset:new_font");expect(row.objects.choice?.appearance?.hover?.imageAssetId).toBe("new_hover");expect(isWebPlayerSkin(mapped)).toBe(true);expect(mapped.readingObjects).toBeUndefined();
});
