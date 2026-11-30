import { useEffect, useRef, useState } from "react";
import { readWebAssetSources, readWebPlayerAppearance, WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_SURFACE_LABELS, type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutSurface } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import { componentBundleAssets, COMPONENT_BUNDLE_MAX_BYTES, componentBundleAsGroup, exportComponentBundle, prepareComponentTransfer, readComponentBundle, type ComponentBundle, type ComponentImportPlan, type ComponentTransferImportPlan } from "./layout-component-bundle";
import { readAssetFile } from "./asset-file-import";
import "./styles/player-skin-bundle.css";
import "./styles/component-bundle.css";
import { webLayoutConditionVariableIds, webLayoutVariableActionIds } from "@world-studio/project-domain";
import {LayoutTransferImportDialog} from './LayoutGroupBundleTools';

type ExportTarget = Pick<WebLayoutComponentTemplate, "name" | "surface" | "component">;
export function ComponentBundleTools({ initialViewport, project, component, surface, customPageId, boundActionIds=[], reader, importBlocked, onCommit, onBlockingChange, onImported, exportRequest, fromPreset = false }: {
  initialViewport?:import("@world-studio/project-domain").WebLayoutViewportSize|undefined; project: CanonicalProject; component: WebLayoutComponent | undefined; surface: WebLayoutSurface; customPageId?:string|undefined;boundActionIds?:readonly string[];reader: AssetLibraryReader | null;
  importBlocked: boolean; onCommit?: CommitSkinImport | undefined; onBlockingChange: (blocked: boolean) => void; onImported: (plan: ComponentImportPlan) => void;
  exportRequest?: ExportTarget | null | undefined;
  fromPreset?: boolean;
}) {
  const [mode, setMode] = useState<ExportTarget | ComponentBundle | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null), focusReturn = useRef<HTMLElement | null>(null), importInput = useRef<HTMLInputElement>(null), importEntry = useRef<HTMLButtonElement>(null);
  const close = (restore = true) => { setMode(null); if (restore) requestAnimationFrame(() => { if (focusReturn.current?.isConnected) focusReturn.current.focus({ preventScroll: true }); else importEntry.current?.focus(); }); };
  useEffect(() => { if (exportRequest) { focusReturn.current = document.activeElement as HTMLElement; setMode(exportRequest); } }, [exportRequest]);
  useEffect(() => { onBlockingChange(busy || !!mode); }, [busy, mode, onBlockingChange]);
  useEffect(() => () => { controller.current?.abort(); onBlockingChange(false); }, [onBlockingChange]);
  return <section className="component-bundle-tools" aria-label="独立组件包">
    <div>{!fromPreset && <button type="button" disabled={!component || busy} onClick={event => { if (component) { focusReturn.current = event.currentTarget; setMode({ name: component.name || component.text.slice(0, 60), surface, component }); } }}>导出所选组件包</button>}
      <button ref={importEntry} type="button" disabled={busy || importBlocked || !onCommit} onClick={event => { focusReturn.current = event.currentTarget; importInput.current?.click(); }}>{fromPreset ? "取用另一作品的组件包" : "导入组件包"}</button><input ref={importInput} hidden aria-label={fromPreset ? "选择取用的组件包" : "导入组件包"} type="file" accept=".worldcomponent.zip,.zip,application/zip" disabled={busy || importBlocked || !onCommit} onChange={event => {
        const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; focusReturn.current = importEntry.current;
        if (file.size > COMPONENT_BUNDLE_MAX_BYTES) { setMessage("组件包最大 64 MB 素材加 512 KB 说明。"); return; }
        const task = new AbortController(); controller.current = task; setBusy(true); setMessage("正在读取组件包…");
        void readAssetFile(file, { maxBytes: COMPONENT_BUNDLE_MAX_BYTES, signal: task.signal }).then(bytes => readComponentBundle(bytes, task.signal)).then(bundle => { setMode(bundle); setMessage(""); }).catch(error => setMessage(task.signal.aborted ? "已停止读取，工程未改变。" : (error as Error).message)).finally(() => { if (controller.current === task) controller.current = null; setBusy(false); });
      }} /></div>
    {importBlocked && <small>应用或放弃当前外观修改后，可导入组件。</small>}
    {busy && <button type="button" onClick={() => controller.current?.abort()}>停止读取组件包</button>}
    {message && <p role="status">{message}</p>}
    {mode && !("blobs" in mode) && <ComponentExportDialog project={project} target={mode} reader={reader} onClose={() => close()} />}
    {mode && "blobs" in mode && onCommit && <ComponentImportDialog initialViewport={initialViewport} project={project} bundle={mode} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds} initialSelection={component?.id} preferSelection={fromPreset} reader={reader} onCommit={onCommit} onClose={() => close()} onDone={plan => { close(!!plan.placedId); setMessage(`“${plan.templateName}”已${plan.placedId ? "存入组件库并采用到本页" : "存入组件库"}，保存工程后保留。`); onImported(plan); }} />}
  </section>;
}
function ComponentExportDialog({ project, target, reader, onClose }: { project: CanonicalProject; target: ExportTarget; reader: AssetLibraryReader | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), controller = useRef<AbortController | null>(null);
  const [name, setName] = useState(target.name), [privateSources, setPrivateSources] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  let assets: ReturnType<typeof componentBundleAssets> = [], error = ""; try { assets = componentBundleAssets(project, target.component, target.surface, name); } catch (e) { error = (e as Error).message; }
  const [credits, setCredits] = useState(() => [...new Set(readWebAssetSources(project).records.filter(row => assets.some(asset => asset.assetId === row.assetId)).map(row => row.credit).filter(Boolean))].join("\n\n"));
  useEffect(() => { dialog.current?.showModal(); return () => controller.current?.abort(); }, []);
  return <dialog ref={dialog} className="entity-edit-dialog skin-bundle-dialog skin-bundle-export component-bundle-dialog" aria-label="导出独立组件包" onCancel={event => { if (busy) { event.preventDefault(); controller.current?.abort(); } else onClose(); }}><form onSubmit={event => {
    event.preventDefault(); if (busy || error) return; const task = new AbortController(); controller.current = task; setBusy(true); setMessage("正在校验组件素材并打包…");
    void exportComponentBundle(project, target.component, target.surface, name, reader, credits, privateSources, task.signal).then(bytes => {
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/zip" })), link = document.createElement("a"); link.href = url; link.download = `${name.trim().replace(/[<>:"/\\|?*]/g, "-") || "我的组件"}.worldcomponent.zip`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage("组件包已导出，包含当前组件快照及以下素材。");
    }).catch(error => setMessage(task.signal.aborted ? "已停止打包，工程未改变。" : (error as Error).message)).finally(() => setBusy(false));
  }}><h2>把这个组件带到另一个作品</h2><p>携带组件内容、桌面／手机位置、状态样式、明确选择的字体／图片及动效。继承的字体、配色和全局按钮图片会跟随目标作品。</p>
    <label>组件包名称<input aria-label="组件包名称" maxLength={60} value={name} disabled={busy} onChange={event => setName(event.target.value)} /></label>
    {(webLayoutConditionVariableIds(target.component.conditions).length + webLayoutVariableActionIds(target.component.interaction).length) > 0 && <p>携带条件、点击操作及所用变量的名称和类型，导入时对应目标作品的变量。变量定义、初始值和剧情保持在各自作品中。</p>}
    <p>来源页面：{WEB_LAYOUT_SURFACE_LABELS[target.surface]}{target.component.kind === "button" ? ` · 原动作：${WEB_LAYOUT_ACTION_LABELS[target.component.action]}` : ""}</p>
    <ul>{assets.map(asset => <li key={asset.assetId}>{asset.displayName} · {asset.kind === "font" ? "字体" : "图片"} · {(asset.source.byteLength / 1024).toFixed(1)} KB</li>)}</ul>{!assets.length && <p>没有单独引用的素材文件。</p>}
    <label>公开署名与许可<textarea aria-label="组件包公开署名与许可" rows={5} maxLength={12000} value={credits} disabled={busy} onChange={event => setCredits(event.target.value)} /></label><small>仅预填所选素材的公开署名，可补充这些素材需要的许可文字。</small>
    <details><summary>附带来源记录</summary><label className="skin-bundle-checkbox"><input type="checkbox" aria-label="组件包附带内部来源台账" disabled={busy} checked={privateSources} onChange={event => setPrivateSources(event.target.checked)} />附带内部来源台账（可能包含依据与审核人）</label></details>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}<footer><button type="button" onClick={() => busy ? controller.current?.abort() : onClose()}>{busy ? "停止打包" : "关闭组件导出"}</button><button type="submit" disabled={busy || !!error}>生成组件包</button></footer>
  </form></dialog>;
}
export function ComponentImportDialog({project,bundle,surface,customPageId,boundActionIds=[],initialSelection,preferSelection=false,initialViewport,reader,onCommit,onClose,onDone}:{project:CanonicalProject;bundle:ComponentBundle;surface:WebLayoutSurface;customPageId?:string|undefined;boundActionIds?:readonly string[];initialSelection?:string|undefined;preferSelection?:boolean;initialViewport?:import("@world-studio/project-domain").WebLayoutViewportSize|undefined;reader:AssetLibraryReader|null;onCommit:CommitSkinImport;onClose:()=>void;onDone:(plan:ComponentImportPlan)=>void}){
 return <LayoutTransferImportDialog<ComponentTransferImportPlan> bundle={componentBundleAsGroup(bundle)} project={project} reader={reader} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds} initialSelection={initialSelection} preferSelection={preferSelection} initialViewport={initialViewport} kind='component' library={readWebPlayerAppearance(project)?.skin?.componentTemplates??[]} onPrepare={(options,choices,signal)=>prepareComponentTransfer(bundle,project,choices,reader,options,signal)} onCommit={onCommit} onClose={onClose} onDone={onDone}/>;
}
