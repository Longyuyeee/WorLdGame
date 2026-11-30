import { useState } from "react";
import { WEB_CHOICE_EFFECT_STATES, type WebChoiceEffectState, type WebChoiceOptionScope, type WebChoiceOptionStateOverride, type WebChoiceStateMotion, type WebReadingObjectPreset } from "@world-studio/project-domain";
import type { ChoiceEffectBranch } from "./choice-option-effects";

const keys = Object.keys(WEB_CHOICE_EFFECT_STATES) as WebChoiceEffectState[];
export function ChoiceOptionInheritancePanel({ scope, branch, profile, baseProfile, patch, selected, presets, valid, onReset, onRestoreState, onBorrow, onCopy, onSave, message }: {
  scope: WebChoiceOptionScope; branch: ChoiceEffectBranch; profile: WebChoiceStateMotion; baseProfile: WebChoiceStateMotion;
  patch: WebChoiceOptionStateOverride | undefined; selected: WebChoiceEffectState; presets: readonly WebReadingObjectPreset[]; valid: boolean;
  onReset: () => void; onRestoreState: () => void;
  onBorrow: (source: WebChoiceStateMotion, states: readonly WebChoiceEffectState[]) => void;
  onCopy: (targets: readonly string[], states: readonly WebChoiceEffectState[], mode: boolean, priority: boolean) => void;
  onSave: (name: string) => void; message: string;
}) {
  const [states, setStates] = useState<readonly WebChoiceEffectState[]>([selected]), [sourceId, setSourceId] = useState("uniform");
  const [targets, setTargets] = useState<readonly string[]>([]), [copyMode, setCopyMode] = useState(false), [copyPriority, setCopyPriority] = useState(false), [name, setName] = useState("我的局部编号效果");
  const source = sourceId === "uniform" ? baseProfile : presets.find(row => row.id === sourceId)?.object.choiceStateMotion;
  const usable = source ? states.filter(state => !!source.states[state]) : [];
  return <section className="choice-option-inheritance" aria-label="本项继承与复用">
    <p>每个状态整块覆盖；未覆盖的状态、模式和优先级继续跟随统一设置。恢复继承后会采用最新统一值。</p>
    <ul>{keys.map(state => <li key={state}><span>{WEB_CHOICE_EFFECT_STATES[state]}</span><strong>{patch?.states[state] ? "本项覆盖" : "继承统一"}</strong><small>{!profile.states[state]?.enabled ? "不参与" : profile.states[state]?.cue ? "有效果" : "静止"}</small></li>)}</ul>
    <div className="layout-motion-actions"><button type="button" disabled={!patch?.states[selected]} onClick={onRestoreState}>恢复当前状态继承</button><button type="button" disabled={!patch} onClick={onReset}>恢复本项全部继承</button></div>
    <fieldset><legend>要借用／复制的状态</legend>{keys.map(state => <label className="reading-text-check" key={state}><input type="checkbox" aria-label={`局部复用状态：${WEB_CHOICE_EFFECT_STATES[state]}`} checked={states.includes(state)} onChange={event => setStates(event.target.checked ? [...states, state] : states.filter(value => value !== state))} />{WEB_CHOICE_EFFECT_STATES[state]}</label>)}</fieldset>
    <details><summary>从统一效果或对象样式借用</summary><div className="choice-state-options"><label>来源<select aria-label="局部效果取用来源" value={sourceId} onChange={event => setSourceId(event.target.value)}><option value="uniform">最新统一效果</option>{presets.filter(row => row.target === "choiceNumber" && row.object.choiceStateMotion).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><small>只取来源已设置的勾选状态，不带入其他选项绑定；本项模式与优先级保留。</small><button type="button" disabled={!valid || !source || !usable.length} onClick={() => onBorrow(source!, usable)}>借用所选状态到本项</button></div></details>
    <details><summary>复制到本分支的其他选项</summary><div className="choice-state-options">{branch.options.filter(option => option.id !== scope.optionId).map(option => <label key={option.id} className="reading-text-check"><input type="checkbox" aria-label={`复制目标：${option.label}`} checked={targets.includes(option.id)} onChange={event => setTargets(event.target.checked ? [...targets, option.id] : targets.filter(id => id !== option.id))} />{option.label}</label>)}<label className="reading-text-check"><input type="checkbox" aria-label="复制本项独立模式" checked={copyMode} onChange={event => setCopyMode(event.target.checked)} />同时复制独立模式</label><label className="reading-text-check"><input type="checkbox" aria-label="复制本项优先级" checked={copyPriority} onChange={event => setCopyPriority(event.target.checked)} />同时复制优先级</label><small>只取本项已有的勾选状态；目标的其他覆盖和基础外观保留，一次写入本窗口草稿。</small><button type="button" disabled={!valid || !targets.length || !copyMode && !copyPriority && !states.some(state => !!profile.states[state])} onClick={() => onCopy(targets, states, copyMode, copyPriority)}>复制到所选选项</button></div></details>
    <details><summary>把本项效果存为对象样式</summary><div className="choice-state-options"><label>样式名称<input aria-label="本项效果样式名称" maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label><small>保存当前继承合成后的整套编号效果，不携带场景或选项绑定，可跨工程继续取用。</small><button type="button" disabled={!valid || !name.trim() || presets.length >= 16} onClick={() => onSave(name.trim())}>保存本项效果为对象样式</button></div></details>
    {message && <p role="status">{message}</p>}
  </section>;
}
