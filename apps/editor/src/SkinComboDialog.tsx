import { useEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { downloadSkinBundle, exportSkinBundleWithCombination, type SkinImportPlan } from "./player-skin-bundle";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import { SkinComboPlaytestDialog } from "./SkinComboPlaytestDialog";
import { prepareSkinPageImport } from "./skin-page-transfer";
import { buildSkinComboCandidate, describeSkinComboTarget, readSkinComboRecipes, saveSkinComboRecipe, type SkinComboSession } from "./skin-combo-transfer";
import "./styles/player-skin-bundle.css";

export function SkinComboDialog({ session, project, reader, viewport, onChange, onPick, onLocate, onClose, onEnd, onCommit, onDone }: {
  session: SkinComboSession;
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  viewport?: PreviewViewportSize | undefined;
  onChange: (next: SkinComboSession) => void;
  onPick: (id: string) => void;
  onLocate: (id: string, trigger: HTMLButtonElement) => void;
  onClose: () => void;
  onEnd: () => void;
  onCommit: CommitSkinImport;
  onDone: (count: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), controller = useRef<AbortController>(null);
  const playtestTrigger = useRef<HTMLButtonElement>(null);
  const [library, setLibrary] = useState(() => {
    try { return { list: readSkinComboRecipes(localStorage), error: "" }; }
    catch { return { list: [], error: "本机跨页面方案暂时无法读取。" }; }
  });
  const [savedId, setSavedId] = useState("");
  const [checked, setChecked] = useState<{ groups: SkinComboSession["groups"]; project: CanonicalProject; plan: SkinImportPlan; count: number }>();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [playtest, setPlaytest] = useState<SkinImportPlan>();
  const plan = checked?.groups === session.groups && checked.project === project ? checked : undefined;
  const local = library.list.filter(recipe => recipe.bundleKey === session.bundleKey);
  const available = [...(session.bundle.combinations ?? []).map(recipe => ({ recipe, key: `file:${recipe.id}`, packed: true })),
    ...local.map(recipe => ({ recipe, key: `local:${recipe.id}`, packed: false }))];
  const savedRecipe = local.find(recipe => recipe.id === session.recipeId);
  const pending = session.groups.filter(group => !group.skipped && !group.review).length;
  const reviewedCount = session.groups.filter(group => !group.skipped && group.review).length;
  useEffect(() => { dialog.current?.showModal(); return () => controller.current?.abort(); }, []);
  const closePlaytest = () => {
    setPlaytest(undefined);
    requestAnimationFrame(() => playtestTrigger.current?.focus({ preventScroll: true }));
  };

  const load = () => {
    const recipe = available.find(row => row.key === savedId)?.recipe;
    if (!recipe) return;
    onChange({ ...session, recipeId: recipe.id, name: recipe.name, active: recipe.groups[0]!.id,
      groups: recipe.groups.map(group => ({ recipe: group })) });
    setMessage("为每组选目标并预览，也可以在当前试玩画面对应。");
  };
  const exportCombo = async () => {
    const name = session.name.trim();
    const abort = new AbortController(); controller.current = abort; setBusy(true);
    try {
      setMessage("正在核对包内素材并打包…");
      const bytes = await exportSkinBundleWithCombination(session.bundle, { id: session.recipeId ?? crypto.randomUUID(), name,
        bundleKey: session.bundleKey, groups: session.groups.map(group => group.recipe) }, abort.signal);
      abort.signal.throwIfAborted();
      downloadSkinBundle(bytes, name);
      setMessage(`已导出「${name}」。可在其他浏览器通过跨页面取用打开。`);
    } catch (error) { setMessage(abort.signal.aborted ? "已取消导出。" : (error as Error).message); }
    finally { controller.current = null; setBusy(false); }
  };
  const save = () => {
    try {
      const name = session.name.trim();
      const id = savedRecipe?.name === name ? savedRecipe.id : crypto.randomUUID();
      saveSkinComboRecipe(localStorage, { id, name, bundleKey: session.bundleKey, groups: session.groups.map(group => group.recipe) });
      onChange({ ...session, name, recipeId: id });
      setLibrary({ list: readSkinComboRecipes(localStorage), error: "" });
      setMessage(`已保存「${name}」。在另一部作品打开同一个风格包即可载入。`);
    } catch (error) { setMessage((error as Error).message); }
  };
  const run = async (commit: boolean) => {
    if (busy || pending || !reviewedCount || commit && !plan) return;
    const abort = new AbortController(); controller.current = abort; setBusy(true);
    try {
      if (commit && plan) {
        setMessage("正在一次应用选定的组与素材…");
        await onCommit(plan.plan, abort.signal);
        onDone(plan.count);
        return;
      }
      const result = buildSkinComboCandidate(session.bundle, project, session.groups);
      setMessage("正在核对各组的素材对应…");
      const prepared = await prepareSkinPageImport(session.bundle, project, result.candidate, result.choices, reader, result.includeCredits, abort.signal);
      setChecked({ groups: session.groups, project, plan: prepared, count: result.count });
      setMessage(`整套检查通过 · ${result.count} 组 · 新增 ${prepared.inputs.length} 项素材。`);
    } catch (error) {
      setChecked(undefined);
      setMessage(abort.signal.aborted ? "已停止本次操作。" : (error as Error).message);
    } finally { controller.current = null; setBusy(false); }
  };
  return <dialog ref={dialog} className="entity-edit-dialog skin-bundle-dialog skin-combo-dialog" aria-label="跨页面取用组合"
    onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      if (busy) controller.current?.abort();
      else onClose();
    }}>
    <header>
      <div><h2>跨页面取用组合</h2><p>风格包 · {session.bundle.name}</p></div>
      {!!session.groups.length && <small aria-live="polite">{reviewedCount} 组已预览 · {pending} 组待对应</small>}
    </header>
    <div className="skin-combo-body">
      {!session.groups.length && available.length > 0 && <div className="skin-combo-command">
        <label>已保存的组合<select aria-label="已保存的组合" value={savedId} onChange={event => setSavedId(event.target.value)}>
          <option value="">选择一个组合</option>{available.map(({ recipe, key, packed }) => <option key={key} value={key}>
            {recipe.name} · {recipe.groups.length} 组{packed ? " · 随包" : ""}
          </option>)}
        </select></label><button type="button" disabled={!savedId} onClick={load}>载入组合</button>
      </div>}
      <div className="skin-combo-command"><label>组合名称<input value={session.name} maxLength={80} disabled={busy}
        placeholder="例如 海港短篇的整体风格" onChange={event => onChange({ ...session, name: event.target.value })}/></label>
        <button type="button" disabled={busy || !session.name.trim() || !session.groups.length} onClick={save}>
          {savedRecipe?.name === session.name.trim() ? "更新已保存组合" : savedRecipe ? "另存为新组合" : "保存组合方案"}
        </button></div>
      {!!session.groups.length && <ul className="skin-combo-groups" aria-label="组合里的选区">
        {session.groups.map(({ recipe, review, skipped }) => {
          const target = review && describeSkinComboTarget(project, review.target);
          return <li key={recipe.id}>
            <div><strong>{recipe.name}</strong><small>{skipped ? "本次跳过" : review ? "已预览" : "待对应"}
              {target && target !== recipe.name ? ` · ${target}` : ""}
              {` · ${recipe.targets.length} 个对象`}</small>
              {!review && !skipped && <small>{recipe.targets.map(row => row.label).join("、")}</small>}</div>
            <div className="skin-combo-row-actions">
              <button type="button" disabled={busy || skipped} onClick={event => onLocate(recipe.id, event.currentTarget)}>直接定位</button>
              <button type="button" disabled={busy || skipped} onClick={() => onPick(recipe.id)}>{review ? "回到试玩调整" : "去试玩对应"}</button>
              <button type="button" disabled={busy} onClick={() => {
                onChange({ ...session, groups: session.groups.map(row => row.recipe.id === recipe.id ? { ...row, skipped: !skipped } : row) });
                setMessage("");
              }}>{skipped ? "恢复本组" : "本次跳过此组"}</button>
              {!session.recipeId && <button type="button" disabled={busy} onClick={() => {
                onChange({ ...session, active: session.active === recipe.id ? "" : session.active,
                  groups: session.groups.filter(row => row.recipe.id !== recipe.id) });
                setMessage("");
              }}>移出</button>}
            </div>
          </li>;
        })}
      </ul>}
      <div className="skin-combo-command"><button type="button" disabled={busy} onClick={() => onPick("")}>去试玩添加一组</button></div>
      {!!session.groups.length && <div className="skin-combo-command">
        <button type="button" disabled={busy || !session.name.trim()} onClick={() => void exportCombo()}>导出带方案的风格包</button>
        <small>随包携带组选区名称、定位摘录和参数取舍。</small>
      </div>}
    </div>
    <p className="skin-combo-status" role="status" tabIndex={message || library.error ? 0 : undefined}>
      {message || library.error || "逐组对应并预览，检查通过后一次应用。"}
    </p>
    <footer>
      <button type="button" disabled={busy} onClick={onEnd}>结束本次组合</button>
      <button type="button" onClick={() => busy ? controller.current?.abort() : onClose()}>{busy ? "停止当前操作" : "返回试玩"}</button>
      {!!session.groups.length && <><button type="button" disabled={busy || !!pending || !reviewedCount} onClick={() => void run(false)}>检查整套组合</button>
        <button ref={playtestTrigger} type="button" aria-haspopup="dialog" disabled={busy || !plan} onClick={() => setPlaytest(plan?.plan)}>试玩整套组合</button>
        <button type="button" disabled={busy || !plan} onClick={() => void run(true)}>应用整套组合</button></>}
    </footer>
    {playtest && plan?.plan === playtest && <SkinComboPlaytestDialog project={project} plan={playtest} initialViewport={viewport} onClose={closePlaytest} />}
  </dialog>;
}
