import {WEB_READING_MOTION_CONTEXT,type WebReadingMotionContext} from "@world-studio/project-domain";
import type {ReadingMotionTest} from "@world-studio/player-shell/layout";
export function readingTestContext(value:ReadingMotionTest){return value.context ?? (value.line===1?"first":"continuation");}
export function ReadingContextTestFields({value,onChange}:{value:ReadingMotionTest;onChange:(next:ReadingMotionTest)=>void}){
 return <label className="reading-context-test-field">试看台词关系<select aria-label="试看台词关系" value={readingTestContext(value)} disabled={value.line>=1000000 || (value.turn ?? 1)>=1000000 || value.serial>=1000000} onChange={event=>{const context=event.target.value as WebReadingMotionContext;onChange({...value,context,turn:context==="continuation"?value.turn ?? 1:(value.turn ?? 1)+1,line:context==="first"?1:value.line+1,serial:context==="first"?value.serial+1:value.serial,ready:false,unread:false,...(value.playback?{playback:{complete:0,bottom:0}}:{})});}}>{Object.entries(WEB_READING_MOTION_CONTEXT).filter(([key])=>key!=="any").map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><small>关系模拟保留当前台词及角色，仅测试规则。</small></label>;
}
