import {WEB_READING_MOTION_CONTEXT,type WebReadingMotionContext} from "@world-studio/project-domain";
import { useEffect, useRef, useState } from "react";
export interface ReadingMotionTest { readonly line: number; readonly ready: boolean; readonly unread: boolean; readonly auto: boolean; readonly serial: number; readonly context?:WebReadingMotionContext;readonly turn?:number;readonly playback?:{readonly complete:number;readonly bottom:number}; }
export interface ReadingPlaybackStatus {readonly line:number;readonly serial:number;readonly ready:boolean;readonly unread:boolean;readonly auto:boolean;readonly duration:number;}
const ordinal=(value:unknown)=>Number.isSafeInteger(value) && Number(value)>=0 && Number(value)<=1000000;
export function isReadingPlaybackStatus(value:unknown):value is ReadingPlaybackStatus {if(!value || typeof value!=="object" || Array.isArray(value))return false;const row=value as Record<string,unknown>;return Object.keys(row).length===6 && ["ready","unread","auto"].every(key=>typeof row[key]==="boolean") && ["line","serial"].every(key=>ordinal(row[key]) && Number(row[key])>0) && typeof row.duration==="number" && Number.isFinite(row.duration) && row.duration>=0 && row.duration<=30000;}
export function isReadingMotionTest(value: unknown): value is ReadingMotionTest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const playback=row.playback as Record<string,unknown>|undefined;
  return Object.keys(row).length === 5+(Object.hasOwn(row,"playback")?1:0)+(Object.hasOwn(row,"context")?1:0)+(Object.hasOwn(row,"turn")?1:0) && (!Object.hasOwn(row,"context") || typeof row.context==="string" && row.context!=="any" && Object.hasOwn(WEB_READING_MOTION_CONTEXT,row.context)) && (!Object.hasOwn(row,"turn") || ordinal(row.turn) && Number(row.turn)>0) && (!Object.hasOwn(row,"playback") || !!playback && typeof playback==="object" && !Array.isArray(playback) && Object.keys(playback).length===2 && Object.hasOwn(playback,"complete") && Object.hasOwn(playback,"bottom") && ordinal(playback.complete) && ordinal(playback.bottom)) && ["ready", "unread", "auto"].every(key => typeof row[key] === "boolean") && ["line", "serial"].every(key => Number.isSafeInteger(row[key]) && Number(row[key]) >= 1 && Number(row[key]) <= 1000000);
}
/** Opt-in, temporary editor signal. Never changes runtime story or saved player settings. */
export function useReadingMotionTest(initial: ReadingMotionTest | undefined, token: string | undefined, projectId: string) {
  const latest = useRef(initial); latest.current = initial;
  const [live, setLive] = useState(initial);
  useEffect(() => { if (isReadingMotionTest(initial)) setLive(initial); }, [JSON.stringify(initial)]);
  useEffect(() => {
    if (!latest.current || !token) return;
    let revision = 0;
    const receive = (event: MessageEvent) => {
      const message = event.data;
      if (event.source !== window.parent || message?.kind !== "world-reading-motion-test-set" || message.token !== token || message.projectId !== projectId || !Number.isSafeInteger(message.revision) || message.revision <= revision || !isReadingMotionTest(message.value)) return;
      revision = message.revision; setLive(message.value);
    };
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ kind: "world-reading-motion-test-ready", token, projectId }, "*");
    return () => window.removeEventListener("message", receive);
  }, [!!initial, token, projectId]);
  return initial && isReadingMotionTest(live) ? live : undefined;
}
