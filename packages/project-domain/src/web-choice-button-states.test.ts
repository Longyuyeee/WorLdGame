import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue as cue } from "./web-layout-component-motion";
import { defaultWebChoiceButtonStateMotion,isWebReadingObject,resolveWebChoiceButtonStateMotion,resolveWebChoiceOptionButtonStateMotion } from "./web-player-reading-objects";
const scope={sceneId:"garden",choiceId:"reply",optionId:"right"},row=(duration=800)=>({enabled:true,replay:"each" as const,retrigger:"restart" as const,cue:{...cue("emphasis","glow"),duration}});
it("strictly validates button-only six-state profiles and meaningful unique local bindings",()=>{
  const profile={...defaultWebChoiceButtonStateMotion(),states:{pressed:row(),disabled:{enabled:true,replay:"once",retrigger:"ignore"}}};
  expect(isWebReadingObject({choiceButtonStateMotion:profile,choiceOptionButtonStates:[{...scope,states:{focus:row(1000)}}]},"choice")).toBe(true);
  for(const target of ["choiceNumber","text","choicePrompt"] as const)expect(isWebReadingObject({choiceButtonStateMotion:profile},target)).toBe(false);
  for(const bad of [{...scope,enabled:null,states:{}},{...scope,priority:null,states:{}},{...scope,states:{}},{...scope,extra:true,states:{hover:row()}},{...scope,optionId:" ",states:{hover:row()}},{...scope,states:{missing:row()}},{...scope,states:{pressed:row(6000)}}])expect(isWebReadingObject({choiceOptionButtonStates:[bad]},"choice")).toBe(false);
  expect(isWebReadingObject({choiceButtonStateMotion:{...profile,priority:["pressed","hover","focus","current","current"]}},"choice")).toBe(false);expect(isWebReadingObject({choiceOptionButtonStates:[{...scope,enabled:true,states:{}},{...scope,enabled:false,states:{}}]},"choice")).toBe(false);
});
it("prioritizes pressed over hover/focus, isolates disabled competition and respects static versus skipped states",()=>{
  const profile={...defaultWebChoiceButtonStateMotion(),states:{hover:row(),focus:row(),pressed:row(),current:row(),disabled:{enabled:true,replay:"each" as const,retrigger:"restart" as const},idle:row(1000)}},interaction={hovered:1,focused:1,current:1,pressed:1};
  expect(resolveWebChoiceButtonStateMotion(profile,interaction,1)!.state).toBe("pressed");expect(resolveWebChoiceButtonStateMotion(profile,interaction,1,true)!.state).toBe("disabled");expect(resolveWebChoiceButtonStateMotion(profile,interaction,0)!.state).toBe("idle");
  const skipped={...profile,states:{...profile.states,pressed:{...row(),enabled:false},disabled:{...row(),enabled:false}}};expect(resolveWebChoiceButtonStateMotion(skipped,interaction,1)!.state).toBe("hover");expect(resolveWebChoiceButtonStateMotion(skipped,interaction,1,true)!.state).toBe("idle");
  expect(resolveWebChoiceButtonStateMotion({...profile,enabled:false},interaction,1)).toBeNull();
});
it("inherits live states and priorities by stable source while keeping local off and static intentional",()=>{
  const base={...defaultWebChoiceButtonStateMotion(),states:{hover:row(500),focus:row(700)}},patch={...scope,states:{hover:row(1200)}},value=resolveWebChoiceOptionButtonStateMotion(base,[patch],scope)!;expect(value.states.hover!.cue!.duration).toBe(1200);expect(value.states.focus!.cue!.duration).toBe(700);
  const next={...base,states:{...base.states,focus:row(950)}};expect(resolveWebChoiceOptionButtonStateMotion(next,[patch],scope)!.states.focus!.cue!.duration).toBe(950);expect(resolveWebChoiceOptionButtonStateMotion(next,[patch],{...scope,choiceId:"other"})).toBe(next);
  expect(resolveWebChoiceOptionButtonStateMotion(base,[{...scope,enabled:false,states:{}}],scope)!.enabled).toBe(false);expect(resolveWebChoiceOptionButtonStateMotion(undefined,[{...scope,enabled:true,states:{pressed:{enabled:true,replay:"each",retrigger:"restart"}}}],scope)!.states.pressed!.cue).toBeUndefined();
});
