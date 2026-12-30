import { useMemo, useRef, useState } from "react";
import { BRANCH_INVESTIGATION_DETAIL_LIMIT, BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT, commandAtChoice, investigationObjectIcons, readSharedInventory, webPlayerCoverAssets, type BranchInvestigation, type BranchInvestigationGuidance, type BranchInvestigationPoint, type BranchInvestigationProgressItem, type CanonicalProject, type JsonObject } from "@world-studio/project-domain";
import { syncFieldLayout } from "@world-studio/project-domain";
import { FieldLayoutDialog } from "./FieldLayoutDialog";
import { BranchInvestigationCommandSettings } from "./BranchInvestigationCommandSettings";
import { BranchInvestigationGuideSettings } from "./BranchInvestigationGuideSettings";
import { InvestigationObjectActionsDialog } from "./InvestigationObjectActionsDialog";
import { InvestigationReadingDialog } from "./InvestigationReadingDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import "./styles/branch-investigation.css";

const center = { x: 50, y: 50 } satisfies BranchInvestigationPoint;
const percent = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

function ScenePropPreview({source,reader,angle}:{source:JsonObject | undefined;reader:AssetLibraryReader | null;angle:number}) {
  const url=useWipeArtwork(source,reader);
  return url ? <span aria-hidden="true" style={{position:"absolute",inset:0,pointerEvents:"none",
    background:"center / contain no-repeat url("+url+")",transform:"rotate("+angle+"deg)"}}/> : null;
}

export function BranchInvestigationDialog({ project, scope, options, reader, initial, onApply, onClose }: {
  project: CanonicalProject;
  scope: { sceneId: string; choiceId: string };
  options: readonly { id: string; label: string }[];
  reader: AssetLibraryReader | null;
  initial: BranchInvestigation | undefined;
  onApply: (value: BranchInvestigation | undefined) => void;
  onClose: () => void;
}) {
  const [image, setImage] = useState(initial?.image ?? "");
  const [points, setPoints] = useState<BranchInvestigation["points"]>(initial?.points ?? {});
  const [routes, setRoutes] = useState<readonly string[]>(initial?.routes ?? []);
  const [routeImages, setRouteImages] = useState(initial?.routeImages ?? {});
  const [routePoints, setRoutePoints] = useState(initial?.routePoints ?? {});
  const [exploration, setExploration] = useState(initial?.exploration);
  const [moveLabel, setMoveLabel] = useState(initial?.moveLabel ?? "");
  const [menuRecord,setMenuRecord] = useState(!!initial?.menuRecord);
  const [evidenceOption, setEvidenceOption] = useState(initial?.evidenceOption);
  const [presentOption, setPresentOption] = useState(initial?.presentOption);
  const [inspectLabel, setInspectLabel] = useState(initial?.inspectLabel ?? "");
  const [topics, setTopics] = useState<NonNullable<BranchInvestigation["topics"]>>(initial?.topics ?? {});
  const [talkLabel, setTalkLabel] = useState(initial?.talkLabel ?? "");
  const [actionsAbove, setActionsAbove] = useState(initial?.actionsAbove ?? false);
  const [presentation, setPresentation] = useState<BranchInvestigation["presentation"]>(initial?.presentation);
  const [showObjectIcons, setShowObjectIcons] = useState(initial?.markerView === "icons");
  const [entryCursor, setEntryCursor] = useState(initial?.entryCursor);
  const [conversation, setConversation] = useState(initial?.conversation);
  const [placingContact, setPlacingContact] = useState(false);
  const stagePreview = useRef<HTMLDivElement>(null);
  const [directMove,setDirectMove] = useState(!!initial?.directMove);
  const [guideDock,setGuideDock] = useState(initial?.guideDock);
  const [objectShortcuts,setObjectShortcuts] = useState(initial?.objectShortcuts);
  const [probeInput, setProbeInput] = useState<"direct" | "identify" | "place">(initial?.probeInput ?? "direct");
  const [compactCommands, setCompactCommands] = useState(initial?.objectCommands === "compact");
  const [placingCursor, setPlacingCursor] = useState(false);
  const [locationBadge, setLocationBadge] = useState(initial?.locationBadge);
  const [commandView, setCommandView] = useState(initial?.commandView);
  const [actionSlots, setActionSlots] = useState<NonNullable<BranchInvestigation["actionSlots"]>>(initial?.actionSlots ?? {});
  const [actionLooks, setActionLooks] = useState<NonNullable<BranchInvestigation["actionLooks"]>>(initial?.actionLooks ?? {});
  const [progressTitle, setProgressTitle] = useState(initial?.progress?.title ?? "调查进度");
  const [progressItems, setProgressItems] = useState<readonly BranchInvestigationProgressItem[]>(initial?.progress?.items ?? []);
  const [guide, setGuide] = useState<BranchInvestigationGuidance>(initial?.guidance ?? { title: "下一步", steps: [] });
  const [selected, setSelected] = useState(options.find(option => Object.hasOwn(points, option.id))?.id ?? options[0]?.id ?? "");
  const [free,setFree] = useState(initial?.fieldLayout);
  const [editingLayout,setEditingLayout] = useState(false);
  const [error, setError] = useState("");
  const [editingActions, setEditingActions] = useState(false);
  const [editingReading, setEditingReading] = useState(false);
  const [editingRevisit, setEditingRevisit] = useState(false);
  const images = webPlayerCoverAssets(project);
  const asset = images.find(row => (row.assetId ?? row.id) === image);
  const preview = useWipeArtwork(asset?.source as JsonObject | undefined, reader);
  const point = Object.hasOwn(points, selected) ? points[selected] : undefined;
  const exit = routePoints[selected];
  const actionOwner = options.find(row => row.id !== selected && points[row.id]?.actions?.some(action => action.optionId === selected));
  const role = point ? "point" : routes.includes(selected) ? "route" : Object.hasOwn(topics, selected) ? "topic"
    : evidenceOption === selected ? "evidence" : presentOption === selected ? "present" : "choice";
  const inventory = useMemo(() => readSharedInventory(project), [project]);
  const commandMode = commandAtChoice(inventory.commands ?? [], scope.sceneId, scope.choiceId).get(selected)?.mode;
  const booleanVariables = project.variables.variables.filter(variable => variable.type === "boolean")
    .map(variable => ({ id: String(variable.id), name: String(variable.name) }));
  const available = inventory.items.filter(item => !progressItems.some(row => row.itemId === item.id));
  const presentLabel = options.find(option => option.id === presentOption)?.label;
  const evidenceLabel = options.find(option => option.id === evidenceOption)?.label;
  const hasExits = Object.keys(routePoints).length > 0;
  const allowContact = !free && (showObjectIcons || (commandView==="ribbon" && !!objectShortcuts));
  const hasContact = allowContact && !!conversation?.point && Object.keys(topics).length > 0;
  const hasMapTargets = Object.keys(points).length > 0 || (presentation === "field" && !!commandView && (hasExits || hasContact));
  const canPlaceCursor = presentation === "field" && (commandView === "ribbon" || (commandView === "scene" && showObjectIcons));
  const opensMap = Object.values(points).some(row => row.detail || row.actions?.length)
    || (presentation === "field" && !!commandView && (!!exploration || hasExits || hasContact));
  const base: BranchInvestigation | undefined = image ? {
    image, points,
    ...(routes.length ? { routes } : {}),
    ...(Object.keys(routeImages).length ? {routeImages} : {}),
    ...(Object.keys(routePoints).length ? {routePoints} : {}),
    ...(routes.length && moveLabel.trim() ? { moveLabel: moveLabel.trim() } : {}),
    ...((Object.keys(points).length || hasExits || hasContact) && inspectLabel.trim() ? { inspectLabel: inspectLabel.trim() } : {}),
    ...(Object.keys(topics).length ? { topics, ...(talkLabel.trim() ? { talkLabel: talkLabel.trim() } : {}) } : {}),
    ...(evidenceOption ? { evidenceOption, ...(menuRecord && (free || commandView==="ribbon") ? {menuRecord:true as const} : {}) } : {}),
    ...(presentOption ? { presentOption } : {}),
    ...(actionsAbove ? { actionsAbove: true } : {}),
    ...(presentation ? { presentation } : {}),
    ...(showObjectIcons ? { markerView: "icons" as const } : {}),
    ...(entryCursor ? { entryCursor } : {}),
    ...(conversation && Object.keys(topics).length ? { conversation } : {}),
    ...(routes.length && directMove ? {directMove:true as const} : {}),
    ...(guideDock ? {guideDock} : {}),
    ...(objectShortcuts ? {objectShortcuts} : {}),
    ...(probeInput !== "direct" ? { probeInput } : {}),
    ...(compactCommands ? { objectCommands: "compact" as const } : {}),
    ...(locationBadge ? { locationBadge } : {}),
    ...(exploration ? { exploration } : {}),
    ...(commandView ? { commandView } : {}),
    ...(Object.keys(actionSlots).length ? { actionSlots } : {}),
    ...(Object.keys(actionLooks).length ? { actionLooks } : {}),
    ...(progressItems.length ? { progress: { title: progressTitle.trim(), items: progressItems.map(({ itemId, hint }) =>
      ({ itemId, ...(hint?.trim() ? { hint: hint.trim() } : {}) })) } } : {}),
    ...(guide.steps.length ? { guidance: { ...guide, title: guide.title.trim(), steps: guide.steps.map(step => ({ ...step, text: step.text.trim() })) } } : {}),
  } : undefined;
  const next = base && free && Object.keys(points).length ? {...base,fieldLayout:syncFieldLayout(base,free)} : base;
  const changed = JSON.stringify(initial) !== JSON.stringify(next);
  const unfinishedDetail = Object.values(points).some(row => row.detail && !row.detail.text.trim());

  function setRole(nextRole: string, position: BranchInvestigationPoint = point ?? center) {
    if (!selected) return;
    if (nextRole !== "topic" && conversation) {
      const { replies, confirmations, ...rest } = conversation;
      const { [selected]: _reply, ...lines } = replies ?? {};
      const { [selected]: _confirmation, ...gates } = confirmations ?? {};
      setConversation({...rest,...(Object.keys(lines).length ? {replies:lines} : {}),
        ...(Object.keys(gates).length ? {confirmations:gates} : {})});
    }
    setPoints(({ [selected]: _removed, ...rest }) => nextRole === "point" ? { ...rest, [selected]: position } : rest);
    setRoutes(current => nextRole === "route" ? [...current.filter(id => id !== selected), selected] : current.filter(id => id !== selected));
    if (nextRole !== "route" && routeImages[selected]) setRouteImages(({[selected]:_image,...rest})=>rest);
    if (nextRole !== "route" && exit) setRoutePoints(({ [selected]: _point, ...rest }) => rest);
    setTopics(({ [selected]: previous, ...rest }) => nextRole === "topic" ? { ...rest, [selected]: previous ?? "" } : rest);
    setEvidenceOption(current => nextRole === "evidence" ? selected : current === selected ? undefined : current);
    setPresentOption(current => nextRole === "present" ? selected : current === selected ? undefined : current);
  }

  const confirmation = conversation?.confirmations && Object.hasOwn(conversation.confirmations,selected)
    ? conversation.confirmations[selected] : undefined;
  function setConfirmation(value?:{prompt:string;label:string}) {
    if (!conversation) return;
    const { confirmations, ...rest } = conversation;
    const entries = {...confirmations};
    if (value) entries[selected]=value;
    else delete entries[selected];
    setConversation(Object.keys(entries).length ? {...rest,confirmations:entries} : rest);
  }

  function setTopicReply(line: string | undefined) {
    if (!conversation) return;
    const { replies:current, ...rest } = conversation;
    const replies = { ...current };
    if (line === undefined) delete replies[selected];
    else replies[selected] = line;
    setConversation(Object.keys(replies).length ? { ...rest, replies } : rest);
  }

  function setDetail(detail: BranchInvestigationPoint["detail"]) {
    if (!point) return;
    const { detail: _previous, ...position } = point;
    setPoints(current => ({ ...current, [selected]: { ...position, ...(detail ? { detail } : {}) } }));
  }

  return <WorkspaceDialog title="调查画面" className="branch-investigation-dialog" onClose={onClose} footer={<footer>
    {asset && Object.keys(points).length>0 && <button type="button" className="fl-open" aria-haspopup="dialog"
      onClick={()=>setEditingLayout(true)}>{free ? "编辑自由布局" : "布置调查界面"}</button>}
    {free && <button type="button" onClick={()=>setFree(undefined)}>恢复原布局</button>}
    <button type="button" onClick={onClose}>取消</button>
    <button type="button" className="studio-primary" disabled={!changed || !!image && (!asset || unfinishedDetail)} onClick={() => {
      try { onApply(next); onClose(); }
      catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    }}>应用调查画面</button>
  </footer>}>

    <div className="branch-investigation-workspace">
      <section className="branch-investigation-settings">
        <label>调查插画<select aria-label="调查插画" value={image} onChange={event => setImage(event.currentTarget.value)}>
          <option value="">使用普通分支</option>
          {image && !asset && <option value={image}>原图片不可用</option>}
          {images.map(row => <option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>
            {String(row.displayName ?? row.assetId ?? row.id)}</option>)}
        </select></label>
        {asset && <>
          <label>分支选项<select aria-label="分支选项" value={selected} onChange={event => setSelected(event.currentTarget.value)}>
            {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select></label>
          {actionOwner && <button type="button" onClick={() => {setSelected(actionOwner.id); setEditingActions(true);}}>编辑「{actionOwner.label}」上的动作</button>}
          <label>呈现方式<select aria-label="呈现方式" value={role} disabled={!selected || !!actionOwner} onChange={event => setRole(event.currentTarget.value)}>
            <option value="choice">普通选项</option>
            <option value="point">图上热点</option>
            <option value="route">地点选项</option>
            <option value="topic">交谈话题</option>
            <option value="present" disabled={commandMode !== "submit" && role !== "present"}>现场出示入口</option>
            <option value="evidence" disabled={commandMode !== "browse" && role !== "evidence"}>证物册入口</option>
          </select></label>
          {!free && !actionOwner && (role === "point" || role === "choice") && <div className="branch-investigation-coordinates">
            <ReadingEffectNumberField label="横向位置（%）" min={0} max={100} step={1} value={point?.x ?? 50}
              onChange={x => setRole("point", { ...(point ?? center), x })} />
            <ReadingEffectNumberField label="纵向位置（%）" min={0} max={100} step={1} value={point?.y ?? 50}
              onChange={y => setRole("point", { ...(point ?? center), y })} />
          </div>}
          {point && <>
            <label>调查范围<select aria-label="调查范围" value={point.area ? "area" : "point"} onChange={event => {
              const {area, prop, ...position} = point;
              setRole("point", event.currentTarget.value === "area" ? {...point,area:area ?? {width:18,height:14}} : position);
            }}><option value="point">单个点</option><option value="area">矩形物件</option></select></label>
            {point.area && <>
              <label>现场实物图<select aria-label="现场实物图" value={point.prop?.image ?? ""} onChange={e=>{
                const {prop,...rest}=point;
                setRole("point",e.target.value ? {...rest,prop:{image:e.target.value,angle:prop?.angle ?? 0}} : rest);
              }}>
                <option value="">沿用背景</option>
                {images.map(row=><option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>
                  {String(row.displayName ?? row.assetId ?? row.id)}</option>)}
              </select></label>
              {point.prop && <>
                <ReadingEffectNumberField label="倾斜角度（°）" min={-180} max={180} step={1} value={point.prop.angle}
                  onChange={angle=>setRole("point",{...point,prop:{image:point.prop!.image,angle}})}/>
                <small>调查时显示在矩形范围内。引导目标完成或进入复查后隐藏，仍可点原位置。</small>
              </>}
            </>}
            {!free && point.area && <div className="branch-investigation-coordinates">
              <ReadingEffectNumberField label="物件宽度（%）" min={4} max={100} step={1} value={point.area.width}
                onChange={width=>setRole("point",{...point,area:{width,height:point.area!.height}})} />
              <ReadingEffectNumberField label="物件高度（%）" min={4} max={100} step={1} value={point.area.height}
                onChange={height=>setRole("point",{...point,area:{width:point.area!.width,height}})} />
            </div>}
            <label>点中热点后<select aria-label="点中热点后" value={point.detail?.reading ? "reading" : point.detail ? "preview" : "direct"} onChange={event => {
              if (event.currentTarget.value === "reading") setEditingReading(true);
              else setDetail(event.currentTarget.value === "preview" ? { text: point.detail?.text ?? "" } : undefined);
            }}>
              <option value="direct">执行分支选项</option>
              <option value="preview">先读详情，再确认</option>
              <option value="reading">逐页阅读调查对白</option>
            </select></label>
            {point.detail?.reading && <button type="button" aria-haspopup="dialog" onClick={() => setEditingReading(true)}>
              编辑调查对白 · {point.detail.reading.pages.length + 1} 页</button>}
            {point.detail && !point.detail.reading && <>
              <label>热点详情<textarea aria-label="热点详情" value={point.detail.text} rows={4} maxLength={BRANCH_INVESTIGATION_DETAIL_LIMIT}
                required onChange={event => setDetail({ ...point.detail, text: event.currentTarget.value })} /></label>
              <label>确认按钮文字<input aria-label="确认按钮文字" value={point.detail.actionLabel ?? ""} placeholder="继续调查"
                maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT} onChange={event => {
                  const actionLabel = event.currentTarget.value;
                  setDetail({ text: point.detail!.text, ...(actionLabel.trim() ? { actionLabel } : {}) });
                }} /></label>
              <small>玩家在现场调查窗内读到详情。确认时沿用这个选项的条件、道具来源和分支。</small>
            </>}
            {showObjectIcons && presentation === "field" && (commandView === "scene" || commandView === "ribbon") && <label>物件标记图标<select value={point.markerIcon ?? ""} onChange={event => {
              const icon = event.target.value as NonNullable<BranchInvestigationPoint["markerIcon"]> | "";
              const {markerIcon: previousIcon, ...rest} = point;
              setPoints(current => ({...current, [selected]: icon ? {...rest, markerIcon:icon} : rest}));
            }}>
              <option value="">跟随首个动作</option>
              {Object.entries(investigationObjectIcons).map(([icon, label]) => <option value={icon} key={icon}>{label}</option>)}
            </select></label>}
            <button type="button" aria-haspopup="dialog" onClick={() => setEditingActions(true)}>物件操作{point.actions ? ` · ${point.actions.length} 项` : ""}</button>
            <button type="button" aria-haspopup="dialog" onClick={() => setEditingRevisit(true)}>复查对白{point.revisit ? ` · ${1 + (point.revisit.detail.reading?.pages.length ?? 0)} 页` : ""}</button>
            <button type="button" onClick={() => setRole("choice")}>移回选项区</button>
          </>}
          {routes.length > 0 && <>
            <label><input type="checkbox" checked={directMove} onChange={e=>setDirectMove(e.currentTarget.checked)}/>仅一个目的地时直接前往</label>
            <small>现场指令会显示「去 + 地点名」。有多个地点或目的地尚未开放时，仍打开移动菜单。</small>
          </>}
          {routes.length > 0 && <label>移动按钮文字<input value={moveLabel} placeholder="移动" maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT} onChange={event => setMoveLabel(event.currentTarget.value)} /></label>}
          {role === "topic" && <label>已交谈变量<select aria-label="已交谈变量" value={topics[selected] ?? ""} onChange={event => {
            const flag = event.currentTarget.value;
            setTopics(current => ({ ...current, [selected]: flag }));
          }}>
            <option value="">不显示已交谈</option>
            {booleanVariables.map(variable => <option key={variable.id} value={variable.id}>{variable.name}</option>)}
          </select></label>}
          {role === "topic" && conversation && (free || commandView && presentation === "field") && <div className="branch-conversation-controls">
            <label><input type="checkbox" checked={!!confirmation}
              onChange={e=>setConfirmation(e.target.checked ? {prompt:"确定要继续吗？",label:"继续"} : undefined)}/>选择这个话题后先确认</label>
            {confirmation && <>
              <label>确认说明<textarea rows={2} maxLength={BRANCH_INVESTIGATION_DETAIL_LIMIT} value={confirmation.prompt}
                onChange={e=>setConfirmation({...confirmation,prompt:e.target.value})}/></label>
              <label>确认按钮文字<input maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT} value={confirmation.label}
                onChange={e=>setConfirmation({...confirmation,label:e.target.value})}/></label>
              <small>适合结束交谈、前往新章节或交付道具。取消后仍停留在当前话题。</small>
            </>}
            <label><input type="checkbox" checked={Object.hasOwn(conversation.replies ?? {}, selected)}
              onChange={event => setTopicReply(event.target.checked ? "" : undefined)}/>回答后回到话题列表</label>
            {Object.hasOwn(conversation.replies ?? {}, selected) && <label>返回时的问话<textarea aria-label="返回时的问话"
              placeholder={conversation.prompt} maxLength={BRANCH_INVESTIGATION_DETAIL_LIMIT} value={conversation.replies?.[selected] ?? ""}
              onChange={event => setTopicReply(event.target.value)}/></label>}
            <small>回到这里时优先选中新解锁的普通话题。回复留空沿用开场白。</small>
          </div>}
          {!free && role === "route" && commandView && presentation === "field" && <>
            <label><input type="checkbox" checked={!!exit} onChange={event => {
              if (event.target.checked) setRoutePoints(current => ({...current, [selected]: center}));
              else setRoutePoints(({ [selected]: _point, ...rest }) => rest);
            }}/>在调查图上放置出口</label>
            {exit && <>{(["x", "y"] as const).map(axis => <label key={axis}>{axis === "x" ? "出口横向位置 (%)" : "出口纵向位置 (%)"}<input type="number" min="0" max="100"
              value={exit[axis]} onChange={event => setRoutePoints({...routePoints, [selected]: {...exit, [axis]: percent(Number(event.target.value))}})} /></label>)}<small>点选预览图可移动出口。</small></>}
          </>}
          {role === "route" && (free || commandView === "ribbon" && presentation === "field") && <label>目的地预览图<select aria-label="目的地预览图" value={routeImages[selected] ?? ""} onChange={event => {
            const id=event.currentTarget.value;
            setRouteImages(({[selected]:_old,...rest}) => id ? {...rest,[selected]:id} : rest);
          }}><option value="">使用目的地的调查插画</option>
          {images.map(row => <option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>{String(row.displayName ?? row.assetId ?? row.id)}</option>)}
          </select></label>}
          <small>{role === "route" ? "移动菜单和图上出口共用这个地点的开放条件与跳转。"
            : role === "topic" ? "话题沿用选项的条件和跳转。剧情将关联变量设为真后，话题显示为已交谈。"
              : "图上热点可点击插画放置。道具入口使用当前选项绑定的道具命令。"}</small>
        </>}
        {error && <p role="alert">{error}</p>}
      </section>
      {asset && <div className="branch-investigation-preview">
        {free ? <div className="fl-notice">
          <strong>{free.mode==="list"?"指令选物":"现场直点"}</strong>
          <p>分支控制对白和结算。请在「编辑自由布局」里移动物件、设置外观与绑定。</p>
          {evidenceLabel && <label className="field-record-setting"><input type="checkbox" checked={menuRecord}
            onChange={e=>setMenuRecord(e.target.checked)}/>交谈和移动时也能打开「{evidenceLabel}」</label>}
        </div> : <>
        <label>场景版式<select aria-label="横屏场景版式" value={presentation ?? "split"}
          onChange={event => {
            const value = event.currentTarget.value;
            setPresentation(value === "stage" || value === "field" ? value : undefined);
          }}>
          <option value="split">插画与说明并排</option><option value="stage">插画铺满舞台</option>
          <option value="field">简洁调查舞台</option>
        </select></label>
        {presentation === "stage" && <small>铺满舞台用于带「查看现场」入口的调查页。直接点击图上热点时使用并排版式。</small>}
        {presentation === "field" && commandView !== "ribbon" && <small>场景只显示地点、行动和下一步。现场说明和清单放进调查笔记。</small>}
        {presentation === "field" && <label>调查、移动与交谈<select aria-label="调查、移动与交谈" value={commandView ?? "window"}
          onChange={event => {
            const view = event.currentTarget.value;
            setCommandView(view === "scene" || view === "ribbon" ? view : undefined);
          }}>
          <option value="window">居中弹窗</option><option value="scene">在原舞台操作</option>
          <option value="ribbon">横向指令带 · 放大镜调查</option>
        </select></label>}
        {presentation === "field" && commandView && <label>进入和结束调查<select aria-label="进入和结束调查" value={exploration ?? ""} onChange={event => {
          const value = event.target.value;
          setExploration(value === "resume" || value === "direct" ? value : undefined);
        }}><option value="">从现场指令进入，完成后回到指令</option><option value="resume">从现场指令进入，收录后继续调查</option><option value="direct">进场直接调查，收录后继续调查</option></select></label>}
        {presentation === "field" && (commandView === "scene" || commandView === "ribbon") && <label>现场物件标记<select value={showObjectIcons ? "icons" : "default"} onChange={event => setShowObjectIcons(event.target.value === "icons")}>
          <option value="default">跟随调查界面</option><option value="icons">显示动作图标，指向时显示名称</option>
        </select></label>}
        {presentation === "field" && (commandView === "scene" || commandView === "ribbon") && <label>调查地点牌<select value={locationBadge ?? ""} onChange={event => {
          const corner = event.target.value;
          setLocationBadge(corner === "left" || corner === "right" ? corner : undefined);
        }}><option value="">隐藏</option><option value="left">左上 · 地点图和名称</option><option value="right">右上 · 地点图和名称</option></select></label>}
        {presentation === "field" && commandView === "ribbon" && <small>行动并列在舞台下方，当前目标收进笔记。已有单独摆位的设备沿用自己的按钮位置。</small>}
        {(presentation !== "field" || commandView !== "ribbon" || actionSlots.desktop || actionSlots.mobile) &&
          (routes.length > 0 || evidenceOption || presentOption || inspectLabel || Object.keys(topics).length > 0) && <label>现场操作条<select aria-label="现场操作条" value={actionsAbove ? "above" : "below"}
          onChange={event => setActionsAbove(event.currentTarget.value === "above")}>
          <option value="above">放在插画上方</option><option value="below">放在插画下方</option>
        </select></label>}
        {presentation==="field" && commandView==="ribbon" && <div>
          {evidenceLabel && <label className="field-record-setting"><input type="checkbox" checked={menuRecord} onChange={event=>setMenuRecord(event.target.checked)}/>
            在交谈和移动时也能打开「{evidenceLabel}」</label>}
          {guideDock==="primary" && <small>底栏优先聚焦当前目标。开启场景目标定位后，可直接查看线索或进入对应菜单。不会自动收录或代选话题。</small>}
          <label>现场目标位置<select value={guideDock ?? ""} onChange={e=>setGuideDock(e.target.value==="primary" ? "primary" : e.target.value==="commands" ? "commands" : undefined)}>
            <option value="">场景上方</option><option value="commands">目标与操作并排</option><option value="primary">目标优先 · 回车查看线索或定位</option>
          </select></label>
          <small>启用固定引导后，横屏可在指令旁显示地点和下一步，窄屏自动移回场景上方。</small>
          <label>物件直达<select aria-label="物件直达" value={objectShortcuts ?? ""} onChange={e=>setObjectShortcuts(e.target.value==="beacon" ? "beacon" : e.target.value==="action" ? "action" : e.target.value==="guide" ? "guide" : e.target.value==="hover" ? "hover" : undefined)}>
            <option value="">仅通过调查指令</option><option value="hover">悬停或聚焦时提示</option>
            <option value="guide">标记当前目标，也可直接点其他物件</option>
            <option value="beacon">目标光点与底栏指令</option>
            <option value="action">显示目标名称，点引导可直接查看</option>
          </select></label>
          {objectShortcuts==="beacon" && <small>配合底栏优先引导，现场只标光点。悬停、聚焦或选择「显示物件名」查看名称。</small>}
          {objectShortcuts==="action" && <small>启用固定引导和定位后，点「查看」会打开物件详情。交谈仍需玩家选择话题。</small>}
          <small>适用于使用默认指令栏的设备。点物件可查看详情或选择动作。人物可在交谈设置里指定点击范围。</small>
        </div>}
        {canPlaceCursor && <details className="branch-investigation-progress-settings" onToggle={event => { if (!event.currentTarget.open) setPlacingCursor(false); }}>
          <summary>调查起点 · {entryCursor ? `${entryCursor.x}% / ${entryCursor.y}%` : "默认"} · {showObjectIcons ? "物件动作样式" : "放大镜操作"}</summary>
          <p>{showObjectIcons ? "进场时选中离起点最近的可用物件。" : "玩家进入现场时，准星出现在这个位置。"}</p>
          {showObjectIcons ? <label>物件动作样式<select aria-label="物件动作样式" value={compactCommands ? "compact" : "labels"}
            onChange={event => setCompactCommands(event.target.value === "compact")}>
            <option value="labels">图标和全部动作名称</option><option value="compact">紧凑图标，仅展开当前动作名称</option>
          </select></label> : <label>放大镜操作<select aria-label="放大镜操作" value={probeInput}
            onChange={event => setProbeInput(event.target.value as typeof probeInput)}>
            <option value="identify">指向时显示物件名，单击调查</option><option value="direct">跟随指针，点物件直接调查</option><option value="place">点按定位，再确认调查</option>
          </select></label>}
          <button type="button" disabled={!preview} aria-pressed={placingCursor} onClick={() => { setPlacingContact(false); setPlacingCursor(!placingCursor); }}>
            {placingCursor ? "取消选点" : "在图上选点"}</button>
          <div className="branch-investigation-coordinates">
            <ReadingEffectNumberField label="起点横向（%）" min={0} max={100} step={1} value={entryCursor?.x ?? 50}
              onChange={x => setEntryCursor({ ...(entryCursor ?? center), x })}/>
            <ReadingEffectNumberField label="起点纵向（%）" min={0} max={100} step={1} value={entryCursor?.y ?? 50}
              onChange={y => setEntryCursor({ ...(entryCursor ?? center), y })}/>
          </div>
          {entryCursor && <button type="button" onClick={() => { setEntryCursor(undefined); setPlacingCursor(false); }}>恢复默认起点</button>}
        </details>}
        <div className="branch-investigation-stage" role="group" ref={stagePreview} aria-label="调查插画预览" data-placing-cursor={canPlaceCursor && (placingCursor || placingContact) || undefined}
          onClickCapture={event => {
            if (!placingContact || !conversation?.point || !allowContact || !canPlaceCursor || !preview) return;
            event.stopPropagation();
            const box = event.currentTarget.getBoundingClientRect();
            setConversation({ ...conversation, point:{ ...conversation.point, x:percent(100 * (event.clientX-box.left) / box.width), y:percent(100 * (event.clientY-box.top) / box.height) } });
            setPlacingContact(false);
          }}
          data-point-editable={!actionOwner && (role === "choice" || role === "point" || !!exit)} onClick={event => {
        if (preview && canPlaceCursor && placingCursor) {
          const box = event.currentTarget.getBoundingClientRect();
          setEntryCursor({ x: percent(100 * (event.clientX - box.left) / box.width), y: percent(100 * (event.clientY - box.top) / box.height) });
          setPlacingCursor(false);
          return;
        }
        if (!preview || actionOwner || (role !== "choice" && role !== "point" && !exit)) return;
        const box = event.currentTarget.getBoundingClientRect();
        const position = { x: percent(100 * (event.clientX - box.left) / box.width), y: percent(100 * (event.clientY - box.top) / box.height) };
        if (exit) setRoutePoints({...routePoints, [selected]:position});
        else setRole("point", { ...point, ...position });
      }}>
        {preview ? <img alt="" src={preview} draggable={false} /> : <p>图片预览暂不可用，可通过坐标放置。</p>}
        {entryCursor && canPlaceCursor && <span className="branch-entry-cursor" aria-label="调查起点" style={{ left:entryCursor.x+"%", top:entryCursor.y+"%" }}>⌖</span>}
        {conversation?.point && canPlaceCursor && allowContact && <span className="branch-contact-preview" data-area={!!conversation.point.area || undefined}
          style={{ left:conversation.point.x+"%", top:conversation.point.y+"%", ...(conversation.point.area ? { width:conversation.point.area.width+"%", height:conversation.point.area.height+"%" } : {}) }}>
          <span>{conversation.speaker || "交谈点"}</span></span>}
        {options.map(option => {
          const position: BranchInvestigationPoint | undefined = Object.hasOwn(points, option.id) ? points[option.id] : Object.hasOwn(routePoints, option.id) ? routePoints[option.id] : undefined;
          return position && <button key={option.id} type="button" aria-pressed={option.id === selected}
            data-object-area={!!position.area || undefined}
            style={position.area ? {left: position.x+"%", top:position.y+"%", width:position.area.width+"%", height:position.area.height+"%"} :
              { left: `clamp(70px, ${position.x}%, calc(100% - 70px))`, top: `clamp(22px, ${position.y}%, calc(100% - 22px))` }}
            onClick={event => { event.stopPropagation(); setSelected(option.id); }}>
            {position.prop && <ScenePropPreview reader={reader} angle={position.prop.angle}
              source={images.find(row=>(row.assetId ?? row.id)===position.prop?.image)?.source as JsonObject | undefined}/>}
            {position.prop ? <span style={{position:"relative",background:"#152e45d9",color:"white"}}>{option.label}</span> : option.label}
          </button>;
        })}
        {presentation === "field" && commandView === "ribbon" && !actionSlots.desktop && <div className="branch-investigation-ribbon-preview" aria-label="横屏行动栏预览">
          {[hasMapTargets && (inspectLabel || (opensMap && "查看现场")),routes.length > 0 && (moveLabel || "移动"),Object.keys(topics).length > 0 && (talkLabel || "交谈"),presentLabel].filter(Boolean).map((label,index)=><span key={index}>{label}</span>)}
        </div>}
        </div>
        </>}
        {(hasMapTargets || Object.keys(topics).length > 0) && <details className="branch-investigation-progress-settings">
          <summary>调查与交谈入口</summary>
          {hasMapTargets && <label>查看现场按钮<input aria-label="查看现场按钮" value={inspectLabel}
            maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT} placeholder={opensMap ? "查看现场" : "留空时直接点场景里的热点"}
            onChange={event => setInspectLabel(event.currentTarget.value)} /></label>}
          {Object.keys(topics).length > 0 && <label>交谈按钮文字<input aria-label="交谈按钮文字" value={talkLabel}
            maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT} placeholder="交谈"
            onChange={event => setTalkLabel(event.currentTarget.value)} /></label>}
          {!!Object.keys(topics).length && (free || presentation === "field" && commandView) && <div className="branch-conversation-controls">
            <label><input type="checkbox" checked={!!conversation} onChange={event => {
              setConversation(event.target.checked ? { speaker:"", prompt:"" } : undefined); setPlacingContact(false);
            }}/>显示交谈人物和开场白</label>
            {conversation && <>
              <label>交谈人物<input aria-label="交谈人物" value={conversation.speaker} maxLength={BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT}
                onChange={event => setConversation({ ...conversation, speaker:event.target.value })}/></label>
              <label>话题开场白<textarea aria-label="话题开场白" value={conversation.prompt} maxLength={BRANCH_INVESTIGATION_DETAIL_LIMIT}
                onChange={event => setConversation({ ...conversation, prompt:event.target.value })}/></label>
              <div className="branch-investigation-coordinates"><label>话题位置<select aria-label="话题位置" value={conversation.layout ?? "center"} onChange={event => {
                const { layout, ...rest } = conversation;
                const position = event.target.value;
                setConversation(position === "left" || position === "right" ? { ...rest, layout:position } : rest);
              }}><option value="center">画面上方</option><option value="left">画面左侧</option><option value="right">画面右侧</option></select></label>
              <label>话题外观<select aria-label="话题外观" value={conversation.skin ?? "default"} onChange={event => {
                const { skin, ...rest } = conversation;
                setConversation(event.target.value === "ink" ? { ...rest, skin:"ink" } : rest);
              }}><option value="default">蓝色名牌</option><option value="ink">墨色名牌</option></select></label></div>
              {allowContact && <label><input type="checkbox" checked={!!conversation.point} onChange={event => {
                const { point, ...rest } = conversation;
                setConversation(event.target.checked ? { ...rest, point:center } : rest); setPlacingContact(false);
              }}/>允许点场景中的人物交谈</label>}
              {allowContact && conversation.point && <>
                <button type="button" disabled={!preview} aria-pressed={placingContact} onClick={() => {
                  setPlacingCursor(false); setPlacingContact(!placingContact);
                  if (!placingContact) stagePreview.current?.scrollIntoView({ block:"center" });
                }}>{placingContact ? "点预览画面放置交谈点" : "在画面上定位交谈点"}</button>
                <div className="branch-investigation-coordinates"><ReadingEffectNumberField label="交谈点横向（%）" min={0} max={100} step={1} value={conversation.point.x}
                  onChange={x => setConversation({ ...conversation, point:{ ...conversation.point!, x } })}/>
                <ReadingEffectNumberField label="交谈点纵向（%）" min={0} max={100} step={1} value={conversation.point.y}
                  onChange={y => setConversation({ ...conversation, point:{ ...conversation.point!, y } })}/></div>
                <label><input type="checkbox" checked={!!conversation.point.area} onChange={event => {
                  const { area, ...position } = conversation.point!;
                  setConversation({ ...conversation, point:event.target.checked ? { ...position, area:{ width:20, height:50 } } : position });
                }}/>为人物设置可点击范围</label>
                {conversation.point.area && <div className="branch-investigation-coordinates">
                  <ReadingEffectNumberField label="人物范围宽度（%）" min={4} max={100} step={1} value={conversation.point.area.width}
                    onChange={width => setConversation({ ...conversation, point:{ ...conversation.point!, area:{ ...conversation.point!.area!, width } } })}/>
                  <ReadingEffectNumberField label="人物范围高度（%）" min={4} max={100} step={1} value={conversation.point.area.height}
                    onChange={height => setConversation({ ...conversation, point:{ ...conversation.point!, area:{ ...conversation.point!.area!, height } } })}/>
                </div>}
              </>}
            </>}
          </div>}
        </details>}
        {!free && <BranchInvestigationCommandSettings labels={{
          ...((inspectLabel.trim() || opensMap) && hasMapTargets ? { inspect: inspectLabel.trim() || "查看现场" } : {}),
          ...(routes.length ? { move: moveLabel.trim() || "移动" } : {}),
          ...(Object.keys(topics).length ? { talk: talkLabel.trim() || "交谈" } : {}),
          ...(presentLabel ? { present: presentLabel } : {}),
          ...(evidenceLabel ? { evidence: evidenceLabel } : {}),
        }} slots={actionSlots} looks={actionLooks} onLooks={looks => { setActionLooks(looks); setError(""); }} onSlots={(device, slots) => {
          setError("");
          setActionSlots(current => {
            const { [device]: _previous, ...rest } = current;
            return Object.keys(slots).length ? { ...rest, [device]: slots } : rest;
          });
        }} />}
        <BranchInvestigationGuideSettings ribbon={!!free || presentation==="field" && commandView==="ribbon"} guide={guide} options={options} items={inventory.items} flags={booleanVariables} onChange={setGuide} />
        {inventory.items.length > 0 && <details className="branch-investigation-progress-settings">
          <summary>进度清单{progressItems.length > 0 ? ` · ${progressItems.length} 项` : ""}</summary>
          <p>选进清单的道具会显示在玩家的调查页，持有时自动标为已收集。</p>
          {progressItems.length > 0 && <label>清单标题<input value={progressTitle} onChange={event => setProgressTitle(event.currentTarget.value)} /></label>}
          {progressItems.map(row => {
            const name = inventory.items.find(item => item.id === row.itemId)?.name ?? row.itemId;
            return <div key={row.itemId} className="branch-investigation-progress-row">
              <label>{name}<input aria-label={`${name}的线索提示`} placeholder="地点或其他提示（可选）" value={row.hint ?? ""}
                onChange={event => {
                  const hint = event.currentTarget.value;
                  setProgressItems(current => current.map(item => item.itemId === row.itemId ? { ...item, hint } : item));
                }} /></label>
              <button type="button" aria-label={`从清单移除${name}`}
                onClick={() => setProgressItems(current => current.filter(item => item.itemId !== row.itemId))}>移除</button>
            </div>;
          })}
          {available.length > 0 && <label>添加到清单<select aria-label="添加到清单" value="" onChange={event => {
            const itemId = event.currentTarget.value;
            if (itemId) setProgressItems(current => [...current, { itemId }]);
          }}>
            <option value="">选择一个道具</option>
            {available.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>}
        </details>}
      </div>}
    </div>
    {editingLayout && next && <FieldLayoutDialog source={next} image={preview} options={options}
      renderProp={id=>{
        const prop=points[id]?.prop;
        return prop && <ScenePropPreview reader={reader} angle={prop.angle}
          source={images.find(row=>(row.assetId ?? row.id)===prop.image)?.source as JsonObject | undefined}/>;
      }}
      name={project.scenes.find(scene=>scene.id===scope.sceneId)?.title ?? "调查现场"} flags={booleanVariables} items={inventory.items}
      onApply={value=>{setFree(value);setEditingLayout(false);setError("");}}
      onClose={()=>setEditingLayout(false)}/>}
    {editingReading && point && <InvestigationReadingDialog name={options.find(option => option.id === selected)?.label ?? selected}
      image={preview} project={project} reader={reader} initial={point.detail} onClose={() => setEditingReading(false)} onApply={detail => {
        setDetail(detail); setEditingReading(false);
      }} />}
    {editingRevisit && point && <InvestigationReadingDialog name={options.find(option => option.id === selected)?.label ?? selected}
      project={project} reader={reader} image={preview} initial={point.revisit?.detail} onClose={()=>setEditingRevisit(false)}
      revisit={{initial:point.revisit, items:inventory.items, flags:booleanVariables, hasCommands:!!point.actions?.length, save:rule=>{
        const {revisit:_old,...rest} = point;
        setPoints(rows=>({...rows,[selected]:rule ? {...rest,revisit:rule} : rest}));
        setEditingRevisit(false);
      }}}/>}
    {editingActions && point && <InvestigationObjectActionsDialog owner={selected}
      options={options.filter(row => row.id === selected || !points[row.id] && !routes.includes(row.id) && !Object.hasOwn(topics,row.id) &&
        row.id !== evidenceOption && row.id !== presentOption)}
      initial={point.actions} onClose={() => setEditingActions(false)} onApply={actions => {
        const {actions:_old,...rest} = point;
        setPoints(rows => ({...rows,[selected]:actions ? {...rest,actions} : rest}));
        setEditingActions(false);
      }}/>}
  </WorkspaceDialog>;
}
