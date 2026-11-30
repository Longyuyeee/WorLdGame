import type { JsonObject } from "./types";

export const WEB_LAYOUT_MOTION_TRACKS = {
  x: { label: "水平位移", unit: "% 宽", min: -200, max: 200, neutral: 0 },
  y: { label: "垂直位移", unit: "% 高", min: -200, max: 200, neutral: 0 },
  scale: { label: "缩放", unit: "%", min: 10, max: 300, neutral: 100 },
  rotate: { label: "旋转", unit: "°", min: -720, max: 720, neutral: 0 },
  opacity: { label: "透明度", unit: "%", min: 0, max: 100, neutral: 100 },
  brightness: { label: "亮度", unit: "%", min: 0, max: 200, neutral: 100 }
} as const;
export type WebLayoutMotionTrack = keyof typeof WEB_LAYOUT_MOTION_TRACKS;
export const WEB_LAYOUT_MOTION_KEYFRAME_TRACKS=["rotate","scale","opacity","brightness"] as const;
export type WebLayoutMotionKeyframeTrack=typeof WEB_LAYOUT_MOTION_KEYFRAME_TRACKS[number];
export const WEB_LAYOUT_MOTION_KEYFRAME_LIMIT=6;
export interface WebLayoutMotionTrackPoint extends JsonObject {readonly at:number;readonly value:number;}
export interface WebLayoutMotionRange extends JsonObject { readonly from:number;readonly to:number;readonly via?:readonly WebLayoutMotionTrackPoint[];readonly easings?:readonly WebLayoutMotionSegmentEasing[]; }
export interface WebLayoutMotionOrigin extends JsonObject { readonly x:number;readonly y:number; }
/** Control offsets use the component's unscaled width/height, relative to their own endpoint. */
export interface WebLayoutMotionCurveNode extends JsonObject {readonly x:number;readonly y:number;readonly at:number;readonly hold?:number;readonly incoming:WebLayoutMotionOrigin;readonly outgoing:WebLayoutMotionOrigin;}
export const WEB_LAYOUT_MOTION_NODE_LIMIT=6;
export const WEB_LAYOUT_MOTION_SEGMENT_EASINGS={linear:"匀速","ease-in":"先慢后快","ease-out":"先快后慢","ease-in-out":"两端柔和"} as const;
export type WebLayoutMotionSegmentEasing=keyof typeof WEB_LAYOUT_MOTION_SEGMENT_EASINGS;
export interface WebLayoutMotionCurve extends JsonObject { readonly outgoing:WebLayoutMotionOrigin;readonly incoming:WebLayoutMotionOrigin;readonly via?:readonly WebLayoutMotionCurveNode[];readonly easings?:readonly WebLayoutMotionSegmentEasing[]; }
export interface WebLayoutMotionCustom extends JsonObject {
  readonly path: "once" | "roundtrip";
  readonly tracks: { readonly [K in WebLayoutMotionTrack]?: WebLayoutMotionRange };
  readonly origin?:WebLayoutMotionOrigin;
  readonly curve?:WebLayoutMotionCurve;
}
export const WEB_LAYOUT_MOTION_EASINGS = {
  "ease-out": "先快后慢", "ease-in-out": "两端柔和", "ease-in": "先慢后快", linear: "匀速",
  "cubic-bezier(0.22,1,0.36,1)": "柔和停靠", "cubic-bezier(0.34,1.56,0.64,1)": "轻弹回落", "steps(4,end)": "四格跳动"
} as const;
export function isWebLayoutMotionCustom(value: unknown): value is WebLayoutMotionCustom {
  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  if (!object(value) || !Object.hasOwn(value,"path") || !Object.hasOwn(value,"tracks") || Object.keys(value).some(key=>!["path","tracks","origin","curve"].includes(key)) || (typeof value.path !== "string" || !["once", "roundtrip"].includes(value.path)) || !object(value.tracks)) return false;
  if(Object.hasOwn(value,"origin") && (!object(value.origin) || Object.keys(value.origin).sort().join(",") !== "x,y" || ![value.origin.x,value.origin.y].every(v=>typeof v === "number" && Number.isFinite(v) && v>=0 && v<=100)))return false;
  const coordinate=(v:unknown):v is number=>typeof v === "number" && Number.isFinite(v) && v>=-200 && v<=200;
  const point=(p:unknown)=>object(p) && Object.keys(p).sort().join(",") === "x,y" && coordinate(p.x) && coordinate(p.y);
  if(Object.hasOwn(value,"curve")){
   const c=value.curve;if(!object(c) || !Object.hasOwn(c,"incoming") || !Object.hasOwn(c,"outgoing") || Object.keys(c).some(k=>!["incoming","outgoing","via","easings"].includes(k)) || !Object.hasOwn(value.tracks,"x") || !Object.hasOwn(value.tracks,"y") || !point(c.outgoing) || !point(c.incoming))return false;
   if(Object.hasOwn(c,"via")){
    if(!Array.isArray(c.via) || !c.via.length || c.via.length>WEB_LAYOUT_MOTION_NODE_LIMIT)return false;
    let previous=0;for(const n of c.via){if(!object(n) || !["at,incoming,outgoing,x,y","at,hold,incoming,outgoing,x,y"].includes(Object.keys(n).sort().join(",")) || !coordinate(n.x) || !coordinate(n.y) || typeof n.at !== "number" || !Number.isFinite(n.at) || n.at-previous<.1-1e-9 || n.at>99.9 || !point(n.incoming) || !point(n.outgoing))return false;if(Object.hasOwn(n,"hold") && (typeof n.hold !== "number" || !Number.isFinite(n.hold) || n.hold<0 || n.hold>99.8))return false;previous=n.at+(typeof n.hold === "number"?n.hold:0);}
    if(previous>99.9+1e-9)return false;
   }
   if(Object.hasOwn(c,"easings") && (!Array.isArray(c.easings) || c.easings.length !== (Array.isArray(c.via)?c.via.length:0)+1 || !Array.from(c.easings).every(e=>typeof e === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,e))))return false;
  }
  const rows = Object.entries(value.tracks);
  return rows.length > 0 && rows.length <= 6 && rows.every(([key, range]) => {
    const definition = WEB_LAYOUT_MOTION_TRACKS[key as WebLayoutMotionTrack];
    if(!Object.hasOwn(WEB_LAYOUT_MOTION_TRACKS,key) || !object(range) || !Object.hasOwn(range,"from") || !Object.hasOwn(range,"to") || Object.keys(range).some(k=>!["from","to","via","easings"].includes(k)))return false;
    const bounded=(v:unknown):v is number=>typeof v === "number" && Number.isFinite(v) && v>=definition.min && v<=definition.max;
    if(!bounded(range.from) || !bounded(range.to))return false;
    if((Object.hasOwn(range,"via") || Object.hasOwn(range,"easings")) && !WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(key as WebLayoutMotionKeyframeTrack))return false;
    if(Object.hasOwn(range,"via")){
      if(!Array.isArray(range.via) || !range.via.length || range.via.length>WEB_LAYOUT_MOTION_KEYFRAME_LIMIT)return false;
      let previous=0;for(const p of range.via){if(!object(p) || Object.keys(p).sort().join(",") !== "at,value" || typeof p.at !== "number" || !Number.isFinite(p.at) || p.at-previous<.1-1e-9 || p.at>99.9 || !bounded(p.value))return false;previous=p.at;}
    }
    if(Object.hasOwn(range,"easings") && (!Array.isArray(range.easings) || range.easings.length !== (Array.isArray(range.via)?range.via.length:0)+1 || !Array.from(range.easings).every(e=>typeof e === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,e))))return false;
    return true;
  });
}
