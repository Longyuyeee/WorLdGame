import { WEB_LAYOUT_CONDITION_LABELS, WEB_LAYOUT_CONDITION_MOTION_MODES, WEB_LAYOUT_EMPHASIS_TRIGGERS, WEB_LAYOUT_EMPHASIS_STOPS, WEB_LAYOUT_MOTION_RETRIGGERS, webLayoutEmphasisPolicy, type WebLayoutMotionCue, type WebLayoutMotionPhase } from "@world-studio/project-domain";

export function LayoutMotionTriggerSettings({ phase, cue, button, onChange }: { phase: WebLayoutMotionPhase; cue: WebLayoutMotionCue; button: boolean; onChange: (cue: WebLayoutMotionCue) => void }) {
  if (phase !== "emphasis" && (phase !== "click" || !button)) return null;
  const policy = webLayoutEmphasisPolicy(cue), conditional = policy.trigger === "condition", condition = cue.condition;
  return <fieldset className="layout-motion-triggers"><legend>触发与停止</legend>
    {phase === "emphasis" && <>
      <label>开始条件<select aria-label="强调开始条件" value={policy.trigger} onChange={event => {
        const trigger = event.target.value as NonNullable<WebLayoutMotionCue["trigger"]>, next = { ...cue };
        if (trigger === "appear") delete next.trigger; else next.trigger = trigger;
        if (trigger !== "click") delete next.retrigger;
        if (trigger === "condition") { next.condition = { target: button ? "selected" : "visible", mode: "each", initial: false }; next.stopOn = "unmatch"; }
        else { delete next.condition; if (next.stopOn === "unmatch" || trigger === "click" && next.stopOn === "click") delete next.stopOn; }
        onChange(next);
      }}>{Object.entries(WEB_LAYOUT_EMPHASIS_TRIGGERS).filter(([id]) => button || ["appear", "condition"].includes(id)).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {conditional && condition && <>
        <label>使用哪组条件<select aria-label="动效条件用途" value={condition.target} onChange={event => onChange({ ...cue, condition: { ...condition, target: event.target.value as typeof condition.target } })}>{Object.entries(WEB_LAYOUT_CONDITION_LABELS).filter(([id]) => button || id === "visible").map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label>满足时怎样播放<select aria-label="条件满足播放方式" value={condition.mode} onChange={event => { const next = { ...cue, condition: { ...condition, mode: event.target.value as typeof condition.mode } }; delete next.retrigger; if (next.condition.mode === "while") next.stopOn = "unmatch"; onChange(next); }}>{Object.entries(WEB_LAYOUT_CONDITION_MOTION_MODES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="layout-motion-condition-switch"><input type="checkbox" aria-label="初始条件满足时也播放" checked={condition.initial} onChange={event => onChange({ ...cue, condition: { ...condition, initial: event.target.checked } })} />初始条件满足时也播放</label>
      </>}
      {(button || conditional) && <label>停止条件<select aria-label="强调停止条件" value={policy.stopOn} onChange={event => onChange({ ...cue, stopOn: event.target.value as NonNullable<WebLayoutMotionCue["stopOn"]> })}>{Object.entries(WEB_LAYOUT_EMPHASIS_STOPS).filter(([id]) => conditional ? condition?.mode === "while" ? id === "unmatch" : ["none", "unmatch"].includes(id) : id !== "unmatch" && (policy.trigger !== "click" || id !== "click")).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
      {(policy.trigger === "click" || conditional && condition?.mode === "each") && <label>重复触发<select aria-label="强调重复触发" value={policy.retrigger} onChange={event => onChange({ ...cue, retrigger: event.target.value as NonNullable<WebLayoutMotionCue["retrigger"]> })}>{Object.entries(WEB_LAYOUT_MOTION_RETRIGGERS).filter(([id]) => !conditional || id !== "toggle").map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
      <small>{conditional ? "读取本组件“状态与条件”的同一组规则。首次／每次只在变为满足时触发；持续循环在条件不满足时恢复原样。没有规则、变量缺失或类型不符时不触发。初始状态可选是否计入，普通参数变化不会重触发。" : policy.trigger === "appear" ? "进入结束后开始强调；按所选条件停止。停止后返回本页可重新开始。" : policy.trigger === "hover" ? "鼠标进入或键盘聚焦时开始，两者同时存在不会重复播放。触屏不触发悬停，可改选点击开始。" : "鼠标、触屏或键盘激活都能开始。重复触发只控制动效，原按钮动作每次仍即时执行。"}页面离开、禁用或减少动效时始终停止。</small>
    </>}
    {phase === "click" && <><label>重复点击反馈<select aria-label="点击重复反馈" value={cue.retrigger ?? "restart"} onChange={event => onChange({ ...cue, retrigger: event.target.value as "restart" | "ignore" })}>{Object.entries(WEB_LAYOUT_MOTION_RETRIGGERS).filter(([id]) => id !== "toggle").map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><small>只决定尚未播完的点击反馈是否重播；每次点击仍执行按钮动作。</small></>}
  </fieldset>;
}
