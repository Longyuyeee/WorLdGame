import { expect,it } from "vitest";
import { isWebReadingObject,isWebReadingRevealPhrases,isWebReadingRevealPartStyle,applyWebPlayerAppearance,createProjectTemplate,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,readWebPlayerAppearance,saveProject,loadProject,captureWebReadingTextEffect,type WebReadingRevealPhrase } from "./index";
const phrase:WebReadingRevealPhrase={id:"revealphrase_one",enabled:true,match:"all",parts:[{text:"Every "},{text:"cue ",value:{effect:"custom",duration:650,stagger:55,delay:300,scale:70,rotate:8,color:"#ffd58a",bold:true}}]};
it("strictly validates bounded literal groups and independent styles, keeping old configurations valid",()=>{
 expect(isWebReadingRevealPhrases([phrase])).toBe(true);expect(isWebReadingObject({reveal:{effect:"fade",interval:40,duration:200,phrases:[phrase]}},"text")).toBe(true);
 for(const value of [{duration:99},{duration:1601},{stagger:241},{delay:4001},{color:"red"},{easing:"url(bad)"},{x:NaN},{unknown:1}])expect(isWebReadingRevealPartStyle(value)).toBe(false);
 for(const value of [[phrase,phrase],[{...phrase,parts:[]}],[{...phrase,parts:[{text:" "}]}],[{...phrase,parts:[{text:"x".repeat(241)}]}],[{...phrase,parts:Array.from({length:25},()=>({text:"x"}))}],[{...phrase,match:"last"}],[{...phrase,parts:[{text:"hello",extra:1}]}]])expect(isWebReadingRevealPhrases(value)).toBe(false);
 expect(isWebReadingRevealPhrases(Array.from({length:13},(_,i)=>({...phrase,id:`revealphrase_${i}`})))).toBe(false);
});
it("roundtrips exact whitespace and local styles in independent project and effect snapshots",()=>{
 const original=createProjectTemplate("短语快照","018f08d8-71a1-7bc2-a627-2f4a843ee542"),object={reveal:{effect:"custom" as const,interval:80,duration:400,group:"word" as const,phrases:[phrase]}},snapshot=captureWebReadingTextEffect(object),project=applyWebPlayerAppearance(original,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{text:object},readingEffectPresets:[{id:"readingfx_phrase",name:"局部词语",kind:"text",value:snapshot}]}});
 const saved=loadProject(saveProject(project)),skin=readWebPlayerAppearance(saved)!.skin!;expect(skin.readingObjects!.text).toEqual(object);expect(skin.readingEffectPresets![0]!.value).toEqual(snapshot);expect(saved.scripts).toEqual(original.scripts);expect(snapshot.reveal!.phrases![0]).not.toBe(phrase);
});
