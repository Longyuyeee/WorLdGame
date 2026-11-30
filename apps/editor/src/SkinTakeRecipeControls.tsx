import { useMemo, useState } from "react";
import type { CanonicalProject, WebPlayerSkin } from "@world-studio/project-domain";
import type { SkinAssetChoice, SkinBundle, SkinBundleAsset } from "./player-skin-bundle";
import type { SkinPageSelection } from "./skin-page-transfer";
import { captureSkinTakeRecipe, readSkinTakeRecipes, restoreSkinTakeRecipe, skinTakeBundleKey, writeSkinTakeRecipes } from "./skin-take-recipes";

export function SkinTakeRecipeControls({ bundle, project, target, initialPageId, selections, assets, choices, includeCredits, checked, busy, onLoad }: {
  bundle: SkinBundle;
  project: CanonicalProject;
  target: WebPlayerSkin;
  initialPageId?: string | undefined;
  selections: readonly SkinPageSelection[];
  assets: readonly SkinBundleAsset[];
  choices: Readonly<Record<string, SkinAssetChoice>>;
  includeCredits: boolean;
  checked: boolean;
  busy: boolean;
  onLoad: (recipe: ReturnType<typeof restoreSkinTakeRecipe>, includeCredits: boolean) => void;
}) {
  const bundleKey = useMemo(()=>skinTakeBundleKey(bundle),[bundle]);
  return <SkinRecipeShelf bundleKey={bundleKey} checked={checked} busy={busy}
    description="在本机为此风格包重复使用选页、字段和素材偏好。载入后重新检查并预览。"
    read={readSkinTakeRecipes} write={writeSkinTakeRecipes}
    capture={(id, name)=>captureSkinTakeRecipe(id,name,bundleKey,bundle,project,target,selections,assets,choices,includeCredits)}
    onLoad={selected=>{
      const result=restoreSkinTakeRecipe(selected,bundle,project,target,initialPageId);
      onLoad(result,selected.includeCredits);
      return result.pending;
    }}/>;
}

export function SkinRecipeShelf<Recipe extends {id: string; name: string; bundleKey: string}>({ bundleKey, checked, busy, description, read, write, filter, capture, onLoad }: {
  bundleKey: string;
  checked: boolean;
  busy: boolean;
  description: string;
  read: (storage: Pick<Storage, "getItem">) => readonly Recipe[];
  write: (storage: Pick<Storage, "setItem">, recipes: readonly Recipe[]) => void;
  filter?: (recipe: Recipe) => boolean;
  capture: (id: string, name: string) => Recipe;
  onLoad: (recipe: Recipe) => number;
}) {
  const [library,setLibrary] = useState(() => {
    try { return { recipes: read(localStorage), error: "" }; }
    catch { return { recipes: [] as readonly Recipe[], error: "本机取用方案暂时无法读取。" }; }
  });
  const [picked,setPicked] = useState(""), [name,setName] = useState(""), [message,setMessage] = useState("");
  const available = library.recipes.filter(row=>row.bundleKey===bundleKey && (!filter || filter(row)));
  const selected = available.find(row=>row.id===picked);
  const title = name.trim();
  const sameName = available.find(row=>row.name===title);
  const changeLibrary = (update: (rows: readonly Recipe[])=>readonly Recipe[]) => {
    try {
      const latest = update(read(localStorage));
      write(localStorage,latest);
      setLibrary({ recipes: latest, error: "" });
      return true;
    } catch {
      setMessage("本机取用方案暂时无法写入。");
      return false;
    }
  };
  const store = () => {
    if (!checked || !title) return;
    const id = sameName?.id ?? crypto.randomUUID();
    const recipe = capture(id,title);
    if (changeLibrary(rows=>[...rows.filter(row=>row.id!==id),recipe])) {
      setPicked(id); setMessage(`已保存「${title}」。`);
    }
  };
  const load = () => {
    if (!selected) return;
    const pending = onLoad(selected);
    setName(selected.name);
    setMessage(pending ? `已载入「${selected.name}」，有 ${pending} 项待确认。` : `已载入「${selected.name}」，可以重新检查并预览。`);
  };
  return <details className="skin-take-recipes">
    <summary>取用方案 · {available.length} 个</summary>
    <p>{description}</p>
    {available.length > 0 && <>
      <label>已有方案<select aria-label="已保存的取用方案" value={picked} disabled={busy} onChange={event=>{setPicked(event.target.value);setMessage("");}}>
        <option value="">选择取用方案</option>{available.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <div className="skin-page-transfer-actions">
        <button type="button" disabled={busy || !selected} onClick={load}>载入取用方案</button>
        <button type="button" disabled={busy || !selected} onClick={()=>{
          if(selected && changeLibrary(rows=>rows.filter(row=>row.id!==selected.id))){
            setPicked("");setMessage(`已删除「${selected.name}」。`);
          }
        }}>删除所选方案</button>
      </div>
    </>}
    <label>方案名称<input aria-label="取用方案名称" value={name} maxLength={60} disabled={busy} onChange={event=>setName(event.target.value)} /></label>
    <button type="button" disabled={busy || !checked || !title} onClick={store}>{sameName?"更新同名取用方案":"保存当前取用方案"}</button>
    {!checked && <small>检查通过后可以保存当前选择。</small>}
    {(message || library.error) && <p role="status">{message || library.error}</p>}
  </details>;
}
