import { useState, type FormEvent } from "react";
import { WEB_CUSTOM_PAGE_LIMIT, WEB_LAYOUT_SURFACE_LABELS, type CanonicalProject, type WebCustomPage, type WebCustomPageStart, type WebLayoutSurface } from "@world-studio/project-domain";
import { ImageSelect } from "./PlayerSkinImageSettings";
import { WorkspaceDialog } from "./WorkspaceDialog";
import type { WebCustomPageList } from "@world-studio/project-domain";

const starts = [
  ["blank", "空白画布", "自由摆放自己的内容", "＋"],
  ["info", "信息卡片", "角色资料、世界观或一封信", "▤"],
  ["phone", "手机主页", "手机风格的界面和返回按钮", "▣"],
  ["hub", "资料索引", "连接角色、地点或线索页面", "▦"],
] as const;

const pageNameError = (name: string, used: readonly string[]) => {
  if (!name.trim()) return "请填写页面名称。";
  if (used.includes(name.trim())) return "页面名称已被使用，请换一个名称。";
  return "";
};

export function CustomListManageDialog({ list, pages, pageId, onRename, onCopy, onDelete, onClose }: {
  readonly list: WebCustomPageList;
  readonly pages: readonly {id: string; name: string}[];
  readonly pageId?: string | undefined;
  readonly onRename: (name: string) => void;
  readonly onCopy: (pageId: string) => string | undefined;
  readonly onDelete: () => void;
  readonly onClose: () => void;
}) {
  const [name, setName] = useState(list.name);
  const [target, setTarget] = useState(pageId ?? pages[0]?.id ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const dirty = name.trim() !== list.name;
  const canRename = dirty && !!name.trim();
  const saveName = (event: FormEvent) => {
    event.preventDefault();
    if (canRename) onRename(name.trim());
  };
  return <WorkspaceDialog title="管理列表" location={list.name} className="custom-page-dialog" initialFocusLabel="滚动列表名称" onClose={onClose}>
    <div className="custom-page-form">
      <form className="custom-page-form" onSubmit={saveName}>
        <label>列表名称<input aria-label="滚动列表名称" maxLength={60} value={name} required onChange={event => setName(event.target.value)} /></label>
        <button type="submit" disabled={!canRename}>保存列表名称</button>
      </form>
      <fieldset disabled={dirty}>
        <legend>复制列表</legend>
        <label>目标页面<select aria-label="列表复制目标页面" value={target} onChange={event => {setTarget(event.target.value);setError("");}}>
          {pages.map(page => <option key={page.id} value={page.id}>{page.name}{page.id === pageId ? "（当前页面）" : ""}</option>)}
        </select></label>
        <small>副本可独立编辑，变量与详情链接沿用原目标。</small>
        <button type="button" disabled={!target} onClick={() => setError(onCopy(target) ?? "")}>复制整个列表到页面</button>
        {error && <p role="alert">{error}</p>}
      </fieldset>
      <fieldset disabled={dirty}>
        <legend>删除列表</legend>
        <small>移除列表和条目，详情页面会保留。可以撤销。</small>
        <label className="custom-page-check"><input type="checkbox" checked={confirmDelete} onChange={event => setConfirmDelete(event.target.checked)} />确认移除此列表及其条目</label>
        <button type="button" disabled={!confirmDelete} onClick={onDelete}>删除当前列表</button>
      </fieldset>
      <footer><button type="button" onClick={onClose}>{dirty ? "放弃改名" : "完成"}</button></footer>
    </div>
  </WorkspaceDialog>;
}

export function CustomPageCreateDialog({ pages, onClose, onCreate, onCreateList, onInventory, onContacts }: {
  pages: readonly WebCustomPage[];
  onClose: () => void;
  onCreate: (name: string, start: WebCustomPageStart) => void;
  onCreateList: () => void;
  onInventory: () => void;
  onContacts: () => void;
}) {
  const used = pages.map(p => p.name);
  const [name, setName] = useState(() => {
    let suggestion = pages.length ? "我的页面" : "我的信息页";
    for (let i = 2; used.includes(suggestion); i++) suggestion = "我的页面" + i;
    return suggestion;
  });
  const [start, setStart] = useState<WebCustomPageStart>("info");
  const error = pageNameError(name, used);
  const full = pages.length >= WEB_CUSTOM_PAGE_LIMIT;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!error && !full) onCreate(name.trim(), start);
  };
  return <WorkspaceDialog title="新建自定义页面" className="custom-page-dialog custom-page-create-dialog" initialFocusLabel="新自定义页面名称" onClose={onClose}>
    <form className="custom-page-form" onSubmit={submit}>
      <div className="custom-page-create-fields">
        <label>页面名称<input aria-label="新自定义页面名称" maxLength={60} value={name} aria-invalid={!!error} onChange={e => setName(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="custom-page-create-options">
          <fieldset>
            <legend>从页面模板开始</legend>
            <div className="custom-page-starts">
              {starts.map(([id, title, description, icon]) => <button key={id} type="button" aria-label={`页面起点：${title}`} aria-pressed={start === id} onClick={() => setStart(id)}>
                <span aria-hidden="true">{icon}</span><strong>{title}</strong><small>{description}</small>
              </button>)}
            </div>
          </fieldset>
          <div className="custom-page-special-starts">
            <span>带数据的起点</span>
            <div className="custom-page-row">
              <button type="button" disabled={full} onClick={onCreateList}>新建线索列表页面</button>
              <button type="button" disabled={pages.length + 2 > WEB_CUSTOM_PAGE_LIMIT} onClick={onInventory}>新建可编辑背包</button>
              <button type="button" disabled={pages.length + 2 > WEB_CUSTOM_PAGE_LIMIT} onClick={onContacts}>新建可编辑联系人</button>
            </div>
          </div>
        </div>
      </div>
      <footer><button type="button" onClick={onClose}>取消</button><button type="submit" data-custom-page-primary disabled={!!error || full}>创建并编辑页面</button></footer>
    </form>
  </WorkspaceDialog>;
}

type PageStyle = Pick<WebCustomPage, "name" | "background" | "backgroundAssetId"> & Required<Pick<WebCustomPage, "headerMode">>;
type EntrySurface = "title" | "reading" | "menu";
type PageEntry = { surface: EntrySurface; component: { id: string; name?: string; text: string } };

export function CustomPageSettingsDialog({ page, pages, project, entries, incomingNames, blocked, initialFocusLabel = "自定义页面名称", onClose, onSave, onCopy, onDelete, onAddEntry, onEditEntry }: {
  page: WebCustomPage;
  pages: readonly WebCustomPage[];
  project: CanonicalProject;
  entries: readonly PageEntry[];
  incomingNames: readonly string[];
  blocked: boolean;
  initialFocusLabel?: string;
  onClose: () => void;
  onSave: (change: PageStyle) => void;
  onCopy: () => void;
  onDelete: () => void;
  onAddEntry: (surface: EntrySurface) => string | undefined;
  onEditEntry: (surface: WebLayoutSurface, id: string) => void;
}) {
  const [style, setStyle] = useState<PageStyle>(() => ({ name: page.name, background: page.background, backgroundAssetId: page.backgroundAssetId, headerMode: page.headerMode ?? "full" }));
  const [surface, setSurface] = useState<EntrySurface>("reading");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [entryError, setEntryError] = useState("");
  const error = pageNameError(style.name, pages.filter(p => p.id !== page.id).map(p => p.name));
  const dirty = style.name !== page.name || style.background !== page.background || style.backgroundAssetId !== page.backgroundAssetId || style.headerMode !== (page.headerMode ?? "full");
  const entry = entries.find(e => e.surface === surface);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (dirty && !error) onSave({ ...style, name: style.name.trim() });
  };
  return <WorkspaceDialog title="页面设置" location={page.name} className="custom-page-dialog" initialFocusLabel={initialFocusLabel} onClose={onClose}>
    <form className="custom-page-form" onSubmit={submit}>
      <fieldset>
        <legend>名称与背景</legend>
        <div className="custom-page-fields">
          <label>页面名称<input aria-label="自定义页面名称" value={style.name} aria-invalid={!!error} maxLength={60} onChange={e => setStyle({ ...style, name: e.target.value })} /></label>
          <label>页面底色<input aria-label="自定义页面底色" type="color" value={style.background} onChange={e => setStyle({ ...style, background: e.target.value })} /></label>
        </div>
        {error && <p role="alert">{error}</p>}
        <ImageSelect project={project} label="自定义页面背景图片" value={style.backgroundAssetId} onChange={backgroundAssetId => setStyle({ ...style, backgroundAssetId })} />
      </fieldset>
      <fieldset>
        <legend>导航栏</legend>
        <label>页面导航方式<select aria-describedby="custom-page-header-hint" aria-label="页面导航方式" value={style.headerMode}
          onChange={event => setStyle({ ...style, headerMode: event.target.value === "keypad" ? "keypad" : event.target.value === "phone" ? "phone" : event.target.value === "compact" ? "compact" : "full" })}>
          <option value="full">完整标题栏</option><option value="compact">简洁导航</option><option value="phone">手机窗口</option><option value="keypad">按键手机</option>
        </select></label>
        <small id="custom-page-header-hint">简洁导航把标题交给画布。手机窗口使用窄屏布局，横屏时靠右显示，关闭后回到原场景。</small>
      </fieldset>
      <fieldset disabled={dirty || deleteConfirm}>
        <legend>游戏入口</legend>
        <div className="custom-page-row custom-page-entry-fields">
          <label>入口位置<select aria-label="自定义页面入口位置" value={surface} onChange={e => { setSurface(e.target.value as EntrySurface); setEntryError(""); }}>
            <option value="reading">阅读与选择</option><option value="title">标题画面</option><option value="menu">阅读菜单</option>
          </select></label>
          <button type="button" disabled={!entry && blocked} onClick={() => entry ? onEditEntry(entry.surface, entry.component.id) : setEntryError(onAddEntry(surface) ?? "")}>{entry ? "定位已有入口" : "放置当前页面入口"}</button>
        </div>
        {entryError && <p role="alert">{entryError}</p>}
        {entries.map(row => <button key={`${row.surface}:${row.component.id}`} type="button" onClick={() => onEditEntry(row.surface, row.component.id)}>编辑{WEB_LAYOUT_SURFACE_LABELS[row.surface]}入口：{row.component.name || row.component.text}</button>)}
      </fieldset>
      <fieldset disabled={dirty}>
        <legend>页面操作</legend>
        {deleteConfirm ? <>
          <p>删除「{page.name}」及其组件和列表？可通过外观撤销恢复。</p>
          <div className="custom-page-row">
            <button type="button" onClick={() => setDeleteConfirm(false)}>保留页面</button>
            <button type="button" disabled={!!incomingNames.length} onClick={onDelete}>确认删除页面</button>
          </div>
        </> : <div className="custom-page-row">
          <button type="button" disabled={blocked || pages.length >= WEB_CUSTOM_PAGE_LIMIT} onClick={onCopy}>复制当前页面</button>
          <button type="button" disabled={!!incomingNames.length} onClick={() => setDeleteConfirm(true)}>删除当前页面</button>
        </div>}
        {!!incomingNames.length && <small>这些按钮仍打开此页，请先调整它们的入口。{incomingNames.join("、")}</small>}
      </fieldset>
      <footer>
        <button type="button" onClick={onClose}>{dirty ? "放弃本次修改" : "完成"}</button>
        <button type="submit" data-custom-page-primary disabled={!dirty || !!error || deleteConfirm}>保存页面设置</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}
