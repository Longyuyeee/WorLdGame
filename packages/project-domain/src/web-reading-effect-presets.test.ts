import {expect,it} from "vitest";
import {captureWebReadingTextEffect,captureWebReadingEmphasisStyle,applyWebReadingTextEffect,applyWebReadingEmphasisStyle,isWebReadingEffectPresets,WEB_READING_EFFECT_PRESET_LIMIT,type WebReadingEffectPreset} from "./web-reading-effect-presets";
import {defaultWebPlayerSkin,isWebPlayerSkin,webPlayerSkinReferences,remapWebPlayerSkinReferences} from "./web-player-skin";
import type {WebReadingEmphasisRule} from "./web-reading-text-effects";
const word:WebReadingEmphasisRule={id:"emphasis_rain",phrase:"雨",enabled:true,match:"all",color:"#ffd88a",background:"transparent",bold:true,underline:false,motion:{effect:"glow",amplitude:4,period:1800,stagger:80}};
const presets=():readonly WebReadingEffectPreset[]=>[{id:"readingfx_text",name:"来信节奏",kind:"text",value:{reveal:{effect:"rise",interval:70,duration:300,rhythm:{comma:180,sentence:420,newline:600}},emphasis:[word],textMotion:{effect:"wave",amplitude:1,period:2400,stagger:80}}},{id:"readingfx_word",name:"金色辉光",kind:"emphasis",value:captureWebReadingEmphasisStyle(word)}];
it("validates both bounded libraries and excludes identity, fonts, images and arbitrary extra fields",()=>{
 const rows=presets();expect(isWebReadingEffectPresets(rows)).toBe(true);for(const row of [{...rows[0],value:{}},{...rows[0],value:{appearance:{normal:{font:"serif"}}}},{...rows[0],value:{textMotion:{effect:"wave",amplitude:1,period:399,stagger:80}}},{...rows[1],value:{...rows[1]!.value,phrase:"other"}},{...rows[1],value:{...rows[1]!.value,motion:{effect:"glow",amplitude:99,period:1800,stagger:80}}},{...rows[0],kind:"other"},{...rows[0],extra:true}])expect(isWebReadingEffectPresets([row])).toBe(false);
 expect(isWebReadingEffectPresets([rows[0],rows[0]])).toBe(false);expect(isWebReadingEffectPresets(Array.from({length:WEB_READING_EFFECT_PRESET_LIMIT+1},(_,index)=>({...rows[0],id:`readingfx_${index}`})))).toBe(false);
});
it("keeps libraries beyond the old 24-entry cap through skin round trips and rejects overflow without trimming",()=>{
 const rows=Array.from({length:WEB_READING_EFFECT_PRESET_LIMIT},(_,index)=>({...presets()[0]!,id:`readingfx_capacity_${index}`})); expect(WEB_READING_EFFECT_PRESET_LIMIT).toBe(128); expect(isWebReadingEffectPresets(rows.slice(0,25))).toBe(true); expect(isWebReadingEffectPresets(rows)).toBe(true);
 const skin=JSON.parse(JSON.stringify({...defaultWebPlayerSkin(),libraryOnly:"native",readingEffectPresets:rows})); expect(isWebPlayerSkin(skin)).toBe(true); expect(remapWebPlayerSkinReferences(skin,id=>id).readingEffectPresets).toEqual(rows); expect(isWebReadingEffectPresets([...rows,{...rows[0],id:"readingfx_overflow"}])).toBe(false); expect(rows).toHaveLength(128);
});
it("captures independent keyword looks and applies them without rewriting target matching or enable state",()=>{
 const style=captureWebReadingEmphasisStyle(word),target={...word,id:"emphasis_letter",phrase:"信",match:"first" as const,enabled:false,color:"#123456",motion:{effect:"none" as const,amplitude:2,period:1600,stagger:80}},next=applyWebReadingEmphasisStyle(target,style);expect(next).toMatchObject({id:"emphasis_letter",phrase:"信",match:"first",enabled:false,color:"#ffd88a",motion:{effect:"glow",period:1800}});expect(style).not.toHaveProperty("phrase");expect(target.motion.effect).toBe("none");
 const plain=applyWebReadingEmphasisStyle(next,{bold:false,underline:true});expect(plain.color).toBeUndefined();expect(plain.motion).toBeUndefined();expect(plain.phrase).toBe("信");
});
it("applies selected body effect parts while preserving fonts, text rules and source snapshots",()=>{
 const object={appearance:{normal:{font:"serif" as const,fontSize:25}},reveal:{effect:"rise" as const,interval:70,duration:300},emphasis:[word],textMotion:{effect:"wave" as const,amplitude:1,period:2400,stagger:80}},value=captureWebReadingTextEffect(object),next=applyWebReadingTextEffect({...object,textMotion:{...object.textMotion,amplitude:3},emphasis:[{...word,phrase:"没有署名"}]},value,["textMotion"]);expect(next.textMotion?.amplitude).toBe(1);expect(next.emphasis?.[0]?.phrase).toBe("没有署名");expect(next.appearance).toEqual(object.appearance);expect(value).not.toHaveProperty("appearance");expect(applyWebReadingTextEffect(object,{reveal:object.reveal},["textMotion"]).textMotion).toBeUndefined();
 const optIn=applyWebReadingTextEffect(next,value,["emphasis"]);expect(optIn.emphasis?.[0]?.phrase).toBe("雨");expect(optIn.emphasis).not.toBe(value.emphasis);
});
it("round trips optional effect libraries in a native skin without adding asset references or activating page styling",()=>{
 const skin={...defaultWebPlayerSkin(),libraryOnly:"native" as const,readingEffectPresets:presets()},roundTrip=JSON.parse(JSON.stringify(skin));expect(isWebPlayerSkin(roundTrip)).toBe(true);expect(webPlayerSkinReferences(roundTrip)).toEqual([]);expect(remapWebPlayerSkinReferences(roundTrip,id=>`new_${id}`).readingEffectPresets).toEqual(skin.readingEffectPresets);expect(roundTrip.readingObjects).toBeUndefined();
});
