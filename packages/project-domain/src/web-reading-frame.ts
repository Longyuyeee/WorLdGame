import type { JsonObject } from "./types";

export const readingFrameLabels = {
  name: "姓名牌", body: "正文", cast: "立绘组", next: "继续标记", bar: "快捷栏",
} as const;
export type FramePart = keyof typeof readingFrameLabels;
export const readingFrameParts = Object.keys(readingFrameLabels) as FramePart[];
export interface ReadingRect extends JsonObject {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface ReadingPanel extends ReadingRect {
  readonly ink: string;
  readonly fill: string;
  readonly opacity: number;
  readonly size: number;
  readonly align: "left" | "center" | "right";
}
export interface ReadingCast extends ReadingRect {
  readonly zoom: number;
  readonly brightness: number;
}
export interface ReadingFrame extends JsonObject {
  readonly name: ReadingPanel;
  readonly body: ReadingPanel;
  readonly cast: ReadingCast;
  readonly next: ReadingPanel;
  readonly bar: ReadingPanel;
  readonly namePrefix: string;
  readonly showHistory: boolean;
}
export const defaultReadingFrame: ReadingFrame = {
  name: {x:6,y:62,width:27,height:6,ink:"#ffffff",fill:"#155574",opacity:97,size:22,align:"center"},
  body: {x:4,y:68,width:92,height:23,ink:"#f5f9ff",fill:"#081b30",opacity:93,size:27,align:"left"},
  cast: {x:0,y:0,width:100,height:100,zoom:100,brightness:100},
  next: {x:79,y:92,width:17,height:6,ink:"#ffdc99",fill:"#082136",opacity:92,size:20,align:"center"},
  bar: {x:69,y:3,width:27,height:8,ink:"#ffffff",fill:"#071e31",opacity:88,size:20,align:"right"},
  namePrefix:"",showHistory:true,
};
const minimum = {name:[12,5],body:[34,14],cast:[20,25],next:[14,5],bar:[21,7]} as const;
export function fitReadingRect<T extends ReadingRect>(part:FramePart, rect:T):T {
  const [w,h]=minimum[part];
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(v*10)/10));
  const width=clamp(rect.width,w,100),height=clamp(rect.height,h,100);
  return {...rect,width,height,x:clamp(rect.x,0,100-width),y:clamp(rect.y,0,100-height)};
}

// Preserve the authored anchors and spacing. This transformation never adds or removes actors.
export function frameActor<T extends {x:number;y:number;scale:number}>(actor:T, rect:ReadingCast):T {
  return {...actor,x:rect.x+rect.width*actor.x/100,y:rect.y+rect.height*actor.y/100,
    scale:actor.scale*rect.zoom*rect.height/10000};
}
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==="object" && !Array.isArray(v);
const bounded=(v:unknown,min:number,max:number)=>typeof v==="number" && Number.isInteger(v) && v>=min && v<=max;
const color=(v:unknown)=>typeof v==="string" && /^#[0-9a-f]{6}$/i.test(v);
export function isReadingFrame(value:unknown):value is ReadingFrame {
  if (!object(value) || Object.keys(value).length!==Object.keys(defaultReadingFrame).length ||
      typeof value.showHistory!=="boolean" || typeof value.namePrefix!=="string" ||
      value.namePrefix.length>16 || /[\r\n]/.test(value.namePrefix)) return false;
  return readingFrameParts.every(part=>{
    const row=value[part];
    if (!object(row) || Object.keys(row).length!==Object.keys(defaultReadingFrame[part]).length) return false;
    const rect=row as ReadingRect;
    const fitted=fitReadingRect(part,rect);
    if (!(['x','y','width','height'] as const).every(axis=>Number.isFinite(rect[axis]) && Math.abs(fitted[axis]-rect[axis])<1e-6)) return false;
    if (part==="cast") return bounded(row.zoom,50,150) && bounded(row.brightness,50,130);
    return color(row.ink) && color(row.fill) && bounded(row.opacity,0,100) && bounded(row.size,14,42) &&
      (row.align==="left" || row.align==="center" || row.align==="right");
  });
}
