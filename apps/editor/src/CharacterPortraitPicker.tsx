import { useEffect, useMemo, useState } from "react";
import { characterPortraitAsset, readCharacterPortraitGroups, writeCharacterPortraitGroups, type CanonicalProject, type CharacterPortraitGroup, type JsonObject } from "@world-studio/project-domain";
import { parseAssetIndex, type AssetIndex, type AssetIndexEntry } from "@world-studio/project-persistence";
import { AssetLibraryCard, type AssetLibraryReader } from "./asset-library-card";
import { StudioIcon } from "./studio-icon";
import "./styles/character-portraits.css";

function PortraitCard({ asset, sourceEntry, name, selected, reader, onSelect }: { asset: JsonObject; sourceEntry?: AssetIndexEntry | undefined; name: string; selected: boolean; reader: AssetLibraryReader | null; onSelect: () => void }) {
  const entry = useMemo(() => {
    if (sourceEntry) return sourceEntry;
    const { assetIndexMetadata, ...raw } = asset;
    try { return parseAssetIndex(JSON.stringify({ schemaVersion: 1, indexRevision: 0, assets: [{ ...raw, ...(assetIndexMetadata ? { preservedFields: assetIndexMetadata } : {}) }] })).assets[0]; }
    catch { return undefined; }
  }, [asset, sourceEntry]);
  return entry ? <AssetLibraryCard entry={{ ...entry, displayName: name }} reader={reader} selected={selected} actionLabel={`选择表情：${name}`} onOpen={onSelect} /> :
    <button type="button" className="portrait-text-card" aria-label={`选择表情：${name}`} aria-pressed={selected} onClick={onSelect}><StudioIcon name="characters" /><strong>{name}</strong><small>在右侧预览中查看</small></button>;
}

export function CharacterPortraitPicker({ project, reader, assetIndex, currentAssetId, value, onChange, onProjectChange, createId }: {
  project: CanonicalProject; reader: AssetLibraryReader | null; assetIndex?: AssetIndex | undefined; currentAssetId: string; value: string;
  onChange: (assetId: string) => void; onProjectChange: (project: CanonicalProject) => void; createId: (prefix: string) => string;
}) {
  let groups: readonly CharacterPortraitGroup[] = [], error = "";
  try { groups = readCharacterPortraitGroups(project); } catch (failure) { error = (failure as Error).message; }
  const [filter, setFilter] = useState(() => groups.find(group => group.portraits.some(p => p.assetId === currentAssetId))?.id ?? "all");
  const [query, setQuery] = useState(""), [page, setPage] = useState(0), [notice, setNotice] = useState("");
  const [newName, setNewName] = useState("");
  const [history, setHistory] = useState<{ past: (readonly CharacterPortraitGroup[])[]; future: (readonly CharacterPortraitGroup[])[]; expected: string }>({ past: [], future: [], expected: "" });
  const groupKey = JSON.stringify(groups), historyValid = history.expected === groupKey;
  const active = groups.find(group => group.id === filter), activeFilter = active || filter === "unassigned" ? filter : "all";
  const assets = project.assets.assets.filter(asset => asset.kind === "character"), effectiveId = value || currentAssetId;
  const groupedIds = new Set(groups.flatMap(group => group.portraits.map(p => p.assetId)));
  const candidates = active ? active.portraits.flatMap(p => { const asset = characterPortraitAsset(project, p.assetId); return asset ? [{ asset, id: p.assetId, name: p.name }] : []; }) :
    assets.filter(asset => activeFilter !== "unassigned" || !groupedIds.has(String(asset.assetId ?? asset.id))).map(asset => ({ asset, id: String(asset.assetId ?? asset.id), name: String(asset.displayName ?? asset.assetId ?? asset.id) }));
  const rows = candidates.filter(row => `${row.name} ${String(row.asset.displayName ?? "")} ${row.id}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / 12)), shownPage = Math.min(page, pages - 1), selectedIndex = rows.findIndex(row => row.id === effectiveId);
  useEffect(() => { setPage(0); }, [filter, query]);
  const commit = (values: readonly CharacterPortraitGroup[], message: string) => {
    try {
      const updated = writeCharacterPortraitGroups(project, values);
      setHistory(previous => ({ past: [...(previous.expected === groupKey ? previous.past : []), structuredClone(groups)].slice(-20), future: [], expected: JSON.stringify(values) }));
      onProjectChange(updated); setNotice(message); return true;
    }
    catch (failure) { setNotice((failure as Error).message); return false; }
  };
  const replace = (group: CharacterPortraitGroup) => commit(groups.map(row => row.id === group.id ? group : row), "人物表情分组已更新，剧情与素材保持。保存工程后可继续使用。");
  const travel = (redo: boolean) => {
    if (!historyValid) return;
    const target = redo ? history.future[0] : history.past.at(-1);
    if (!target) return;
    try {
      onProjectChange(writeCharacterPortraitGroups(project, target));
      setHistory({ past: redo ? [...history.past, structuredClone(groups)] : history.past.slice(0, -1), future: redo ? history.future.slice(1) : [structuredClone(groups), ...history.future], expected: JSON.stringify(target) });
      setNotice(redo ? "已重做分组整理。" : "已撤销分组整理；立绘选择、动效草稿与剧情保持。");
    } catch (failure) { setNotice((failure as Error).message); }
  };
  return <section className="character-portrait-picker" aria-label="人物表情库">
    <div className="portrait-filter-bar"><label>人物与服装分组<select aria-label="人物表情分组" value={activeFilter} onChange={event => { setFilter(event.target.value); setNotice(""); }}>
      <option value="all">全部立绘 · {assets.length}</option><option value="unassigned">未分组立绘</option>
      {groups.map(group => <option key={group.id} value={group.id}>{group.name} · {group.portraits.length}</option>)}
    </select></label>
    <label className="portrait-search">搜索表情<input aria-label="搜索人物表情" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="表情名、素材名…" /></label></div>
    {active?.characterId && <small>所属角色：{String(project.characters.characters.find(row => row.id === active.characterId)?.displayName ?? "角色已移除，可重新指定")}</small>}
    <div className="portrait-card-grid">{rows.slice(shownPage * 12, (shownPage + 1) * 12).map(row => <PortraitCard key={row.id} asset={row.asset} sourceEntry={assetIndex?.assets.find(entry => entry.assetId === row.id && entry.kind === "character")} name={row.name} selected={effectiveId === row.id} reader={reader} onSelect={() => onChange(row.id)} />)}</div>
    {!rows.length && <p>{query ? "没有匹配的表情，试试其他名称。" : active ? "分组还没有可用立绘，可在下方加入已导入图片。" : "没有可用立绘，请先在素材页导入并将用途设为立绘。"}</p>}
    <div className="portrait-browse-actions"><button type="button" disabled={selectedIndex <= 0} onClick={() => onChange(rows[selectedIndex - 1]!.id)}>上个表情</button><span>{rows.length} 张立绘</span><button type="button" disabled={!rows.length || selectedIndex >= rows.length - 1} onClick={() => onChange(rows[selectedIndex + 1]!.id)}>下个表情</button></div>
    {pages > 1 && <div className="portrait-browse-actions"><button type="button" disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)}>上一页立绘</button><span>{shownPage + 1} / {pages}</span><button type="button" disabled={shownPage >= pages - 1} onClick={() => setPage(shownPage + 1)}>下一页立绘</button></div>}
    {error && <p role="alert">{error}</p>}
    <details className="portrait-name-picker"><summary>按名称选择或保持原立绘</summary><label>立绘／表情图片<select aria-label="人物表情立绘" value={value} onChange={event => onChange(event.target.value)}>
      <option value="">保持这句原有立绘</option>
      {value && !rows.some(row => row.id === value) && <option value={value}>{String(characterPortraitAsset(project, value)?.displayName ?? "图片缺失，请重新选择")} · 当前选择</option>}
      {rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label></details>
    <details className="portrait-group-management"><summary>管理人物与表情分组</summary><div>
      <p>按人物或服装整理图片，组内可命名表情。同一图片可以加入不同分组；分组只用于选图，不改变已写好的剧情。</p>
      <div className="portrait-browse-actions"><button type="button" disabled={!historyValid || !history.past.length} onClick={() => travel(false)}>撤销分组整理</button><button type="button" disabled={!historyValid || !history.future.length} onClick={() => travel(true)}>重做分组整理</button></div>
      <label>新分组名称<input aria-label="新人物分组名称" value={newName} maxLength={48} onChange={event => setNewName(event.target.value)} placeholder="例如：小夏 · 校服" /></label>
      <button type="button" disabled={!!error || !newName.trim() || groups.length >= 32} onClick={() => {
        const proposed = createId("portrait_group"); let id = proposed, suffix = 2;
        while (groups.some(group => group.id === id)) id = `${proposed.slice(0, 96)}_${suffix++}`;
        if (commit([...groups, { id, name: newName.trim(), portraits: [] }], "分组已创建。选择立绘后，可加入这个分组。")) { setFilter(id); setNewName(""); }
      }}>创建人物分组</button>
      {active && <PortraitGroupEditor key={active.id} group={active} project={project} currentAssetId={effectiveId} onChange={replace} onRemove={() => {
        if (commit(groups.filter(row => row.id !== active.id), "已解散分组，素材和已有剧情保持。")) setFilter("all");
      }} />}
    </div></details>
    {notice && <p role="status">{notice}</p>}
  </section>;
}

function PortraitGroupEditor({ group, project, currentAssetId, onChange, onRemove }: {
  group: CharacterPortraitGroup; project: CanonicalProject; currentAssetId: string; onChange: (group: CharacterPortraitGroup) => boolean; onRemove: () => void;
}) {
  const [name, setName] = useState(group.name), [characterId, setCharacterId] = useState(group.characterId ?? "");
  useEffect(() => { setName(group.name); setCharacterId(group.characterId ?? ""); }, [group.name, group.characterId]);
  const [addingId, setAddingId] = useState(currentAssetId);
  const current = characterPortraitAsset(project, addingId);
  return <section className="portrait-group-editor" aria-label="当前人物分组设置">
    <label>分组名称<input aria-label="人物分组名称" value={name} maxLength={48} onChange={event => setName(event.target.value)} /></label>
    <label>所属角色<select aria-label="人物分组所属角色" value={characterId} onChange={event => setCharacterId(event.target.value)}><option value="">不指定角色</option>
      {characterId && !project.characters.characters.some(row => row.id === characterId) && <option value={characterId}>角色已移除</option>}
      {project.characters.characters.map(row => <option key={String(row.id)} value={String(row.id)}>{String(row.displayName ?? row.id)}</option>)}
    </select></label>
    <button type="button" disabled={!name.trim()} onClick={() => { const { characterId: _old, ...base } = group; onChange({ ...base, name: name.trim(), ...(characterId ? { characterId } : {}) }); }}>保存分组信息</button>
    <label>要加入的立绘<select aria-label="要加入分组的立绘" value={addingId} onChange={event => setAddingId(event.target.value)}><option value="">选择已导入立绘</option>{project.assets.assets.filter(asset => asset.kind === "character").map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>{String(asset.displayName ?? asset.assetId ?? asset.id)}</option>)}</select></label>
    <button type="button" disabled={!current || group.portraits.length >= 96 || group.portraits.some(row => row.assetId === addingId)} onClick={() => onChange({ ...group, portraits: [...group.portraits, { assetId: addingId, name: String(current?.displayName ?? addingId).trim().slice(0, 48) }] })}>加入所选立绘</button>
    <small>加入分组只整理图片，不会切换当前剧情立绘。</small>
    {group.portraits.map((portrait, index) => <PortraitMember key={portrait.assetId} portrait={portrait} missing={!characterPortraitAsset(project, portrait.assetId)} first={index === 0} last={index === group.portraits.length - 1}
      onRename={name => onChange({ ...group, portraits: group.portraits.map(row => row.assetId === portrait.assetId ? { ...row, name } : row) })}
      onRemove={() => onChange({ ...group, portraits: group.portraits.filter(row => row.assetId !== portrait.assetId) })}
      onMove={delta => { const portraits = [...group.portraits]; [portraits[index], portraits[index + delta]] = [portraits[index + delta]!, portraits[index]!]; onChange({ ...group, portraits }); }} />)}
    <button type="button" onClick={onRemove}>解散分组，保留素材与剧情</button>
  </section>;
}

function PortraitMember({ portrait, missing, first, last, onRename, onRemove, onMove }: {
  portrait: CharacterPortraitGroup["portraits"][number]; missing: boolean; first: boolean; last: boolean;
  onRename: (name: string) => boolean; onRemove: () => void; onMove: (delta: number) => void;
}) {
  const [name, setName] = useState(portrait.name);
  useEffect(() => { setName(portrait.name); }, [portrait.name]);
  return <div className="portrait-member"><label>{missing ? "图片缺失 · " : ""}表情名称<input aria-label={`表情名称：${portrait.name}`} value={name} maxLength={48} onChange={event => setName(event.target.value)} /></label>
    <div><button type="button" aria-label={`保存表情名称：${portrait.name}`} disabled={!name.trim() || name.trim() === portrait.name} onClick={() => onRename(name.trim())}>保存表情名称</button>
      <button type="button" aria-label={`上移表情：${portrait.name}`} disabled={first} onClick={() => onMove(-1)}>上移</button><button type="button" aria-label={`下移表情：${portrait.name}`} disabled={last} onClick={() => onMove(1)}>下移</button>
      <button type="button" aria-label={`移出分组：${portrait.name}`} onClick={onRemove}>移出分组</button></div>
  </div>;
}
