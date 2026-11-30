import { useEffect, useMemo, useRef, useState } from "react";
import { defaultWebChoiceStateMotion, defaultWebLayoutMotionCue, isWebChoiceStateEffect, isWebReadingObject, resolveWebChoiceStateMotion, WEB_CHOICE_EFFECT_STATES, WEB_READING_OBJECT_LABELS, webReadingObjectComponent, type CanonicalProject, type WebChoiceActiveState, type WebChoiceEffectState, type WebChoiceStateEffect, type WebChoiceStateMotion, type WebLayoutMotionCue, type WebLayoutMotionTemplate, type WebReadingObject, type WebReadingObjectTarget } from "@world-studio/project-domain";
import type { ChoiceMotionTest, LayoutMotionPreview } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";
import { PlayerSkinPreview } from "./player-skin-preview";
import { readingObjectMotionPreviewProject } from "./reading-object-motion-preview";
import { resolveWebChoiceOptionMotion, resolveWebChoiceOptionLook, resolveWebChoiceOptionStateMotion, webChoiceOptionScopeKey, type WebChoiceOptionScope, type WebChoiceOptionStateOverride, type WebReadingObjectPreset } from "@world-studio/project-domain";
import { choiceEffectBranches, choiceEffectBranchKey, replaceChoiceOptionOverride } from "./choice-option-effects";
import { ChoiceOptionInheritancePanel } from "./ChoiceOptionInheritancePanel";
import "./styles/choice-state-effects.css";

const keys = Object.keys(WEB_CHOICE_EFFECT_STATES) as WebChoiceEffectState[];
const freshRow = (enabled = false): WebChoiceStateEffect => ({ enabled, replay: "each", retrigger: "restart" });
const freshTest = (): ChoiceMotionTest => ({ hovered: null, focused: null, current: 0, serial: 1 });
const icons = { hover: "↗", focus: "⌨", current: "◆", idle: "◌" };

export function ChoiceStateEffectsDialog({ object, target, project, reader, library, objectPresets = [], onApply, onClose, initialScope, pendingChanges=false, externalChanged=false, onSwitchLooks, onSwitchMotion, onSwitchButton }: {
  initialScope?:WebChoiceOptionScope|undefined;pendingChanges?:boolean;externalChanged?:boolean;onSwitchLooks?:((object:WebReadingObject,library:readonly WebLayoutMotionTemplate[],presets:readonly WebReadingObjectPreset[],scope:WebChoiceOptionScope)=>void)|undefined;onSwitchMotion?:((object:WebReadingObject,library:readonly WebLayoutMotionTemplate[],presets:readonly WebReadingObjectPreset[],scope:WebChoiceOptionScope)=>void)|undefined;onSwitchButton?:((object:WebReadingObject,library:readonly WebLayoutMotionTemplate[],presets:readonly WebReadingObjectPreset[],scope:WebChoiceOptionScope)=>void)|undefined;
  object: WebReadingObject; target: WebReadingObjectTarget; project: CanonicalProject | null; reader: AssetLibraryReader | null;
  library: readonly WebLayoutMotionTemplate[]; objectPresets?: readonly WebReadingObjectPreset[] | undefined; onApply: (object: WebReadingObject, library: readonly WebLayoutMotionTemplate[], objectPresets: readonly WebReadingObjectPreset[]) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), [base] = useState(() => structuredClone(object)), [baseLibrary] = useState(() => structuredClone(library));
  const [draft, setDraft] = useState<WebReadingObject>(() => ({ ...structuredClone(object), choiceStateMotion: structuredClone(object.choiceStateMotion ?? { ...defaultWebChoiceStateMotion(), enabled: false }) }));
  const [draftLibrary, setLibrary] = useState(() => structuredClone(library)), [selected, setSelected] = useState<WebChoiceEffectState>("hover");
  const [test, setTest] = useState(()=>{const source=initialScope && choiceEffectBranches(project).find(row=>row.sceneId===initialScope.sceneId && row.choiceId===initialScope.choiceId),index=source?source.options.findIndex(row=>row.id===initialScope!.optionId):-1;return {...freshTest(),hovered:index>=0?index:null};}), [mode, setMode] = useState<"states" | "effect">("states"), [request, setRequest] = useState<LayoutMotionPreview>({ phase: "emphasis", serial: 1 });
  const [copyFrom, setCopyFrom] = useState("common"), [error, setError] = useState("");
  const [task, setTask] = useState<"effect" | "response" | "priority" | "inherit">("effect");
  const [basePresets] = useState(() => structuredClone(objectPresets)), [draftPresets, setPresets] = useState(() => structuredClone(objectPresets));
  const branches = useMemo(() => choiceEffectBranches(project), [project]);
  const [branchKey, setBranchKey] = useState(() => initialScope ? choiceEffectBranchKey(initialScope) : branches[0] ? choiceEffectBranchKey(branches[0]) : ""), [range, setRange] = useState(initialScope?`option:${initialScope.optionId}`:"uniform");
  const [compare, setCompare] = useState(false), [reuseMessage, setReuseMessage] = useState("");
  const [scopeOpen, setScopeOpen] = useState(!initialScope);
  const [testOpen, setTestOpen] = useState(false);
  const branch = branches.find(value => choiceEffectBranchKey(value) === branchKey);
  const option = target === "choiceNumber" && range.startsWith("option:") ? branch?.options.find(value => value.id === range.slice(7)) : undefined;
  const scope: WebChoiceOptionScope | undefined = option && branch ? { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId: option.id } : undefined;
  const patch = scope ? draft.choiceOptionStates?.find(value => webChoiceOptionScopeKey(value) === webChoiceOptionScopeKey(scope)) : undefined;
  const optionIndex = option ? branch!.options.findIndex(value => value.id === option.id) : undefined;
  useEffect(() => { dialog.current?.showModal(); }, []);
  const baseProfile = draft.choiceStateMotion!, profile = resolveWebChoiceOptionStateMotion(baseProfile, draft.choiceOptionStates, scope)!;
  const row = profile.states[selected] ?? freshRow(), name = WEB_CHOICE_EFFECT_STATES[selected];
  const sourceMissing=target === "choiceNumber" && range.startsWith("option:") && !scope;
  const stale = externalChanged || JSON.stringify(object) !== JSON.stringify(base) || JSON.stringify(library) !== JSON.stringify(baseLibrary) || JSON.stringify(objectPresets) !== JSON.stringify(basePresets);
  const {choiceStateMotion:currentProfile,...withoutProfile}=draft;
  const resultObject:WebReadingObject=!base.choiceStateMotion && JSON.stringify(currentProfile)===JSON.stringify({...defaultWebChoiceStateMotion(),enabled:false})?withoutProfile:draft;
  const dirty = JSON.stringify(resultObject) !== JSON.stringify(base) || JSON.stringify(draftLibrary) !== JSON.stringify(baseLibrary) || JSON.stringify(draftPresets) !== JSON.stringify(basePresets);
  const valid = !sourceMissing && isWebReadingObject(draft, target);
  const writePatch = (next: WebChoiceOptionStateOverride | undefined) => {
    if (!scope) return;
    try { const rows = replaceChoiceOptionOverride(draft.choiceOptionStates, scope, next); setDraft(value => { const { choiceOptionStates: _old, ...rest } = value; return rows.length ? { ...rest, choiceOptionStates: rows } : rest; }); setError(""); }
    catch (failure) { setError((failure as Error).message); }
  };
  const updateProfile = (next: WebChoiceStateMotion) => {
    if (!scope) { setError(""); setDraft(value => ({ ...value, choiceStateMotion: next })); return; }
    const states = { ...patch?.states };
    for (const key of keys) if (JSON.stringify(profile.states[key]) !== JSON.stringify(next.states[key])) { if (next.states[key]) states[key] = structuredClone(next.states[key]); else delete states[key]; }
    writePatch({ ...scope, ...patch, states, ...(profile.enabled !== next.enabled ? { enabled: next.enabled } : {}), ...(JSON.stringify(profile.priority) !== JSON.stringify(next.priority) ? { priority: next.priority } : {}) });
  };
  const updateRow = (next: WebChoiceStateEffect | undefined) => {
    if (scope) { const states = { ...patch?.states }; if (next) states[selected] = structuredClone(next); else delete states[selected]; writePatch({ ...scope, ...patch, states }); return; }
    const states = { ...profile.states }; if (next) states[selected] = next; else delete states[selected];
    updateProfile({ ...profile, states });
  };
  const updateCue = (cue: WebLayoutMotionCue | undefined) => {
    const { cue: _cue, ...rest } = row;
    updateRow(cue ? { ...rest, enabled: profile.states[selected] ? row.enabled : true, cue: structuredClone(cue) } : rest);
  };
  const changeLocalMode = (value: string) => {
    if (!scope) return;
    const current: WebChoiceOptionStateOverride = patch ?? { ...scope, states: {} }, { enabled: _mode, ...rest } = current;
    writePatch(value === "inherit" ? rest : { ...rest, enabled: value === "on" });
  };
  const changeLocalPriority = (enabled: boolean) => {
    if (!scope) return;
    const current: WebChoiceOptionStateOverride = patch ?? { ...scope, states: {} }, { priority: _priority, ...rest } = current;
    writePatch(enabled ? { ...rest, priority: structuredClone(profile.priority) } : rest);
  };
  const resetTest = () => setTest(value => ({ ...freshTest(), hovered:optionIndex ?? null, serial: value.serial + 1 }));
  const options = branch?.options.map(value => value.label) ?? ["现在就去约定的站台", "把心意写进下一封信"];
  const choiceScope = useMemo(() => branch ? { sceneId: branch.sceneId, choiceId: branch.choiceId } : undefined, [branch]);
  const previewObject = useMemo(() => {
    const current = compare && scope ? { ...draft, choiceOptionStates: draft.choiceOptionStates?.filter(value => webChoiceOptionScopeKey(value) !== webChoiceOptionScopeKey(scope)) ?? [] } : draft;
    return mode === "effect" ? { ...current, motion: row.cue ? { emphasis: row.cue } : {} } : current;
  }, [draft, row.cue, mode, compare, scope?.sceneId, scope?.choiceId, scope?.optionId]);
  const preview = useMemo(() => {
    if (!project || !valid) return null;
    try { return readingObjectMotionPreviewProject(project, target, previewObject, mode === "effect" ? row.cue ? { emphasis: row.cue } : {} : draft.motion ?? {}); } catch { return null; }
  }, [project, target, draft, previewObject, row.cue, mode, valid]);
  const status = (index?: number) => {
    const forOption = target === "choiceNumber" && branch && index !== undefined && branch.options[index] ? { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId: branch.options[index]!.id } : undefined;
    const effective = resolveWebChoiceOptionStateMotion(baseProfile, previewObject.choiceOptionStates, forOption)!;
    if (!effective.enabled) return "共用强调";
    const winner = resolveWebChoiceStateMotion(effective, test, index);
    return winner ? `${WEB_CHOICE_EFFECT_STATES[winner.state]}${winner.row.cue ? "效果" : " · 静止"}` : "静止";
  };
  const stateStatus = target === "choiceNumber" ? options.map((_, index) => `${index + 1}：${status(index)}`).join("　") : `提问：${status()}`;
  const sourceCue = copyFrom === "common" ? draft.motion?.emphasis : profile.states[copyFrom as WebChoiceEffectState]?.cue;
  const movePriority = (state: WebChoiceActiveState, delta: number) => {
    const priority = [...profile.priority], index = priority.indexOf(state), next = index + delta;
    if (next < 0 || next >= priority.length) return;
    [priority[index], priority[next]] = [priority[next]!, priority[index]!]; updateProfile({ ...profile, priority });
  };
  const reusable = (source: WebChoiceStateMotion, states: readonly WebChoiceEffectState[]) => {
    if (!scope) return;
    const next = { ...patch?.states }; for (const key of states) if (source.states[key]) next[key] = structuredClone(source.states[key]);
    writePatch({ ...scope, ...patch, states: next }); setReuseMessage(`已借用${states.filter(key => source.states[key]).length}个状态；模式、优先级与其他状态保留。`);
  };
  const copyTo = (targets: readonly string[], states: readonly WebChoiceEffectState[], copyMode: boolean, copyPriority: boolean) => {
    if (!branch || !scope) return;
    try {
      let rows = draft.choiceOptionStates;
      for (const id of targets.filter(id => branch.options.some(value => value.id === id) && id !== scope.optionId)) {
        const to = { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId: id }, previous = rows?.find(value => webChoiceOptionScopeKey(value) === webChoiceOptionScopeKey(to)), next = { ...previous?.states };
        for (const key of states) if (profile.states[key]) next[key] = structuredClone(profile.states[key]);
        rows = replaceChoiceOptionOverride(rows, to, { ...to, ...previous, states: next, ...(copyMode ? { enabled: profile.enabled } : {}), ...(copyPriority ? { priority: structuredClone(profile.priority) } : {}) });
      }
      setDraft(value => ({ ...value, choiceOptionStates: rows ?? [] })); setError(""); setReuseMessage(`已复制到${targets.length}个选项，目标其他覆盖保留。`);
    } catch (failure) { setError((failure as Error).message); }
  };
  const saveOptionStyle = (name: string) => {
    if (!scope || draftPresets.length >= 16) return;
    const { choiceOptionStates: _bindings, choiceOptionLooks: _looks, choiceOptionMotions: _motions, ...style } = resolveWebChoiceOptionLook(draft,scope) ?? draft;
    const motion=target === "choiceNumber" && draft.choiceOptionMotions?.some(row=>webChoiceOptionScopeKey(row)===webChoiceOptionScopeKey(scope))?{motion:resolveWebChoiceOptionMotion(draft,"choiceNumber",scope)}:{};
    setPresets(value => [...value, { id: `reading_${crypto.randomUUID().replaceAll("-", "")}`, target: "choiceNumber", name, object: structuredClone({ ...style, ...motion, choiceStateMotion: profile }) }]);
    setReuseMessage(`已暂存“${name}”，采用后进入对象样式库；不携带选项绑定。`);
  };
  const knownOptions = new Set(branches.flatMap(value => value.options.map(option => webChoiceOptionScopeKey({ sceneId: value.sceneId, choiceId: value.choiceId, optionId: option.id }))));
  const missing = draft.choiceOptionStates?.filter(value => !knownOptions.has(webChoiceOptionScopeKey(value))) ?? [];
  const clearMissing = () => setDraft(value => { const { choiceOptionStates: old, ...rest } = value, rows = old?.filter(row => knownOptions.has(webChoiceOptionScopeKey(row))); return rows?.length ? { ...rest, choiceOptionStates: rows } : rest; });
  return <dialog ref={dialog} className="reading-motion-trigger-dialog choice-motion-trigger-dialog choice-state-effects-dialog" aria-label="各状态独立效果与试看" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><small>CHOICE STATE STUDIO</small><h2>{WEB_READING_OBJECT_LABELS[target]} · {scope ? "本项效果覆盖" : "各状态独立效果"}</h2><p>{scope ? option!.label : "选状态、调效果，在右侧检查同时满足时的真实结果。"}</p></div><button type="button" onClick={onClose}>{onSwitchLooks?"取消本轮自定义":"取消各状态调整"}</button></header>
    {onSwitchLooks && <nav className="choice-customization-navigation" aria-label="本轮选项自定义"><button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchLooks(resultObject,draftLibrary,draftPresets,scope)}>外观与编号</button>{onSwitchMotion && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchMotion(resultObject,draftLibrary,draftPresets,scope)}>进入、确认与退出</button>}{onSwitchButton && <button type="button" disabled={!scope || !valid || stale} onClick={()=>scope && onSwitchButton(resultObject,draftLibrary,draftPresets,scope)}>按钮状态动作</button>}<button type="button" aria-pressed="true">编号状态动效</button><small>切换保留本轮草稿，最后一次采用；取消会放弃整轮调整。</small></nav>}
    {sourceMissing && <p role="alert">入口选项已不存在，请重新选择真实分支和选项；不会自动改为统一效果。</p>}
    <div className="reading-motion-trigger-body">
      <section className="reading-motion-trigger-inspector" aria-label="分支独立状态设置">
        {branches.length > 0 && <details className="choice-option-scope" aria-label="分支与编辑范围" open={scopeOpen} onToggle={event=>setScopeOpen(event.currentTarget.open)}><summary><strong>选择分支与选项</strong><span>{branch?.title} · {option?.label ?? (target === "choiceNumber" ? "统一编号效果" : "统一提示效果")}</span></summary><label>预览分支<select aria-label="预览分支" value={branch ? choiceEffectBranchKey(branch) : ""} onChange={event => { setBranchKey(event.target.value); setRange("uniform"); setCompare(false); setMode("states"); if(task === "inherit")setTask("effect"); resetTest(); }}>{branches.map(value => <option key={choiceEffectBranchKey(value)} value={choiceEffectBranchKey(value)}>{value.title} · {value.prompt.slice(0, 40)}</option>)}</select></label>{target === "choiceNumber" && <label>编辑范围<select aria-label="编号效果编辑范围" value={range} onChange={event => { setRange(event.target.value); setScopeOpen(false); setCompare(false); setMode("states"); setReuseMessage(""); if(event.target.value === "uniform" && task === "inherit")setTask("effect"); const index = branch?.options.findIndex(value => value.id === event.target.value.slice(7)) ?? -1; setTest(value => ({ hovered: index >= 0 ? index : null, focused: null, current: index >= 0 ? index : 0, serial: value.serial + 1 })); }}>{sourceMissing && <option value={range}>原选项已不存在，请重新选择</option>}<option value="uniform">统一编号效果</option>{branch?.options.map((value, index) => <option key={value.id} value={`option:${value.id}`}>第 {index + 1} 项 · {value.label.slice(0, 32)}{draft.choiceOptionStates?.some(row => row.sceneId === branch.sceneId && row.choiceId === branch.choiceId && row.optionId === value.id) ? " · 有覆盖" : " · 继承"}</option>)}</select></label>}<small>{scope ? "只编辑这一项编号，文字、跳转与其他选项保留；覆盖按选项身份绑定，重排后仍跟随原选项。" : target === "choiceNumber" ? "统一效果会影响全部继承它的编号；具体选项可只覆盖其中几个状态。" : "选择作品中的分支作为预览，统一效果应用到提问对象。"}</small></details>}
        {scope ? <label>本项独立模式<select aria-label="本项独立模式" value={patch?.enabled === undefined ? "inherit" : patch.enabled ? "on" : "off"} onChange={event => changeLocalMode(event.target.value)}><option value="inherit">继承统一：{baseProfile.enabled ? "独立状态" : "共用强调"}</option><option value="on">本项使用独立状态</option><option value="off">本项恢复共用强调</option></select></label> : <label className="reading-text-check"><input type="checkbox" aria-label="启用各状态独立效果" checked={profile.enabled} onChange={event => updateProfile({ ...profile, enabled: event.target.checked })} />使用各状态独立效果</label>}
        <small>{profile.enabled ? "各状态替代共用强调；原强调与规则保留。状态切换释放旧效果，不重播对象进入。" : "当前恢复共用强调与原规则；下方独立设置保留。"}</small>
        <nav className="choice-state-tabs" aria-label="分支效果状态">{keys.map(key => <button type="button" key={key} aria-pressed={selected === key} aria-label={`编辑${WEB_CHOICE_EFFECT_STATES[key]}效果`} onClick={() => { setSelected(key); setMode("states"); setCompare(false); setError(""); }}><i aria-hidden="true">{icons[key]}</i><span>{WEB_CHOICE_EFFECT_STATES[key]}</span><small>{profile.states[key] && !isWebChoiceStateEffect(profile.states[key]) ? "待修正" : scope ? patch?.states[key] ? "本项覆盖" : "继承统一" : !profile.states[key]?.enabled ? "未启用" : profile.states[key]?.cue ? "已设置" : "静止"}</small></button>)}</nav>
        <button type="button" onClick={() => {
          const states = { hover: { ...freshRow(true), cue: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), duration: 600, strength: 25 } }, focus: { ...freshRow(true), cue: { ...defaultWebLayoutMotionCue("emphasis", "glow"), duration: 900, strength: 25, loop: true } }, current: { ...freshRow(true), cue: { ...defaultWebLayoutMotionCue("emphasis", "float"), duration: 1200, strength: 20, loop: true } } };
          if(scope) writePatch({...scope,...patch,enabled:true,states:{...states,idle:freshRow(true)}}); else updateProfile({ ...profile, enabled: true, states }); resetTest(); setMode("states"); setCompare(false);
        }}>✧ 填入三态起点</button><small>{scope ? "只替换本项四态" : "替换四种状态"}：悬停呼吸、焦点柔光、高亮浮动，空闲静止；优先级保留。</small>
        <section className="choice-state-current" aria-label={`${name}状态编辑`}>
          <header><strong>{icons[selected]} {name}{scope ? patch?.states[selected] ? " · 本项覆盖" : " · 继承统一" : ""}</strong><label className="reading-text-check"><input type="checkbox" aria-label={`启用${name}状态`} checked={row.enabled} onChange={event => updateRow({ ...row, enabled: event.target.checked })} />参与响应</label></header>
          <nav className="choice-state-tasks" aria-label="状态编辑任务">{([ ["effect", "效果参数"], ["response", "响应与复制"], ["priority", "优先级"], ...(scope ? [["inherit", "继承与复用"] as const] : []) ] as const).map(([key, label]) => <button type="button" key={key} aria-pressed={task === key} onClick={() => setTask(key)}>{label}</button>)}</nav>
          <small>{selected === "idle" ? "没有任何已启用的交互状态满足时，使用空闲效果。" : "同时满足多个已启用状态时，按优先级选择一个。"}启用但清空效果表示明确保持静止，仍占用该优先级。</small>
          {task === "effect" && <LayoutComponentMotionSettings key={selected} component={{ ...webReadingObjectComponent(target, draft, `${WEB_READING_OBJECT_LABELS[target]} · ${name}${option ? ` · ${option.label}` : ""}`), id: `reading_${target}_${selected}`, motion: row.cue ? { emphasis: row.cue } : {} }} allowedPhases={["emphasis"]} maximum={5000} automaticOnly
            phaseHelp={{ emphasis: "只编辑本状态的视觉效果；每轮最多5000ms，次数／循环、属性、曲线、舞台、关键帧和组合可独立设置。" }}
            motionPresets={draftLibrary} onMotionPresetsChange={setLibrary}
            previewContext={{ project, reader, surface: "reading", native: { target, object: draft, optionScope: scope, choiceScope } }}
            onChange={motion => updateCue(motion?.emphasis)} onPreviewMotion={next => { if (next) { setMode("effect"); setRequest(next); } }} />}
          {task === "response" && <section className="choice-state-options" aria-label="本状态响应与局部复制">
            <label>重播范围<select aria-label="当前状态重播范围" value={row.replay} onChange={event => updateRow({ ...row, replay: event.target.value as WebChoiceStateEffect["replay"] })}><option value="each">每次重新成为优先状态</option><option value="once">本次分支内仅实际播放一次</option></select></label>
            <label>同一状态切换对应选项<select aria-label="当前状态再次触发" value={row.retrigger} onChange={event => updateRow({ ...row, retrigger: event.target.value as WebChoiceStateEffect["retrigger"] })}><option value="restart">从头重播</option><option value="ignore">播放期间保留当前效果</option></select></label>
            <label>借用视觉参数<select aria-label="复制状态效果来源" value={copyFrom} onChange={event => setCopyFrom(event.target.value)}><option value="common">原共用强调</option>{keys.filter(key => key !== selected).map(key => <option key={key} value={key}>{WEB_CHOICE_EFFECT_STATES[key]}</option>)}</select></label>
            <button type="button" disabled={!sourceCue} onClick={() => updateCue(sourceCue)}>仅复制视觉参数到{name}</button><small>本状态的启用、重播与优先级保留；来源与目标之后独立编辑。</small>
            <button type="button" onClick={() => updateRow(structuredClone(scope ? base.choiceOptionStates?.find(value=>webChoiceOptionScopeKey(value)===webChoiceOptionScopeKey(scope))?.states[selected] : base.choiceStateMotion?.states[selected]))}>恢复{name}打开时设置</button>
            {scope && <button type="button" disabled={!patch?.states[selected]} onClick={()=>updateRow(undefined)}>恢复当前状态继承</button>}
          </section>}
          {task === "priority" && <section className="choice-state-priority" aria-label="同时满足时的优先级"><h3>同时满足时的优先级</h3>{scope && <label className="reading-text-check"><input type="checkbox" aria-label="本项单独设置优先级" checked={!!patch?.priority} onChange={event=>changeLocalPriority(event.target.checked)}/>本项单独设置；未勾选时跟随最新统一顺序</label>}<ol>{profile.priority.map((state, index) => <li key={state}><strong>{index + 1}. {WEB_CHOICE_EFFECT_STATES[state]}</strong><button type="button" aria-label={`提高${WEB_CHOICE_EFFECT_STATES[state]}优先级`} disabled={index === 0} onClick={() => movePriority(state, -1)}>↑</button><button type="button" aria-label={`降低${WEB_CHOICE_EFFECT_STATES[state]}优先级`} disabled={index === 2} onClick={() => movePriority(state, 1)}>↓</button></li>)}</ol><small>编号各自判断；提问只有一个实例。空闲始终最后。同一状态的“一次”配额独立计数，静止状态不消耗播放次数。</small></section>}
          {task === "inherit" && scope && branch && <ChoiceOptionInheritancePanel key={webChoiceOptionScopeKey(scope)} scope={scope} branch={branch} profile={profile} baseProfile={baseProfile} patch={patch} selected={selected} presets={draftPresets} valid={valid} onReset={()=>writePatch(undefined)} onRestoreState={()=>updateRow(undefined)} onBorrow={reusable} onCopy={copyTo} onSave={saveOptionStyle} message={reuseMessage}/>}
        </section>
        <button type="button" onClick={() => { setDraft({ ...structuredClone(base), choiceStateMotion: structuredClone(base.choiceStateMotion ?? { ...defaultWebChoiceStateMotion(), enabled: false }) }); setLibrary(structuredClone(baseLibrary)); setPresets(structuredClone(basePresets)); setError(""); setReuseMessage(""); resetTest(); }}>恢复全部打开时设置</button>
        {missing.length > 0 && <details><summary>已找不到目标的局部覆盖 · {missing.length}项</summary><p>这些选项可能已删除，覆盖保留以便恢复原身份；当前不会应用到其他选项。</p><button type="button" onClick={clearMissing}>移除失去目标的局部覆盖</button></details>}
        {(!valid || error) && <p role="alert">{error || "部分状态效果无效或一轮超过5000ms；请修正后采用。"}</p>}{stale && <p role="alert">外部对象或效果库已改变，请关闭后重新打开。</p>}
      </section>
      <section className="reading-motion-trigger-preview" aria-label="独立状态静音试验">
        <div className="choice-preview-toolbar">
          <strong>{mode === "states" ? stateStatus : `只看${name} · 绕过响应条件`}</strong>
          <div><button type="button" aria-pressed={mode === "states"} onClick={() => setMode("states")}>联动试看</button><button type="button" aria-pressed={mode === "effect"} disabled={!row.cue} onClick={() => { setMode("effect"); setRequest(value => ({ phase: "emphasis", serial: value.serial + 1 })); }}>只看所选状态效果</button></div>
          <details open={testOpen} onToggle={event=>setTestOpen(event.currentTarget.open)}><summary>状态试验与重开</summary><div className="reading-motion-test-controls choice-motion-test-controls">
            {([ ["hovered", "模拟悬停选项"], ["focused", "模拟焦点选项"], ["current", "模拟当前高亮项"] ] as const).map(([key, label]) => <label key={key}>{label}<select aria-label={label} disabled={mode !== "states"} value={test[key] ?? "none"} onChange={event => setTest(value => ({ ...value, [key]: event.target.value === "none" ? null : Number(event.target.value) }))}><option value="none">无</option>{options.map((text, index) => <option key={index} value={index}>第 {index + 1} 项 · {text.slice(0, 24)}</option>)}</select></label>)}
            <div><button type="button" onClick={() => setTest(value => ({ ...value, hovered: null, focused: null, current: null }))}>清空模拟状态</button><button type="button" onClick={resetTest}>重开状态试验</button></div>
          </div></details>
        </div>
        {scope && <label className="reading-text-check choice-option-compare"><input type="checkbox" aria-label="对照当前选项的统一效果" checked={compare} disabled={mode !== "states"} onChange={event=>setCompare(event.target.checked)}/>对照本项未覆盖时的统一效果{compare ? " · 当前画面为统一效果" : " · 当前画面为覆盖结果"}</label>}
        <PlayerSkinPreview project={preview} reader={reader} surface="choice" setSurface={() => {}} fixedSurface fitHeight allowStop previewLabel="各状态效果 · 独立静音试验" readingObject={mode === "states" ? { target, state: "normal", choiceMotionTest: test, choiceScope } : { target, state: "normal", motionPreview: request, motionInstance: optionIndex, choiceScope }} />
      </section>
    </div>
    <footer><p>{dirty || pendingChanges ? "本轮有未采用的状态／效果库调整。" : "与打开时相同。"}采用后可撤销，随后保存工程；局部状态与统一设置分别保留。</p><button type="button" disabled={stale || !(dirty || pendingChanges) || !valid || !preview} onClick={() => { onApply(resultObject, draftLibrary, draftPresets); onClose(); }}>{onSwitchLooks?"采用本轮自定义":"采用各状态效果"}</button></footer>
  </dialog>;
}
