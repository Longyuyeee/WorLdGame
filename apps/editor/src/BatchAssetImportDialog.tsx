import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { AssetIndex, AssetKind } from '@world-studio/project-persistence';
import {
  batchFileKind, batchRowError, planBatchAssets, replaceBatchAssetFile, runBatchAssets,
  type BatchAssetMetadata, type BatchAssetResult, type BatchAssetRow
} from './asset-batch-import';
import { StudioIcon } from './studio-icon';
import './styles/batch-asset-import.css';

const KINDS: readonly [AssetKind, string][] = [
  ['background', '背景'], ['character', '立绘'], ['cg', 'CG'], ['audio', '音频'],
  ['video', '视频'], ['font', '字体'], ['ui', '界面图片'], ['other', '其他']
];
const IMAGE_KINDS = KINDS.filter(([kind]) => ['background', 'character', 'cg', 'ui'].includes(kind));
const FILE_TYPES = 'image/*,audio/*,video/*,.woff,.woff2,.ttf,.otf';
const ROW_STATUS = { ready: '待导入', importing: '导入中', success: '已导入', error: '失败', cancelled: '已停止' };
const size = (bytes: number) => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function BatchAssetImportDialog({ index, ready, phase, createId, onImport, onCancel, onClose, onInspect }: {
  index: AssetIndex;
  ready: boolean;
  phase: string;
  createId: (name: string) => string;
  onImport: (file: File, metadata: BatchAssetMetadata) => Promise<BatchAssetResult>;
  onCancel: () => void;
  onClose: () => void;
  onInspect: (id: string, origin: HTMLButtonElement | null) => void;
}) {
  const [rows, setRows] = useState<readonly BatchAssetRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef(document.activeElement);
  const running = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const importer = useRef(onImport);
  importer.current = onImport;

  useEffect(() => {
    alive.current = true;
    const panel = dialog.current;
    panel?.showModal();
    return () => {
      alive.current = false;
      if (running.current) {
        controller.current?.abort();
        onCancel();
      }
      if (panel?.open) panel.close();
      if (trigger.current instanceof HTMLElement && trigger.current.isConnected) trigger.current.focus({ preventScroll: true });
    };
  }, []);

  const unfinished = rows.filter(row => row.state !== 'success');
  const selected = unfinished.filter(row => row.selected);
  const selectable = unfinished.filter(row => !batchRowError(row));
  const allSelected = selectable.length > 0 && selectable.every(row => row.selected);
  const succeeded = rows.length - unfinished.length;
  const firstFailure = rows.find(row => row.state === 'error' || !!batchRowError(row));
  const selectedImages = selected.some(row => batchFileKind(row.file) === 'cg');

  const patch = (id: string, values: Partial<BatchAssetRow>) => {
    if (alive.current) setRows(current => current.map(row => row.assetId === id ? { ...row, ...values } : row));
  };
  const stop = () => {
    controller.current?.abort();
    onCancel();
    setNotice('正在停止，已完成的素材会保留。');
  };
  const locateFailure = () => {
    const target = [...(list.current?.querySelectorAll<HTMLElement>('[data-batch-asset-id]') ?? [])]
      .find(element => element.dataset.batchAssetId === firstFailure?.assetId);
    target?.scrollIntoView?.({ block: 'center', behavior: 'instant' });
    target?.querySelector<HTMLInputElement>('input[type="text"]')?.focus({ preventScroll: true });
  };
  const selectFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!files.length) return;
    try {
      setRows(planBatchAssets(files, index.assets.map(row => row.assetId), createId));
      if (list.current) list.current.scrollTop = 0;
      setError('');
      setNotice('');
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  const replaceFile = (assetId: string, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      setRows(replaceBatchAssetFile(rows, assetId, file));
      setError('');
      setNotice('文件已替换，核对用途后可重试。');
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  const changeSelectedImageKinds = (event: ChangeEvent<HTMLSelectElement>) => {
    const kind = event.currentTarget.value as AssetKind;
    if (kind) setRows(current => current.map(row => row.selected && row.state !== 'success' && batchFileKind(row.file) === 'cg'
      ? { ...row, kind, state: 'ready', message: '' }
      : row));
    event.currentTarget.value = '';
  };
  const start = async () => {
    if (running.current || !ready || !selected.length) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    const abort = new AbortController();
    controller.current = abort;
    try {
      const result = await runBatchAssets(rows, (file, metadata) => importer.current(file, metadata), abort.signal, patch);
      if (alive.current) setNotice(`${result.stopped ? '本批已停止' : '本批处理完成'}：本次成功 ${result.succeeded} 项，失败 ${result.failed} 项。`);
    } finally {
      running.current = false;
      controller.current = null;
      if (alive.current) setBusy(false);
    }
  };

  return <dialog ref={dialog} className="batch-assets-dialog" aria-labelledby="batch-assets-title"
    onCancel={event => { event.preventDefault(); if (busy) stop(); else onClose(); }}>
    <header>
      <span><StudioIcon name="import" /></span>
      <h2 id="batch-assets-title">批量导入素材</h2>
      <button type="button" aria-label="关闭批量导入" disabled={busy} onClick={onClose}>×</button>
    </header>
    <div className="batch-assets-tools">
      <label className="batch-assets-file-control batch-assets-picker">
        <StudioIcon name="folder" />
        <span>{rows.length ? '重新选择一批' : '选择文件'}</span>
        <input type="file" multiple aria-label="选择批量素材文件" disabled={busy} accept={FILE_TYPES} onChange={selectFiles} />
      </label>
      {rows.length > 0 && <>
        <span className="batch-assets-count">{rows.length} 项 · {size(rows.reduce((sum, row) => sum + row.file.size, 0))}</span>
        <div className="batch-assets-queue-tools">
          <span className="batch-assets-locate">
            {!busy && firstFailure && <button type="button" onClick={locateFailure}>定位失败项</button>}
          </span>
          <button type="button" disabled={busy || !selectable.length} onClick={() => setRows(current =>
            current.map(row => row.state === 'success' ? row : { ...row, selected: !allSelected && !batchRowError(row) })
          )}>{allSelected ? '取消全选' : '选择未完成项'}</button>
          <select aria-label="批量图片用途" defaultValue="" disabled={busy || !selectedImages} onChange={changeSelectedImageKinds}>
            <option value="">批量图片用途</option>
            {IMAGE_KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </>}
    </div>
    <div ref={list} className="batch-assets-list" role="region" aria-label="待导入素材清单" tabIndex={0}>
      {rows.length === 0 && <div className="batch-assets-empty">
        <StudioIcon name="assets" />
        <strong>选择图片、音频、视频或字体</strong>
        <p>一次最多 50 项，合计 512 MB，单文件最多 64 MB。</p>
        <p>同名文件会作为新素材导入。</p>
      </div>}
      {rows.map((row, i) => {
        const done = row.state === 'success';
        const validation = batchRowError(row);
        const message = validation || (!done && row.state !== 'importing' ? row.message : '');
        return <article key={row.assetId} data-batch-asset-id={row.assetId} data-batch-state={row.state}>
          <header>
            <input type="checkbox" aria-label={`选择素材 ${i + 1}`} checked={row.selected} disabled={busy || done || !!validation} onChange={event => patch(row.assetId, { selected: event.target.checked })} />
            <span className="batch-assets-kind"><StudioIcon name={row.kind === 'audio' ? 'audio' : 'assets'} /></span>
            <div className="batch-assets-filename">
              <strong title={row.file.name}>{row.file.name}</strong>
              <small>{size(row.file.size)} · <span className={`batch-assets-state is-${row.state}`}>{ROW_STATUS[row.state]}</span></small>
            </div>
          </header>
          <label className="batch-assets-name">素材名称<input type="text" aria-label={`素材名称 ${i + 1}`} maxLength={200} value={row.displayName} disabled={busy || done} onChange={event => patch(row.assetId, { displayName: event.target.value, state: 'ready', message: '' })} /></label>
          <label className="batch-assets-usage">用途<select aria-label={`素材用途 ${i + 1}`} disabled={busy || done} value={row.kind} onChange={event => patch(row.assetId, { kind: event.target.value as AssetKind, state: 'ready', message: '' })}>
            {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <div className="batch-assets-row-actions">
            {done
              ? <button type="button" aria-haspopup="dialog" disabled={busy} onClick={() =>
                onInspect(row.assetId, trigger.current instanceof HTMLButtonElement ? trigger.current : null)
              }>查看素材</button>
              : <>
                <label className="batch-assets-file-control batch-assets-replace">替换文件
                  <input type="file" aria-label={`替换素材文件 ${i + 1}`} disabled={busy} accept={FILE_TYPES} onChange={event => replaceFile(row.assetId, event)} />
                </label>
                <button type="button" aria-label="从本批移除" disabled={busy} onClick={() => setRows(current => current.filter(item => item.assetId !== row.assetId))}>移除</button>
              </>}
          </div>
          {message && <p className={validation || row.state === 'error' ? 'batch-assets-error' : undefined}>{message}</p>}
        </article>;
      })}
    </div>
    <footer>
      <div className="batch-assets-summary">
        <strong role="status">{busy ? '正在逐项导入…' : `已导入 ${succeeded} / ${rows.length} 项`}</strong>
        <p role={error ? 'alert' : 'status'} className={error ? 'batch-assets-error' : undefined}>
          {error || (busy ? phase : notice || (!ready ? '素材写入暂不可用，请恢复工程编辑权后继续。' : '关闭后，未导入的文件选择不保存。'))}
        </p>
      </div>
      <div className="batch-assets-footer-actions">
        <button type="button" disabled={busy} onClick={onClose}>{succeeded ? '返回素材库' : '关闭'}</button>
        <button type="button" className={busy ? undefined : 'studio-primary'}
          disabled={!busy && (!ready || !selected.length || selected.every(row => !!batchRowError(row)))}
          onClick={busy ? stop : () => void start()}>
          {busy ? '停止导入' : `导入所选 ${selected.length} 项`}
        </button>
      </div>
    </footer>
  </dialog>;
}
