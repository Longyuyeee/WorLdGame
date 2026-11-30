import { useEffect, useRef, useState } from "react";
import { externalPortraitOf, layeredPortraitOf, portraitLayerSource, type CanonicalProject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { readAssetFile } from "./asset-file-import";
import { PlayerSkinPreview } from "./player-skin-preview";
import { downloadSkinBundle } from "./player-skin-bundle";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import {
  bundleAppearanceLabel, CHARACTER_BUNDLE_MAX_BYTES, characterBundlePerformanceOptions, exportCharacterBundle, prepareCharacterBundle, readCharacterBundle,
  type CharacterBundle, type CharacterBundleChoices, type CharacterBundlePlan,
} from "./character-bundle";
import type { MotionPreset } from "./motion-presets";
import "./styles/character-bundle.css";

type DraftContent = Pick<CharacterBundlePlan, "assetId" | "motion" | "fade">;
export type CommitCharacterBundle = (plan: CharacterBundlePlan, signal: AbortSignal) => Promise<void>;
const cleared: CharacterBundleChoices = { appearance: false, performance: false, motion: false, speaker: "" };

export function CharacterBundleDialog({ project, reader, appearance, motion, speaker, location, createId, makePreview, onCommit, onAdopt, onClose }: {
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader;
  readonly appearance: string;
  readonly motion: MotionPreset | undefined;
  readonly speaker: string | undefined;
  readonly location: string;
  readonly createId: (prefix: string) => string;
  readonly makePreview: (project: CanonicalProject, take?: DraftContent) => CanonicalProject | null;
  readonly onCommit: CommitCharacterBundle;
  readonly onAdopt: (take: DraftContent) => void;
  readonly onClose: () => void;
}) {
  const [mode, setMode] = useState<"import" | "export">("import");
  const [pane, setPane] = useState<"settings" | "preview">("settings");
  const [comparison, setComparison] = useState<"before" | "after">("after");
  const [bundle, setBundle] = useState<CharacterBundle>();
  const [choice, setChoice] = useState(cleared);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [review, setReview] = useState<{ plan?: CharacterBundlePlan; before?: CanonicalProject | null; after: CanonicalProject }>();
  const input = useRef<HTMLInputElement>(null), pending = useRef<AbortController>(null);
  const assets = project.assets.assets.filter(asset => portraitLayerSource(asset) || layeredPortraitOf(asset) || externalPortraitOf(asset));
  const current = assets.find(asset => (asset.assetId ?? asset.id) === appearance);
  const [lookId, setLookId] = useState(current ? appearance : "");
  const [name, setName] = useState(current ? String(current.displayName ?? appearance) : motion?.name ?? "");
  const [withMotion, setWithMotion] = useState(!!motion);
  useEffect(() => () => pending.current?.abort(), []);

  async function run(label: string, task: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller; setBusy(label); setError(""); setMessage("");
    try { await task(controller.signal); }
    catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "暂时无法处理角色包。"); }
    finally { if (pending.current === controller) { pending.current = null; setBusy(""); } }
  }
  function patch(change: Partial<CharacterBundleChoices>) {
    setChoice(value => ({ ...value, ...change })); setReview(undefined); setError(""); setMessage("");
  }
  function open(file: File) {
    setBundle(undefined); setChoice(cleared); setReview(undefined); setPane("settings");
    void run("正在检查角色包…", async signal => {
      const value = readCharacterBundle(await readAssetFile(file, { maxBytes: CHARACTER_BUNDLE_MAX_BYTES, signal }));
      signal.throwIfAborted();
      const parts = characterBundlePerformanceOptions(value).map(option => option.id);
      setBundle(value);
      setChoice({ appearance: !!value.look, performance: !!parts.length, performanceParts: parts, motion: !value.look && !!value.motion,
        speaker: project.characters.characters.some(row => row.id === speaker) ? speaker ?? "" : "" });
    });
  }
  const canImport = !!bundle && (choice.appearance || choice.motion);
  const canExport = !!name.trim() && (!!lookId || withMotion && !!motion);
  const preview = () => void run("正在准备静音预览…", async signal => {
    setReview(undefined);
    const plan = mode === "import" && bundle ? await prepareCharacterBundle(bundle, project, reader, choice, createId, signal) : undefined;
    const take = plan ?? { ...(lookId ? { assetId: lookId } : {}), ...(withMotion && motion ? { motion } : {}) };
    const draft = makePreview(plan?.project ?? project, take);
    if (!draft) throw Error("当前剧情无法预览该组合。请检查所选角色和动作。");
    signal.throwIfAborted();
    setReview({ ...(plan ? { plan, before: makePreview(project) } : {}), after: draft });
    setComparison("after");
    setPane("preview");
  });
  const adopt = () => void run("正在取用…", async signal => {
    const plan = review?.plan;
    if (!plan) return;
    await onCommit(plan, signal);
    onAdopt(plan);
  });
  const exportZip = () => void run("正在打包…", async signal => {
    const bytes = await exportCharacterBundle(project, reader, name.trim(), lookId, withMotion ? motion : undefined, signal);
    downloadSkinBundle(bytes, name, "worldcharacter.zip");
    setMessage("角色包已下载。");
  });

  const options = bundle ? characterBundlePerformanceOptions(bundle) : [];
  const parts = choice.performanceParts ?? [];
  const showParts = choice.appearance && choice.performance;
  const plan = review?.plan;
  const before = comparison === "before" && review?.before;
  const previewProject = before || review?.after;
  const note = busy || message || (plan ? `预览已生成 · 新增 ${plan.inputs.length} 份文件，复用 ${plan.reused} 份相同素材`
    : mode === "import" ? "采用后回到当前剧情草稿。" : "同一角色包可在另一部作品逐项选用。");
  function switchMode(next: typeof mode) {
    if (next === mode) return;
    setMode(next); setPane("settings"); setReview(undefined); setError(""); setMessage("");
  }
  return <WorkspaceDialog title="角色包" location={location} className="character-bundle-dialog" initialFocusLabel="选择角色包" blocked={!!busy} onClose={onClose}>
    <nav className="character-bundle-tabs" aria-label="角色包操作">
      <button type="button" disabled={!!busy} aria-pressed={mode === "import"} onClick={() => switchMode("import")}>从其他作品取用</button>
      <button type="button" disabled={!!busy} aria-pressed={mode === "export"} onClick={() => switchMode("export")}>导出角色包</button>
      {review && <button type="button" className="character-bundle-mobile" onClick={() => setPane(value => value === "preview" ? "settings" : "preview")}>
        {pane === "preview" ? "返回设置" : "舞台预览"}
      </button>}
    </nav>
    <div className="character-bundle-body" data-pane={pane}>
      <div className="character-bundle-settings">
        {mode === "import" ? <>
          <section className="character-bundle-card">
            <div className="character-bundle-row"><div className="character-bundle-source"><h3><StudioIcon name="folder" />{bundle?.name ?? "选择另一部作品的角色包"}</h3>
              <small>{bundle ? [bundle.look && bundleAppearanceLabel(bundle.look), bundle.motion && "舞台动作"].filter(Boolean).join(" · ")
                : ".worldcharacter.zip"}</small></div>
              <button type="button" aria-label="选择角色包" disabled={!!busy} onClick={() => input.current?.click()}>选择角色包</button>
              <input ref={input} hidden type="file" aria-label="角色包文件" accept=".zip,application/zip" onChange={event => {
                const file = event.target.files?.[0]; event.target.value = ""; if (file) open(file);
              }}/></div>
          </section>
          {bundle && <section className="character-bundle-card" aria-label="选择要取用的内容"><h3>选择要取用的内容</h3>
            <div className="character-bundle-choices">
              {bundle.look && <label className="character-bundle-check">
                <input aria-label="取用角色外观" type="checkbox" disabled={!!busy} checked={choice.appearance} onChange={event => patch({ appearance: event.target.checked })}/>
                <strong>角色外观</strong><small>{bundle.look.layered ? "可编辑的原始图层和位置" : bundle.look.external ? "模型、皮肤或表情和静态替代图" : "取用随包立绘"}</small>
              </label>}
              {bundle.motion && <label className="character-bundle-check">
                <input aria-label="取用舞台动作" type="checkbox" disabled={!!busy} checked={choice.motion} onChange={event => patch({ motion: event.target.checked })}/>
                <strong>舞台动作</strong><small>{bundle.motion.name} · {bundle.motion.motion.duration} ms</small>
              </label>}
            </div>
            {options.length > 0 && <section className="character-bundle-performance" aria-label="动态表演">
              <label className="character-bundle-performance-toggle">
                <input aria-label="随外观取用动态表演" type="checkbox" disabled={!choice.appearance || !!busy} checked={showParts}
                  onChange={event => patch({ performance: event.target.checked })}/>
                <strong>随外观取用动态表演</strong>
              </label>
              {showParts && <div className="character-bundle-choices">
                {options.map(option => <label className="character-bundle-check" key={option.id}>
                  <input aria-label={option.label} type="checkbox" disabled={!!busy} checked={parts.includes(option.id)}
                    onChange={event => patch({ performanceParts: event.target.checked ? [...parts, option.id] : parts.filter(id => id !== option.id) })}/>
                  <strong>{option.label}</strong><small>{option.detail}</small>
                </label>)}
              </div>}
              {showParts && parts.includes("mouth") && <label className="character-bundle-speaker">口型跟随<select aria-label="口型跟随" disabled={!!busy}
                value={choice.speaker} onChange={event => patch({ speaker: event.target.value })}>
                <option value="">暂不绑定口型</option>
                {project.characters.characters.map(row => <option key={String(row.id)} value={String(row.id)}>
                  {String(row.displayName ?? row.id)}{row.id === speaker ? "（本句说话角色）" : ""}</option>)}
              </select></label>}
            </section>}
          </section>}
        </> : <section className="character-bundle-card" aria-label="打包对象">
          <h3><StudioIcon name="characters" />打包对象</h3>
          <label>角色包名称<input aria-label="角色包名称" value={name} maxLength={80} disabled={!!busy} onChange={event => setName(event.target.value)}/></label>
          <label>角色外观<select aria-label="打包角色外观" value={lookId} disabled={!!busy} onChange={event => { setLookId(event.target.value); setReview(undefined); }}>
            <option value="">只打包舞台动作</option>
            {assets.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
              {String(asset.displayName ?? asset.assetId)} · {bundleAppearanceLabel(asset)}</option>)}
          </select></label>
          <label className="character-bundle-check">
            <input aria-label="包含舞台动作" type="checkbox" checked={withMotion} disabled={!motion || !!busy} onChange={event => { setWithMotion(event.target.checked); setReview(undefined); }}/>
            <strong>包含舞台动作</strong><small>{motion ? motion.name : "当前角色没有可打包的舞台动作。"}</small>
          </label>
        </section>}
      </div>
      <section className="character-bundle-preview" aria-label="静音舞台预览">
        <div className="character-bundle-row character-bundle-preview-heading"><h3>静音舞台预览</h3>
          {review?.before ? <div className="character-bundle-comparison" role="group" aria-label="比较取用前后">
            <button type="button" aria-pressed={comparison === "before"} disabled={!!busy} onClick={() => setComparison("before")}>取用前</button>
            <button type="button" aria-pressed={comparison === "after"} disabled={!!busy} onClick={() => setComparison("after")}>取用后</button>
          </div> : <small>当前剧情</small>}
        </div>
        {previewProject ? <PlayerSkinPreview project={previewProject} storyPreview={previewProject} reader={before ? reader : plan?.reader ?? reader}
          surface="reading" setSurface={() => undefined} fixedSurface hideObjectPicker fitHeight storyPreviewLabel="角色包试看"/>
          : <div className="character-bundle-preview-empty"><StudioIcon name="director" /><span>选择内容后，在当前剧情里静音预览。</span></div>}
      </section>
    </div>
    <footer className="character-bundle-footer">
      <small role={error ? "alert" : "status"}>{error || note}</small>
      <div className="character-bundle-row">
        <button type="button" disabled={!!busy || !(mode === "import" ? canImport : canExport)} onClick={preview}>生成静音预览</button>
        {mode === "import" ? <button type="button" className="studio-primary" disabled={!!busy || !plan} onClick={adopt}>采用到当前草稿</button>
          : <button type="button" className="studio-primary" disabled={!!busy || !canExport} onClick={exportZip}>导出 ZIP</button>}
      </div>
    </footer>
  </WorkspaceDialog>;
}
