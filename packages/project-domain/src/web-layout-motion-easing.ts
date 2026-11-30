import type { WebLayoutMotionSegmentEasing } from "./web-layout-motion-custom";
/** Continuous segment timing only; effect-level stepping/overshoot stays on the effect. */
export function webLayoutMotionSegmentProgress(p:number,easing:WebLayoutMotionSegmentEasing){
 if(easing === "linear" || p<=0 || p>=1)return p;
 const [x1,y1,x2,y2]=easing === "ease-in"?[.42,0,1,1]:easing === "ease-out"?[0,0,.58,1]:[.42,0,.58,1];
 const bez=(t:number,a:number,b:number)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
 let lo=0,hi=1;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(bez(mid,x1!,x2!)<p)lo=mid;else hi=mid;}return bez((lo+hi)/2,y1!,y2!);
}
