import {DEFAULT_WEB_READING_MOTION_TIMING,isWebReadingMotionTiming,webReadingMotionUntilAllowed,type WebReadingMotionTiming} from "./web-player-reading-objects";
export const WEB_READING_TIMING_FIELDS={when:"开始时机",context:"台词关系",until:"结束时机",replay:"重播范围",stop:"停止策略",retrigger:"重触发方式"} as const;
export type WebReadingTimingField=keyof typeof WEB_READING_TIMING_FIELDS;
export const ALL_WEB_READING_TIMING_FIELDS=Object.keys(WEB_READING_TIMING_FIELDS) as WebReadingTimingField[];
export function isWebReadingTimingFields(value:unknown):value is readonly WebReadingTimingField[]{return Array.isArray(value) && value.length>0 && value.length<=6 && new Set(value).size===value.length && value.every(key=>typeof key==="string" && Object.hasOwn(WEB_READING_TIMING_FIELDS,key));}
export function webReadingTimingFields(track:{readonly timing?:WebReadingMotionTiming|null;readonly timingFields?:readonly WebReadingTimingField[]}){return Object.hasOwn(track,"timing")?track.timingFields ?? ALL_WEB_READING_TIMING_FIELDS:[];}
export class WebReadingTimingConflictError extends Error {
 constructor(readonly when:WebReadingMotionTiming["when"],readonly until:WebReadingMotionTiming["until"]){
  super("取用的开始时机与结束点冲突，请同时取用相关维度或保留目标；调整未写入。");
 }
}
/** Merge only selected dimensions; an absent optional source field restores its ordinary reading default. */
export function mergeWebReadingTiming(target:WebReadingMotionTiming|null|undefined,source:WebReadingMotionTiming|null,fields:readonly WebReadingTimingField[],resetFields:readonly WebReadingTimingField[]=[]):WebReadingMotionTiming|null{
 if(!fields.length && !resetFields.length || fields.length>0 && !isWebReadingTimingFields(fields) || resetFields.length>0 && !isWebReadingTimingFields(resetFields) || fields.some(field=>resetFields.includes(field)) || source!==null && !isWebReadingMotionTiming(source) || target!=null && !isWebReadingMotionTiming(target))throw Error("反馈规则维度或来源无效，未取用。");
 if(fields.length===6)return source?structuredClone(source):null;
 const next={...(target ?? DEFAULT_WEB_READING_MOTION_TIMING)} as Record<string,unknown>,from=source ?? DEFAULT_WEB_READING_MOTION_TIMING;
 for(const key of resetFields){if(Object.hasOwn(DEFAULT_WEB_READING_MOTION_TIMING,key))next[key]=DEFAULT_WEB_READING_MOTION_TIMING[key];else delete next[key];}
 for(const key of fields){if(Object.hasOwn(from,key))next[key]=from[key];else delete next[key];}
 const when=next.when as WebReadingMotionTiming["when"],until=next.until as WebReadingMotionTiming["until"];
 if(!webReadingMotionUntilAllowed(when,until))throw new WebReadingTimingConflictError(when,until);
 if(!isWebReadingMotionTiming(next))throw Error("反馈规则维度或来源无效，未取用。");
 return next;
}
