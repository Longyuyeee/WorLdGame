import { useEffect, useMemo } from "react";
import { STORY_MOTION_PHASES, storyMotionReactionSteps, type StoryMotion, type StoryMotionPhase } from "@world-studio/story-language";
import { readCharacterMotionFragments, extractCharacterMotionFragment, type CharacterMotionFragment } from "./character-motion-fragments";
import { CHARACTER_PHASE_LABELS, CHARACTER_PHASE_MODE_LABELS, beginCharacterPhaseEditing, characterPhaseSource, hasCharacterPhase } from "./character-motion-phases";
import { composeCharacterMix, newCharacterMix, type CharacterMixSettings, type CharacterMixPhase } from "./character-motion-mixer";
import { groupTimingTracks } from "./character-group-timing";
import { useMotionViewState } from "./motion-editing-view";
import { BUILTIN_MOTION_PRESETS, type MotionPreset } from "./motion-presets";
import type { CanonicalProject } from "@world-studio/project-domain";
import { CharacterMotionRecipeLibrary } from "./CharacterMotionRecipeLibrary";
import type { CharacterMixRecipe } from "./character-mix-recipes";
import "./styles/character-motion-mixer.css";

type MixDraft = CharacterMixRecipe;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const label = (r: CharacterMixPhase) => r.mode === "source" ? `${r.fragment?.name ?? "待选来源"}${r.content === "rhythm" ? " · 只借节奏" : r.content === "shape" ? " · 只借幅度" : ""}` : r.mode === "draft" ? "沿用原草稿" : r.mode === "keep" ? "延续前序" : "取消此阶段";
export function CharacterMotionMixer({ project, presets, current, previous, onPreview, onAdopt, onPending, onProjectChange }: {
  project: CanonicalProject; presets: readonly MotionPreset[]; current: MotionPreset; previous: StoryMotion | undefined;
  onPreview: (motion: StoryMotion | null, label?: string) => void; onAdopt: (preset: MotionPreset) => void;
  onPending: (pending: boolean) => void;
  onProjectChange: (project: CanonicalProject) => void;
}) {
  const initial = (): MixDraft => ({ base: clone(current), ...(previous ? { previous: clone(previous) } : {}), settings: newCharacterMix(), name: `${current.name.slice(0, 55)} · 变体` });
  const [draft, setDraft] = useMotionViewState<MixDraft>("mix/draft", initial), [phase, setPhase] = useMotionViewState<StoryMotionPhase>("mix/phase", "reaction");
  const [task, setTask] = useMotionViewState<"sources" | "tune" | "compare" | "recipes">("mix/task", "sources");
  const [past, setPast] = useMotionViewState<readonly MixDraft[]>("mix/past", []), [future, setFuture] = useMotionViewState<readonly MixDraft[]>("mix/future", []);
  const [notice, setNotice] = useMotionViewState("mix/notice", "");
  const result = useMemo(() => { try { return { motion: composeCharacterMix(draft.base.motion, draft.previous, draft.settings), error: "" }; } catch (e) { return { motion: null, error: (e as Error).message }; } }, [draft]);
  const changed = JSON.stringify(draft.settings) !== JSON.stringify(newCharacterMix()) || draft.name !== `${draft.base.name.slice(0, 55)} · 变体` || JSON.stringify(draft.base.motion) !== JSON.stringify(current.motion);
  const pending = changed && (JSON.stringify(result.motion) !== JSON.stringify(current.motion) || current.name !== draft.name.trim());
  useEffect(() => { onPending(pending); }, [pending, onPending]);
  let fragments: readonly CharacterMotionFragment[] = [], libraryError = "";
  try { fragments = readCharacterMotionFragments(project); } catch (e) { libraryError = (e as Error).message; }
  const options: { id: string; group: string; fragment: CharacterMotionFragment }[] = [];
  const add = (id: string, group: string, p: MotionPreset, origin?: StoryMotion) => {
    const m = origin ?? characterPhaseSource(p.motion, undefined, phase);
    if (!m || !hasCharacterPhase(m, phase)) return;
    try { options.push({ id, group, fragment: extractCharacterMotionFragment(m, phase, p.name) }); } catch { /* Unsupported source phases are not offered. */ }
  };
  add("original", "当前演出", draft.base, characterPhaseSource(draft.base.motion, draft.previous, phase));
  BUILTIN_MOTION_PRESETS.filter(p => p.target === "character").forEach((p, i) => add(`builtin:${i}`, "内置效果", p));
  presets.filter(p => p.target === "character").forEach((p, i) => add(`project:${i}`, "工程预设", p));
  fragments.filter(f => f.phase === phase).forEach((f, i) => options.push({ id: `fragment:${i}`, group: "动作片段", fragment: f }));
  const row = draft.settings.phases[phase], originalMode = beginCharacterPhaseEditing(draft.base.motion).phaseModes![phase];
  const editable = row.mode === "source" ? !!row.fragment : row.mode === "draft" && originalMode === "replace";
  const selectedOption = options.find(o => JSON.stringify(o.fragment) === JSON.stringify(row.fragment));
  const edit = (next: MixDraft) => { onPreview(null); setPast([...past.slice(-29), draft]); setFuture([]); setDraft(next); setNotice(""); };
  const patch = (value: Partial<CharacterMixPhase>) => edit({ ...draft, settings: { ...draft.settings, phases: { ...draft.settings.phases, [phase]: { ...row, ...value } } } });
  const travel = (redo: boolean) => {
    const stack = redo ? future : past, next = stack.at(-1); if (!next) return;
    onPreview(null); setDraft(next); setPast(redo ? [...past, draft] : past.slice(0, -1)); setFuture(redo ? future.slice(0, -1) : [...future, draft]); setNotice("");
  };
  const stale = JSON.stringify(current.motion) !== JSON.stringify(draft.base.motion);
  const tracks = result.motion ? groupTimingTracks(result.motion, result.motion.phaseModes!) : [];
  return <section className="character-motion-mixer" aria-label="人物效果组合试配">
    <header><div><h3>搭配自己的演出</h3><p>从整套效果或已存片段取用不同阶段，做成自己的变体。</p></div><span className="motion-muted-badge">原生静音试看</span></header>
    <div className="mix-history"><button type="button" disabled={!past.length} onClick={() => travel(false)}>撤销试配</button><button type="button" disabled={!future.length} onClick={() => travel(true)}>重做试配</button><button type="button" onClick={() => { onPreview(null); setDraft(initial()); setPast([]); setFuture([]); setNotice("试配已重置为当前效果草稿。"); }}>从当前草稿重新搭配</button></div>
    {stale && <p role="note">当前草稿已改变；这里仍以“{draft.base.name}”为起点，可继续试配或重新搭配。</p>}
    <nav className="mix-phase-nav" aria-label="试配阶段">{STORY_MOTION_PHASES.map(p => <button key={p} type="button" data-phase={p} aria-pressed={phase === p} onClick={() => setPhase(p)}><strong>{CHARACTER_PHASE_LABELS[p]}</strong><small>{label(draft.settings.phases[p])}</small></button>)}</nav>
    <nav className="motion-clip-task-nav" aria-label="组合试配任务">{([["sources", "搭配来源"], ["tune", "调变体"], ["compare", "对照采用"], ["recipes", "搭配配方"]] as const).map(([id, text]) => <button key={id} type="button" aria-pressed={task === id} onClick={() => { onPreview(null); setNotice(""); setTask(id); }}>{text}</button>)}</nav>
    {task === "sources" && <div className="mix-panel">
      <label>{CHARACTER_PHASE_LABELS[phase]}怎么处理<select aria-label="试配阶段处理" value={row.mode} onChange={e => patch({ mode: e.target.value as CharacterMixPhase["mode"] })}><option value="draft">沿用原草稿 · {CHARACTER_PHASE_MODE_LABELS[originalMode]}</option><option value="source">从效果或片段取用</option><option value="keep">延续前序阶段</option><option value="cancel">取消此阶段</option></select></label>
      {row.mode === "source" && <><label>阶段来源<select aria-label="试配阶段来源" value={selectedOption?.id ?? "snapshot"} onChange={e => { const f = options.find(o => o.id === e.target.value)?.fragment; if (f) patch({ fragment: clone(f) }); }}><option value="snapshot" disabled>{row.fragment ? `${row.fragment.name} · 已取快照` : "请选择来源"}</option>{["当前演出", "内置效果", "工程预设", "动作片段"].map(group => <optgroup key={group} label={group}>{options.filter(o => o.group === group).map(o => <option key={o.id} value={o.id}>{o.fragment.name}</option>)}</optgroup>)}</select></label><label>取用哪些参数<select aria-label="试配取用内容" value={row.content} onChange={e => patch({ content: e.target.value as CharacterMixPhase["content"] })}><option value="all">全部动作与参数</option><option value="shape">只借方向与幅度</option><option value="rhythm">只借播放节奏</option></select></label><small>局部取用保留原草稿的动作类型；连续反应需段数相同。来源保留独立快照。</small></>}
      {row.mode === "draft" && <p>保留试配开始时这一阶段的设置，其他阶段可自由更换。</p>}
      {row.mode === "keep" && <p>延续这句之前的实际阶段及播放进度；本阶段不套用变体参数。</p>}
      {row.mode === "cancel" && <p>明确停止这个阶段；其他阶段仍按各自的设置运行。</p>}
      <label>入场与持续／反应的关系<select aria-label="试配阶段先后" value={draft.settings.sequence ?? "original"} onChange={e => { const { sequence: _, ...settings } = draft.settings; edit({ ...draft, settings: e.target.value === "original" ? settings : { ...settings, sequence: e.target.value as "together" | "after-entry" } }); }}><option value="original">沿用原草稿关系</option><option value="together">同时开始，各自等待</option><option value="after-entry">入场结束后开始</option></select></label>
    </div>}
    {task === "tune" && <div className="mix-panel"><h4>{CHARACTER_PHASE_LABELS[phase]}的变体参数</h4>{!editable && <p role="note">先选择一个动作来源，或沿用原草稿中标为“替换”的阶段，再调整变体。</p>}<fieldset disabled={!editable}><legend>从来源参数计算</legend><div className="mix-quick-actions"><button type="button" onClick={() => patch({ speed: 80, amount: 60 })}>轻柔版</button><button type="button" onClick={() => patch({ speed: 150, amount: 100 })}>利落版</button><button type="button" onClick={() => patch({ speed: 100, amount: 100, mirrorX: false })}>原速原幅</button></div><div className="mix-values"><label>播放速度（%）<input aria-label="试配阶段速度" type="number" min={25} max={400} value={Number.isFinite(row.speed) ? row.speed : ""} onChange={e => patch({ speed: e.target.value === "" ? NaN : Number(e.target.value) })}/></label><label>动作幅度（%）<input aria-label="试配阶段幅度" type="number" min={0} max={200} value={Number.isFinite(row.amount) ? row.amount : ""} onChange={e => patch({ amount: e.target.value === "" ? NaN : Number(e.target.value) })}/></label></div><label className="mix-check"><input type="checkbox" checked={row.mirrorX} onChange={e => patch({ mirrorX: e.target.checked })}/>左右镜像动作方向</label><button type="button" onClick={() => edit({ ...draft, settings: { ...draft.settings, phases: Object.fromEntries(STORY_MOTION_PHASES.map(p => [p, { ...draft.settings.phases[p], speed: row.speed, amount: row.amount, mirrorX: row.mirrorX }])) as unknown as CharacterMixSettings["phases"] } })}>把这个调法用于所有替换阶段</button></fieldset><small>速度调整时长与连续反应段间隔，阶段前等待保留。幅度同比调整位移、曲线、转角和缩放差值；镜像保留动作中心及立绘本身。每次从来源计算，不累乘。</small></div>}
    {task === "compare" && <div className="mix-panel"><label>变体名称<input aria-label="组合变体名称" maxLength={60} value={draft.name} onChange={e => edit({ ...draft, name: e.target.value })}/></label><ul className="mix-comparison">{STORY_MOTION_PHASES.map(p => { const r = draft.settings.phases[p], t = tracks.find(t => t.phase === p); return <li key={p}><strong>{CHARACTER_PHASE_LABELS[p]}</strong><span>{label(r)}</span><small>{t ? `${CHARACTER_PHASE_MODE_LABELS[t.mode]}${t.mode === "replace" ? ` · ${t.duration ?? 0}ms${t.loop ? "循环" : ""}${p === "reaction" ? ` · ${storyMotionReactionSteps(result.motion!).length}段` : ""} · ${r.speed}%速度 / ${r.amount}%幅度${r.mirrorX ? " · 镜像" : ""}` : ""}` : "等待修正参数"}</small></li>; })}</ul><p>采用后仍可逐段精调、舞台拖动，或在“保存复用”另存工程预设。</p></div>}
    {task === "recipes" && <CharacterMotionRecipeLibrary project={project} value={draft} onName={name => edit({ ...draft, name })} onLoad={(recipe, message, selectedPhase) => { edit(recipe); if(selectedPhase)setPhase(selectedPhase); setTask("tune"); setNotice(message); }} onPreview={onPreview} onProjectChange={onProjectChange}/>}
    {libraryError && <p role="alert">{libraryError}</p>}{task !== "recipes" && result.error && <p role="alert">{result.error}</p>}{notice && <p role="status">{notice}</p>}
    {task !== "recipes" && <><div className="mix-preview-actions"><button type="button" onClick={() => onPreview(draft.base.motion, "原草稿对照")}>静音看原草稿</button><button type="button" disabled={!result.motion} onClick={() => onPreview(result.motion!, "组合变体候选")}>静音试看组合</button><button type="button" onClick={() => onPreview(null)}>返回当前草稿预览</button></div>
    <button type="button" className="mix-adopt" disabled={!result.motion || !draft.name.trim()} onClick={() => { onPreview(null); onAdopt({ name: draft.name.trim(), target: "character", motion: clone(result.motion!) }); setNotice("组合已采用到效果草稿；可继续精调，再应用到当前剧情或保存复用。"); }}>采用组合到效果草稿</button></>}
  </section>;
}
