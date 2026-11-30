import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  WEB_READING_TOOLBAR_PRESET_LIMIT, type CanonicalProject, type WebPlayerAppearance, type WebPlayerSkin, type WebReadingToolbarPreset,
} from "@world-studio/project-domain";
import { readAssetFile } from "./asset-file-import";
import type { AssetLibraryReader } from "./asset-library-card";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import { PlayerSkinPreview } from "./player-skin-preview";
import { LayoutPresetNarrowSwitch, type LayoutPresetPanel } from "./LayoutPresetNarrowSwitch";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import { defaultSkinChoices, skinAssetCandidates, type SkinAssetChoice, type SkinBundle } from "./player-skin-bundle";
import {
  copyToolbarSections, prepareReadingToolbarPreset, toolbarPresetAssetIds, toolbarSectionKeys, toolbarSectionPresent, toolbarSections, type ToolbarSection,
} from "./reading-toolbar-preset";

function availableName(name: string, library: readonly WebReadingToolbarPreset[]) {
  const used = new Set(library.map(row => row.name.trim().toLowerCase()));
  let candidate = name, index = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${index++})`;
    candidate = name.slice(0, 48 - suffix.length) + suffix;
  }
  return candidate;
}

export function ReadingToolbarPresetImport({ project, appearance, standalone, bundle, preset, reader, viewport, onCommit, onDone, onClose }: {
  project: CanonicalProject;
  appearance: WebPlayerAppearance & {skin: WebPlayerSkin};
  standalone: WebPlayerSkin["libraryOnly"];
  bundle: SkinBundle;
  preset: WebReadingToolbarPreset;
  reader: AssetLibraryReader | null;
  viewport: PreviewViewportSize;
  onCommit: CommitSkinImport;
  onDone: (project: CanonicalProject, name: string, applied: boolean) => void;
  onClose: () => void;
}) {
  const library = appearance.skin.readingToolbar?.presets ?? [];
  const [name, setName] = useState(() => availableName(preset.name.trim(), library));
  const [sections, setSections] = useState<ReadonlySet<ToolbarSection>>(() => new Set(toolbarSectionKeys.filter(section => toolbarSectionPresent(preset, section))));
  const [choices, setChoices] = useState(() => defaultSkinChoices(bundle, project));
  const [applied, setApplied] = useState(true);
  const [before, setBefore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [panel, setPanel] = useState<LayoutPresetPanel>("parameters");
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof prepareReadingToolbarPreset>>>();
  const task = useRef<AbortController | undefined>(undefined), dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  useEffect(() => () => task.current?.abort(), []);
  const source = copyToolbarSections({}, preset, sections);
  const refs = toolbarPresetAssetIds(source);
  const assets = bundle.assets.filter(row => refs.has(row.assetId));
  const duplicate = library.some(row => row.name.trim().toLowerCase() === name.trim().toLowerCase());
  const canPrepare = sections.size > 0 && !!name.trim() && !duplicate && library.length < WEB_READING_TOOLBAR_PRESET_LIMIT && assets.every(row => choices[row.assetId]);
  const invalidate = () => { setPrepared(undefined); setBefore(false); setMessage(""); };
  const choose = (id: string, choice: SkinAssetChoice | undefined) => {
    setChoices(current => { const next = {...current}; if (choice) next[id] = choice; else delete next[id]; return next; });
    invalidate();
  };
  const run = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (task.current) return;
    const controller = new AbortController();
    task.current = controller;
    setBusy(true);
    try { await action(controller.signal); }
    catch (error) { setMessage(controller.signal.aborted ? "已停止操作。" : (error as Error).message); }
    finally { task.current = undefined; setBusy(false); }
  };
  return <dialog ref={dialog} className="native-object-batch-dialog reading-toolbar-dialog" data-preset-selection data-narrow-panel={panel} aria-label="导入快捷栏预设"
    onCancel={event => { event.preventDefault(); if (busy) task.current?.abort(); else onClose(); }}>
    <header><div><h3>导入快捷栏预设</h3><p>选取「{preset.name}」中要复用的设置，核对素材和目标作品画面。</p></div>
      <button type="button" onClick={() => busy ? task.current?.abort() : onClose()}>{busy ? "停止操作" : "关闭 ×"}</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel} />
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="快捷栏导入设置">
        <fieldset disabled={busy}><legend>取用范围</legend>
          <label>导入后名称<input maxLength={48} value={name} onChange={event => { setName(event.target.value); invalidate(); }} /></label>
          {duplicate && <small>这个名称已使用。</small>}
          <div className="reading-toolbar-checks">{toolbarSectionKeys.filter(section => toolbarSectionPresent(preset, section)).map(section => <label key={section}>
            <input type="checkbox" checked={sections.has(section)} onChange={event => {
              const next = new Set(sections);
              if (event.target.checked) next.add(section); else next.delete(section);
              setSections(next); invalidate();
            }} />{toolbarSections[section]}
          </label>)}</div>
          <label><input type="checkbox" checked={applied} onChange={event => { setApplied(event.target.checked); invalidate(); }} />入库后立即应用所选设置</label>
        </fieldset>
        {assets.map(asset => {
          const choice = choices[asset.assetId], available = bundle.blobs.has(asset.source.digest);
          const value = choice?.mode === "existing" ? "existing:" + choice.assetId : choice?.mode ?? "";
          return <fieldset key={asset.assetId} disabled={busy}><legend>{asset.displayName} · {asset.kind === "font" ? "字体" : "图片"}</legend>
            <label>对应方式<select aria-label={`对应素材：${asset.displayName}`} value={value} onChange={event => {
              const next = event.target.value;
              choose(asset.assetId, next === "package" || next === "fallback" ? {mode:next}
                : next.startsWith("existing:") ? {mode:"existing", assetId:next.slice(9)} : undefined);
            }}>
              <option value="">选择素材</option>
              {available && <option value="package">使用包内文件</option>}
              {skinAssetCandidates(project, asset).map(row => {
                const id = String(row.assetId ?? row.id);
                return <option key={id} value={`existing:${id}`}>使用已有 · {String(row.displayName ?? id)}</option>;
              })}
              {choice?.mode === "file" && <option value="file">替换文件 · {choice.name}</option>}
              <option value="fallback">{asset.kind === "font" ? "改用系统字体" : "使用默认图标或底色"}</option>
            </select></label>
            <label>替代文件<input aria-label={`替代文件：${asset.displayName}`} type="file" accept={asset.kind === "font" ? ".woff,.woff2,.ttf,.otf" : ".png,.jpg,.jpeg,.webp"} onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
              if (!file) return;
              const selectedBytes = Object.entries(choices).reduce((sum,[id,row]) => sum + (id !== asset.assetId && row.mode === "file" ? row.bytes.byteLength : 0), 0);
              if (selectedBytes + file.size > 64 * 1024 * 1024) { setMessage("替代文件合计最多 64 MB。"); return; }
              void run(async signal => {
                const bytes = await readAssetFile(file, { maxBytes: (asset.kind === "font" ? 32 : 8) * 1024 * 1024, signal });
                choose(asset.assetId,{mode:"file",bytes,name:file.name,mimeType:file.type || "application/octet-stream"});
              });
            }} /></label>
          </fieldset>;
        })}
      </section>
      <section className="native-batch-preview" aria-label="导入结果静音预览">
        <div className="native-batch-result-summary"><strong>{prepared ? "所选设置已核对" : "当前作品"}</strong>
          {prepared && <label>预览画面<select aria-label="导入预览画面" value={before ? "before" : "after"} onChange={event=>setBefore(event.target.value==="before")}>
            <option value="after">取用效果</option><option value="before">当前作品</option>
          </select></label>}
        </div>
        <PlayerSkinPreview project={before ? project : prepared?.preview ?? project} reader={before ? reader : prepared?.plan.reader ?? reader}
          surface="reading" setSurface={()=>{}} initialViewport={viewport} viewportComparison fixedSurface fitHeight hideStateExperiment />
      </section>
    </div>
    {message && <p className="layout-preset-error" role="status">{message}</p>}
    <footer><button type="button" disabled={busy || !canPrepare} onClick={() => void run(async signal => {
      setPrepared(undefined); setMessage("正在核对所选素材…");
      const next = await prepareReadingToolbarPreset(bundle,project,appearance,standalone,
        {...source,id:"toolbar_"+crypto.randomUUID(),name:name.trim()},sections,choices,applied,reader,signal);
      setPrepared(next); setBefore(false); setMessage(`可预览 · 将新增 ${next.plan.inputs.length} 项素材。`);
    })}>检查并预览取用</button>
      <button type="button" className="native-batch-apply" disabled={busy || !prepared} onClick={() => {
        if (!prepared) return;
        void run(async signal => { const next = await onCommit(prepared.plan,signal); onDone(next,name.trim(),applied); });
      }}>{applied ? "入库并应用" : "仅存入快捷栏预设"}</button></footer>
  </dialog>;
}
