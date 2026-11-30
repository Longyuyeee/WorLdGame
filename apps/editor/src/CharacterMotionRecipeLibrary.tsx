import { useEffect, useMemo, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { STORY_MOTION_PHASES, type StoryMotion, type StoryMotionPhase } from "@world-studio/story-language";
import { beginCharacterPhaseEditing, CHARACTER_PHASE_LABELS } from "./character-motion-phases";
import { composeCharacterMix } from "./character-motion-mixer";
import { useMotionViewState } from "./motion-editing-view";
import { CHARACTER_MIX_RECIPE_BYTES, copyCharacterMixRecipeName, exportCharacterMixRecipe, importCharacterMixRecipe, makeCharacterMixRecipe, readCharacterMixRecipes, takeCharacterMixRecipePhases, writeCharacterMixRecipes, type CharacterMixRecipe } from "./character-mix-recipes";
import "./styles/character-mix-recipes.css";

function phaseSummary(recipe: CharacterMixRecipe, phase: StoryMotionPhase) {
  const r = recipe.settings.phases[phase], mode = r.mode === "draft" ? beginCharacterPhaseEditing(recipe.base.motion).phaseModes![phase] : r.mode === "source" ? "replace" : r.mode;
  return { text: mode === "keep" ? "延续前序" : mode === "cancel" ? "取消此阶段" : `${r.speed}%速度 · ${r.amount}%幅度${r.mirrorX ? " · 镜像" : ""}`, source: r.mode === "source" ? `${r.fragment!.name}${r.content === "rhythm" ? " · 只借节奏" : r.content === "shape" ? " · 只借幅度" : ""}` : "沿用起点设置" };
}

export function CharacterMotionRecipeLibrary({ project, value, onName, onLoad, onPreview, onProjectChange }: {
  project: CanonicalProject; value: CharacterMixRecipe; onName: (name: string) => void;
  onLoad: (value: CharacterMixRecipe, notice: string, phase?: StoryMotionPhase) => void; onPreview: (motion: StoryMotion | null, label?: string) => void; onProjectChange: (project: CanonicalProject) => void;
}) {
  const [local, setLocal] = useState<{ owner: CanonicalProject; values: readonly CharacterMixRecipe[] } | null>(null);
  const library = useMemo(() => { try { return { values: local?.owner === project ? local.values : readCharacterMixRecipes(project), error: "" }; } catch (e) { return { values: [] as readonly CharacterMixRecipe[], error: (e as Error).message }; } }, [project, local]);
  const recipes = library.values;
  const [task, setTask] = useMotionViewState<"save" | "browse" | "transfer">("mix/library/task", "save");
  const [query, setQuery] = useMotionViewState("mix/library/query", ""), [selectedName, setSelectedName] = useMotionViewState("mix/library/selected", "");
  const [operation, setOperation] = useMotionViewState<"edit" | "phases" | "manage">("mix/library/operation", "edit");
  const [phases, setPhases] = useMotionViewState<readonly StoryMotionPhase[]>("mix/library/phases", ["reaction"]), [sequence, setSequence] = useMotionViewState("mix/library/sequence", false);
  const [rename, setRename] = useState(""), [notice, setNotice] = useState("");
  const [trash, setTrash] = useMotionViewState<{ value: CharacterMixRecipe; index: number } | null>("mix/library/trash", null);
  const [exportName, setExportName] = useMotionViewState("mix/library/export", "current");
  const reading = useRef(0), [importing, setImporting] = useState(false);
  useEffect(() => () => { reading.current++; }, []);
  const options = recipes.filter(r => `${r.name} ${r.base.name}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const selected = options.find(r => r.name === selectedName) ?? options[0];
  let current: CharacterMixRecipe | null = null, currentError = "";
  try { current = makeCharacterMixRecipe(value); } catch (e) { currentError = (e as Error).message; }
  const sameName = recipes.some(r => r.name === current?.name);
  const cancelRead = () => { reading.current++; setImporting(false); };
  const changeTask = (next: typeof task) => { cancelRead(); onPreview(null); setTask(next); setNotice(""); };
  const write = (values: readonly CharacterMixRecipe[]) => {
    if (library.error) throw Error(library.error);
    const next = writeCharacterMixRecipes(project, values); onProjectChange(next); setLocal({ owner: project, values });
  };
  const act = (action: () => void) => { cancelRead(); try { action(); } catch (e) { setNotice((e as Error).message); } };
  const save = (copy: boolean) => act(() => {
    if (!current) throw Error(currentError);
    const saved = copy ? { ...current, name: copyCharacterMixRecipeName(current.name, recipes) } : current;
    write([...recipes.filter(r => r.name !== saved.name), saved]); setSelectedName(saved.name); if (saved.name !== value.name) onName(saved.name);
    setNotice(`“${saved.name}”已保存，保留原始来源和各阶段调法；当前剧情未改变。`);
  });
  const partial = () => { if (!selected) throw Error("请先选择一个搭配配方。"); return takeCharacterMixRecipePhases(value, selected, phases, sequence); };
  const choose = (recipe: CharacterMixRecipe) => act(() => { onPreview(null); onLoad(JSON.parse(JSON.stringify(recipe)) as CharacterMixRecipe, `“${recipe.name}”已载入试配，来源和百分比可继续修改；尚未采用到效果草稿。`); });
  return <section className="character-mix-recipes" aria-label="人物搭配配方库">
    <header><h4>留住这套搭配和调法</h4><p>配方保留原始来源与百分比，下次接着调；工程动效预设保存算好的动作。</p></header>
    <nav className="mix-recipe-nav" aria-label="搭配配方任务">{([["save", "保存当前"], ["browse", "选择配方"], ["transfer", "导入导出"]] as const).map(([id, name]) => <button type="button" key={id} aria-pressed={task === id} onClick={() => changeTask(id)}>{name}</button>)}</nav>
    {task === "save" && <div className="mix-panel"><label>配方名称<input aria-label="搭配配方名称" maxLength={60} value={value.name} onChange={e => { cancelRead(); onName(e.target.value); }}/></label><p>保存入场、持续表现、反应与退场的来源快照、局部取用方式、速度、幅度、镜像和阶段先后。</p>{currentError && <p role="alert">{currentError}</p>}<div className="mix-recipe-actions">{sameName ? <><button type="button" disabled={!current || !!library.error} onClick={() => save(true)}>另存配方变体</button><button type="button" disabled={!current || !!library.error} onClick={() => save(false)}>更新同名搭配配方</button></> : <button type="button" disabled={!current || !!library.error} onClick={() => save(false)}>保存搭配配方</button>}</div><small>更新配方不会更改已采用的剧情或其他配方。最多32套，可导出到其他工程继续搭配。</small></div>}
    {task === "browse" && <>
      {(recipes.length>5 || query) && <label>查找配方<input aria-label="搜索搭配配方" value={query} placeholder="按配方或原始效果名称查找" onChange={e => { onPreview(null); setQuery(e.target.value); }}/></label>}
      {!options.length ? <p>{recipes.length ? "没有匹配的搭配配方。" : "还没有搭配配方。先调好效果，再到“保存当前”留住这套调法。"}</p> : <>
        <label>工程里的搭配<select aria-label="选择搭配配方" value={selected?.name ?? ""} onChange={e => { cancelRead(); onPreview(null); setSelectedName(e.target.value); setRename(""); setNotice(""); }}>{options.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}</select></label>
        {selected && <><p className="mix-recipe-source">起点：{selected.base.name}</p><details className="mix-recipe-details"><summary>查看四阶段来源与调法</summary><div className="mix-recipe-dials">{STORY_MOTION_PHASES.map(p => { const s = phaseSummary(selected,p); return <span key={p} data-phase={p}><strong>{CHARACTER_PHASE_LABELS[p]}</strong><span>{s.text}</span><small>{s.source}</small></span>; })}</div></details>
          <nav className="mix-recipe-nav" aria-label="选中配方操作">{([["edit", "继续编辑"], ["phases", "局部取用"], ["manage", "管理"]] as const).map(([id, name]) => <button type="button" key={id} aria-pressed={operation === id} onClick={() => { onPreview(null); setOperation(id); setRename(""); setNotice(""); }}>{name}</button>)}</nav>
          {operation === "edit" && <div className="mix-panel"><p>载入后可继续调整原来的来源与百分比，或另存自己的变体。保留阶段接续当前人物的前序表现。</p><div className="mix-recipe-actions"><button type="button" onClick={() => act(() => onPreview(composeCharacterMix(selected.base.motion, selected.previous, selected.settings), `配方试看 · ${selected.name}`))}>静音试看配方</button><button type="button" onClick={() => choose(selected)}>载入配方继续编辑</button></div></div>}
          {operation === "phases" && <div className="mix-panel"><fieldset><legend>只取这些阶段</legend><div className="mix-recipe-phase-checks">{STORY_MOTION_PHASES.map(p => <label key={p} className="mix-check"><input type="checkbox" aria-label={`配方取用${CHARACTER_PHASE_LABELS[p]}`} checked={phases.includes(p)} onChange={e => { onPreview(null); setPhases(e.target.checked ? [...phases, p] : phases.filter(v => v !== p)); }}/>{CHARACTER_PHASE_LABELS[p]}</label>)}</div><label className="mix-check"><input type="checkbox" checked={sequence} onChange={e => { onPreview(null); setSequence(e.target.checked); }}/>同时取用阶段先后关系</label></fieldset><small>原始阶段快照和百分比一起取用，其他阶段保留；不会先变速再重复套同一个速度。</small><div className="mix-recipe-actions"><button type="button" disabled={!phases.length} onClick={() => act(() => { const next = partial(); onPreview(composeCharacterMix(next.base.motion, next.previous, next.settings), `配方局部候选 · ${selected.name}`); })}>静音试看局部取用</button><button type="button" disabled={!phases.length} onClick={() => act(() => { onPreview(null); onLoad(partial(), `已取用“${selected.name}”的${phases.map(p => CHARACTER_PHASE_LABELS[p]).join("、")}，其他阶段保留；可继续调参后采用。`, phases[0]); })}>取用阶段到试配</button></div></div>}
          {operation === "manage" && <div className="mix-panel"><label>新的配方名称<input aria-label="配方新名称" maxLength={60} placeholder={selected.name} value={rename} onChange={e => setRename(e.target.value)}/></label><div className="mix-recipe-actions"><button type="button" disabled={!rename.trim()} onClick={() => act(() => { const name = rename.trim(); if (recipes.some(r => r !== selected && r.name === name)) throw Error("已有同名配方，请换一个名称。"); const next = makeCharacterMixRecipe({ ...selected, name }); write(recipes.map(r => r === selected ? next : r)); setSelectedName(name); setRename(""); setNotice("配方已改名，已载入的试配快照保持。"); })}>修改配方名称</button><button type="button" onClick={() => act(() => { const name = copyCharacterMixRecipeName(selected.name, recipes); write([...recipes, { ...selected, name }]); setSelectedName(name); setNotice(`已复制为“${name}”。`); })}>复制搭配配方</button><button type="button" onClick={() => act(() => { onPreview(null); write(recipes.filter(r => r !== selected)); setTrash({ value: selected, index: recipes.indexOf(selected) }); setSelectedName(""); setNotice(`已将“${selected.name}”移出配方库，可在本窗口撤销。`); })}>移出配方库</button></div></div>}
        </>}
      </>}
    </>}
    {task === "transfer" && <div className="mix-panel"><label>导出哪个搭配<select aria-label="导出的搭配配方" value={exportName} onChange={e => setExportName(e.target.value)}><option value="current">当前试配（保留调法）</option>{recipes.map(r => <option key={r.name} value={`saved:${r.name}`}>{r.name}</option>)}</select></label><button type="button" disabled={exportName === "current" ? !current : !recipes.some(r => `saved:${r.name}` === exportName)} onClick={() => act(() => { const r = exportName === "current" ? current : recipes.find(r => `saved:${r.name}` === exportName); if (!r) throw Error("请先选择一个可导出的配方。"); const text = exportCharacterMixRecipe(r), url = URL.createObjectURL(new Blob([text], { type: "application/json" })), anchor = document.createElement("a"); anchor.href = url; anchor.download = "character-mix.worldmotionrecipe.json"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 0); setNotice("搭配配方已导出，可在其他工程载入后继续调参。"); })}>导出搭配配方</button><label>导入搭配配方<input aria-label="导入搭配配方" type="file" accept=".json,.worldmotionrecipe.json,application/json" onChange={e => {
      const file = e.target.files?.[0]; e.target.value = ""; cancelRead(); if (!file) return;
      if (file.size > CHARACTER_MIX_RECIPE_BYTES) { setNotice("配方文件最大128KB。"); return; }
      const token = ++reading.current; setImporting(true); setNotice("");
      void file.text().then(text => { if (token !== reading.current) return; const recipe = importCharacterMixRecipe(text); onPreview(null); onLoad(recipe, `文件“${recipe.name}”已载入试配；尚未保存到工程或采用到剧情。`); }).catch(error => { if (token === reading.current) setNotice((error as Error).message); }).finally(() => { if (token === reading.current) setImporting(false); });
    }}/></label>{importing && <button type="button" onClick={() => { cancelRead(); setNotice("已停止读取配方，原试配保留。"); }}>停止读取配方</button>}<small>配方文件含来源与调参快照，不包含人物素材。导入后先载入试配，保存或采用由你决定。</small></div>}
    {trash && <div className="mix-recipe-trash"><span>最近移出：{trash.value.name}</span><button type="button" onClick={() => act(() => { if (recipes.some(r => r.name === trash.value.name)) throw Error("库里已有同名配方，请先改名再恢复。"); const values = [...recipes]; values.splice(Math.min(trash.index, values.length), 0, trash.value); write(values); setSelectedName(trash.value.name); setTrash(null); setNotice("已恢复移出的配方。"); })}>撤销移出配方</button></div>}
    {library.error && <p role="alert">{library.error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}
