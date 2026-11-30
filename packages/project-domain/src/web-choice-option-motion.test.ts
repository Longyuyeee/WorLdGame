import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue as cue } from "./web-layout-component-motion";
import { isWebReadingObject,resolveWebChoiceOptionMotion,type WebReadingObject } from "./web-player-reading-objects";
const scope={sceneId:"garden",choiceId:"reply",optionId:"right"};
it("validates meaningful unique stable bindings, supported stages and finite five-second cues",()=>{
  const row={...scope,phases:{entrance:cue("entrance","rise"),click:null,exit:cue("exit","fade-out")}};
  expect(isWebReadingObject({choiceOptionMotions:[row]},"choice")).toBe(true);
  for(const bad of [{...row,phases:{}},{...row,optionId:" "},{...row,extra:true},{...row,phases:{hover:cue("hover","glow")}},{...row,phases:{entrance:{...cue("entrance","rise"),duration:4000,delay:2000}}},{...row,phases:{entrance:{...cue("entrance","rise"),trigger:"appear"}}}])expect(isWebReadingObject({choiceOptionMotions:[bad]},"choice")).toBe(false);
  expect(isWebReadingObject({choiceOptionMotions:[row,row]},"choice")).toBe(false);
  expect(isWebReadingObject({choiceOptionMotions:[row]},"choiceNumber")).toBe(false);
  expect(isWebReadingObject({choiceOptionMotions:[{...scope,phases:{entrance:null,exit:cue("exit","sink")}}]},"choiceNumber")).toBe(true);
  expect(isWebReadingObject({choiceOptionMotions:[{...scope,phases:{exit:null}}]},"text")).toBe(false);
});
it("inherits untouched stages live, freezes replacement and keeps explicit off across branch identities",()=>{
  const object:WebReadingObject={entrance:"rise",duration:440,distance:30,feedback:{click:cue("click","press"),exit:cue("exit","sink")},choiceOptionMotions:[{...scope,phases:{entrance:{...cue("entrance","pop"),duration:1250},exit:null}}]};
  const before=structuredClone(object),value=resolveWebChoiceOptionMotion(object,"choice",scope);
  expect(value.entrance!.duration).toBe(1250);expect(value.click).toEqual(object.feedback!.click);expect(value.exit).toBeUndefined();expect(object).toEqual(before);
  expect(resolveWebChoiceOptionMotion({...object,feedback:{click:{...cue("click","glow"),duration:900}}},"choice",scope).click!.duration).toBe(900);
  expect(resolveWebChoiceOptionMotion(object,"choice",{...scope,choiceId:"other"}).exit).toEqual(object.feedback!.exit);
  expect(resolveWebChoiceOptionMotion(object,"choice",undefined).entrance!.custom!.tracks.y).toEqual({from:30,to:0});
});
it("keeps native number emphasis and explicit native-empty entrance while replacing only exit",()=>{
  const object:WebReadingObject={motion:{emphasis:cue("emphasis","sway")},choiceOptionMotions:[{...scope,phases:{exit:cue("exit","shrink")}}]};
  const motion=resolveWebChoiceOptionMotion(object,"choiceNumber",scope);expect(motion.emphasis).toEqual(object.motion!.emphasis);expect(motion.entrance).toBeUndefined();expect(motion.exit!.preset).toBe("shrink");
});
