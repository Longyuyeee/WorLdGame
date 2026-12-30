import { useEffect, useMemo, useState } from "react";
import {
  defaultGameplayRegions, defaultInvestigationWindow, defaultItemBookWindow, defaultTestimonyWindow,
  gameplayAlignments, gameplayButtonCatalog, gameplayButtonIcons, gameplayButtonRegion,
  gameplayButtonFeedbackPhase, defaultWebLayoutMotionCue, WEB_LAYOUT_MOTION_PRESETS,
  gameplayControlLook, gameplayProfile, gameplayRegions, gameplaySurfaces, gameplayWindowRegions,
  testimonyShortcuts, testimonyShortcutOptions, testimonyStatementLayouts, testimonyWindowHeight, witnessColors,
  DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, WEB_LAYOUT_VISUAL_STATES, webPlayerCoverAssets,
  type GameplayButtonId, type GameplayButtonLook, type ItemTileProfile, type WebLayoutVisualState,
  type CanonicalProject, type GameplayDevice, type GameplayProfiles, type GameplayRegion, type GameplaySurface, type GameplayWindowLayout,
  type TestimonyAction, type TestimonyShortcut, type TestimonyStatementLayout, type JsonObject,
  type WebLayoutMotionPreset,
} from "@world-studio/project-domain";
import { GameplayActionButton, GameplayRegionGrid } from "@world-studio/player-shell";
import type { BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import type { AppearanceLocation } from "./appearance-navigation";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ItemBookTilesEditor } from "./ItemBookTilesEditor";
import { GameplayWindowBoardEditor } from "./GameplayWindowBoardEditor";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { useAppearanceFlowAssets } from "./use-appearance-flow-assets";
import "./styles/gameplay-layout.css";

const examples: Record<GameplaySurface, Readonly<Record<string, string>>> = {
  investigation: {
    heading: "值班室 · 现场调查", return: "返回现场", views: "主视角　·　登记簿近景",
    picture: "调查图上的热点会随画面移动", pan: "向左观察　━━━○━━　向右观察", hotspots: "显示全部热点",
  },
  itemBook: {
    heading: "夜班手记", return: "阅读菜单　·　返回原句", filters: "持有道具　·　道具档案",
    targets: "值班员　·　交接柜台", items: "维修记录　·　值班钥匙", detail: "维修记录\n夹页里留着交接人的签字。",
    confirm: "出示道具",
  },
  testimony: { commands: "追问　·　出示", navigation: "上一句　·　下一句", return: "查看证物　·　返回证词列表" },
};
const colorFields = [
  ["fill", "背景", "#e0b868"], ["ink", "文字", "#26231c"],
  ["edge", "边框", "#f6d078"], ["activeFill", "互动背景", "#f6d078"],
] as const;
const buttonLabel = (action: { id: GameplayButtonId; label: string }) =>
  action.id === "confirmKeep" ? "确认出示 · 保留道具" : action.id === "confirmConsume" ? "确认使用 · 消耗道具" : action.label;
const stateLabels: Record<WebLayoutVisualState, string> = {
  normal: "常态", hover: "悬停", pressed: "按下", selected: "选中", disabled: "禁用",
};
const previewBaseSkin = defaultWebPlayerSkin();

function useGameplayExample(project: CanonicalProject, reader: AssetLibraryReader | null, surface: GameplaySurface) {
  const authoredStatement = useMemo(() => {
    if (surface !== "testimony") return undefined;
    for (const script of Object.values(project.scripts)) {
      const bindings = script.preservedFields?.testimonyChoiceBindings;
      if (!bindings || typeof bindings !== "object" || Array.isArray(bindings)) continue;
      const choice = script.statements.find(row => row.kind === "choice" && typeof row.id === "string" && Object.hasOwn(bindings, row.id));
      if (typeof choice?.prompt === "string") return choice.prompt;
    }
    return undefined;
  }, [project.scripts, surface]);
  const recipes = surface !== "itemBook" ? project.chapters.flatMap(chapter => {
    const recipe = chapter.preservedFields?.interactiveCaseV1 as JsonObject | undefined;
    const rows = surface === "testimony" ? recipe?.rounds : recipe?.places;
    return Array.isArray(rows) ? rows as JsonObject[] : [];
  }) : [];
  const places = recipes.filter(place => typeof place?.image === "string" && place.image);
  const place = places.find(row => row.investigationPanorama) ?? places[0];
  const source = project.assets.assets.find(row => (row.assetId ?? row.id) === place?.image)?.source as JsonObject | undefined;
  const digest = typeof source?.digest === "string" ? source.digest as BlobDigest : undefined;
  const mimeType = typeof source?.mimeType === "string" && source.mimeType.startsWith("image/") ? source.mimeType : undefined;
  const [art, setArt] = useState<{ digest: BlobDigest; url: string }>();
  useEffect(() => {
    if (!reader || !digest || !mimeType) return;
    let active = true;
    let url = "";
    void reader.read(digest).then(bytes => {
      if (!active || !bytes) return;
      url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
      setArt({ digest, url });
    }).catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [reader, digest, mimeType]);
  const lines = Array.isArray(place?.lines) ? place.lines as JsonObject[] : [];
  const lastLine = lines.at(-1);
  return { image: art?.digest === digest ? art?.url : undefined, place: typeof place?.name === "string" ? place.name : undefined,
    statement: authoredStatement ?? (typeof lastLine?.text === "string" ? lastLine.text : "墙上的钟敲了九下。") };
}

export function GameplayLayoutDialog({ surface, initial, initialButton, project, reader, onClose, onApply }: {
  readonly surface: GameplaySurface;
  readonly initial: GameplayProfiles | undefined;
  readonly initialButton?: AppearanceLocation["gameplayButton"];
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly onClose: () => void;
  readonly onApply: (profiles: GameplayProfiles | undefined) => void;
}) {
  const [profiles, setProfiles] = useState<GameplayProfiles>(initial ?? {});
  const [device, setDevice] = useState<GameplayDevice>(initialButton?.device ?? "desktop");
  const firstRegion = gameplayRegions[surface][0].id;
  const [selection, setSelection] = useState<string>(firstRegion);
  const [dragging, setDragging] = useState<string>();
  const [mode, setMode] = useState<"regions" | "buttons" | "tiles" | "window">(initialButton ? "buttons" : "regions");
  const [bookWindowMode, setBookWindowMode] = useState<"browse" | "submit">("browse");
  const submitting = surface === "itemBook" && bookWindowMode === "submit";
  const windowKey = submitting ? "submissionWindows" : "windows";
  const currentWindow = profiles[windowKey]?.[device];
  const actions = gameplayButtonCatalog(surface);
  const [actionId, setActionId] = useState<GameplayButtonId>(initialButton?.action ?? actions[0]!.id);
  const [buttonTab, setButtonTab] = useState<"style" | "images" | "motion">(initialButton ? "images" : "style");
  const [feedbackExample, setFeedbackExample] = useState<{ action: GameplayButtonId; device: GameplayDevice; serial: number }>();
  const [sampleState, setSampleState] = useState<WebLayoutVisualState>(
    initialButton?.state ?? (initialButton?.action === "inspectRecorded" ? "disabled" : "normal"));
  const action = actions.find(row => row.id === actionId)!;
  const inspectionButton = action.region === "inspection";
  const inspectionActions = actions.filter(row => row.region === "inspection");
  const investigation = useGameplayExample(project, reader, surface);
  const shortcuts = testimonyShortcuts(profiles);
  const statementLayout = surface === "testimony" ? profiles.statementLayout : undefined;
  const witnessPalette = { ...witnessColors, ...profiles.witnessColors };
  const shortcutAction = surface === "testimony" ? actionId as TestimonyAction : undefined;
  const regions = gameplayProfile(profiles, device) ?? defaultGameplayRegions(surface, device);
  const regionId = mode === "buttons" ? gameplayButtonRegion(actionId) :
    regions.some(region => region.id === selection) ? selection : firstRegion;
  const index = regions.findIndex(region => region.id === regionId);
  const selected = regions[index];
  const labelOf = (id: string) => gameplayRegions[surface].find(region => region.id === id)?.label ??
    actions.find(row => gameplayButtonRegion(row.id) === id)?.label ?? id;
  const localLook = profiles.buttonLooks?.[device]?.[actionId];
  const effectiveLook = gameplayControlLook(profiles, device, actionId);
  const feedbackPhase = gameplayButtonFeedbackPhase(actionId);
  const feedback = effectiveLook?.feedbackMotion;
  const images = webPlayerCoverAssets(project);
  const assetPreview = useAppearanceFlowAssets({
    ...DEFAULT_WEB_PLAYER_APPEARANCE,
    skin: { ...previewBaseSkin, gameplayLayouts: { [surface]: {
      buttonLooks: { desktop: Object.fromEntries(actions.map(row => [row.id, gameplayControlLook(profiles, device, row.id) ?? {}])) },
    } } },
  }, project, [], reader);
  function imageOptions(value: string | undefined, clearLabel: string) {
    return <>
      <option value="$inherit">{device === "mobile" ? "跟随横屏或默认" : "沿用默认"}</option>
      <option value="">{clearLabel}</option>
      {value && !images.some(asset => (asset.assetId ?? asset.id) === value) && <option value={value}>图片缺失 · {value}</option>}
      {images.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
        {String(asset.displayName ?? asset.assetId ?? asset.id)}
      </option>)}
    </>;
  }
  const change = (next: readonly GameplayRegion[]) => setProfiles({ ...profiles, [device]: next });
  function move(id: string, to: number) {
    const from = regions.findIndex(region => region.id === id);
    if (from < 0 || to < 0 || to >= regions.length || from === to) return;
    const next = [...regions];
    const [region] = next.splice(from, 1);
    next.splice(to, 0, region!);
    change(next);
    setSelection(id);
  }
  function editLook<K extends keyof GameplayButtonLook>(key: K, value: GameplayButtonLook[K] | undefined) {
    if (key === "feedbackMotion") setFeedbackExample(undefined);
    const next = { ...localLook };
    if (value === undefined) delete next[key];
    else Object.assign(next, { [key]: value });
    saveLook(Object.keys(next).length ? next : undefined);
  }
  function saveLook(next: GameplayButtonLook | undefined) {
    const { buttonLooks, ...rest } = profiles;
    const byDevice = { ...buttonLooks };
    const byButton = { ...buttonLooks?.[device] };
    if (next) byButton[actionId] = next;
    else delete byButton[actionId];
    if (Object.keys(byButton).length) byDevice[device] = byButton;
    else delete byDevice[device];
    setProfiles({ ...rest, ...(Object.keys(byDevice).length ? { buttonLooks: byDevice } : {}) });
  }
  function placeSeparately(enabled: boolean) {
    const id = gameplayButtonRegion(actionId);
    if (!enabled) {
      change(regions.filter(region => region.id !== id));
      setSelection(action.region);
      return;
    }
    const next = [...regions];
    const anchor = regions.findIndex(region => region.id === action.region);
    next.splice(anchor + 1, 0, { id, columns: device === "mobile" ? 12 : 4, align: "fill" });
    change(next);
    setSelection(id);
  }
  function reset() {
    const next = { ...profiles };
    delete next[device];
    setProfiles(next);
  }
  function setTileProfile(profile: ItemTileProfile | undefined) {
    const { itemTiles, ...rest } = profiles;
    const next = { ...itemTiles };
    if (profile) next[device] = profile;
    else delete next[device];
    setProfiles({ ...rest, ...(Object.keys(next).length ? { itemTiles: next } : {}) });
  }
  function setWindowProfile(layout: GameplayWindowLayout | undefined) {
    setProfiles(previous => {
      const { [windowKey]: existing, ...rest } = previous;
      const next = { ...existing };
      if (layout) next[device] = layout;
      else delete next[device];
      return { ...rest, ...(Object.keys(next).length ? { [windowKey]: next } : {}) };
    });
  }
  const changed = JSON.stringify(initial ?? {}) !== JSON.stringify(profiles);
  const detachedAction = (region: string) => actions.find(row => gameplayButtonRegion(row.id) === region);
  const isSampleAction = (id: GameplayButtonId) => id !== (actionId === "confirmConsume" ? "confirmKeep" : "confirmConsume");
  function selectAction(id: GameplayButtonId) {
    if (id === actionId) return;
    setFeedbackExample(undefined);
    if (buttonTab === "motion" && !gameplayButtonFeedbackPhase(id)) setButtonTab("style");
    if (id === "inspectRecorded") setSampleState("disabled");
    else if (actionId === "inspectRecorded") setSampleState("normal");
    setActionId(id);
  }
  function sampleButton(row: typeof action) {
    return <GameplayActionButton key={row.id} action={row.id} look={gameplayControlLook(profiles, device, row.id)}
      media={assetPreview.media} previewState={row.id === actionId ? sampleState : row.id === "inspectRecorded" ? "disabled" : "normal"}
      feedbackPreview={feedbackExample?.action === row.id && feedbackExample.device === device ? feedbackExample.serial : undefined}
      className="gameplay-layout-sample-button" aria-current={row.id === actionId || undefined}
      onClick={() => selectAction(row.id)}>
      {row.label}
    </GameplayActionButton>;
  }
  function buttonPreview(id: string) {
    const button = detachedAction(id);
    if (button) return isSampleAction(button.id) ? sampleButton(button) : null;
    const inline = actions.filter(row => row.region === id && isSampleAction(row.id) &&
      !regions.some(region => region.id === gameplayButtonRegion(row.id)));
    const notes = id === "heading" || id === "picture" || id === "views" || id === "targets" || id === "items" || id === "detail";
    if (!inline.length && !notes && id === "return") return null;
    return <div className="gameplay-layout-button-card">
      {id === "picture" && investigation.image && <img src={investigation.image} alt="" draggable={false}/>}
      <strong>{labelOf(id)}</strong>
      {notes && <span>{id === "heading" && investigation.place ? investigation.place + " · 现场调查" : examples[surface][id]}</span>}
      {id === "confirm" && <span>{actionId === "confirmConsume" ? "确认后消耗 1 件" : "确认后保留这件道具"}</span>}
      {inline.length > 0 && <div className="gameplay-layout-sample-buttons">{inline.map(sampleButton)}</div>}
    </div>;
  }
  function windowSamples() {
    const arranged = gameplayWindowRegions(surface, profiles, device, submitting) ?? regions;
    const actionText = (id: GameplayButtonId) => gameplayControlLook(profiles, device, id)?.label ||
      actions.find(row => row.id === id)!.label;
    const inlineText = (id: GameplayButtonId) => arranged.some(region => region.id === gameplayButtonRegion(id)) ? "" : actionText(id);
    const samples: Readonly<Record<string, string | undefined>> = surface === "investigation" ? {
      ...examples.investigation,
      heading: investigation.place ? `${investigation.place} · 现场调查` : examples.investigation.heading,
      return: inlineText("investigationBack") || "已放到独立位置",
      pan: [inlineText("panLeft"), "横向视野", inlineText("panRight")].filter(Boolean).join(" · "),
      hotspots: inlineText("revealHotspots") || "调查操作提示",
    } : surface === "itemBook" ? {
      ...examples.itemBook,
      heading: submitting ? "夜班手记 · 选出能核对交接时间的记录" : examples.itemBook.heading,
      return: [inlineText("bookMenu"), inlineText("bookBack")].filter(Boolean).join(" · ") || "已放到独立位置",
      filters: [inlineText("bookHeld"), !submitting && inlineText("bookArchive"),
        inlineText("bookProfiles"), !submitting && "档案分类"].filter(Boolean).join(" · "),
      confirm: ["保留或扣除道具", inlineText("confirmKeep"), inlineText("confirmConsume")].filter(Boolean).join(" · "),
    } : {
      commands: [inlineText("testimonyPress"), inlineText("testimonyPresent")].filter(Boolean).join(" · "),
      navigation: [inlineText("testimonyPrevious"), inlineText("testimonyNext")].filter(Boolean).join(" · "),
      return: [inlineText("testimonyReview"), inlineText("testimonyList")].filter(Boolean).join(" · ") || "已放到独立位置",
    };
    const inactive = surface === "itemBook" && !submitting ? ["targets", "confirm"] : [];
    return [
      ...gameplayRegions[surface].filter(region => !inactive.includes(region.id)).map(region => ({
        ...region, label: region.id === "confirm" ? "道具使用提示" : region.label, sample: samples[region.id] ?? "",
      })),
      ...actions.filter(row => row.region !== "inspection" &&
        !inactive.includes(row.region) && !(submitting && row.id === "bookArchive")).map(row => ({
        id: gameplayButtonRegion(row.id), label: buttonLabel(row), sample: surface === "testimony"
          ? [actionText(row.id), shortcuts[row.id as TestimonyAction] && testimonyShortcutOptions[shortcuts[row.id as TestimonyAction]]].filter(Boolean).join(" · ")
          : actionText(row.id),
      })),
    ];
  }
  const previewTools = <>
    <div className="gameplay-layout-device" role="group" aria-label="预览设备">
      <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>横屏</button>
      <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>手机</button>
      <small>{mode === "window" ? submitting && !currentWindow ? "跟随浏览道具" : currentWindow?.enabled ? "自由摆放" : "常规布局" :
        mode === "tiles" ? profiles.itemTiles?.[device]?.board?.enabled ? "自由摆放" :
        profiles.itemTiles?.[device] ? "道具网格" : "原有列表" :
        profiles[device] || statementLayout ? "自定义布局" : device === "mobile" && profiles.desktop ? "跟随横屏顺序 · 单列" : "默认布局"}</small>
    </div>
    <div className="gameplay-layout-toolbar">
      <div className="gameplay-layout-device" role="group" aria-label="编辑内容">
        <button type="button" aria-pressed={mode === "regions"} onClick={() => setMode("regions")}>区域布局</button>
        <button type="button" aria-pressed={mode === "buttons"} onClick={() => setMode("buttons")}>单个按钮</button>
        {surface === "itemBook" && <button type="button" aria-pressed={mode === "tiles"} onClick={() => setMode("tiles")}>道具格</button>}
        <button type="button" aria-pressed={mode === "window"} onClick={() => setMode("window")}>自由布局</button>
      </div>
      {surface === "itemBook" && mode === "window" && <div className="gameplay-layout-device" role="group" aria-label="道具册场景">
        <button type="button" aria-pressed={!submitting} onClick={() => setBookWindowMode("browse")}>浏览道具</button>
        <button type="button" aria-pressed={submitting} onClick={() => setBookWindowMode("submit")}>出示或使用</button>
      </div>}
    </div>
  </>;

  return <WorkspaceDialog title={gameplaySurfaces[surface]} location="页面工作台 · 玩法页面" className="gameplay-layout-dialog"
    onClose={onClose} closeLabel="关闭布局" initialFocusLabel={initialButton
      ? initialButton.state ? `${stateLabels[initialButton.state]}贴图` : "按钮图标图片" : undefined}
    footer={<footer className="gameplay-layout-footer"><button type="button" onClick={onClose}>取消</button><button type="button" className="gameplay-layout-adopt"
      disabled={!changed} onClick={() => onApply(Object.keys(profiles).length ? profiles : undefined)}>采用布局</button></footer>}>
    {mode === "tiles" ? <ItemBookTilesEditor controls={previewTools} project={project} reader={reader} device={device}
      current={profiles.itemTiles?.[device]} onChange={setTileProfile}/> :
    mode === "window" ? <GameplayWindowBoardEditor controls={previewTools} device={device}
      image={investigation.image} current={currentWindow}
      preset={surface === "investigation" ? defaultInvestigationWindow(device) : surface === "testimony" ? defaultTestimonyWindow(device) : defaultItemBookWindow(device, submitting)}
      inheritance={submitting ? { layout: profiles.windows?.[device] } : undefined}
      previewLabel={surface === "investigation" ? "调查窗口预览" : surface === "testimony" ? "盘问操作预览" : "道具册窗口预览"}
      initialRegion={surface === "investigation" ? "picture" : surface === "testimony" ? "navigation" : "detail"}
      {...(surface === "testimony" ? { heightLimits: testimonyWindowHeight, context: <div className="gameplay-testimony-preview-context">
        {investigation.image && <img src={investigation.image} alt="" draggable={false}/>}
        <p>{investigation.statement}</p>
      </div> } : {})}
      regions={windowSamples()} onChange={setWindowProfile}/> :
    <div className="gameplay-layout-workspace">
      <section aria-label="布局预览" className="gameplay-layout-preview">
        {previewTools}
        {surface === "testimony" && mode === "regions" && <label className="gameplay-statement-layout-control">证词与操作区
          <select aria-label="证词与操作区" value={statementLayout ?? ""} onChange={event => {
            const next = event.currentTarget.value as TestimonyStatementLayout | "";
            setProfiles(({ statementLayout: _old, ...current }) => next ? { ...current, statementLayout: next } : current);
          }}>
            <option value="">沿用原有布局</option>
            {Object.entries(testimonyStatementLayouts).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>}
        {mode === "regions" && statementLayout === "witness" && <div className="gameplay-witness-colors">
          {(Object.entries({text:"证词文字",plate:"姓名牌",panel:"对白底色",gauge:"机会计量"}) as [keyof typeof witnessColors,string][]).map(([key, label]) =>
            <label key={key}>{label}<input type="color" value={witnessPalette[key]} onChange={event => {
              const value = event.currentTarget.value;
              setProfiles(current => ({...current, witnessColors:{...current.witnessColors,[key]:value}}));
            }}/></label>)}
          {profiles.witnessColors && <button type="button" onClick={() => setProfiles(({witnessColors:_colors,...rest}) => rest)}>恢复默认配色</button>}
        </div>}
        <div className="gameplay-layout-stage" data-device={device} data-edit-mode={mode}
          data-statement-layout={mode === "regions" ? statementLayout : undefined}>
          {mode === "regions" && statementLayout === "witness" ? <div className="gameplay-witness-preview" style={{backgroundColor:witnessPalette.panel,color:witnessPalette.text}}>
            <span className="gameplay-witness-preview__gauge" style={{backgroundColor:witnessPalette.gauge}} aria-hidden="true"/>
            <strong style={{backgroundColor:witnessPalette.plate}}>证人</strong><span aria-hidden="true">«</span><p>{investigation.statement}</p><span aria-hidden="true">»</span>
          </div> : mode === "regions" && statementLayout && <div className="gameplay-testimony-statement-sample">
            <strong>当前证词</strong><p>{investigation.statement}</p>
          </div>}
          {mode === "buttons" && inspectionButton ? <div className="gameplay-layout-button-card">
            <strong>物证检查按钮</strong>
            <div className="gameplay-layout-sample-buttons">{inspectionActions.map(sampleButton)}</div>
          </div> : <GameplayRegionGrid regions={regions} renderRegion={id => mode === "buttons" ? buttonPreview(id) : <button type="button" draggable
            className="gameplay-layout-region-card" data-preview-region={id} aria-label={labelOf(id)}
            aria-pressed={selection === id} onClick={() => setSelection(id)}
            onDragStart={event => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", id);
              setSelection(id);
              setDragging(id);
            }} onDragOver={event => {
              if (dragging && dragging !== id) event.preventDefault();
            }} onDrop={event => {
              event.preventDefault();
              if (dragging) move(dragging, regions.findIndex(region => region.id === id));
              setDragging(undefined);
            }} onDragEnd={() => setDragging(undefined)}>
            {id === "picture" && investigation.image && <img src={investigation.image} alt="" draggable={false}/>}
            <strong>{labelOf(id)}</strong>
            <span>{id === "heading" && investigation.place ? investigation.place + " · 现场调查" :
              detachedAction(id) ? gameplayControlLook(profiles, device, detachedAction(id)!.id)?.label ?? labelOf(id) : examples[surface][id]}</span>
          </button>} />}
        </div>
        <small>{mode === "buttons" && inspectionButton ? "检查窗的插画和说明排布可在共享道具中调整。" :
          surface === "testimony" ? "仅显示当前证词可用的操作。窄屏上证词会排在操作区上方。" :
            "未出现的区域会自动收起。例如只在出示或使用时显示确认按钮。"}</small>
      </section>
      <section className="gameplay-layout-inspector" aria-label={mode === "buttons" ? "按钮设置" : "区域设置"}>
        {mode === "buttons" ? <>
          <label>当前按钮<select aria-label="当前按钮" value={actionId} onChange={event => selectAction(event.target.value as GameplayButtonId)}>
            {actions.filter(row => row.region !== "inspection").map(row => <option key={row.id} value={row.id}>{buttonLabel(row)}</option>)}
            {inspectionActions.length > 0 && <optgroup label="物证检查">
              {inspectionActions.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
            </optgroup>}
          </select></label>
          <div className="gameplay-layout-device" role="group" aria-label="按钮编辑内容">
            <button type="button" aria-pressed={buttonTab === "style"} onClick={() => setButtonTab("style")}>{inspectionButton ? "外观" : "外观与位置"}</button>
            <button type="button" aria-pressed={buttonTab === "images"} onClick={() => setButtonTab("images")}>图标与贴图</button>
            {feedbackPhase && <button type="button" aria-pressed={buttonTab === "motion"} onClick={() => setButtonTab("motion")}>动效</button>}
          </div>
          {actionId === "inspectRecorded" && <small>记录完成后显示这个按钮，玩家界面使用禁用状态。</small>}
          {buttonTab === "motion" && feedbackPhase ? <>
            <label>{feedbackPhase === "click" ? "点击动效" : "成功提示动效"}
              <select aria-label="检查按钮动效" value={localLook?.feedbackMotion === false ? "off" : localLook?.feedbackMotion?.preset ?? "inherit"}
                onChange={event => {
                  const value = event.currentTarget.value;
                  editLook("feedbackMotion", value === "inherit" ? undefined : value === "off" ? false :
                    defaultWebLayoutMotionCue(feedbackPhase, value as WebLayoutMotionPreset));
                }}>
                <option value="inherit">{device === "mobile" ? "跟随横屏" : "沿用默认"}</option>
                <option value="off">关闭动效</option>
                {Object.entries(WEB_LAYOUT_MOTION_PRESETS[feedbackPhase]).filter(([id]) => id !== "custom" || feedback && feedback.preset === "custom")
                  .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            {feedback && <>
              <ReadingEffectNumberField label="动效时长（毫秒）" min={100} max={4000} value={feedback.duration} onChange={value => {
                if (Number.isInteger(value) && value >= 100 && value <= 4000) editLook("feedbackMotion", { ...feedback, duration: value });
              }} />
              <ReadingEffectNumberField label="动效强度（%）" min={0} max={100} value={feedback.strength} onChange={value => {
                if (Number.isInteger(value) && value >= 0 && value <= 100) editLook("feedbackMotion", { ...feedback, strength: value });
              }} />
              <button type="button" onClick={() => setFeedbackExample(current => ({
                action: actionId, device, serial: (current?.serial ?? 0) + 1,
              }))}>播放动效</button>
            </>}
            <small>{feedbackPhase === "click" ? "鼠标、触屏或键盘激活时播放。" : "每次成功记录时播放一次，回看已记录线索时不重播。"}</small>
          </> : buttonTab === "images" ? <>
            <label>图标图片<select aria-label="按钮图标图片" value={localLook?.iconAssetId ?? "$inherit"} onChange={event =>
              editLook("iconAssetId", event.target.value === "$inherit" ? undefined : event.target.value)}>
              {imageOptions(localLook?.iconAssetId, "不使用图片图标")}
            </select></label>
            <div className="gameplay-layout-image-states" role="group" aria-label="贴图状态">
              {WEB_LAYOUT_VISUAL_STATES.map(state => <button type="button" key={state} aria-pressed={sampleState === state}
                onClick={() => setSampleState(state)}>{stateLabels[state]}</button>)}
            </div>
            <label>{stateLabels[sampleState]}贴图<select aria-label={`${stateLabels[sampleState]}贴图`}
              value={localLook?.textures?.[sampleState] ?? "$inherit"} onChange={event => {
                const next = { ...localLook?.textures };
                if (event.target.value === "$inherit") delete next[sampleState];
                else next[sampleState] = event.target.value;
                editLook("textures", Object.keys(next).length ? next : undefined);
              }}>
              {imageOptions(localLook?.textures?.[sampleState], "此状态不用贴图")}
            </select></label>
            <label>贴图适应<select aria-label="贴图适应" value={localLook?.imageFit ?? ""} onChange={event =>
              editLook("imageFit", (event.target.value || undefined) as GameplayButtonLook["imageFit"])}>
              <option value="">沿用默认</option><option value="stretch">拉伸填满</option>
              <option value="cover">等比铺满</option><option value="contain">等比完整</option>
            </select></label>
            <small>图片来自素材库。未指定的状态沿用常态图片。手机可覆盖横屏的任一状态。</small>
            {assetPreview.error && <small role="status">{assetPreview.error}</small>}
          </> : <>
          <label>自定义文字<input aria-label="自定义文字" value={localLook?.label ?? ""} placeholder={effectiveLook?.label || action.label}
            maxLength={48} onChange={event => editLook("label", event.target.value.trim() ? event.target.value : undefined)}/></label>
          {shortcutAction && <label>键盘快捷键<select aria-label="键盘快捷键" value={shortcuts[shortcutAction]} onChange={event => {
            const key = event.target.value as TestimonyShortcut;
            setProfiles(previous => ({ ...previous, shortcuts: { ...previous.shortcuts, [shortcutAction]: key } }));
          }}>
            {Object.entries(testimonyShortcutOptions).map(([key, label]) => {
              const conflict = key && actions.find(row => row.id !== shortcutAction && shortcuts[row.id as TestimonyAction] === key);
              return <option key={key} value={key} disabled={!!conflict}>{label}{conflict ? ` · 已绑定${conflict.label}` : ""}</option>;
            })}
          </select></label>}
          <label>图标<select aria-label="按钮图标" value={localLook?.icon ?? ""} onChange={event =>
            editLook("icon", (event.target.value || undefined) as GameplayButtonLook["icon"])}>
            <option value="">{device === "mobile" ? "跟随横屏" : "沿用默认"}</option>
            <option value="none">无图标</option>
            {Object.entries(gameplayButtonIcons).filter(([id]) => id !== "none").map(([id, icon]) =>
              <option key={id} value={id}>{icon}</option>)}
          </select></label>
          <fieldset className="gameplay-layout-colors">
            <legend>按钮配色</legend>
            {colorFields.map(([field, name, fallback]) => <div key={field}>
              <label className="gameplay-layout-check"><input type="checkbox" checked={localLook?.[field] !== undefined}
                aria-label={`自定义${name}配色`} onChange={event => editLook(field, event.target.checked ? effectiveLook?.[field] ?? fallback : undefined)}/>{name}</label>
              <input type="color" aria-label={`按钮${name}颜色`} disabled={!localLook?.[field]}
                value={effectiveLook?.[field] ?? fallback} onChange={event => editLook(field, event.target.value)}/>
            </div>)}
          </fieldset>
          <label>圆角<select aria-label="按钮圆角" value={localLook?.radius ?? ""} onChange={event =>
            editLook("radius", event.target.value ? Number(event.target.value) : undefined)}>
            <option value="">沿用</option>
            {[0, 4, 8, 12, 16, 24, 32].map(value => <option key={value} value={value}>{value} px</option>)}
          </select></label>
          {!inspectionButton && <label className="gameplay-layout-check"><input type="checkbox" aria-label="单独摆放" checked={!!selected}
            onChange={event => placeSeparately(event.target.checked)}/>单独摆放</label>}
          {localLook && <button type="button" onClick={() => saveLook(undefined)}>恢复该按钮样式</button>}
          </>}
        </> : <>
          <h3>{labelOf(selected?.id ?? firstRegion)}</h3>
          <p>拖动区域或用下面的按钮调整顺序。排不下的区域自动换行。</p>
        </>}
        {selected && (mode === "regions" || buttonTab === "style") && <>
        <label>占用宽度<select aria-label="占用宽度" value={selected.columns} onChange={event => {
          const columns = Number(event.target.value);
          change(regions.map(region => region.id === selected.id ? { ...region, columns } : region));
        }}>
          {Array.from({ length: 10 }, (_, index) => index + 3).map(columns =>
            <option key={columns} value={columns}>{columns} / 12{columns === 12 ? " · 整行" : ""}</option>)}
        </select></label>
        <div className="gameplay-layout-reorder">
          <button type="button" disabled={index === 0} onClick={() => move(selected.id, index - 1)}>往前移</button>
          <button type="button" disabled={index === regions.length - 1} onClick={() => move(selected.id, index + 1)}>往后移</button>
        </div>
        <label>区域对齐<select aria-label="区域对齐" value={selected.align} onChange={event => {
          const align = event.target.value as GameplayRegion["align"];
          change(regions.map(region => region.id === selected.id ? { ...region, align } : region));
        }}>
          {Object.entries(gameplayAlignments).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        </>}
        {mode === "regions" && <button type="button" disabled={!profiles[device]} onClick={() => {
          reset();
          setSelection(firstRegion);
        }}>恢复该设备的默认布局</button>}
      </section>
    </div>}
  </WorkspaceDialog>;
}
