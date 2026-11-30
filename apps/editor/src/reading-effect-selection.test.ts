import { expect,it } from "vitest";
import { defaultWebPlayerSkin,defaultWebReadingTextMotion,isWebPlayerSkin,type WebReadingObject,type WebReadingEmphasisRule } from "@world-studio/project-domain";
import { applyReadingEffectFields,applyWordEffectFields,readingEffectChanges,readingMotionFields } from "./reading-effect-selection";
const current:WebReadingObject={appearance:{normal:{font:"serif",color:"#123456"}},typography:{stroke:{width:1,color:"#223344"},shadow:{x:1,y:2,blur:6,color:"#445566",opacity:70}},reveal:{effect:"rise",interval:70,duration:300,rhythm:{comma:100,sentence:300,newline:400}},textMotion:{effect:"wave",amplitude:3,period:2000,stagger:120},emphasis:[{id:"emphasis_one",phrase:"我的光",enabled:true,match:"first",bold:true,underline:false}]};
const source:WebReadingObject={typography:{stroke:{width:2,color:"#8899aa"}},reveal:{effect:"fade",interval:30,duration:500},textMotion:{effect:"shake",amplitude:8,period:600,stagger:20}};
it("borrows stroke, one reveal value and motion period without taking the font, shadow, type or amplitude",()=>{
 const before=JSON.stringify([current,source]),result=applyReadingEffectFields(current,source,["stroke","revealInterval","motionPeriod"]);
 expect(result).toMatchObject({appearance:current.appearance,typography:{stroke:source.typography!.stroke,shadow:current.typography!.shadow},reveal:{effect:"rise",interval:30,duration:300,rhythm:current.reveal!.rhythm},textMotion:{effect:"wave",amplitude:3,period:600,stagger:120},emphasis:current.emphasis});
 expect(readingEffectChanges(current,result).map(c=>c.label)).toEqual(["文字装饰 · 描边 · 宽度","文字装饰 · 描边 · 颜色","逐字呈现 · 间隔 ms","连续文字 · 周期 ms"]);expect(JSON.stringify([current,source])).toBe(before);expect(isWebPlayerSkin({...defaultWebPlayerSkin(),readingObjects:{text:result}})).toBe(true);
});
it("clears absent optional data explicitly, or keeps it when only layering configured source values",()=>{
 const cleared=applyReadingEffectFields(current,source,["shadow","rhythm"]);expect(cleared.typography?.stroke).toEqual(current.typography!.stroke);expect(cleared.typography?.shadow).toBeUndefined();expect(cleared.reveal?.rhythm).toBeUndefined();
 expect(applyReadingEffectFields(current,{},["shadow","rhythm"],"text",true)).toEqual(current);
 expect(applyReadingEffectFields(current,{},["revealEffect","revealInterval","revealDuration","rhythm","motionEffect","motionAmplitude","motionPeriod","motionStagger"])).toEqual({appearance:current.appearance,typography:current.typography,emphasis:current.emphasis});
});
it("does not guess absent source groups and fills unselected target values from editor defaults",()=>{
 expect(()=>applyReadingEffectFields(current,{},["motionPeriod"])).toThrow("来源未设置");expect(()=>applyReadingEffectFields(current,{},["revealInterval"])).toThrow("来源未设置");
 const result=applyReadingEffectFields({},source,["revealInterval","motionPeriod"]);expect(result.reveal).toEqual({effect:"typewriter",interval:30,duration:220});expect(result.textMotion).toEqual({...defaultWebReadingTextMotion("none"),period:600});
 for(const fields of [[],["bad"],["feedback"]])expect(()=>applyReadingEffectFields(current,source,fields as never)).toThrow();
 expect(()=>applyReadingEffectFields(current,{...source,textMotion:{...source.textMotion!,period:NaN}},["stroke"])).toThrow("来源参数无效");
});
it("keeps word identity and matching while selecting just color and motion speed",()=>{
 const word:WebReadingEmphasisRule={id:"emphasis_target",phrase:"自己的光",enabled:false,match:"first",bold:true,underline:true,color:"#224466",motion:{effect:"wave",amplitude:3,period:2200,stagger:90}},style={bold:false,underline:false,color:"#aabbcc",background:"#223344",motion:{effect:"shake" as const,amplitude:8,period:600,stagger:20}},before=JSON.stringify([word,style]);
 const result=applyWordEffectFields(word,style,["color","motionPeriod"]);expect(result).toEqual({...word,color:"#aabbcc",motion:{...word.motion!,period:600}});expect(JSON.stringify([word,style])).toBe(before);
 expect(applyWordEffectFields(word,{bold:false,underline:false},["color"],true)).toEqual(word);expect(applyWordEffectFields(word,{bold:false,underline:false},["color"]).color).toBeUndefined();expect(()=>applyWordEffectFields(word,style,[])).toThrow();
});
it("borrows only a window's timing while preserving its style, entrance and distance, and scopes choice feedback",()=>{
 const object={appearance:{normal:{background:"#334455"}},entrance:"rise" as const,duration:700,distance:36},from={entrance:"scale" as const,duration:300,distance:12};
 expect(applyReadingEffectFields(object,from,["duration"],"dialogue")).toEqual({...object,duration:300});expect(applyReadingEffectFields(object,{},["duration"],"dialogue")).toEqual({appearance:object.appearance,entrance:"rise",distance:36});
 expect(readingMotionFields("choice")).toContain("feedback");expect(readingMotionFields("dialogue")).not.toContain("feedback");expect(()=>applyReadingEffectFields(object,from,["stroke"],"dialogue")).toThrow("适用参数");
});
it("borrows custom arrival axes independently, clears optional defaults and protects unselected custom data",()=>{
 const object:WebReadingObject={...current,reveal:{...current.reveal!,effect:"custom",x:-10,y:16,scale:75,rotate:-24,blur:4,easing:"ease-out"}},from:WebReadingObject={reveal:{effect:"custom",interval:25,duration:500,x:30,y:-20,scale:120,rotate:12,blur:8,easing:"linear"}};
 expect(applyReadingEffectFields(object,from,["revealRotate","revealBlur"])).toEqual({...object,reveal:{...object.reveal!,rotate:12,blur:8}});
 expect(applyReadingEffectFields(object,source,["revealX"])).toEqual({...object,reveal:(({x:_x,...rest})=>rest)(object.reveal!)});
 expect(applyReadingEffectFields(object,source,["revealX"],"text",true)).toEqual(object);
 expect(applyReadingEffectFields({},from,["revealRotate"]).reveal).toEqual({effect:"typewriter",interval:40,duration:220,rotate:12});
 expect(()=>applyReadingEffectFields(object,{},["revealEffect","revealInterval","revealDuration","rhythm"])).toThrow("来源未设置");
 expect(applyReadingEffectFields(object,{},["revealEffect","revealInterval","revealDuration","rhythm","revealX","revealY","revealScale","revealRotate","revealBlur","revealEasing"]).reveal).toBeUndefined();
});
it("borrows grouping and order independently without enabling arrival or replacing cadence and geometry",()=>{
 const object:WebReadingObject={...current,reveal:{...current.reveal!,group:"word",order:"forward",groupInterval:700,rotate:-24}},from:WebReadingObject={reveal:{effect:"custom",interval:30,duration:500,group:"sentence",order:"center",groupInterval:400,rotate:12}};
 expect(applyReadingEffectFields(object,from,["revealOrder"])).toEqual({...object,reveal:{...object.reveal!,order:"center"}});expect(applyReadingEffectFields({},from,["revealGroupInterval"]).reveal).toEqual({effect:"typewriter",interval:40,duration:220,groupInterval:400});
 expect(applyReadingEffectFields(object,{},["revealOrder"])).toEqual({...object,reveal:(({order:_order,...rest})=>rest)(object.reveal!)});expect(applyReadingEffectFields(object,{},["revealOrder"],"text",true)).toEqual(object);
});
it("borrows literal phrase rules alone as independent snapshots without replacing paragraph timing or styling",()=>{
 const phrases=[{id:"revealphrase_one",enabled:true,match:"all" as const,parts:[{text:"月光",value:{effect:"custom" as const,duration:650,color:"#ffd58a"}}]}],from:WebReadingObject={reveal:{effect:"fade",interval:30,duration:300,phrases}};
 const result=applyReadingEffectFields(current,from,["revealPhrases"]);expect(result).toEqual({...current,reveal:{...current.reveal!,phrases}});expect(result.reveal!.phrases).not.toBe(phrases);expect(applyReadingEffectFields(result,source,["revealPhrases"])).toEqual(current);expect(applyReadingEffectFields(result,source,["revealPhrases"],"text",true)).toEqual(result);
});
