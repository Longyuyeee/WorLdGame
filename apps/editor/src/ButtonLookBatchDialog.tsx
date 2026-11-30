import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  applyWebPlayerAppearance, webButtonLookPreviewId, webReadingToolbarPreviewId, webReadingToolbarState, webSaveButtonSample, webSaveButtonScopeKey,
  isWebButtonLooks, WEB_BUTTON_LOOK_LIMIT, WEB_LAYOUT_VISUAL_STATES, WEB_READING_TOOLBAR_STATES, WEB_SAVE_BUTTON_ACTIONS, WEB_SAVE_BUTTON_DEFAULT_SCOPE, WEB_SAVE_BUTTON_KINDS, WEB_SAVE_BUTTON_SAMPLES,
  type CanonicalProject, type WebButtonLookPreset, type WebButtonTakeProfile, type WebButtonTakeRow, type WebLayoutVisualState, type WebPlayerAppearance, type WebPlayerSkin,
  type WebSaveButtonSample, type WebSaveButtonScope,
} from "@world-studio/project-domain";
import {
  buttonLookSource, buttonLookStateFields, BUTTON_LOOK_FIELDS, BUTTON_LOOK_TARGETS,
  BUTTON_FEEDBACK_LABELS, BUTTON_FEEDBACK_PHASES, withButtonLookLibrary, type ButtonLookTarget,
} from "./button-look-authoring";
import {
  applyButtonLookBatch, batchButtonSource, buttonTargetTakeKey, contextButtonStylePreview, emptyButtonTargetTake, EMPTY_BUTTON_FIELDS, matchingButtonStateTakes,
  type BatchButtonTarget, type ButtonStateTake, type ButtonTargetTake, type ContextButtonTarget,
} from "./button-look-batch";
import { SaveButtonScopeControls } from "./SaveButtonScopeControls";
import { LayoutPresetNarrowSwitch, type LayoutPresetPanel } from "./LayoutPresetNarrowSwitch";
import { LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { PlayerSkinPreview } from "./player-skin-preview";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import type { AssetLibraryReader } from "./asset-library-card";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import { ButtonLookPackageDialog } from "./ButtonLookPackageDialog";
import { ButtonTakeProfiles } from "./ButtonTakeProfiles";
import { restoreButtonTakeRow, withButtonTakeProfiles } from "./button-look-take-profiles";
import "./styles/button-look-reuse.css";

const targetKeys = ["titleStart", "menu", "artwork"] as const;
const styleKeys = Object.keys(BUTTON_LOOK_FIELDS) as (keyof typeof BUTTON_LOOK_FIELDS)[];
const targetLabel = (row: BatchButtonTarget) => {
  if (row.target === "choiceOption" || row.target === "customButton") return row.label;
  if (row.target !== "saveAction") return BUTTON_LOOK_TARGETS[row.target];
  const { kind, action } = row.scope;
  return `${kind === "all" ? "所有槽位" : WEB_SAVE_BUTTON_KINDS[kind] + "槽位"} · ${action === "all" ? "所有操作" : WEB_SAVE_BUTTON_ACTIONS[action]}`;
};
function describe(field: keyof typeof BUTTON_LOOK_FIELDS, value: unknown, project: CanonicalProject) {
  if (value === undefined) return "继承";
  if (value === "") return "清除图片";
  if (typeof value === "object") return "已设置";
  const id = typeof value === "string" && (field === "imageAssetId" ? value : field === "font" && value.startsWith("asset:") ? value.slice(6) : undefined);
  const asset = id ? project.assets.assets.find(row => (row.assetId ?? row.id) === id) : undefined;
  return String(asset?.displayName ?? value);
}
const fieldCount = (row: ButtonTargetTake) => Object.values(row.states).reduce((sum, take) => sum + take.fields.size, row.feedback.size);

function contextOptions(targets: readonly BatchButtonTarget[]) {
  const groups = new Map<string, BatchButtonTarget[]>();
  for (const row of targets) {
    const group = row.target === "choiceOption" ? row.branchLabel : row.target === "customButton" ? "当前页面按钮"
      : row.target === "saveAction" ? "存读档范围" : "阅读快捷按钮";
    const entries = groups.get(group);
    if (entries) entries.push(row);
    else groups.set(group, [row]);
  }
  return [...groups].map(([label, rows]) => <optgroup key={label} label={label}>
    {rows.map(row => <option key={buttonTargetTakeKey(row)} value={buttonTargetTakeKey(row)}>{targetLabel(row)}</option>)}
  </optgroup>);
}

export interface ButtonLookTransfer {
  readonly project: CanonicalProject;
  readonly commit: CommitSkinImport;
  readonly blocked?: boolean | undefined;
  readonly onImported?: ((next: CanonicalProject, preset: WebButtonLookPreset, target: ContextButtonTarget, state: WebLayoutVisualState, open: boolean) => void) | undefined;
}

export function ButtonLookBatchDialog({ project, appearance, reader, initialTarget = "titleStart", initialSource, initialState, initialViewport, initialSaveScope, context, standalone, transfer, onApply, onClose }: {
  project: CanonicalProject; appearance: WebPlayerAppearance & { skin: WebPlayerSkin }; reader: AssetLibraryReader | null;
  initialTarget?: ButtonLookTarget; initialSource?: string | undefined; initialState?: WebLayoutVisualState | undefined;
  initialViewport?: PreviewViewportSize | undefined; initialSaveScope?: WebSaveButtonScope | undefined; standalone?: WebPlayerSkin["libraryOnly"];
  context?: { targets: readonly BatchButtonTarget[]; initialKeys: readonly string[]; activeKey?: string | undefined };
  transfer?: ButtonLookTransfer | undefined;
  onApply: (skin: WebPlayerSkin) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const skin = appearance.skin;
  const contextual = context?.targets.some(row=>row.target==="choiceOption" || row.target==="customButton");
  const states = contextual ? WEB_LAYOUT_VISUAL_STATES : WEB_READING_TOOLBAR_STATES;
  const startState = contextual ? initialState ?? "normal" : webReadingToolbarState(initialState ?? "normal");
  const startTargets = context ? context.targets.filter(row => context.initialKeys.includes(buttonTargetTakeKey(row)))
    : [{ target: initialTarget, scope: initialSaveScope ?? WEB_SAVE_BUTTON_DEFAULT_SCOPE }];
  const sourceTargets = contextual ? context?.targets : undefined;
  const choicePresets = useMemo(() => sourceTargets?.[0]?.target === "choiceOption"
    ? skin.readingObjectPresets?.filter(row => row.target === "choice" && row.object.appearance) ?? [] : [], [sourceTargets, skin.readingObjectPresets]);
  const [source, setSource] = useState(() => initialSource ?? (context
    ? skin.buttonLooks?.favoritePresetIds?.[0] ?? skin.buttonLooks?.presets?.[0]?.id ?? (choicePresets[0] ? "reading:" + choicePresets[0].id : "titleStart")
    : initialTarget === "titleStart" ? "menu" : "titleStart"));
  const [sourceScope, setSourceScope] = useState(WEB_SAVE_BUTTON_DEFAULT_SCOPE);
  const [newScope, setNewScope] = useState(initialSaveScope ?? WEB_SAVE_BUTTON_DEFAULT_SCOPE);
  const [activeKey, setActiveKey] = useState(() => context?.activeKey ?? (startTargets[0] ? buttonTargetTakeKey(startTargets[0]) : ""));
  const [state, setState] = useState(startState);
  const [selection, setSelection] = useState<readonly ButtonTargetTake[]>(() => startTargets.map(emptyButtonTargetTake));
  const [targetToAdd, setTargetToAdd] = useState("");
  const [sample, setSample] = useState<WebSaveButtonSample>();
  const [before, setBefore] = useState(false);
  const [motion, setMotion] = useState<LayoutMotionPreview>();
  const [panel, setPanel] = useState<LayoutPresetPanel>("parameters");
  const [profilePreview, setProfilePreview] = useState<CanonicalProject>();
  const [profilePreviewError, setProfilePreviewError] = useState("");
  const [addedPresets, setAddedPresets] = useState<readonly WebButtonLookPreset[]>([]);
  const [profileDraft, setProfileDraft] = useState<readonly WebButtonTakeProfile[]>();
  const [templateName, setTemplateName] = useState("");
  const [templateMessage, setTemplateMessage] = useState("");
  const [packageOpen, setPackageOpen] = useState(false);
  const library = useMemo(() => [...skin.buttonLooks?.presets ?? [], ...addedPresets], [skin.buttonLooks?.presets, addedPresets]);
  const preset = library.find(row => row.id === source);
  const resolveLook = useCallback((id: string, scope: WebSaveButtonScope) => {
    if (Object.hasOwn(BUTTON_LOOK_TARGETS, id)) return buttonLookSource(skin, id as ButtonLookTarget, scope);
    const sourceTarget = sourceTargets?.find(row => buttonTargetTakeKey(row) === id);
    if (sourceTarget) return batchButtonSource(skin, sourceTarget);
    return library.find(row => row.id === id)?.look ?? choicePresets.find(row => "reading:" + row.id === id)?.object;
  }, [skin, sourceTargets, library, choicePresets]);
  const look = useMemo(() => resolveLook(source, sourceScope), [resolveLook, source, sourceScope]);
  const availableSources = useMemo(() => new Set([
    ...Object.keys(BUTTON_LOOK_TARGETS), ...library.map(row => row.id), ...choicePresets.map(row => "reading:" + row.id),
    ...sourceTargets?.map(buttonTargetTakeKey) ?? [],
  ]), [sourceTargets, library, choicePresets]);
  const active = selection.find(row => buttonTargetTakeKey(row) === activeKey) ?? selection[0];
  const previewTarget = active ?? startTargets[0] ?? { target: initialTarget, scope: WEB_SAVE_BUTTON_DEFAULT_SCOPE };
  const target = previewTarget.target;
  const scope = target === "saveAction" ? previewTarget.scope : WEB_SAVE_BUTTON_DEFAULT_SCOPE;
  const label = targetLabel(previewTarget);
  const sourceStates = context || look?.appearance?.selected ? WEB_LAYOUT_VISUAL_STATES : WEB_READING_TOOLBAR_STATES;
  const sourceState = active?.states[state]?.sourceState ?? (look?.appearance?.[state] ? state : sourceStates.find(id => look?.appearance?.[id]) ?? state);
  const currentFields = active?.states[state]?.fields ?? EMPTY_BUTTON_FIELDS;
  const fields = buttonLookStateFields(look, sourceState);
  const available = styleKeys.filter(key => fields[key] !== undefined);
  const feedbackOptions = target === "choiceOption" ? [] : BUTTON_FEEDBACK_PHASES.filter(phase => !!look?.feedback?.[phase]);
  const matchingStates = matchingButtonStateTakes(look, states);
  const base = useMemo(() => {
    const original = standalone ? { ...skin, libraryOnly: standalone } : skin;
    const withLibrary = addedPresets.length ? withButtonLookLibrary(original, [...original.buttonLooks?.presets ?? [], ...addedPresets]) : original;
    return profileDraft ? withButtonTakeProfiles(withLibrary, profileDraft) : withLibrary;
  }, [skin, standalone, addedPresets, profileDraft]);
  const original = useMemo(() => applyWebPlayerAppearance(project, { ...appearance, skin: base }), [project, appearance, base]);
  const review = useMemo<{ changed: number; skin?: WebPlayerSkin; project?: CanonicalProject; error?: string }>(() => {
    try {
      const result = applyButtonLookBatch(base, look, selection);
      return { ...result, project: result.changed ? applyWebPlayerAppearance(project, { ...appearance, skin: result.skin }) : original };
    } catch (error) { return { changed: 0, error: (error as Error).message }; }
  }, [base, look, selection, project, appearance, original]);
  const currentSample = target === "saveAction" ? sample ?? webSaveButtonSample(scope) : undefined;
  const samples = target === "saveAction" ? WEB_SAVE_BUTTON_SAMPLES.filter(row => (scope.kind === "all" || row.kind === scope.kind) && (scope.action === "all" || row.action === scope.action)) : [];
  const sampleTarget = currentSample ? { target: "saveAction" as const, scope: currentSample } : previewTarget;
  const inherited = buttonLookStateFields(batchButtonSource(skin, sampleTarget), state);
  const effective = review.skin && buttonLookStateFields(batchButtonSource(review.skin, sampleTarget), state);
  const overridden = target === "saveAction" && available.some(field => currentFields.has(field) && effective
    && JSON.stringify(effective[field]) !== JSON.stringify(fields[field]));
  const surface = target === "choiceOption" ? "choice" : target === "customButton" ? "menu" : target === "titleStart" ? "title" : target === "saveAction" ? "save" : "reading";
  const previewId = target === "choiceOption" ? undefined : target === "customButton" ? previewTarget.componentId
    : target === "menu" || target === "artwork" ? webReadingToolbarPreviewId(target) : webButtonLookPreviewId(target);
  const contextTarget = target === "choiceOption" || target === "customButton" ? previewTarget : undefined;
  const packageTarget = target==="choiceOption" || target==="customButton" ? undefined : target;
  const canOpenPackage = !!contextTarget || !!(context && transfer);
  const playerPreview = contextTarget ? contextButtonStylePreview(contextTarget, state, motion)
    : { surface, ...(previewId ? { componentState: { componentId: previewId, state, ...(motion ? { motionPreview: motion } : {}) } } : {}) } as const;
  const otherTargets = context?.targets.filter(row => !selection.some(selected => buttonTargetTakeKey(selected) === buttonTargetTakeKey(row))) ?? [];
  const pickedTarget = otherTargets.find(row => buttonTargetTakeKey(row) === targetToAdd) ?? otherTargets[0];

  const clearPreview = () => { setBefore(false); setMotion(undefined); setProfilePreview(undefined); setProfilePreviewError(""); };
  const resetFields = () => {
    setSelection(rows => rows.map(row => ({ ...row, states: {}, feedback: EMPTY_BUTTON_FIELDS })));
    clearPreview();
  };
  const selectTarget = (key: string, nextState: WebLayoutVisualState) => {
    setActiveKey(key); setState(nextState); setSample(undefined); clearPreview();
  };
  const add = (target: BatchButtonTarget) => {
    const key = buttonTargetTakeKey(target);
    const existing = selection.find(row => buttonTargetTakeKey(row) === key);
    if (!existing) setSelection(rows => [...rows, emptyButtonTargetTake(target)]);
    selectTarget(key, states.find(id => !!existing?.states[id]?.fields.size) ?? startState);
  };
  const remove = (key: string) => {
    const next = selection.filter(row => buttonTargetTakeKey(row) !== key);
    setSelection(next);
    if (activeKey === key) {
      if (next[0]) selectTarget(buttonTargetTakeKey(next[0]), startState);
      else clearPreview();
    }
  };
  const changeActive = (next: ButtonTargetTake) => {
    const key = buttonTargetTakeKey(next);
    setSelection(rows => rows.map(row => buttonTargetTakeKey(row) === key ? next : row));
    clearPreview();
  };
  const changeStateTake = (take: ButtonStateTake) => {
    if (active) changeActive({ ...active, states: { ...active.states, [state]: take } });
  };
  const profilePlan = (profile: WebButtonTakeProfile, assignments: ReadonlyMap<string, WebButtonTakeRow>) => {
    const sameSource = profile.source === source && (source !== "saveAction" || webSaveButtonScopeKey(profile.sourceScope) === webSaveButtonScopeKey(sourceScope));
    const profileLook = resolveLook(profile.source, profile.sourceScope);
    const rows = selection.map(row => {
      const entry = assignments.get(buttonTargetTakeKey(row));
      if (entry) return restoreButtonTakeRow(row, entry, profileLook, states);
      return sameSource ? row : { ...row, states: {}, feedback: EMPTY_BUTTON_FIELDS };
    });
    return { rows, look: profileLook };
  };
  const loadProfile = (profile: WebButtonTakeProfile, assignments: ReadonlyMap<string, WebButtonTakeRow>) => {
    setSelection(profilePlan(profile, assignments).rows);
    setSource(profile.source);
    setSourceScope(profile.sourceScope);
    clearPreview();
  };
  const reviewProfile = (profile: WebButtonTakeProfile, assignments: ReadonlyMap<string, WebButtonTakeRow>) => {
    const plan = profilePlan(profile, assignments);
    let updated: WebPlayerSkin;
    try { updated = applyButtonLookBatch(base, plan.look, plan.rows).skin; }
    catch (error) { return <small role="alert">{(error as Error).message}</small>; }
    return <ul>{plan.rows.flatMap(row => {
      const key = buttonTargetTakeKey(row), saved = assignments.get(key);
      if (!saved) return [];
      const before = batchButtonSource(base, row), after = batchButtonSource(updated, row);
      const lines = saved.states.flatMap(take => {
        const oldFields = buttonLookStateFields(before, take.state), newFields = buttonLookStateFields(after, take.state);
        return take.fields.map(id => {
          const field = id as keyof typeof BUTTON_LOOK_FIELDS;
          const label = `${LAYOUT_STATE_LABELS[take.state]} · ${BUTTON_LOOK_FIELDS[field]}`;
          const compatible = row.states[take.state]?.fields.has(field);
          return <li key={`${take.state}:${id}`}>{label}{compatible
            ? ` · ${describe(field, oldFields[field], project)} → ${describe(field, newFields[field], project)}`
            : " · 此目标或来源不支持"}</li>;
        });
      });
      for (const phase of BUTTON_FEEDBACK_PHASES.filter(id => saved.feedback.includes(id))) {
        lines.push(<li key={phase}>{BUTTON_FEEDBACK_LABELS[phase]} · {row.feedback.has(phase) ? "取用所选反馈" : "此目标或来源不支持"}</li>);
      }
      return [<li key={key}><strong>{targetLabel(row)}</strong>{lines.length ? <ul>{lines}</ul> : <small> · 保留原外观</small>}
        <button type="button" aria-label={`画面核对：${targetLabel(row)}`} onClick={() => {
          selectTarget(key, states.find(id=>!!row.states[id]?.fields.size) ?? "normal");
          try { setProfilePreview(applyWebPlayerAppearance(project, { ...appearance, skin:updated })); }
          catch(error) { setProfilePreviewError((error as Error).message); }
        }}>在画面查看</button></li>];
    })}</ul>;
  };
  const pickField = (key: string, checked: boolean, current: ReadonlySet<string>) => {
    const next = new Set(current);
    if (checked) next.add(key); else next.delete(key);
    return next;
  };
  const captureLook = active ? batchButtonSource(before ? skin : review.skin ?? skin, active) : undefined;
  const duplicateName = library.some(row => row.name.trim().toLowerCase() === templateName.trim().toLowerCase());
  const canCapture = !!captureLook && !!(Object.keys(captureLook.appearance ?? {}).length || Object.keys(captureLook.feedback ?? {}).length)
    && (!review.error || before) && !profilePreview;
  const hasSelectedFields = selection.some(row => fieldCount(row) > 0);
  const saveTemplate = () => {
    if (!canCapture || !captureLook) return;
    const next = { id: "buttonlook_" + crypto.randomUUID(), name: templateName.trim(), look: captureLook };
    const presets = [...library, next];
    if (!isWebButtonLooks({ presets })) return;
    try {
      applyWebPlayerAppearance(project, { ...appearance, skin: withButtonLookLibrary(base, presets) });
      setAddedPresets(rows => [...rows, next]);
      setTemplateName("");
      setTemplateMessage(`已加入「${next.name}」。可直接导出，保存到工程需确认。`);
    } catch (error) { setTemplateMessage((error as Error).message); }
  };
  return <><dialog ref={dialog} className="native-object-batch-dialog reading-toolbar-dialog button-look-batch" data-preset-selection data-narrow-panel={panel}
    aria-label="批量取用按钮样式" onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}>
    <header><div><h3>批量取用按钮样式</h3><p>逐个目标选择状态和字段，预览后一次应用。</p></div><button type="button" onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel} />
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="批量按钮设置">
        <label>样式来源<select aria-label="批量样式来源" value={source} onChange={event => { setSource(event.target.value); resetFields(); }}>
          {!!library.length && <optgroup label="作品模板">{library.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>}
          {!!choicePresets.length && <optgroup label="分支选项预设">{choicePresets.map(row => <option key={row.id} value={"reading:" + row.id}>{row.name}</option>)}</optgroup>}
        {sourceTargets && contextOptions(sourceTargets)}
          <optgroup label="当前作品按钮">{Object.entries(BUTTON_LOOK_TARGETS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</optgroup>
        </select></label>
        {canOpenPackage && <details className="button-look-template-tools">
          <summary>保存与跨作品模板包</summary>
          <label>新模板名称<input aria-label="对象按钮模板名称" maxLength={48} value={templateName} onChange={event => setTemplateName(event.target.value)} /></label>
          <div className="reading-toolbar-actions">
            <button type="button" disabled={!canCapture || !templateName.trim() || duplicateName || library.length >= WEB_BUTTON_LOOK_LIMIT}
              onClick={saveTemplate}>将当前按钮外观存为模板</button>
            <button type="button" onClick={() => setPackageOpen(true)}>打开跨作品模板包</button>
          </div>
          {duplicateName && <small>模板名称已存在。</small>}
          {library.length >= WEB_BUTTON_LOOK_LIMIT && <small>模板库已满。</small>}
          {templateMessage && <small role="status">{templateMessage}</small>}
        </details>}
        {source === "saveAction" && <SaveButtonScopeControls scope={sourceScope} prefix="批量来源" onChange={next => { setSourceScope(next); resetFields(); }} />}
        {hasSelectedFields && <small>切换来源会清空已勾选字段。</small>}
        <ButtonTakeProfiles projectId={project.manifest.projectId} rows={base.buttonLooks?.takeProfiles ?? []} onChange={setProfileDraft}
          source={source} sourceScope={sourceScope} selection={selection} targetLabel={targetLabel} hasFields={hasSelectedFields}
          availableSources={availableSources} onLoad={loadProfile} renderReview={reviewProfile} onReviewClear={clearPreview} />
        {context ? pickedTarget && <fieldset><legend>添加目标</legend>
          <label>目标对象<select aria-label="待加入的按钮对象" value={buttonTargetTakeKey(pickedTarget)} onChange={event => setTargetToAdd(event.target.value)}>
            {contextOptions(otherTargets)}
          </select></label>
          <button type="button" onClick={() => add(pickedTarget)}>加入目标</button>
        </fieldset> : <fieldset><legend>添加目标</legend>
          <div className="reading-toolbar-actions">{targetKeys.filter(id => !selection.some(row => row.target === id)).map(id =>
            <button key={id} type="button" onClick={() => add({ target: id, scope: WEB_SAVE_BUTTON_DEFAULT_SCOPE })}>加入{BUTTON_LOOK_TARGETS[id]}</button>)}</div>
          <SaveButtonScopeControls scope={newScope} prefix="新增存读档" onChange={setNewScope} />
          <button type="button" onClick={() => add({ target: "saveAction", scope: newScope })}>
            {selection.some(row => row.target === "saveAction" && buttonTargetTakeKey(row) === webSaveButtonScopeKey(newScope)) ? "定位已加入的存读档范围" : "加入存读档范围"}
          </button>
        </fieldset>}
        {!!selection.length && <fieldset><legend>批量目标</legend>
          {selection.map(row => {
            const key = buttonTargetTakeKey(row), name = targetLabel(row);
            const total = fieldCount(row);
            return <div className="button-look-target-row" key={key}>
              <button type="button" aria-pressed={active === row} aria-label={`设置${row.target === "choiceOption" ? row.branchLabel + " · " : ""}${name}`}
                onClick={() => selectTarget(key, states.find(id => row.states[id]?.fields.size) ?? startState)}>
                {name} <small>{total ? `${total} 项` : "原设置"}</small>
                {row.target === "choiceOption" && <small className="button-look-branch">{row.branchLabel}</small>}
              </button>
              <button type="button" aria-label={`移除${name}`} onClick={() => remove(key)}>移除</button>
            </div>;
          })}
        </fieldset>}
        {active && <fieldset><legend>{label}</legend>
          {Object.keys(matchingStates).length > 1 && <button type="button" onClick={() => changeActive({ ...active, states: matchingStates })}>按同名状态取用全部已设字段</button>}
          <div className="layout-state-nav" role="group" aria-label="批量目标状态">{states.map(id =>
            <button key={id} type="button" aria-pressed={state === id} onClick={() => { setState(id); clearPreview(); }}>
              {LAYOUT_STATE_LABELS[id]}{active.states[id]?.fields.size ? ` · ${active.states[id]!.fields.size}` : ""}
            </button>)}</div>
          <label>来源状态<select aria-label="批量来源状态" value={sourceState} onChange={event => {
            const next = event.target.value as WebLayoutVisualState;
            const sourceFields = buttonLookStateFields(look, next);
            changeStateTake({ sourceState: next, fields: new Set([...currentFields].filter(key => sourceFields[key] !== undefined)) });
          }}>{sourceStates.map(id => <option key={id} value={id}>{LAYOUT_STATE_LABELS[id]}</option>)}</select></label>
          {(!!available.length || !!currentFields.size) && <div className="reading-toolbar-actions">
            {!!available.length && <button type="button" onClick={() => changeStateTake({ sourceState, fields: new Set(available) })}>取用本状态全部字段</button>}
            <button type="button" disabled={!currentFields.size} onClick={() => changeStateTake({ sourceState, fields: EMPTY_BUTTON_FIELDS })}>保留本状态</button>
          </div>}
          {context && selection.length > 1 && <button type="button" disabled={!fieldCount(active)} onClick={() => {
            setSelection(rows => rows.map(row => row === active ? row : { ...row, states: active.states, feedback: active.feedback }));
            clearPreview();
          }}>将本项取用设置复制到其他目标</button>}
          {available.map(field => <label key={field}>
            <input type="checkbox" aria-label={`批量取用${BUTTON_LOOK_FIELDS[field]}`} checked={currentFields.has(field)}
              onChange={event => changeStateTake({ sourceState, fields: pickField(field, event.target.checked, currentFields) })} />
            <span>{BUTTON_LOOK_FIELDS[field]} <small>· {describe(field, inherited[field], project)} → {describe(field, fields[field], project)}</small></span>
          </label>)}
          {overridden && <small>当前示例有更具体的存读档设置，画面以其生效结果为准。</small>}
          {!available.length && <small>此来源状态没有可取用的外观参数。</small>}
          {!!feedbackOptions.length && <div className="button-look-feedback" role="group" aria-label="目标共用反馈">
            <small>反馈动效按目标设置，各状态共用。</small>
            {feedbackOptions.map(phase => <label key={phase}><input type="checkbox" aria-label={`批量取用${BUTTON_FEEDBACK_LABELS[phase]}`} checked={active.feedback.has(phase)}
              onChange={event => changeActive({ ...active, feedback: pickField(phase, event.target.checked, active.feedback) })} />{BUTTON_FEEDBACK_LABELS[phase]}</label>)}
          </div>}
          <button type="button" disabled={!fieldCount(active)} onClick={() => changeActive({ ...active, states: {}, feedback: EMPTY_BUTTON_FIELDS })}>保留此按钮的原设置</button>
        </fieldset>}
      </section>
      <section className="native-batch-preview" aria-label="批量按钮静音预览">
        <div className="native-batch-result-summary"><strong>{label} · {LAYOUT_STATE_LABELS[state]}</strong>
          <label>对照画面<select aria-label="批量按钮对照" value={before ? "before" : "after"} onChange={event => { setBefore(event.target.value === "before"); setMotion(undefined); }}>
            <option value="after">{profilePreview ? "取用设置试看" : "取用效果"}</option><option value="before">当前外观</option>
          </select></label>
          {currentSample && samples.length > 1 && <label>示例<select aria-label="批量存读档预览示例" value={webSaveButtonScopeKey(currentSample)} onChange={event => {
            setSample(samples.find(row => webSaveButtonScopeKey(row) === event.target.value)); setMotion(undefined);
          }}>{samples.map(row => <option key={webSaveButtonScopeKey(row)} value={webSaveButtonScopeKey(row)}>{WEB_SAVE_BUTTON_KINDS[row.kind]} · {WEB_SAVE_BUTTON_ACTIONS[row.action]}</option>)}</select></label>}
          {profilePreview && <><small>载入到当前选区后可应用。</small><button type="button" onClick={clearPreview}>结束设置试看</button></>}
          {!profilePreview && !before && state !== "disabled" && !review.error && feedbackOptions.filter(phase => active?.feedback.has(phase) && look?.feedback?.[phase]?.effectEnabled !== false).map(phase =>
            <button key={phase} type="button" onClick={() => setMotion(old => ({ phase, serial: (old?.serial ?? 0) + 1 }))}>重播{BUTTON_FEEDBACK_LABELS[phase]}</button>)}
          {motion && <button type="button" onClick={() => setMotion(undefined)}>结束反馈试看</button>}
        </div>
        {target === "choiceOption" && <small className="button-look-branch-note">外观预览包含本分支的全部选项。选项条件和去向可在连贯试玩中检查。</small>}
        <PlayerSkinPreview project={before ? original : profilePreview ?? review.project ?? original} reader={reader} {...playerPreview} setSurface={() => {}}
          saveLookSample={currentSample} fixedSurface fitHeight viewportComparison onlyViewportControls initialViewport={initialViewport} hideStateExperiment
          />
      </section>
    </div>
    {review.error && <p role="alert" className="layout-preset-error">{review.error}</p>}
    {profilePreviewError && <p role="alert" className="layout-preset-error">{profilePreviewError}</p>}
    <footer><button type="button" onClick={onClose}>取消</button>
      {(!!addedPresets.length || !!profileDraft) && <button type="button" onClick={() => onApply(base)}>
        {profileDraft ? addedPresets.length ? "仅保存模板与取用设置" : "仅保存取用设置" : "仅保存按钮模板"}
      </button>}
      <button type="button" className="native-batch-apply" disabled={!review.changed || !review.skin || !!profilePreview} onClick={() => { if (review.skin) onApply(review.skin); }}>应用到 {review.changed} 个目标</button>
    </footer>
  </dialog>
  {packageOpen && canOpenPackage && <ButtonLookPackageDialog project={transfer?.project ?? project} appearance={{ ...appearance, skin: base }} reader={reader}
    contextTarget={contextTarget} target={packageTarget} scope={scope} initialExport={addedPresets.at(-1)?.id ?? preset?.id} initialViewport={initialViewport} standalone={standalone}
    blocked={!!transfer?.blocked || !!addedPresets.length || !!profileDraft || hasSelectedFields} onCommit={transfer?.commit} onClose={() => setPackageOpen(false)}
    onImported={(next, incoming, open) => {
      setPackageOpen(false);
      if(contextTarget)transfer?.onImported?.(next, incoming, contextTarget, state, open);
      if (open) { setSource(incoming.id); resetFields(); }
    }} />}
  </>;
}
