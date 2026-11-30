import {DEFAULT_WEB_READING_MOTION_TIMING,WEB_READING_MOTION_CONTEXT,WEB_READING_MOTION_UNTIL,webReadingMotionUntilAllowed,type WebReadingMotionTiming} from "@world-studio/project-domain";
export function normalizeReadingFeedbackTiming(value:WebReadingMotionTiming){const next={...value};if(!webReadingMotionUntilAllowed(next.when,next.until))delete next.until;return next;}
type TimingPatch=Partial<Pick<WebReadingMotionTiming,"when"|"replay"|"stop"|"retrigger"|"context"|"until">>;
const starts:readonly {name:string;description:string;value:TimingPatch}[]=[
 {name:"首次开场",description:"本轮第一句出现后回应，进入下一句结束。",value:{context:"first",when:"appear",replay:"line",until:"next-line"}},
 {name:"同角色续句",description:"同一说话人的后续句子全文完成后回应。",value:{context:"continuation",when:"text-ready",replay:"line",until:"next-line"}},
 {name:"换人后全文",description:"换到另一角色的第一句全文完成后回应。",value:{context:"speaker-change",when:"text-ready",replay:"line",until:"next-line"}},
 {name:"转入旁白",description:"从对白转入旁白时回应，进入下一句结束。",value:{context:"narration",when:"appear",replay:"line",until:"next-line"}},
 {name:"显字期间",description:"每句出现时开始，全文显示完成时结束。",value:{when:"appear",replay:"line",until:"text-ready"}},
 {name:"同角色持续",description:"每个连续说话区间开始一次，续句保持，换人结束。",value:{when:"appear",replay:"speaker",until:"speaker-change"}},
];
export function ReadingFeedbackScopeFields({value,onChange}:{value:WebReadingMotionTiming;onChange:(next:WebReadingMotionTiming)=>void}){
 const set=(patch:TimingPatch)=>{const next={...value,...patch};if(next.context==="any")delete next.context;if(next.until==="condition")delete next.until;onChange(normalizeReadingFeedbackTiming(next));};
 return <section className="reading-feedback-scope" aria-label="台词关系与持续区间">
  <label>在哪类台词触发<select aria-label="反馈台词关系" value={value.context ?? "any"} onChange={event=>set({context:event.target.value as NonNullable<WebReadingMotionTiming["context"]>})}>{Object.entries(WEB_READING_MOTION_CONTEXT).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <label>效果持续到<select aria-label="反馈结束时机" value={value.until ?? "condition"} onChange={event=>set({until:event.target.value as NonNullable<WebReadingMotionTiming["until"]>})}>{Object.entries(WEB_READING_MOTION_UNTIL).map(([key,label])=><option key={key} value={key} disabled={!webReadingMotionUntilAllowed(value.when,key as NonNullable<WebReadingMotionTiming["until"]>)}>{label}</option>)}</select></label>
  <small>台词关系与开始时机同时满足才触发。明确结束点会释放循环和保留姿态；不会延长有限动作本身。转入旁白时，成品姓名框随对白离开。</small>
  <details><summary>选择可调整的阅读规则起点</summary><div className="reading-feedback-context-starts">{starts.map(row=><button type="button" key={row.name} aria-label={`阅读规则起点：${row.name}`} title={row.description} onClick={()=>onChange({...DEFAULT_WEB_READING_MOTION_TIMING,...row.value})}>{row.name}<small>{row.description}</small></button>)}</div><small>起点只调整触发、重播和结束规则，当前动作参数保留；需要持续反馈时，可在动作设置中开启循环。</small></details>
 </section>;
}
