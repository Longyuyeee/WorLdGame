import {useLayoutEffect,useRef} from "react";
import type {WebReadingMotionContext} from "@world-studio/project-domain";
interface ReadingContextMemory {line:string;speaker:string|null;context:WebReadingMotionContext;speakerKey:string;}
/** Derive from committed visible lines, so reveal updates and hidden menus do not invent a speaker change. */
export function useReadingContext(line:string,speaker:string|null,active:boolean){
 const previous=useRef<ReadingContextMemory|null>(null);
 const old=previous.current;
 const context:WebReadingMotionContext=!old?"first":old.line===line && old.speaker===speaker?old.context:old.speaker===speaker?"continuation":speaker===null?"narration":"speaker-change";
 const speakerKey=old && old.speaker===speaker?old.speakerKey:JSON.stringify([line,speaker]);
 useLayoutEffect(()=>{previous.current=active?{line,speaker,context,speakerKey}:null;},[line,speaker,active,context,speakerKey]);
 return {context,speakerKey};
}
