import { DEFAULT_BACKGROUND_APPEARANCE, DEFAULT_BACKGROUND_APPEARANCE_MOTION, type BackgroundAppearance, type BackgroundAppearanceMotion, type BackgroundMotionTiming } from "@world-studio/story-core";
import { backgroundAppearanceForm, backgroundAppearanceValue, type BackgroundAppearanceForm } from "./background-appearance-authoring";
export type BackgroundMotionTimingForm = { enabled:boolean; duration:string; delay:string; easing:BackgroundMotionTiming["easing"] };
export type BackgroundMotionForm = { enabled:boolean;source:BackgroundAppearanceMotion["source"];from:BackgroundAppearanceForm;composition:BackgroundMotionTimingForm;color:BackgroundMotionTimingForm };
export function backgroundMotionForm(value:BackgroundAppearanceMotion|undefined,current:BackgroundAppearance=DEFAULT_BACKGROUND_APPEARANCE):BackgroundMotionForm {
  const m=value??{...DEFAULT_BACKGROUND_APPEARANCE_MOTION,from:current}, timing=(p:BackgroundMotionTiming):BackgroundMotionTimingForm=>({...p,duration:String(p.duration),delay:String(p.delay)});
  return {...m,from:backgroundAppearanceForm(m.from),composition:timing(m.composition),color:timing(m.color)};
}
export function backgroundMotionValue(form:BackgroundMotionForm):BackgroundAppearanceMotion {
  const timing=(p:BackgroundMotionTimingForm):BackgroundMotionTiming=>({...p,duration:p.duration.trim()?Number(p.duration):NaN,delay:p.delay.trim()?Number(p.delay):NaN});
  return {...form,from:backgroundAppearanceValue(form.from),composition:timing(form.composition),color:timing(form.color)};
}
export const BACKGROUND_MOTION_STARTERS=[{id:"push",name:"缓慢推近"},{id:"pan",name:"从左扫入"},{id:"night",name:"天色渐暗"},{id:"focus",name:"由虚到实"},{id:"memory",name:"回忆浮现"}] as const;
export function backgroundMotionStarter(id:typeof BACKGROUND_MOTION_STARTERS[number]["id"],target:BackgroundAppearance):BackgroundAppearanceMotion {
  const composition=id==="push"||id==="pan";
  const from={...target,...(id==="push"?{scale:Number(Math.max(.5,target.scale/1.25).toFixed(6))}:id==="pan"?{x:Math.max(-100,target.x-15)}:id==="night"?{brightness:Math.min(200,target.brightness+45)}:id==="focus"?{blur:Math.min(24,target.blur+8)}:{saturation:15,sepia:60,brightness:Math.min(200,target.brightness+10)})};
  return {enabled:true,source:"custom",from,composition:{enabled:composition,duration:id==="pan"?3500:4000,delay:0,easing:id==="pan"?"linear":"ease-out"},color:{enabled:!composition,duration:id==="focus"?2500:3000,delay:0,easing:"ease-in-out"}};
}
