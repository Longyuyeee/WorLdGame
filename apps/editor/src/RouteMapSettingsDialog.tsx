import { useState } from "react";
import { defaultWebReadingLog, readingLogPageSizes, defaultWebRouteMap, defaultWebRouteMapBookmarks, isWebRouteMapSettings, routeMapBookmarkLimit, routeMapMarkerLimit,
  type WebRouteGuide, type WebRouteMapMarker, type CanonicalProject, type WebRouteMapBookmarks, type WebRouteMapSettings } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/route-map-settings.css";

function exits(project: CanonicalProject, sceneId: string) {
  return project.scripts[sceneId]?.statements.flatMap(statement => {
    if (statement.kind !== "choice" || typeof statement.id !== "string" || !Array.isArray(statement.options)) return [];
    const choiceId = statement.id;
    return statement.options.flatMap(option =>
      option && typeof option === "object" && !Array.isArray(option) && typeof option.id === "string" && typeof option.label === "string"
        ? [{ choiceId, optionId: option.id, label: option.label }] : []);
  }) ?? [];
}

function RouteMarkerFields({ marker, name, project, guided, update, remove }: {
  marker: WebRouteMapMarker;
  name: string;
  project: CanonicalProject;
  guided: boolean;
  update: (value: WebRouteMapMarker) => void;
  remove: () => void;
}) {
  const { guide, ...plain } = marker;
  const options = guided && guide?.action === "place" ? exits(project, marker.sceneId) : [];
  const complete = guide?.complete;
  const reminder = guide?.beforeLeaving;
  const target = reminder?.option;
  const targetIndex = options.findIndex(row => row.choiceId === target?.choiceId && row.optionId === target.optionId);
  const match = options.findIndex(row => row.choiceId === complete?.choiceId && row.optionId === complete.optionId);
  function applyGuide(next: WebRouteGuide) { update({ ...plain, guide: next }); }
  return <div className="route-marker-fields">
    <div className="route-map-settings__marker" data-guided={guided || undefined}>
      <label><span>{name}</span>
        <input aria-label={`节点名称 ${name}`} maxLength={48} placeholder={name} value={marker.title ?? ""}
          onChange={event => {
            const { title: _old, ...rest } = marker;
            const title = event.target.value;
            update(title.trim() ? {...rest, title} : rest);
          }}/></label>
      {guided && <label>路线引导<select aria-label={`路线引导 ${name}`} value={guide?.action ?? ""}
        onChange={event => {
          const action = event.target.value;
          if (action === "place" || action === "return") applyGuide(guide?.message ? { action, message: guide.message } : { action });
          else update(plain);
        }}>
        <option value="">不提示</option><option value="place">提醒放置</option><option value="return">提醒返回</option>
      </select></label>}
      <button type="button" aria-label={`移除节点 ${name}`} onClick={remove}>移除</button>
    </div>
    {guided && guide && <div className="route-marker-guide">
      <label>路线图提示<input aria-label={`路线图提示 ${name}`} maxLength={48} value={guide.message ?? ""}
        placeholder={guide.action === "place" ? "留空时提示在此处放置标记" : "留空时提示返回最近的可用标记"}
        onChange={event => {
          const { message: _old, ...rest } = guide;
          const message = event.target.value;
          applyGuide(message.trim() ? { ...rest, message } : rest);
        }}/></label>
      {guide.action === "place" && (options.length > 0 || reminder) && <>
        <div className="route-marker-departure">
          <label>未放置时<select aria-label={`未放置时 ${name}`}
            value={!reminder ? "off" : !target ? "all" : targetIndex < 0 ? "missing" : targetIndex}
            onChange={event => {
              const { beforeLeaving: _old, ...rest } = guide;
              const value = event.target.value;
              if (value === "off") return applyGuide(rest);
              const row = options[Number(value)];
              applyGuide({ ...rest, beforeLeaving: {
                ...(row ? { option: { choiceId: row.choiceId, optionId: row.optionId } } : {}),
                ...(reminder?.prompt ? { prompt: reminder.prompt } : {}),
              } });
            }}>
            <option value="off">不询问</option>
            <option value="all">所有普通选项</option>
            {target && targetIndex < 0 && <option value="missing" disabled>原选项已移除，请重新选择</option>}
            {options.map((row,index) => <option key={index} value={index}>
              {row.label}{options.some(other => other !== row && other.label === row.label) ? `（第 ${index+1} 项）` : ""}
            </option>)}
          </select></label>
          {reminder && <label>离开前的提示<input aria-label={`离开前的提示 ${name}`} maxLength={48}
            placeholder="留空时说明放置后可回到这里" value={reminder.prompt ?? ""} onChange={event => {
              const prompt = event.target.value;
              const { prompt: _old, ...rest } = reminder;
              applyGuide({ ...guide, beforeLeaving: prompt.trim() ? { ...rest, prompt } : rest });
            }}/></label>}
        </div>
        <small>{reminder ? "只在选中相应的普通剧情选项时询问。已放置或引导完成后直接继续。" : "可在玩家选择分支前提醒放置标记。调查、出示等专用操作不受影响。"}</small>
      </>}
      {guide.action === "place" && <label>放置后的分支提示<input aria-label={`放置后的分支提示 ${name}`} maxLength={48} value={guide.placedPrompt ?? ""}
        placeholder="留空时继续显示原分支提示" onChange={event => {
          const { placedPrompt: _old, ...rest } = guide;
          const placedPrompt = event.target.value;
          applyGuide(placedPrompt.trim() ? { ...rest, placedPrompt } : rest);
        }}/></label>}
      {guide.action === "place" && (options.length > 0 || complete) && <>
        <label>完成条件<select aria-label={`完成条件 ${name}`} value={complete && match < 0 ? "missing" : match}
          onChange={event => {
            const {complete: _old, ...rest} = guide;
            const option = options[Number(event.target.value)];
            applyGuide(option ? {...rest, complete: {choiceId:option.choiceId, optionId:option.optionId, prompt:complete?.prompt ?? ""}} : rest);
          }}>
          <option value={-1}>始终保留引导</option>
          {complete && match < 0 && <option value="missing" disabled>原选项已移除，请重新选择</option>}
          {options.map((option,index) => <option key={index} value={index}>{option.label} 可选时</option>)}
        </select></label>
        {complete && <label>完成后的分支提示<input aria-label={`完成后的分支提示 ${name}`} value={complete.prompt} maxLength={48} required
          placeholder="选项解锁后，向玩家说明下一步" onChange={event => applyGuide({...guide,complete:{...complete,prompt:event.target.value}})}/>
          {!complete.prompt.trim() && <small>填写解锁后的提示，或将完成条件改为始终保留引导。</small>}</label>}
      </>}
      <small>{guide.action === "place" ? "在普通分支优先聚焦可见的路线入口。放置由玩家确认。" : "打开路线图时选中最近可返回的标记，由玩家确认返回。"}</small>
    </div>}
  </div>;
}

export function RouteMapSettingsDialog({ project, initial, onApply, onClose }: {
  project: CanonicalProject;
  initial: WebRouteMapSettings | undefined;
  onApply: (value: WebRouteMapSettings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial ?? defaultWebRouteMap);
  const [adding, setAdding] = useState("");
  const sceneNames = new Map(project.scenes.map(scene => [scene.id, scene.title]));
  const available = project.scenes.filter(scene => !draft.markers.some(marker => marker.sceneId === scene.id));
  const bookmarks = draft.bookmarks;
  const { returnPrompt: initialPrompt, ...readingLog } = draft.readingLog ?? defaultWebReadingLog;
  function editLog(patch: Partial<Pick<typeof readingLog, "pageSize" | "readOnly" | "showWaits">>) {
    setDraft({ ...draft, readingLog: { ...readingLog, ...patch } });
  }
  const [promptDraft, setPromptDraft] = useState(initialPrompt ?? "");
  function setReturnMode(mode: string) {
    const { confirmation: _mode, ...base } = readingLog;
    setDraft({ ...draft, readingLog: mode === "always" || mode === "items"
      ? { ...base, readOnly: false, confirmation: mode }
      : { ...base, readOnly: mode === "read" } });
  }
  const value = { ...draft,
    ...(readingLog.confirmation && { readingLog: { ...readingLog, ...(promptDraft.trim() && { returnPrompt: promptDraft.trim() }) } }),
    title: draft.title.trim(), ...(bookmarks ? { bookmarks: { ...bookmarks, name: bookmarks.name.trim() } } : {}) };
  const guided = !!draft.enabled && !!bookmarks && draft.presentation === "chart";
  const broken = draft.markers.find(marker => {
    return [marker.guide?.complete, marker.guide?.beforeLeaving?.option].some(target =>
      target && !exits(project,marker.sceneId).some(row => row.choiceId === target.choiceId && row.optionId === target.optionId));
  });
  const changed = JSON.stringify(value) !== JSON.stringify(initial ?? defaultWebRouteMap);
  const patchBookmarks = (patch: Partial<Pick<WebRouteMapBookmarks, "name" | "limit" | "afterReturn" | "onlyBookmarks">>) => {
    if (bookmarks) setDraft({ ...draft, bookmarks: { ...bookmarks, ...patch } });
  };
  return <WorkspaceDialog title="剧情路线图" location="页面工作台 · 系统页面" className="route-map-settings" onClose={onClose}
    footer={<footer><button type="button" onClick={onClose}>取消</button><button type="button" className="studio-primary"
      disabled={!changed || !!broken || !isWebRouteMapSettings(value)} onClick={() => onApply(value)}>采用路线图</button></footer>}>
    <fieldset>
      <legend>阅读记录</legend>
      <div className="route-map-settings__bookmark-fields">
        <label>每页条数<select aria-label="每页条数" value={readingLog.pageSize}
          onChange={event => editLog({ pageSize: Number(event.target.value) })}>
          {readingLogPageSizes.map(size => <option key={size} value={size}>{size} 条</option>)}
        </select></label>
        <label>阅读记录回退<select aria-label="阅读记录回退" value={readingLog.readOnly ? "read" : readingLog.confirmation ?? "back"}
          onChange={event => setReturnMode(event.target.value)}>
          <option value="back">直接回退</option><option value="items">道具数量变化时确认</option>
          <option value="always">每次确认</option><option value="read">仅读取</option>
        </select></label>
      </div>
      {readingLog.confirmation && <label>回退提示（选填）
        <input aria-label="回退提示" maxLength={48} placeholder="自动显示目标句和道具变化，可补充其他返回方式" value={promptDraft}
          onChange={event => setPromptDraft(event.target.value)}/>
      </label>}
      <label className="route-map-settings__toggle"><input type="checkbox" checked={readingLog.showWaits}
        onChange={event => editLog({ showWaits: event.target.checked })}/>默认显示演出等待</label>
      <small>只读时仍可查找和重听。路线图和快捷栏的回退规则单独设置。</small>
    </fieldset>
    <label className="route-map-settings__toggle"><input type="checkbox" checked={draft.enabled}
      onChange={event => setDraft({ ...draft, enabled: event.target.checked })}/>在剧情历史中显示路线图</label>
    <div className="route-map-settings__fields">
      <label>页签名称<input aria-label="页签名称" maxLength={48} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })}/></label>
      <label>节点强调色<input type="color" aria-label="节点强调色" value={draft.accent} onChange={event => setDraft({ ...draft, accent: event.target.value })}/></label>
      <label>分流呈现<select aria-label="分流呈现" value={draft.branches} onChange={event =>
        setDraft({ ...draft, branches: event.target.value === "stacked" ? "stacked" : "parallel" })}>
        <option value="parallel">并列分流</option><option value="stacked">逐条排列</option>
      </select></label>
    </div>
    {draft.enabled && <fieldset>
      <legend>玩家打开路线图</legend>
      <label>路线显示<select aria-label="路线显示" value={draft.presentation ?? "list"} onChange={event => {
        const { presentation: _previous, ...rest } = draft;
        setDraft(event.target.value === "chart" ? { ...rest, presentation:"chart" } : rest);
      }}><option value="list">节点列表</option><option value="chart">横向分岔图</option></select></label>
      <label className="route-map-settings__toggle"><input type="checkbox" checked={draft.openFirst ?? false}
        onChange={event => setDraft({...draft,openFirst:event.target.checked})}/>用原有历史按钮直接打开路线图</label>
    </fieldset>}
    {draft.enabled && <fieldset>
      <legend>玩家回跳标记</legend>
      <label className="route-map-settings__toggle"><input type="checkbox" checked={!!bookmarks} onChange={event => {
        const { bookmarks: _previous, ...rest } = draft;
        setDraft(event.target.checked ? { ...rest, bookmarks: defaultWebRouteMapBookmarks } : rest);
      }}/>允许玩家在当前位置放置标记</label>
      {bookmarks && <div className="route-map-settings__bookmark-fields">
        <label>标记名称<input maxLength={12} value={bookmarks.name}
          onChange={event => patchBookmarks({ name: event.target.value })}/></label>
        <label>携带上限<select aria-label="携带上限" value={bookmarks.limit} onChange={event => patchBookmarks({ limit: Number(event.target.value) })}>
          {Array.from({ length: routeMapBookmarkLimit }, (_, index) => <option key={index + 1}>{index + 1}</option>)}
        </select></label>
        <label>回跳后<select aria-label="回跳后" value={bookmarks.afterReturn} onChange={event =>
          patchBookmarks({ afterReturn: event.target.value === "keep" ? "keep" : "release" })}>
          <option value="release">释放标记</option><option value="keep">保留标记</option>
        </select></label>
        <label>路线图回跳入口<select aria-label="路线图回跳入口" value={bookmarks.onlyBookmarks ? "marked" : "all"}
          onChange={event => patchBookmarks({ onlyBookmarks: event.target.value === "marked" })}>
          <option value="all">路线节点与标记</option><option value="marked">仅使用标记</option>
        </select></label>
      </div>}
    </fieldset>}
    <fieldset>
      <legend>回跳节点</legend>
      {draft.markers.length === 0 && <p>自动收录游玩中遇到的分支。添加场景后，改为收录所选场景。</p>}
      {guided ? <small>可为各场景单独设置引导。勾选「用原有历史按钮直接打开路线图」可在阅读栏突出当前操作。</small>
        : <small>开启路线图、横向分岔图和回跳标记后，可在节点设置引导。关闭时保留原配置。</small>}
      {broken && <p role="alert">「{sceneNames.get(broken.sceneId) ?? broken.sceneId}」引用了已移除的选项，请检查未放置时的提醒和完成条件，或移除节点。</p>}
      {draft.markers.map(marker => <RouteMarkerFields key={marker.sceneId} marker={marker}
        project={project} name={sceneNames.get(marker.sceneId) ?? "已移除的场景"} guided={guided || (!!marker.guide && (broken === marker || marker.guide.complete?.prompt.trim() === ""))}
        update={next=>setDraft({...draft,markers:draft.markers.map(row=>row===marker ? next : row)})}
        remove={()=>setDraft({...draft,markers:draft.markers.filter(row=>row!==marker)})}/>)}
      <div className="route-map-settings__marker">
        <label>添加场景<select aria-label="添加场景" value={adding} onChange={event => setAdding(event.target.value)}>
          <option value="">请选择场景</option>
          {available.map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}
        </select></label>
        <button type="button" disabled={!adding || draft.markers.length >= routeMapMarkerLimit} onClick={() => {
          setDraft({ ...draft, markers: [...draft.markers, { sceneId: adding }] });
          setAdding("");
        }}>添加节点</button>
      </div>
    </fieldset>
    <small>玩家只看见已到达的节点。回跳会恢复当时的剧情状态，并带回设为跨路线保留的道具。</small>
  </WorkspaceDialog>;
}
