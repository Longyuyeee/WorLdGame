import { useState, type ReactNode } from "react";
import { isWebButtonTakeProfile, WEB_BUTTON_TAKE_PROFILE_LIMIT, webSaveButtonScopeKey, type WebButtonTakeProfile, type WebButtonTakeRow, type WebSaveButtonScope } from "@world-studio/project-domain";
import { buttonTargetTakeKey, type ButtonTargetTake } from "./button-look-batch";
import {
  appendButtonTakeProfiles, buttonTakeProfileScope, captureButtonTakeRow, readLegacyButtonTakeProfiles,
} from "./button-look-take-profiles";

export function ButtonTakeProfiles({ projectId, rows, onChange, source, sourceScope, selection, targetLabel, hasFields, availableSources, onLoad, renderReview, onReviewClear }: {
  projectId: string;
  rows: readonly WebButtonTakeProfile[];
  onChange: (rows: readonly WebButtonTakeProfile[]) => void;
  source: string;
  sourceScope: WebSaveButtonScope;
  selection: readonly ButtonTargetTake[];
  targetLabel: (row: ButtonTargetTake) => string;
  hasFields: boolean;
  availableSources: ReadonlySet<string>;
  onLoad: (profile: WebButtonTakeProfile, assignments: ReadonlyMap<string, WebButtonTakeRow>) => void;
  renderReview: (profile: WebButtonTakeProfile, assignments: ReadonlyMap<string, WebButtonTakeRow>) => ReactNode;
  onReviewClear: () => void;
}) {
  const [legacy] = useState(() => readLegacyButtonTakeProfiles(projectId));
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string>();
  const [mapping, setMapping] = useState<Readonly<Record<string, string>>>({});
  const [fill, setFill] = useState("");
  const [message, setMessage] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const profile = picked === undefined ? rows.find(row => row.source === source) : rows.find(row => row.id === picked);
  const keys = selection.map(buttonTargetTakeKey);
  const profileRows = new Map(profile?.rows.map(row => [row.key, row]));
  const fillRow = profileRows.get(fill);
  const fillCount = fillRow ? keys.filter(key => !Object.hasOwn(mapping,key) && !profileRows.has(key)).length : 0;
  const assignments = new Map(keys.flatMap(key => {
    const take = Object.hasOwn(mapping,key) ? profileRows.get(mapping[key]!) : profileRows.get(key) ?? fillRow;
    return take ? [[key, take] as const] : [];
  }));
  const sourceAvailable = !!profile && availableSources.has(profile.source);
  const changesSource = !!profile && (profile.source !== source || source === "saveAction"
    && webSaveButtonScopeKey(profile.sourceScope) !== webSaveButtonScopeKey(sourceScope));
  const duplicate = rows.some(row => row.name.toLowerCase() === name.trim().toLowerCase());
  const newLegacy = legacy.filter(row => !rows.some(stored => stored.id === row.id))
    .filter((row,index,all)=>all.findIndex(entry=>entry.id===row.id)===index);
  const select = (id: string) => { setPicked(id); setMapping({}); setFill(""); setMessage(""); setReviewOpen(false); onReviewClear(); };
  const rowLabel = (row: WebButtonTakeRow) => row.label + (!row.states.length && !row.feedback.length ? " · 保留原外观" : "");
  const save = () => {
    const profile: WebButtonTakeProfile = {
      id: crypto.randomUUID(), name: name.trim(), source, sourceScope: buttonTakeProfileScope(source, sourceScope),
      rows: selection.map(row => captureButtonTakeRow(row, targetLabel(row))),
    };
    if (!isWebButtonTakeProfile(profile)) { setMessage("该批次超出常用取用设置可保存的范围。"); return; }
    onChange([...rows, profile]); setName(""); select(profile.id); setMessage("已加入草稿。确认后，随工程保存。");
  };
  const remove = () => {
    onChange(rows.filter(row => row.id !== profile?.id)); select("");
  };
  return <details className="button-look-template-tools">
    <summary>常用取用设置{rows.length > 0 ? ` · ${rows.length}` : ""}</summary>
    <label>设置名称<input aria-label="取用设置名称" value={name} onChange={event => setName(event.target.value)} maxLength={48} /></label>
    <button type="button" disabled={!hasFields || !name.trim() || duplicate || rows.length >= WEB_BUTTON_TAKE_PROFILE_LIMIT} onClick={save}>保存本批取用设置</button>
    {newLegacy.length > 0 && <button type="button" disabled={rows.length >= WEB_BUTTON_TAKE_PROFILE_LIMIT} onClick={() => {
      const imported = newLegacy.slice(0, WEB_BUTTON_TAKE_PROFILE_LIMIT - rows.length);
      onChange(appendButtonTakeProfiles(rows, imported));
      select(imported[0]!.id);
      setMessage(`已加入 ${imported.length} 项旧设置。确认后，随工程保存。`);
    }}>迁入此浏览器的旧设置</button>}
    {duplicate && <small>此名称已经存在。</small>}
    {rows.length >= WEB_BUTTON_TAKE_PROFILE_LIMIT && <small>已保存 12 项，可移除旧设置后继续保存。</small>}
    {rows.length > 0 && <>
      <label>已保存的设置<select aria-label="已保存的取用设置" value={profile?.id ?? ""} onChange={event => select(event.target.value)}>
        <option value="">选择一项</option>{rows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      {profile && <>
        {sourceAvailable ? <>
          <small>为当前目标选择要沿用的设置。载入后仍可逐项调整。</small>
          {selection.length > 1 && <label>统一填入未对应的目标
            <select aria-label="统一填入未对应的目标" value={fillRow?.key ?? ""} onChange={event => {
              setFill(event.target.value);
              onReviewClear();
            }}>
              <option value="">逐项指定</option>
              {profile.rows.map(row=><option key={row.key} value={row.key}>{rowLabel(row)}</option>)}
            </select>
          </label>}
          {fillRow && <small role="status">已统一填入 {fillCount} 项。单独指定的目标保留自己的对应。</small>}
          {selection.map(row => {
            const key = buttonTargetTakeKey(row), label = targetLabel(row);
            return <label key={key}>{label}<select aria-label={`取用设置目标：${label}`}
              value={assignments.get(key)?.key ?? ""} onChange={event => {
                const assignment=event.target.value;
                setMapping(previous => ({ ...previous, [key]: assignment }));
                onReviewClear();
              }}>
              <option value="">沿用本批当前设置</option>
              {profile.rows.map(entry => <option key={entry.key} value={entry.key}>{rowLabel(entry)}</option>)}
            </select></label>;
          })}
          {changesSource && <small>将切换到保存时的来源。未对应的目标会清空原先勾选的字段。</small>}
          {!!assignments.size && <details className="button-profile-review" open={reviewOpen} onToggle={event=>setReviewOpen(event.currentTarget.open)}>
            <summary>核对字段变化</summary>
            {reviewOpen && renderReview(profile, assignments)}
          </details>}
        </> : <small>保存时的样式来源在此入口不可用。</small>}
        <div className="reading-toolbar-actions">
          <button type="button" disabled={!sourceAvailable || !assignments.size} onClick={() => {
            onLoad(profile, assignments); setMessage("已载入，可先预览再应用。");
          }}>载入到当前选区</button>
          <button type="button" onClick={remove}>删除这项取用设置</button>
        </div>
      </>}
    </>}
    {message && <small role="status">{message}</small>}
  </details>;
}
