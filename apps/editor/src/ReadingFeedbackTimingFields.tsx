import {ReadingFeedbackScopeFields,normalizeReadingFeedbackTiming} from "./ReadingFeedbackScopeFields";
import { DEFAULT_WEB_READING_MOTION_TIMING,WEB_READING_MOTION_WHEN,WEB_READING_MOTION_REPLAY,type WebReadingMotionTiming } from "@world-studio/project-domain";
export function ReadingFeedbackTimingFields({value,onChange}:{value:WebReadingMotionTiming|undefined;onChange:(value:WebReadingMotionTiming|null)=>void}) {
  const set=(patch:Partial<Pick<WebReadingMotionTiming,"when"|"replay"|"stop"|"retrigger">>)=>onChange(normalizeReadingFeedbackTiming({...DEFAULT_WEB_READING_MOTION_TIMING,...value,...patch}));
  return <section className="reading-feedback-timing" aria-label="当前对象阅读反馈规则">
    <label className="reading-feedback-check"><input type="checkbox" aria-label="启用阅读反馈触发规则" checked={!!value} onChange={event=>onChange(event.target.checked?{...DEFAULT_WEB_READING_MOTION_TIMING,when:"text-ready",replay:"line"}:null)}/>使用独立阅读触发规则</label>
    {value?<><label>反馈开始时机<select aria-label="反馈开始时机" value={value.when} onChange={event=>set({when:event.target.value as WebReadingMotionTiming["when"]})}>{Object.entries(WEB_READING_MOTION_WHEN).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <ReadingFeedbackScopeFields value={value} onChange={onChange}/><label>反馈重播范围<select aria-label="反馈重播范围" value={value.replay} onChange={event=>set({replay:event.target.value as WebReadingMotionTiming["replay"]})}>{Object.entries(WEB_READING_MOTION_REPLAY).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>不再满足时<select aria-label="反馈不再满足时" disabled={!!value.until && value.until!=="condition"} value={value.stop} onChange={event=>set({stop:event.target.value as WebReadingMotionTiming["stop"]})}><option value="unmatch">停止并释放效果</option><option value="keep">继续播放，直到离开</option></select></label>
      <label>播放中再次触发<select aria-label="反馈再次触发" value={value.retrigger} onChange={event=>set({retrigger:event.target.value as WebReadingMotionTiming["retrigger"]})}><option value="restart">从头重播</option><option value="ignore">忽略本次，保持当前播放</option></select></label></>:<small>沿用对象出现后的自动强调。关闭规则不删除反馈动作。</small>}
  </section>;
}
