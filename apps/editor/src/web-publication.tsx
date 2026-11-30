import { useEffect, useRef, useState, type Ref } from "react";
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import { WorkspaceDialog } from "./WorkspaceDialog";

export interface WebPublication { readonly name: string; readonly version: string; readonly iconAssetId: string; }
export function readWebPublication(project: CanonicalProject): WebPublication {
  const value = project.manifest.preservedFields?.webPublication as JsonObject | undefined;
  return { name: typeof value?.name === "string" ? value.name : project.manifest.title, version: typeof value?.version === "string" ? value.version : "1.0.0", iconAssetId: typeof value?.iconAssetId === "string" ? value.iconAssetId : "" };
}
export function applyWebPublication(project: CanonicalProject, value: WebPublication): CanonicalProject {
  const name = value.name.trim(), version = value.version.trim();
  if (!name || name.length > 100) throw new Error("发布名称需要 1–100 个字符。");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(version)) throw new Error("版本需要 1–64 个字母、数字、点、短横线或下划线，例如 1.0.0。");
  if (value.iconAssetId && !project.assets.assets.some(asset => String(asset.assetId ?? asset.id) === value.iconAssetId && (asset.source as JsonObject | undefined)?.mimeType === "image/png")) throw new Error("图标素材不存在或不是 PNG，请重新选择或恢复默认图标。");
  return { ...project, manifest: { ...project.manifest, preservedFields: { ...project.manifest.preservedFields, webPublication: { schemaVersion: 1, name, version, iconAssetId: value.iconAssetId } } } };
}
function publicationIconDimensions(bytes: Uint8Array) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value)) throw new Error("发布图标不是有效 PNG，请重新导入。");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
const isIconSize = (width: number, height: number) => width === height && width >= 192 && width <= 2048;
export function publicationIconSize(bytes: Uint8Array): number {
  const { width, height } = publicationIconDimensions(bytes);
  if (!isIconSize(width, height)) throw new Error("发布图标需为 192–2048 像素的正方形 PNG，建议 512×512；请更换素材或恢复默认图标。");
  return width;
}
type PublicationIconReader = { read(digest: BlobDigest): Promise<Uint8Array | null> } | null;
const iconId = (asset: JsonObject) => String(asset.assetId ?? asset.id);
const pngIcons = (project: CanonicalProject) => project.assets.assets.filter(asset => (asset.source as JsonObject | undefined)?.mimeType === "image/png");
const iconName = (asset: JsonObject) => String(asset.displayName ?? iconId(asset));
const iconDigest = (asset: JsonObject | undefined) => {
  const digest = (asset?.source as JsonObject | undefined)?.digest;
  return typeof digest === "string" && digest ? digest as BlobDigest : null;
};

function usePublicationIcon(reader: PublicationIconReader, asset: JsonObject | undefined) {
  const digest = iconDigest(asset);
  const [preview, setPreview] = useState<{ digest: BlobDigest; url: string; width: number; height: number } | { digest: BlobDigest; error: string } | null>(null);
  useEffect(() => {
    setPreview(null);
    if (!reader || !digest) return;
    let active = true;
    let url: string | null = null;
    void reader.read(digest).then(bytes => {
      if (!active) return;
      if (!bytes) {
        setPreview({ digest, error: "图标文件无法读取，请重新导入素材。" });
        return;
      }
      const dimensions = publicationIconDimensions(bytes);
      url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
      setPreview({ digest, url, ...dimensions });
    }).catch(() => {
      if (active) setPreview({ digest, error: "无法读取有效的 PNG，请重新导入素材。" });
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [reader, digest]);
  return preview?.digest === digest ? preview : null;
}

function PublicationIcon({ url, custom }: { readonly url?: string | null | undefined; readonly custom: boolean }) {
  return <span className="publication-icon-preview">{url ? <img src={url} alt="发布图标预览" /> : <span aria-hidden="true">{custom ? "—" : "W"}</span>}</span>;
}

export function WebPublicationSummary({ project, reader, disabled, onEdit, editButton }: {
  readonly project: CanonicalProject; readonly reader: PublicationIconReader; readonly disabled: boolean;
  readonly onEdit: () => void; readonly editButton: Ref<HTMLButtonElement>;
}) {
  const saved = readWebPublication(project);
  const icon = pngIcons(project).find(asset => iconId(asset) === saved.iconAssetId);
  const preview = usePublicationIcon(reader, icon);
  return <div className="publication-identity">
    <PublicationIcon url={preview && "url" in preview ? preview.url : null} custom={Boolean(saved.iconAssetId)} />
    <div aria-live="polite"><strong>{saved.name}</strong><small>发布版本 {saved.version} · {icon ? iconName(icon) : saved.iconAssetId ? "图标素材已缺失" : "默认 WorLd 图标"}</small></div>
    <button ref={editButton} type="button" disabled={disabled} aria-haspopup="dialog" onClick={onEdit}>编辑发布信息</button>
  </div>;
}

export function WebPublicationSettings({ project, onChange, onDirtyChange, reader, onClose, focusIcon }: {
  readonly project: CanonicalProject; readonly onChange: (project: CanonicalProject) => void;
  readonly onDirtyChange: (dirty: boolean) => void; readonly reader: PublicationIconReader;
  readonly onClose: () => void; readonly focusIcon: boolean;
}) {
  const saved = readWebPublication(project);
  const [draft, setDraft] = useState(saved);
  const [message, setMessage] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const icons = pngIcons(project);
  const selectedIcon = icons.find(asset => iconId(asset) === draft.iconAssetId);
  const preview = usePublicationIcon(reader, selectedIcon);
  const validPreview = preview && "url" in preview ? preview : null;
  const iconNameLabel = selectedIcon ? iconName(selectedIcon) : draft.iconAssetId ? "图标素材已缺失" : "默认 WorLd 图标";
  const iconHint = validPreview
    ? `${validPreview.width} × ${validPreview.height} 像素${isIconSize(validPreview.width, validPreview.height) ? "" : " · 尺寸不符，请更换"}`
    : (preview && "error" in preview ? preview.error : "192–2048 像素的正方形 PNG，建议 512×512。");
  useEffect(() => { setDraft({ name: saved.name, version: saved.version, iconAssetId: saved.iconAssetId }); }, [saved.name, saved.version, saved.iconAssetId]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  const updateDraft = (patch: Partial<WebPublication>) => { setDraft({ ...draft, ...patch }); setMessage(""); };
  const apply = () => {
    try { onChange(applyWebPublication(project, draft)); onClose(); }
    catch (error) { setMessage((error as Error).message); }
  };
  return <>
  <WorkspaceDialog title="编辑发布信息" className="publication-dialog publication-dialog--metadata" onClose={onClose}
    initialFocusLabel={focusIcon ? "选择发布图标" : "发布名称"} blocked={dirty} blockedReason="请应用或放弃修改">
    <form className="publication-metadata" onSubmit={event => { event.preventDefault(); if (dirty) apply(); }}>
      <div className="publication-metadata-fields">
        <label>发布名称<input aria-label="发布名称" value={draft.name} maxLength={100} onChange={event => updateDraft({ name: event.target.value })} /></label>
        <label>发布版本<input aria-label="发布版本" value={draft.version} maxLength={64} onChange={event => updateDraft({ version: event.target.value })} /></label>
        <section className="publication-icon-control" aria-label="发布图标">
          <PublicationIcon url={validPreview?.url} custom={Boolean(draft.iconAssetId)} />
          <div><strong>{iconNameLabel}</strong><small>发布图标 · {iconHint}</small></div>
          <button type="button" aria-label="选择发布图标" aria-haspopup="dialog" onClick={() => setPickerOpen(true)}>选择发布图标</button>
        </section>
        <small>发布名称用于游戏标题和安装信息。</small>
      </div>
      <footer className="publication-dialog-actions">
        <div className="publication-metadata-feedback" tabIndex={message ? 0 : undefined}>{message && <p role="alert" className="publication-error">{message}</p>}</div>
        <button type="button" onClick={onClose}>{dirty ? "放弃修改" : "取消"}</button>
        <button className="studio-primary" type="submit" disabled={!dirty}>应用发布设置</button>
      </footer>
    </form>
  </WorkspaceDialog>
  {pickerOpen && <PublicationIconPicker icons={icons} reader={reader} value={draft.iconAssetId}
    onChoose={iconAssetId => { updateDraft({ iconAssetId }); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />}
  </>;
}

const ICON_PAGE_SIZE = 12;

function PublicationIconPicker({ icons, reader, value, onChoose, onClose }: {
  icons: readonly JsonObject[];
  reader: PublicationIconReader;
  value: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [candidate, setCandidate] = useState(value);
  const [page, setPage] = useState(() => Math.max(0, Math.floor(icons.findIndex(asset => iconId(asset) === value) / ICON_PAGE_SIZE)));
  const list = useRef<HTMLDivElement>(null);
  const current = icons.find(asset => iconId(asset) === candidate);
  const preview = usePublicationIcon(reader, current);
  const picture = preview && "url" in preview ? preview : null;
  const allowed = !candidate || Boolean(picture && isIconSize(picture.width, picture.height));
  const status = !candidate ? "使用默认图标"
    : picture ? `${picture.width} × ${picture.height} 像素 · ${allowed ? "可作为图标" : "尺寸不符"}`
    : preview && "error" in preview ? preview.error
    : current && reader && iconDigest(current) ? "正在读取 PNG…" : "图标素材无法读取";
  const normalized = query.normalize("NFKC").trim().toLowerCase();
  const matches = normalized ? icons.filter(asset => `${iconName(asset)} ${iconId(asset)}`.normalize("NFKC").toLowerCase().includes(normalized)) : icons;
  const pages = Math.max(1, Math.ceil(matches.length / ICON_PAGE_SIZE));
  const shownPage = Math.min(page, pages - 1);
  const move = (next: number, focus = false) => {
    setPage(next);
    if (list.current) {
      list.current.scrollTop = 0;
      if (focus) list.current.focus({ preventScroll: true });
    }
  };
  return <WorkspaceDialog title="选择发布图标" className="publication-dialog publication-icon-picker" closeLabel="返回"
    initialFocusLabel="搜索 PNG 素材" onClose={onClose}>
    <div className="publication-icon-toolbar">
      <input type="search" aria-label="搜索 PNG 素材" placeholder="搜索 PNG 名称或 ID" value={query} autoComplete="off"
        onChange={event => { setQuery(event.target.value); move(0); }} />
      <button type="button" aria-pressed={!candidate} onClick={() => setCandidate("")}>使用默认图标</button>
    </div>
    <div className="publication-icon-browser">
      <div className="publication-icon-results" role="region" aria-label="PNG 素材" ref={list} tabIndex={0}>
        {matches.length === 0 && <p>{icons.length ? "没有匹配的 PNG 素材。" : "可在素材库导入 PNG，或使用默认图标。"}</p>}
        {matches.slice(shownPage * ICON_PAGE_SIZE, (shownPage + 1) * ICON_PAGE_SIZE).map(asset => {
          const id = iconId(asset), name = iconName(asset);
          return <button type="button" aria-pressed={candidate === id} key={id} onClick={() => setCandidate(id)}>
            <strong title={name}>{name}</strong><small title={id}>{id}</small>
          </button>;
        })}
      </div>
      <aside className="publication-icon-candidate" aria-label="候选预览">
        <div><PublicationIcon url={picture?.url} custom={Boolean(candidate)} />
          <div><strong>{current ? iconName(current) : candidate ? "素材已缺失" : "默认 WorLd 图标"}</strong><small role="status" data-valid={allowed}>{status}</small></div>
        </div>
        <small>192–2048 像素的正方形 PNG</small>
      </aside>
    </div>
    <footer className="publication-icon-footer">
      <span aria-live="polite">{matches.length === icons.length ? `${icons.length} 项 PNG` : `${matches.length} / ${icons.length} 项`}</span>
      {pages > 1 && <nav aria-label="PNG 素材分页">
        <button type="button" disabled={shownPage === 0} onClick={() => move(shownPage - 1, true)}>上一页</button>
        <small>{shownPage + 1} / {pages}</small>
        <button type="button" disabled={shownPage === pages - 1} onClick={() => move(shownPage + 1, true)}>下一页</button>
      </nav>}
      <button className="studio-primary" type="button" disabled={!allowed} onClick={() => onChoose(candidate)}>确认图标</button>
    </footer>
  </WorkspaceDialog>;
}
