import { expect,it } from "vitest";
import { isWebLayoutKeyframeFragments,applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,saveProject,loadProject,readWebPlayerAppearance } from "@world-studio/project-domain";
import { captureLayoutMotionRecipe,defaultLayoutMotionRecipe,makeLayoutMotionRecipe,layoutMotionRecipeKey } from "./layout-motion-recipes";
import { exportLayoutKeyframeFragments,parseLayoutKeyframeFragments,saveLayoutKeyframeFragment,importLayoutKeyframeFragments } from "./layout-keyframe-fragments";
import { exportPlayerSkinPreset,importPlayerSkinPreset } from "./player-skin-preset";
const recipe=()=>{const o=defaultLayoutMotionRecipe("bounce");return captureLayoutMotionRecipe("bounce",{...o,reverse:true,tracks:{...o.tracks,rotate:{...o.tracks.rotate,center:40,parts:["value","easing"]},scale:{...o.tracks.scale,amount:18,center:60}}},{from:10,to:90},"可调轻弹");};
it("persists complete recipe intent and matching snapshot through project, skin and portable v3 while keeping legacy v1/v2 curves",()=>{
 const f=recipe(),rows=saveLayoutKeyframeFragment([],f).library,text=exportLayoutKeyframeFragments(rows);expect(JSON.parse(text).schemaVersion).toBe(3);expect(parseLayoutKeyframeFragments(text)).toEqual(rows);
 const base=createProjectTemplate("配方","018f08d8-71a1-7bc2-a627-2f4a843ee537"),appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),keyframeFragments:rows}},saved=loadProject(saveProject(applyWebPlayerAppearance(base,appearance)));expect(readWebPlayerAppearance(saved)!.skin!.keyframeFragments).toEqual(rows);expect(layoutMotionRecipeKey(readWebPlayerAppearance(saved)!.skin!.keyframeFragments![0]!.recipe!)).toBe(layoutMotionRecipeKey(f.recipe!));expect(saved.scripts).toEqual(base.scripts);
 expect(importPlayerSkinPreset(exportPlayerSkinPreset(base,appearance,"配方皮肤"),base,DEFAULT_WEB_PLAYER_APPEARANCE).appearance.skin!.keyframeFragments).toEqual(rows);
 const multi=makeLayoutMotionRecipe("bounce",defaultLayoutMotionRecipe("bounce")),single={id:"keyframes_old",name:"旧单轨",track:multi.track,range:multi.range};for(const old of [single,multi])expect(parseLayoutKeyframeFragments(exportLayoutKeyframeFragments([old]))).toEqual([old]);
 expect(importLayoutKeyframeFragments(rows,rows)[1]!.recipe).toEqual(f.recipe);
 for(const version of [1,2,4])expect(()=>parseLayoutKeyframeFragments(JSON.stringify({format:"world-keyframe-fragments",schemaVersion:version,fragments:rows}))).toThrow("版本");
});
it("rejects hidden invalid channels, unknown versions/fields, wrong snapshots and malformed windows without mutation",()=>{
 const f=recipe(),before=structuredClone(f);const invalid=[{...f,recipe:{...f.recipe,version:2}},{...f,recipe:{...f.recipe,extra:1}},{...f,recipe:{...f.recipe,window:{from:90,to:10}}},{...f,range:{...f.range,to:1}},{...f,tracks:{...f.tracks,opacity:undefined}}];
 for(const patch of [{enabled:false,center:NaN},{enabled:false,amount:Infinity},{enabled:false,parts:[]},{enabled:false,parts:["time","time"]},{enabled:false,extra:1},{enabled:"yes"}])invalid.push({...f,recipe:{...f.recipe,options:{...f.recipe!.options,tracks:{...f.recipe!.options.tracks,opacity:{...f.recipe!.options.tracks.opacity,...patch}}}}} as never);
 for(const bad of invalid)expect(isWebLayoutKeyframeFragments([bad])).toBe(false);expect(f).toEqual(before);
 const disabled=defaultLayoutMotionRecipe("breath");expect(()=>makeLayoutMotionRecipe("breath",{...disabled,tracks:{...disabled.tracks,opacity:{...disabled.tracks.opacity,enabled:false,center:NaN}}},["opacity"])).toThrow("参数");
});
