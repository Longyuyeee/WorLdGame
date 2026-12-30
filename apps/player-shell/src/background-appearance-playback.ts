import { backgroundAppearanceAt, backgroundAppearanceMotionDuration, backgroundArtworkStyle, type BackgroundAppearance, type BackgroundAppearanceMotion } from "@world-studio/story-core";
export function applyBackgroundAppearance(element: HTMLElement | null, value: BackgroundAppearance) { if (element) { const style=backgroundArtworkStyle(value); element.style.objectPosition=style.objectPosition;element.style.transform=style.transform;element.style.filter=style.filter; } }
export function playBackgroundAppearance(element: HTMLElement | null, motion: BackgroundAppearanceMotion, from: BackgroundAppearance, target: BackgroundAppearance, onValue: (value: BackgroundAppearance)=>void, finish: ()=>void) {
  const duration=backgroundAppearanceMotionDuration(motion), start=performance.now(); let frame=0,stopped=false;
  const paint=(elapsed:number)=>{const value=backgroundAppearanceAt(motion,from,target,elapsed);applyBackgroundAppearance(element,value);element?.setAttribute("data-appearance-time",String(elapsed));onValue(value);};
  paint(0);
  const tick=(now:number)=>{if(stopped)return;const elapsed=Math.min(duration,Math.max(0,now-start));paint(elapsed);if(elapsed<duration)frame=requestAnimationFrame(tick);else finish();};
  frame=requestAnimationFrame(tick);return()=>{stopped=true;cancelAnimationFrame(frame);};
}
