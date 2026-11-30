import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  WEB_READING_GROUP_PART_LABELS, WEB_READING_OBJECT_LABELS, WEB_READING_TARGETS,
  type CanonicalProject, type WebLayoutViewportSize, type WebPlayerSkin, type WebReadingGroupPart, type WebReadingGroupPreset, type WebReadingObjectTarget,
} from '@world-studio/project-domain';
import { readAssetFile } from './asset-file-import';
import type { AssetLibraryReader } from './asset-library-card';
import { choiceEffectBranchKey, choiceEffectBranches } from './choice-option-effects';
import type { CommitSkinImport } from './PlayerSkinBundleTools';
import { defaultSkinChoices, SKIN_BUNDLE_MAX_BYTES, skinAssetCandidates, skinAssetChoiceStatus, type SkinAssetChoice } from './player-skin-bundle';
import {
  exportReadingGroupBundle, mapReadingGroupBranches, prepareReadingGroupBundle, readingGroupAssetIds, readingGroupBundleAssets, readingGroupImportPlan,
  readReadingGroupBundle, restrictReadingGroup, type PreparedReadingGroup, type ReadingBranchMapping, type ReadingGroupBundle,
} from './reading-group-bundle';
import { ReadingSelectionPresetDialog } from './ReadingSelectionPresetDialog';
import './styles/reading-selection-preset.css';

function useBundleDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return ref;
}

export function ReadingGroupBundleTools({ project, skin, reader, blocked, initialViewport, onCommit, onImported, onBlockingChange }: {
  project: CanonicalProject; skin: WebPlayerSkin; reader: AssetLibraryReader | null; blocked: boolean;
  initialViewport?: WebLayoutViewportSize | undefined; onCommit?: CommitSkinImport | undefined;
  onImported: (project: CanonicalProject, name: string, applied: boolean) => void; onBlockingChange: (value: boolean) => void;
}) {
  const library = skin.readingGroupPresets ?? [];
  const [mode, setMode] = useState<'export' | ReadingGroupBundle>(), [loading, setLoading] = useState(false), [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null), trigger = useRef<HTMLButtonElement>(null), controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => { onBlockingChange(loading || !!mode); }, [loading, mode, onBlockingChange]);
  useEffect(() => () => { controller.current?.abort(); onBlockingChange(false); }, [onBlockingChange]);
  const close = () => { setMode(undefined); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); };
  const openFile = (selected: File) => {
    const task = new AbortController(); controller.current = task;
    setLoading(true); setMessage('正在读取阅读组合包…');
    void readAssetFile(selected, { maxBytes: SKIN_BUNDLE_MAX_BYTES, signal: task.signal }).then(bytes => readReadingGroupBundle(bytes, task.signal))
      .then(bundle => { setMode(bundle); setMessage(''); })
      .catch(error => setMessage(task.signal.aborted ? '已停止读取。' : (error as Error).message))
      .finally(() => { if (controller.current === task) controller.current = undefined; setLoading(false); });
  };
  return <section className="reading-bundle-tools" aria-label="阅读组合跨作品复用">
    <details><summary>阅读组合包 · 跨作品复用</summary>
      <p>按对象导出一个组合。导入时先对应素材和分支，再逐项比较。</p>
      <div className="reading-bundle-actions">
        <button type="button" disabled={!library.length || loading} onClick={event => { trigger.current = event.currentTarget; setMode('export'); }}>导出单个阅读组合</button>
        <button type="button" disabled={blocked || !onCommit || loading} onClick={event => { trigger.current = event.currentTarget; file.current?.click(); }}>导入阅读组合包</button>
      </div>
      <input ref={file} hidden type="file" aria-label="选择阅读组合包文件" accept=".worldreading.zip,.zip,application/zip" disabled={blocked || !onCommit || loading} onChange={event => {
        const selected = event.target.files?.[0]; event.target.value = ''; if (selected) openFile(selected);
      }} />
      {!library.length && <small>从「为阅读选区取用预设」另存一个组合后即可导出。</small>}
      {blocked && <small>先应用或放弃外观草稿，再导入阅读组合。</small>}
      {loading && <button type="button" onClick={() => controller.current?.abort()}>停止读取</button>}
      {message && <p role="status">{message}</p>}
    </details>
    {mode === 'export' && <ReadingGroupExport project={project} library={library} reader={reader} onClose={close} />}
    {mode && mode !== 'export' && onCommit && <ReadingGroupImport bundle={mode} project={project} skin={skin} reader={reader} initialViewport={initialViewport}
      onCommit={onCommit} onClose={close} onDone={(next, name, applied) => { onImported(next, name, applied); close(); }} />}
  </section>;
}

const allParts = Object.keys(WEB_READING_GROUP_PART_LABELS) as WebReadingGroupPart[];

function ReadingGroupExport({ project, library, reader, onClose }: {
  project: CanonicalProject; library: readonly WebReadingGroupPreset[]; reader: AssetLibraryReader | null; onClose: () => void;
}) {
  const [id, setId] = useState(library[0]!.id), selected = library.find(row => row.id === id)!;
  const [targets, setTargets] = useState<readonly WebReadingObjectTarget[]>(selected.scope?.targets ?? WEB_READING_TARGETS);
  const [parts, setParts] = useState<readonly WebReadingGroupPart[]>((selected.scope?.parts ?? allParts).filter(part => part !== 'options'));
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const controller = useRef<AbortController | undefined>(undefined), dialog = useBundleDialog();
  useEffect(() => () => controller.current?.abort(), []);
  const proposal = useMemo(() => {
    try { const group = restrictReadingGroup(selected, { targets, parts }); return { group, assets: readingGroupBundleAssets(project, group), error: '' }; }
    catch (error) { return { group: undefined, assets: [], error: (error as Error).message }; }
  }, [project, selected, targets, parts]);
  const download = async () => {
    if (busy || !proposal.group) return;
    const task = new AbortController(); controller.current = task; setBusy(true); setMessage('正在核对并打包引用素材…');
    try {
      const bytes = await exportReadingGroupBundle(project, proposal.group, reader, task.signal);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }));
      const link = document.createElement('a'); link.href = url; link.download = `${selected.name.replace(/[<>:"/\\|?*]/gu, '-')}.worldreading.zip`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage('阅读组合包已导出。');
    } catch (error) { setMessage(task.signal.aborted ? '已停止打包。' : (error as Error).message); }
    finally { controller.current = undefined; setBusy(false); }
  };
  return <dialog ref={dialog} className="native-object-batch-dialog reading-bundle-dialog" aria-label="导出单个阅读组合"
    onCancel={event => { event.preventDefault(); if (busy) controller.current?.abort(); else onClose(); }}>
    <header><div><h3>导出单个阅读组合</h3><p>只携带勾选的对象、参数类别及引用素材。</p></div></header>
    <section className="reading-bundle-fields">
      <label>选择组合<select aria-label="导出哪个阅读组合" disabled={busy} value={id} onChange={event => {
        const next = library.find(row => row.id === event.target.value)!;
        setId(next.id); setTargets(next.scope?.targets ?? WEB_READING_TARGETS); setParts((next.scope?.parts ?? allParts).filter(part => part !== 'options')); setMessage('');
      }}>{library.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <fieldset disabled={busy}><legend>携带哪些对象</legend>{(selected.scope?.targets ?? WEB_READING_TARGETS).map(target => <label key={target}>
        <input type="checkbox" aria-label={`携带对象：${WEB_READING_OBJECT_LABELS[target]}`} checked={targets.includes(target)} onChange={event => setTargets(event.target.checked ? [...targets, target] : targets.filter(row => row !== target))} />{WEB_READING_OBJECT_LABELS[target]}
      </label>)}</fieldset>
      <fieldset disabled={busy}><legend>携带哪些参数</legend>{(selected.scope?.parts ?? allParts).map(part => <label key={part}>
        <input type="checkbox" aria-label={`携带参数：${WEB_READING_GROUP_PART_LABELS[part]}`} checked={parts.includes(part)} onChange={event => setParts(event.target.checked ? [...parts, part] : parts.filter(row => row !== part))} />{WEB_READING_GROUP_PART_LABELS[part]}
      </label>)}</fieldset>
      {parts.includes('options') && <p>会携带对应的分支与选项名称，方便在目标作品核对。</p>}
      {proposal.error ? <p role="alert">{proposal.error}</p> : <section aria-label="随包素材"><h4>随包素材 · {proposal.assets.length} 项</h4>
        <ul>{proposal.assets.map(asset => <li key={asset.assetId}>{asset.displayName} · {asset.kind === 'font' ? '字体' : '图片'}</li>)}</ul>
      </section>}
      {message && <p role="status">{message}</p>}
    </section>
    <footer><button type="button" onClick={() => busy ? controller.current?.abort() : onClose()}>{busy ? '停止打包' : '关闭导出'}</button>
      <button type="button" className="native-batch-apply" disabled={busy || !proposal.group} onClick={() => void download()}>生成阅读组合包</button></footer>
  </dialog>;
}

function availableName(name: string, library: readonly WebReadingGroupPreset[]) {
  const used = new Set(library.map(row => row.name));
  if (!used.has(name)) return name;
  let index = 2;
  while (used.has(`${name.slice(0, 42)} (${index})`)) index++;
  return `${name.slice(0, 42)} (${index})`;
}

function ReadingGroupImport({ bundle, project, skin, reader, initialViewport, onCommit, onClose, onDone }: {
  bundle: ReadingGroupBundle; project: CanonicalProject; skin: WebPlayerSkin; reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined; onCommit: CommitSkinImport; onClose: () => void;
  onDone: (project: CanonicalProject, name: string, applied: boolean) => void;
}) {
  const [mapping, setMapping] = useState<ReadingBranchMapping>({}), [choices, setChoices] = useState(() => defaultSkinChoices(bundle, project));
  const [prepared, setPrepared] = useState<PreparedReadingGroup>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  const branches = useMemo(() => choiceEffectBranches(project), [project]);
  const proposal = useMemo(() => {
    try { const group = mapReadingGroupBranches(bundle, project, mapping); return { group, error: '', assets: new Set(readingGroupAssetIds(group)) }; }
    catch (error) { return { group: undefined, error: (error as Error).message, assets: undefined }; }
  }, [bundle, project, mapping]);
  const changeMapping = (key: string, value: ReadingBranchMapping[string]) => { setMapping({ ...mapping, [key]: value }); setError(''); };
  const run = async (work: (signal: AbortSignal) => Promise<void>) => {
    if (busy) return;
    const task = new AbortController(); controller.current = task; setError(''); setBusy(true);
    try { await work(task.signal); }
    catch (error) { setError(task.signal.aborted ? '已停止本次操作。' : (error as Error).message); }
    finally { controller.current = undefined; setBusy(false); }
  };
  if (prepared) {
    const targets = prepared.group.scope!.targets;
    return <ReadingSelectionPresetDialog project={project} skin={skin} reader={reader} initialTarget={targets[0]!} initialTargets={targets} initialViewport={initialViewport}
      imported={{ group: prepared.group, project: prepared.project, reader: prepared.resources.reader, name: availableName(prepared.group.name, skin.readingGroupPresets ?? []), busy, error,
        onBack: () => { setPrepared(undefined); setError(''); }, onCommit: (name, candidate) => void run(async signal => {
          const next = await onCommit(readingGroupImportPlan(prepared, project, name, candidate), signal);
          onDone(next, name, !!candidate);
        }) }} onClose={onClose} />;
  }
  return <ReadingGroupMappingDialog busy={busy} onClose={() => busy ? controller.current?.abort() : onClose()} onPreview={() => void run(async signal => {
    if (proposal.group) setPrepared(await prepareReadingGroupBundle(bundle, project, proposal.group, choices, reader, signal));
  })} disabled={!proposal.group}>
    <p>「{bundle.name}」 · {bundle.group.scope!.targets.map(target => WEB_READING_OBJECT_LABELS[target]).join('、')}</p>
    {bundle.branches.map(reference => {
      const key = choiceEffectBranchKey(reference), current = mapping[key], target = branches.find(row => choiceEffectBranchKey(row) === current?.target);
      return <fieldset key={key} disabled={busy}><legend>{reference.label}</legend>
        <label>目标分支<select aria-label={`对应分支：${reference.label}`} value={current?.target ?? 'unselected'} onChange={event => changeMapping(key, { target: event.target.value, options: {} })}>
          <option value="unselected" disabled>请选择目标分支或跳过</option><option value="">跳过这一分支的覆盖</option>
          {branches.map(branch => <option key={choiceEffectBranchKey(branch)} value={choiceEffectBranchKey(branch)}>{branch.title} · {branch.prompt}</option>)}
        </select></label>
        {target && reference.options.map(option => <label key={option.id}>{option.label}<select aria-label={`对应选项：${reference.label} · ${option.label}`} value={current?.options[option.id] ?? 'unselected'} onChange={event => changeMapping(key, { target: current!.target, options: { ...current!.options, [option.id]: event.target.value } })}>
          <option value="unselected" disabled>请选择目标选项或跳过</option><option value="">跳过这一项的覆盖</option>
          {target.options.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select></label>)}
      </fieldset>;
    })}
    {proposal.error && <p role="status">{proposal.error}</p>}
    <h4>对应图片和字体</h4>
    {bundle.assets.filter(asset => !proposal.assets || proposal.assets.has(asset.assetId)).map(asset => {
      const choice = choices[asset.assetId], candidates = skinAssetCandidates(project, asset), inPackage = bundle.blobs.has(asset.source.digest);
      return <fieldset disabled={busy} key={asset.assetId}><legend>{asset.displayName} · {asset.kind === 'font' ? '字体' : '图片或九宫格底图'}</legend>
        <label>素材来源<select aria-label={`对应素材：${asset.displayName}`} value={choice?.mode === 'existing' ? `existing:${choice.assetId}` : choice?.mode ?? ''} onChange={event => {
          const value = event.target.value;
          const next = { ...choices };
          if (!value) delete next[asset.assetId];
          else next[asset.assetId] = value.startsWith('existing:') ? { mode: 'existing', assetId: value.slice(9) } : { mode: value as 'package' | 'fallback' } satisfies SkinAssetChoice;
          setChoices(next); setError('');
        }}><option value="">请选择来源</option>{inPackage && <option value="package">使用随包文件</option>}
          {candidates.map(row => <option key={String(row.assetId ?? row.id)} value={`existing:${String(row.assetId ?? row.id)}`}>已有 · {String(row.displayName ?? row.assetId)}</option>)}
          <option value="fallback">{asset.kind === 'font' ? '回退到系统字体' : '回退为无图片'}</option>
        </select></label><small>{skinAssetChoiceStatus(asset, choice, candidates)}</small>
      </fieldset>;
    })}
    {(!bundle.assets.length || proposal.assets?.size === 0) && <p>本次没有需要导入的独立图片或字体。</p>}
    {error && <p role="alert">{error}</p>}
  </ReadingGroupMappingDialog>;
}

function ReadingGroupMappingDialog({ busy, disabled, onClose, onPreview, children }: {
  busy: boolean; disabled: boolean; onClose: () => void; onPreview: () => void; children: React.ReactNode;
}) {
  const dialog = useBundleDialog();
  return <dialog ref={dialog} className="native-object-batch-dialog reading-bundle-dialog" aria-label="对应阅读组合的素材与分支" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h3>对应阅读组合的素材与分支</h3><p>对应完成后逐项比较，确认前只生成独立候选。</p></div></header>
    <section className="reading-bundle-fields">{children}</section>
    <footer><button type="button" onClick={onClose}>{busy ? '停止检查' : '取消导入'}</button>
      <button type="button" className="native-batch-apply" disabled={busy || disabled} onClick={onPreview}>{busy ? '正在检查素材…' : '检查并逐项预览'}</button></footer>
  </dialog>;
}
