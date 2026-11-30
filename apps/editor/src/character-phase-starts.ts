import {characterMotionComposition,storyMotionShape,type StoryMotion,type StoryMotionClip,type StoryMotionCurve,type StoryMotionExit,type StoryMotionPhase} from '@world-studio/story-language';
import {copyCharacterPhase,hasCharacterPhase} from './character-motion-phases';
import {validateActionStudioMotion} from './character-action-studio';

export type EditableCharacterPhase=Exclude<StoryMotionPhase,'reaction'>;
export interface CharacterPhaseStart {id:string;phase:EditableCharacterPhase;name:string;description:string;motion:StoryMotion;}
export interface CharacterPhaseVariant {x:number;y:number;rotation:number;scale:number;speed:number;mirrorX:boolean;mirrorY:boolean;keepRhythm:boolean;}
export const DEFAULT_PHASE_VARIANT:CharacterPhaseVariant={x:100,y:100,rotation:100,scale:100,speed:100,mirrorX:false,mirrorY:false,keepRhythm:false};
const still:StoryMotion={kind:'none',duration:700,strength:1,easing:'ease-in-out',repeat:1};
const composition={sequence:'together' as const,idleDelay:0,reactionDelay:0};
const clip=(kind:StoryMotionClip['kind'],duration:number,x=0,y=0,rotation=0,scale=1,path?:StoryMotionCurve):StoryMotionClip=>({kind,duration,strength:1,easing:'ease-in-out',repeat:1,shape:{x,y,rotation,scale,unit:'stage',pivotX:50,pivotY:100,...(path?{path}:{})}});
const entry=(id:string,name:string,description:string,value:StoryMotionClip):CharacterPhaseStart=>({id,phase:'entrance',name,description,motion:{...still,composition:{...composition,entrance:value}}});
const idle=(id:string,name:string,description:string,value:StoryMotionClip):CharacterPhaseStart=>({id,phase:'idle',name,description,motion:{...value,loop:true}});
const exit=(id:string,name:string,description:string,value:Partial<StoryMotionExit>&Pick<StoryMotionExit,'kind'|'duration'>):CharacterPhaseStart=>({id,phase:'exit',name,description,motion:{...still,composition:{...composition,exit:{strength:1,easing:'ease-in-out',repeat:1,direction:'right',distance:14,scale:.8,unit:'stage',pivotX:50,pivotY:85,...value},exitAfter:'at-time',exitDelay:0}}});
export const CHARACTER_PHASE_STARTS:readonly CharacterPhaseStart[]=[
 entry('quiet-arrival','安静显现','轻柔淡入，保持原站位。',clip('fade-in',900)),
 entry('gentle-approach','轻步靠近','从左侧靠近，带一点转身和远近变化。',clip('rise-in',720,-8,2,-2,.97)),
 entry('eager-arrival','急切登场','从右侧快速进入，轻微侧倾。',{...clip('rise-in',420,12,0,4,1.02),easing:'ease-out'}),
 entry('shy-arrival','怯生生探入','沿弧线从斜下方进入，姿态略微收拢。',clip('rise-in',1100,-6,5,-3,.94,{control1X:-1,control1Y:3,control2X:-7,control2Y:1,easing:'smooth'})),
 entry('turn-arrival','转身入镜','从倾斜姿态和较小的大小回到原站位。',clip('fade-in',850,0,1,-9,.9)),
 idle('calm-breath','平静呼吸','轻微起伏，适合长时间阅读。',clip('breathe',2800,0,-.2,0,1.014)),
 idle('nervous-sway','紧张轻晃','左右轻摆，带少量侧倾和大小变化。',clip('sway',1700,.5,0,1.6,1.005)),
 idle('light-float','轻盈浮动','缓慢上浮后回落，带一点呼吸感。',clip('float',2500,0,-1.5,0,1.008)),
 idle('happy-rock','开心摇摆','更明显的左右摇动，可调成温和或活泼。',clip('sway',1300,1.2,-.4,3,1.02)),
 idle('arc-wander','弧线游移','沿弧线移动再返回，可继续编辑路径。',clip('float',3200,2,-1.2,1,1.01,{control1X:.2,control1Y:-2,control2X:1.8,control2Y:1,easing:'smooth'})),
 exit('quiet-farewell','安静淡出','原地柔和淡出。',{kind:'fade-out',duration:900}),
 exit('walk-away','侧身离开','向右移出并淡出，可镜像改为向左。',{kind:'slide-out',duration:800,distance:14}),
 exit('s-curve-farewell','弧线离场','沿S形曲线向右上方离开。',{kind:'slide-out',duration:1000,path:{x:18,y:-3,control1X:4,control1Y:-6,control2X:14,control2Y:4,easing:'smooth'}}),
 exit('recede-farewell','退远告别','围绕身体中心缩小并淡出。',{kind:'shrink-out',duration:1100,scale:.72,pivotY:65}),
 exit('drift-farewell','飘远消失','沿斜上方弧线远去，同时缩小。',{kind:'shrink-out',duration:1200,scale:.8,path:{x:9,y:-8,control1X:1,control1Y:-5,control2X:8,control2Y:-3,easing:'decelerate'}})
];

const n=(value:number,d=2)=>Number(value.toFixed(d));
function transformPath<T extends StoryMotionCurve>(path:T,x:number,y:number):T {
 const point=<P extends StoryMotionCurve&{x?:number;y?:number}>(p:P):P=>({...p,...(p.x===undefined?{}:{x:n(p.x*x)}),...(p.y===undefined?{}:{y:n(p.y*y)}),control1X:n(p.control1X*x),control1Y:n(p.control1Y*y),control2X:n(p.control2X*x),control2Y:n(p.control2Y*y)});
 return {...point(path),...(path.via?{via:path.via.map(p=>point(p))}:{})};
}
/** Always derive from a frozen source. Repeated slider changes never compound transforms. */
export function characterPhaseVariant(target:StoryMotion,phase:EditableCharacterPhase,source:StoryMotion,input:CharacterPhaseVariant):StoryMotion {
 if(!hasCharacterPhase(source,phase))throw Error('来源没有这个阶段，请重新选择动作起点。');
 const m=characterMotionComposition(source),e=m.composition?.exit,v={...input};
 if(phase==='exit'){
  v.rotation=100;
  if(e?.kind!=='shrink-out')v.scale=100;
  if(!e?.path){if(e?.kind!=='slide-out'){v.x=100;v.y=100;}else if(['left','right'].includes(e.direction))v.y=100;else v.x=100;}
 }
 if([v.x,v.y,v.rotation,v.scale].some(p=>!Number.isFinite(p)||p<0||p>200))throw Error('各幅度为0–200%，速度为25–400%。');
 const base=characterMotionComposition(target),x=v.x/100*(v.mirrorX?-1:1),y=v.y/100*(v.mirrorY?-1:1),sign=(v.mirrorX?-1:1)*(v.mirrorY?-1:1),time=(duration:number)=>{if(!Number.isFinite(v.speed)||v.speed<25||v.speed>400)throw Error('速度为25–400%。');const t=Math.round(duration*100/v.speed);if(t<100||t>5000)throw Error('当前速度会使单次时长超出100–5000ms，请调整速度。');return t;};
 let generated:StoryMotion;
 if(phase==='exit'){
  const e=m.composition!.exit!,old=base.composition?.exit,direction=v.mirrorX&&['left','right'].includes(e.direction)?e.direction==='left'?'right':'left':v.mirrorY&&['up','down'].includes(e.direction)?e.direction==='up'?'down':'up':e.direction;
  const value:StoryMotionExit={...e,direction,duration:v.keepRhythm&&old?old.duration:time(e.duration),...(v.keepRhythm&&old?{easing:old.easing}:{}),distance:n(e.distance*(['left','right'].includes(e.direction)?v.x:v.y)/100,e.unit===undefined||e.unit==='px'?0:2),scale:n(1+(e.scale-1)*v.scale/100),...(e.path?{path:transformPath(e.path,x,y)}:{})};
  generated={...m,composition:{...m.composition!,exit:value}};
 }else{
  const c=phase==='idle'?m:m.composition!.entrance!,old=phase==='idle'&&hasCharacterPhase(base,'idle')?base:phase==='entrance'?base.composition?.entrance:undefined,s=storyMotionShape(c),value:StoryMotionClip={...c,duration:v.keepRhythm&&old?old.duration:time(c.duration),...(v.keepRhythm&&old?{easing:old.easing,repeat:old.repeat}:{}),shape:{...s,x:n(s.x*x),y:n(s.y*y),rotation:n(s.rotation*v.rotation/100*sign,3),scale:n(1+(s.scale-1)*v.scale/100,5),...(s.path?{path:transformPath(s.path,x,y)}:{})}};
  generated=phase==='idle'?{...m,...value,...(v.keepRhythm?{loop:!!base.loop}:{})}:{...m,composition:{...m.composition!,entrance:value}};
 }
 let result=copyCharacterPhase(base,generated,phase);
 if(v.keepRhythm&&hasCharacterPhase(base,phase)){
  if(phase==='exit'){const {timing:_timing,...exit}=result.composition!.exit!,timing=base.composition!.exit!.timing;result={...result,composition:{...result.composition!,exit:{...exit,...(timing?{timing}: {})}}};}
  else {const old=phase==='idle'?base:base.composition!.entrance!,clip=phase==='idle'?result:result.composition!.entrance!,{timing:_timing,...shape}=storyMotionShape(clip),value={...clip,shape:{...shape,...(old.shape?.timing?{timing:old.shape.timing}:{})}};result=phase==='idle'?{...result,...value}:{...result,composition:{...result.composition!,entrance:value}};}
 }
 // A new look never moves this scene's existing stage start or exit reference point.
 const c={...composition,...result.composition},old=base.composition;
 if(phase==='entrance'){const {entranceDelay:_delay,...rest}=c;result={...result,composition:{...rest,...(old?.entranceDelay===undefined?{}:{entranceDelay:old.entranceDelay})}};}
 else if(phase==='idle')result={...result,composition:{...c,idleDelay:old?.idleDelay??0}};
 else result={...result,composition:{...c,exitAfter:old?.exitAfter??'at-time',exitDelay:old?.exitDelay??0}};
 if(phase==='idle'&&!base.composition){const {composition:_c,...bare}=result;result=bare;}
 return validateActionStudioMotion(result);
}
