import { createContext, useContext, useLayoutEffect, useMemo, useReducer, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import type { StoryMotion,StoryMotionClip, StoryMotionExitPath, StoryMotionShape, StoryPoseAxis,StoryMotionTimedAxis } from "@world-studio/story-language";
import type { ExitPathPoint } from "./character-exit-path";
import type {CharacterPlaybackStatus} from '@world-studio/player-shell/layout';

export interface CharacterTrackTimelineBinding {
  readonly owner:string;
  readonly label:string;
  readonly clip:StoryMotionClip;
  /** A phase timeline previews its actual channel rather than synthesizing a reaction. */
  readonly phaseMotion?:StoryMotion;
  /** A phase editor has unfinished input, a gesture or a comparison which is not yet adopted. */
  readonly reviewing?:boolean;
  readonly time:number;
  readonly onPlayback:(status:CharacterPlaybackStatus)=>void;
}
export interface CharacterTrackPoseBinding {
  readonly owner:string;
  readonly label:string;
  readonly clip:StoryMotionClip;
  readonly at:number;
  readonly axes:readonly StoryPoseAxis[];
  readonly mode:'offset'|'rotation'|'scale';
  readonly onChange:(shape:StoryMotionShape)=>void;
  readonly onError:(message:string)=>void;
  readonly onEnd?:()=>void;
  readonly readOnly?:boolean;
}
export interface CharacterPhasePointBinding {
 readonly owner:string;readonly label:string;readonly axis:StoryMotionTimedAxis;readonly time:number;readonly value:number;readonly min:number;readonly max:number;readonly step:number;readonly pivotX?:number|undefined;readonly pivotY?:number|undefined;
 readonly group?:{readonly key:string;readonly count:number;readonly total:number};readonly sourcePoint?:boolean;
 readonly onChange:(value:number)=>void;readonly onEnd:()=>void;readonly onGesture:(active:boolean)=>void;
}

export interface CharacterStagePathBinding {
  readonly owner: string;
  readonly path: StoryMotionExitPath;
  readonly index: number;
  readonly unit: StoryMotionShape["unit"];
  readonly strength: number;
  readonly label: string;
  readonly reverse: boolean;
  readonly onChange: (path: StoryMotionExitPath) => void;
  readonly onSelect: (index: number) => void;
  readonly point?:ExitPathPoint;
  readonly onSelectPoint?:((point:ExitPathPoint)=>void)|undefined;
}
export interface CharacterStagePivotBinding {
  readonly owner: string;
  readonly pivotX: number;
  readonly pivotY: number;
  readonly label: string;
  readonly onChange: (value: { pivotX: number; pivotY: number }) => void;
}
export interface CharacterStageShapeBinding {
  readonly owner:string;
  readonly label:string;
  readonly shape:StoryMotionShape;
  readonly axis?:'x'|'y'|'rotation'|'scale';
  readonly mode?:'offset'|'rotation'|'scale';
  readonly frame?:{readonly clip:StoryMotionClip;readonly index:number;readonly time:number;readonly label?:string};
  readonly onChange:(shape:StoryMotionShape)=>void;
}
export interface MotionEditingView {
  readonly values: Map<string, unknown>;
  readonly scope: string;
  readonly label?: string;
  readonly poseFrames?: boolean;
  readonly previewPoseClip?: (clip:StoryMotionClip|null,label:string,owner:string,onEnd?:()=>void)=>void;
  readonly bindTrackTimeline?: (binding:CharacterTrackTimelineBinding|null,owner:string)=>void;
  readonly bindTrackPose?: (binding:CharacterTrackPoseBinding|null,owner:string)=>void;
  readonly bindPhasePoint?: (binding:CharacterPhasePointBinding|null,owner:string)=>void;
  readonly seekTrackTimeline?: (time:number,owner:string)=>void;
  readonly bindPath: (binding: CharacterStagePathBinding | null, owner: string) => void;
  readonly bindPivot?: (binding: CharacterStagePivotBinding | null, owner: string) => void;
  readonly bindShape?: (binding: CharacterStageShapeBinding | null, owner: string) => void;
}
export const MotionEditingViewContext = createContext<MotionEditingView | null>(null);
export function MotionViewScope({ name, label, children }: { name: string; label?: string; children: ReactNode }) {
  const parent = useContext(MotionEditingViewContext);
  const value = useMemo(() => parent ? { ...parent, scope: `${parent.scope}/${name}`, ...(label?{label}:{}) } : null, [parent, name, label]);
  return <MotionEditingViewContext.Provider value={value}>{children}</MotionEditingViewContext.Provider>;
}
/** Session view memory, separate from authored parameters and saved project data. */
export function useMotionViewState<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const context = useContext(MotionEditingViewContext), [fallback, setFallback] = useState(initial), [, render] = useReducer((v: number) => v + 1, 0);
  if (!context) return [fallback, setFallback];
  const key = `${context.scope}/${name}`;
  if (!context.values.has(key)) context.values.set(key, fallback);
  return [context.values.get(key) as T, next => {
    const previous = context.values.get(key) as T;
    const value = typeof next === "function" ? (next as (value: T) => T)(previous) : next;
    context.values.set(key, value); render();
  }];
}
export function useMotionTaskScroll(section: RefObject<HTMLElement | null>, name: string) {
  const context=useContext(MotionEditingViewContext),key=`${context?.scope}/${name}`;
  useLayoutEffect(()=>{
    const body=section.current?.closest<HTMLElement>(".motion-task-body");
    if(!body || !context)return;
    body.scrollTop=Number(context.values.get(key) ?? 0);
    const remember=()=>context.values.set(key,body.scrollTop);
    body.addEventListener("scroll",remember);return()=>body.removeEventListener("scroll",remember);
  },[section,context,key]);
}
