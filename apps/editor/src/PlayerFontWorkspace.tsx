import { useRef, useState, type FormEvent } from "react";
import { WEB_PLAYER_FONT_ROLE_LABELS, webPlayerFontAssets, type CanonicalProject, type WebPlayerFontSelection, type WebPlayerSkin } from "@world-studio/project-domain";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/player-font-workspace.css";

export type PlayerFontRole = keyof WebPlayerSkin["fonts"];
export type ImportPlayerFont = (file: File) => Promise<string>;
const fontRoles = Object.keys(WEB_PLAYER_FONT_ROLE_LABELS) as PlayerFontRole[];
const fontFileTypes = /\.(woff2?|ttf|otf)$/iu;
const maxFontBytes = 32 * 1024 * 1024;

function FontImportDialog({ onImport, onClose, onImported }: {
  onImport: ImportPlayerFont;
  onClose: () => void;
  onImported: (name: string) => void;
}) {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileError = file && (!fontFileTypes.test(file.name) ? "请选择 WOFF、WOFF2、TTF 或 OTF 文件。" : !file.size ? "这个字体文件为空。" : file.size > maxFontBytes ? "单个字体文件最多 32 MiB。" : "");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || fileError || busy) return;
    setBusy(true);
    setError("");
    try {
      await onImport(file);
      onImported(file.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "字体导入失败，请重试。");
      setBusy(false);
    }
  };

  return <WorkspaceDialog title="导入字体" className="player-font-import-dialog" initialFocusLabel="字体文件"
    onClose={onClose} blocked={busy} blockedReason="字体正在导入，请等待完成">
    <form className="player-font-import-form" onSubmit={submit} aria-busy={busy}>
      <label>字体文件<input type="file" aria-label="字体文件" accept=".woff,.woff2,.ttf,.otf" disabled={busy}
        onChange={event => { setFile(event.target.files?.[0]); setError(""); }} /></label>
      <small>支持 WOFF、WOFF2、TTF 和 OTF。单个文件最多 32 MiB。</small>
      {(fileError || error) && <p role="alert">{fileError || error}</p>}
      {busy && <p role="status">正在检查并导入字体…</p>}
      <footer>
        <button type="button" disabled={busy} onClick={onClose}>取消</button>
        <button type="submit" className="studio-primary" disabled={!file || !!fileError || busy}>导入到项目</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export function PlayerFontWorkspace({ project, value, onChange, onImportFont, onOpenAssets }: {
  project: CanonicalProject;
  value: WebPlayerSkin["fonts"];
  onChange: (role: PlayerFontRole, selection: WebPlayerFontSelection) => void;
  onImportFont?: ImportPlayerFont | undefined;
  onOpenAssets?: (() => void) | undefined;
}) {
  const [importAction, setImportAction] = useState<ImportPlayerFont>();
  const [importNotice, setImportNotice] = useState("");
  const importEntry = useRef<HTMLButtonElement>(null);
  const fonts = webPlayerFontAssets(project).map(asset => {
    const id = String(asset.assetId ?? asset.id);
    return { value: `asset:${id}`, label: String(asset.displayName ?? id) };
  });
  const closeImport = () => {
    setImportAction(undefined);
    requestAnimationFrame(() => importEntry.current?.focus({ preventScroll: true }));
  };

  return <section className="player-font-workspace" aria-label="作品字体">
    <header>
      <h4>作品字体</h4>
      <div className="player-font-actions">
        {onOpenAssets && <button type="button" aria-haspopup="dialog" onClick={onOpenAssets}>素材管理</button>}
        {(onImportFont || importAction) && <button type="button" ref={importEntry} className="studio-primary" aria-haspopup="dialog" disabled={!onImportFont} onClick={() => setImportAction(() => onImportFont)}>
          <StudioIcon name="import" />导入字体
        </button>}
      </div>
    </header>
    <p>标题、姓名和按钮可跟随正文，也可独立选择。</p>
    <div className="player-font-roles">{fontRoles.map(role => {
      const label = WEB_PLAYER_FONT_ROLE_LABELS[role], selected = value[role];
      const missing = selected.startsWith("asset:") && !fonts.some(font => font.value === selected);
      return <label key={role}>{label}<select aria-label={label} value={selected}
        onChange={event => onChange(role, event.target.value as WebPlayerFontSelection)}>
        <option value="inherit">{role === "body" ? "自动选择" : "跟随正文字体"}</option>
        <option value="sans">系统黑体</option><option value="serif">系统宋体</option>
        {missing && <option value={selected}>字体缺失</option>}
        {fonts.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
      </select></label>;
    })}</div>
    <p className="player-font-notice" role="status">{importNotice}</p>
    {importAction && <FontImportDialog onImport={importAction} onClose={closeImport}
      onImported={name => { setImportNotice(`已导入「${name}」，可在上方选择。`); closeImport(); }} />}
  </section>;
}
