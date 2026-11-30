import type { JsonObject } from "./types";
import { reverseWebLayoutMotionRange } from "./web-layout-motion-track";
import { WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,WEB_LAYOUT_MOTION_TRACKS,WEB_LAYOUT_MOTION_SEGMENT_EASINGS,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange,type WebLayoutMotionSegmentEasing } from "./web-layout-motion-custom";

/** Version 1 wave shapes are persisted authoring semantics. Add a new version before changing them. */
export const WEB_LAYOUT_MOTION_LEGACY_RECIPES={
 breath:{name:"柔和呼吸",icon:"◌",hint:"舒缓放大与微光",wave:[[25,.6],[50,1],[75,.6]],amounts:{rotate:1.5,scale:6,opacity:-8,brightness:12}},
 bounce:{name:"轻弹回落",icon:"↗",hint:"突出后轻轻回落",wave:[[30,1],[55,-.24],[76,.1]],amounts:{rotate:-4,scale:14,opacity:-18,brightness:22}},
 shimmer:{name:"明暗闪烁",icon:"✧",hint:"两次不等强度闪动",wave:[[20,.8],[38,.2],[58,1],[80,0]],amounts:{rotate:0,scale:2,opacity:-35,brightness:45}},
 shake:{name:"摇摆受击",icon:"↔",hint:"左右摆动逐渐收敛",wave:[[15,1],[35,-1],[60,.6],[82,-.2]],amounts:{rotate:8,scale:-3,opacity:0,brightness:15}},
 fade:{name:"淡出强调",icon:"◒",hint:"暂时减弱后恢复",wave:[[25,.2],[55,1],[80,.35]],amounts:{rotate:0,scale:-6,opacity:-55,brightness:-15}},
 focus:{name:"聚焦停留",icon:"◎",hint:"突出、中段保持与回收",wave:[[20,.5],[40,1],[72,1],[88,.3]],amounts:{rotate:2,scale:10,opacity:-15,brightness:30}}
} as const;
/** Directional sources have explicit endpoints and anchor their offset to the target start or end. */
export const WEB_LAYOUT_MOTION_PHASE_RECIPES={
 reveal:{name:"柔和显现",icon:"◔",hint:"从透明与微缩渐入",phase:"entrance",anchor:"end",from:-1,to:0,wave:[[25,-.45],[55,-.08],[80,0]],amounts:{rotate:0,scale:10,opacity:100,brightness:8}},
 unfold:{name:"旋开放入",icon:"↗",hint:"旋入、轻弹并归位",phase:"entrance",anchor:"end",from:-1,to:0,wave:[[25,-.55],[60,.14],[80,-.04]],amounts:{rotate:14,scale:18,opacity:100,brightness:8}},
 hoverLift:{name:"聚焦提亮",icon:"✦",hint:"放大提亮至悬停姿态",phase:"hover",anchor:"start",from:0,to:1,wave:[[25,.2],[60,.88],[82,1]],amounts:{rotate:0,scale:7,opacity:0,brightness:14}},
 press:{name:"按压确认",icon:"▽",hint:"压下、回弹并恢复",phase:"click",anchor:"line",from:0,to:0,wave:[[15,.65],[35,1],[60,-.15],[82,.06]],amounts:{rotate:-2,scale:-10,opacity:-5,brightness:-8}},
 confirm:{name:"双拍确认",icon:"✧",hint:"两次渐弱的确认反馈",phase:"click",anchor:"line",from:0,to:0,wave:[[15,1],[35,-.3],[55,.6],[75,-.1],[90,.15]],amounts:{rotate:3,scale:8,opacity:-8,brightness:18}},
 dissolve:{name:"柔和隐去",icon:"◕",hint:"微缩并逐渐透明",phase:"exit",anchor:"start",from:0,to:-1,wave:[[30,-.12],[65,-.65],[85,-.95]],amounts:{rotate:0,scale:10,opacity:100,brightness:10}},
 fold:{name:"旋合收起",icon:"↘",hint:"先轻抬、再旋转收起",phase:"exit",anchor:"start",from:0,to:-1,wave:[[25,.06],[50,-.3],[75,-.82]],amounts:{rotate:-14,scale:25,opacity:100,brightness:12}}
} as const;
export const WEB_LAYOUT_MOTION_RECIPES={...WEB_LAYOUT_MOTION_LEGACY_RECIPES,...WEB_LAYOUT_MOTION_PHASE_RECIPES};
export type WebLayoutMotionRecipeId=keyof typeof WEB_LAYOUT_MOTION_RECIPES;
export type WebLayoutMotionRecipePart="time"|"value"|"easing";
export interface WebLayoutMotionRecipeTrack extends JsonObject {readonly enabled:boolean;readonly amount:number;readonly center:number;readonly parts:readonly WebLayoutMotionRecipePart[];}
export interface WebLayoutMotionRecipeOptions extends JsonObject {readonly tracks:Record<WebLayoutMotionKeyframeTrack,WebLayoutMotionRecipeTrack>;readonly easing:WebLayoutMotionSegmentEasing;readonly reverse:boolean;readonly boundaries?:"preserve"|"recipe";readonly path?:"keep"|"once";}
export interface WebLayoutMotionRecipe extends JsonObject {readonly version:1|2;readonly id:WebLayoutMotionRecipeId;readonly options:WebLayoutMotionRecipeOptions;readonly window:{readonly from:number;readonly to:number};}
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==="object" && !Array.isArray(v);
export function isWebLayoutMotionRecipeOptions(value:unknown,version:1|2=object(value) && Object.hasOwn(value,"boundaries")?2:1):value is WebLayoutMotionRecipeOptions {
 if(!object(value) || Object.keys(value).sort().join(",")!==(version===1?"easing,reverse,tracks":"boundaries,easing,path,reverse,tracks") || version===2 && (!["preserve","recipe"].includes(value.boundaries as string) || !["keep","once"].includes(value.path as string)) || typeof value.reverse!=="boolean" || typeof value.easing!=="string" || !Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,value.easing) || !object(value.tracks) || Object.keys(value.tracks).sort().join(",")!==[...WEB_LAYOUT_MOTION_KEYFRAME_TRACKS].sort().join(","))return false;
 const tracks=value.tracks;return WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.every(k=>{const t=tracks[k],d=WEB_LAYOUT_MOTION_TRACKS[k];return object(t) && Object.keys(t).sort().join(",")==="amount,center,enabled,parts" && typeof t.enabled==="boolean" && typeof t.amount==="number" && Number.isFinite(t.amount) && Math.abs(t.amount)<=d.max-d.min && typeof t.center==="number" && Number.isFinite(t.center) && t.center>=10 && t.center<=90 && Array.isArray(t.parts) && t.parts.length>0 && new Set(t.parts).size===t.parts.length && Array.from(t.parts).every(p=>typeof p==="string" && ["time","value","easing"].includes(p));});
}
export function isWebLayoutMotionRecipe(value:unknown):value is WebLayoutMotionRecipe {
 return object(value) && Object.keys(value).sort().join(",")==="id,options,version,window" && (value.version===1 || value.version===2) && typeof value.id==="string" && Object.hasOwn(value.version===1?WEB_LAYOUT_MOTION_LEGACY_RECIPES:WEB_LAYOUT_MOTION_PHASE_RECIPES,value.id) && isWebLayoutMotionRecipeOptions(value.options,value.version) && Object.values(value.options.tracks).some(t=>t.enabled) && object(value.window) && Object.keys(value.window).sort().join(",")==="from,to" && [value.window.from,value.window.to].every(n=>typeof n==="number" && Number.isFinite(n) && n>=0 && n<=100) && (value.window.to as number)>(value.window.from as number) && (value.version===1 || (value.window.to as number)-(value.window.from as number)>=.1-1e-9);
}
export function webLayoutMotionRecipeData(recipe:WebLayoutMotionRecipe) {
 if(!isWebLayoutMotionRecipe(recipe))throw Error("请选择有效的协调起点和参数，检查应用窗口、所有属性的幅度、10–90%节奏中心及带入选项。");
 const {id,options}=recipe,definition=WEB_LAYOUT_MOTION_RECIPES[id],baselines:Partial<Record<WebLayoutMotionKeyframeTrack,number>>={},tracks:Partial<Record<WebLayoutMotionKeyframeTrack,WebLayoutMotionRange>>={};
 for(const track of WEB_LAYOUT_MOTION_KEYFRAME_TRACKS){const t=options.tracks[track],d=WEB_LAYOUT_MOTION_TRACKS[track];if(!t.enabled)continue;
  const directional="from" in definition,coefficient=(raw:number)=>track!=="opacity"?raw:directional && (definition.from<0 || definition.to<0)?Math.max(-1,Math.min(0,raw)):Math.max(0,raw),start=directional?coefficient(definition.from)*t.amount:0,end=directional?coefficient(definition.to)*t.amount:0;
  const wave=definition.wave.map(([at,raw])=>({at:at<=50?at/50*t.center:t.center+(at-50)/50*(100-t.center),offset:coefficient(raw)*t.amount})),min=Math.min(start,end,...wave.map(p=>p.offset)),max=Math.max(start,end,...wave.map(p=>p.offset));
  if(max-min>d.max-d.min)throw Error(`${d.label}的起伏幅度超过可用范围，请缩小幅度；整次未应用。`);
  const base=Math.max(d.min-min,Math.min(d.neutral,d.max-max)),range:WebLayoutMotionRange={from:directional?Number((base+start).toFixed(9)):base,to:directional?Number((base+end).toFixed(9)):base,via:wave.map(p=>({at:Number(p.at.toFixed(9)),value:Number((base+p.offset).toFixed(9))})),easings:Array.from({length:wave.length+1},()=>options.easing)};
  baselines[track]=base;tracks[track]=options.reverse?reverseWebLayoutMotionRange(range):range;
 }
 return {tracks,baselines};
}
export function webLayoutMotionRecipeTracks(recipe:WebLayoutMotionRecipe):Partial<Record<WebLayoutMotionKeyframeTrack,WebLayoutMotionRange>>{return webLayoutMotionRecipeData(recipe).tracks;}
