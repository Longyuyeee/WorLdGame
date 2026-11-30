import {copyToolbarSections as copySections, exportReadingToolbarPreset, readReadingToolbarPreset, toolbarSectionKeys as presetSections, toolbarSectionPresent as sectionPresent, toolbarSections as sectionLabels, toolbarSettingsKey, toolbarTargets as targets, withToolbar, type ToolbarSection as Section} from './reading-toolbar-preset';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  applyWebPlayerAppearance, defaultWebLayoutMotionCue, defaultWebPageLayout, isWebReadingToolbar, matchingWebLayoutViewportRule,
  resolveWebReadingToolbarButton, webLayoutViewportDevice, webReadingToolbarPreviewId,
  WEB_LAYOUT_MOTION_PRESETS, WEB_LAYOUT_VIEWPORT_BOUND_MAX, WEB_LAYOUT_VIEWPORT_RULE_LIMIT,
  WEB_READING_TOOLBAR_FLOWS, WEB_READING_TOOLBAR_ICONS, WEB_READING_TOOLBAR_PRESET_LIMIT, WEB_READING_TOOLBAR_STATES, WEB_READING_TOOLBAR_TARGETS, WEB_READING_VIEWPORT_GROUPS,
  type CanonicalProject, type WebLayoutComponent, type WebLayoutMotionCue, type WebLayoutMotionPreset, type WebLayoutViewportRange,
  type WebLayoutViewportRule, type WebPlayerAppearance, type WebPlayerSkin, type WebReadingToolbar,
  type WebReadingToolbarButton, type WebReadingToolbarContent, type WebReadingToolbarState, type WebReadingToolbarTarget,
  type WebReadingToolbarValues,
} from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import { LayoutComponentStyleSettings, LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { LayoutPresetNarrowSwitch, type LayoutPresetPanel } from "./LayoutPresetNarrowSwitch";
import { PlayerSkinPreview } from "./player-skin-preview";
import { ImageSelect } from "./PlayerSkinImageSettings";
import { ReadingToolbarPresetImport } from "./ReadingToolbarPresetImport";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import { SKIN_BUNDLE_MAX_BYTES } from "./player-skin-bundle";
import { readAssetFile } from "./asset-file-import";
import { PREVIEW_VIEWPORT_PRESETS, PreviewViewportControls, type PreviewViewportId, type PreviewViewportSize } from "./PreviewViewportControls";
import "./styles/native-object-batch.css";
import "./styles/reading-toolbar-dialog.css";

const tabs = { rules: "画幅布局", appearance: "按钮外观", feedback: "反馈动效", presets: "预设" } as const;
const rangeLabels = { minWidth: "最小宽度", maxWidth: "最大宽度", minHeight: "最小高度", maxHeight: "最大高度" } as const;
const ruleFields = [
  ...Object.entries(WEB_READING_VIEWPORT_GROUPS.toolbar.fields).map(([field, control]) => [`toolbar.${field}`, control] as const),
  ["toolbar.flow", {kind:"select", label:"按钮排列", values:WEB_READING_TOOLBAR_FLOWS}] as const,
  ...Object.entries(WEB_READING_VIEWPORT_GROUPS.layout.fields).filter(([field]) => field.startsWith("secondary.")).map(([field, control]) => [`layout.${field}`, control] as const),
];
const phaseLabels = { hover: "悬停／聚焦", click: "点击／确认" } as const;
const phases = ["hover", "click"] as const;
type Tab = keyof typeof tabs;

export function ReadingToolbarDialog({ project, appearance, reader, initialViewport, initialButton, startAtPresets, standalone, importBlocked, onCommit, onImported, onOpenButtonLooks, buttonLookShelf, onApply, onClose }: {
  project: CanonicalProject;
  appearance: WebPlayerAppearance & { skin: WebPlayerSkin };
  reader: AssetLibraryReader | null;
  initialViewport: PreviewViewportSize | undefined;
  initialButton?:{target:"menu"|"artwork";state:WebReadingToolbarState}|undefined;
  startAtPresets: boolean;
  standalone: WebPlayerSkin["libraryOnly"];
  importBlocked: boolean;
  onCommit: CommitSkinImport | undefined;
  onImported: (project: CanonicalProject, name: string, applied: boolean) => void;
  onOpenButtonLooks?: (target:"menu"|"artwork",state:WebReadingToolbarState,viewport:PreviewViewportSize)=>void;
  buttonLookShelf?: (target:"menu"|"artwork",state:WebReadingToolbarState,viewport:PreviewViewportSize,dirty:boolean)=>import("react").ReactNode;
  onApply: (skin: WebPlayerSkin) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const packageInput = useRef<HTMLInputElement>(null), importTrigger = useRef<HTMLButtonElement>(null);
  const transferTask = useRef<AbortController | undefined>(undefined);
  const [transferring, setTransferring] = useState(false);
  const [incoming, setIncoming] = useState<Awaited<ReturnType<typeof readReadingToolbarPreset>>>();
  useEffect(() => () => transferTask.current?.abort(), []);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const initial = appearance.skin.readingToolbar ?? {};
  const [values, setValues] = useState<WebReadingToolbarValues>(() => copySections(initial, {}, new Set()));
  const [presets, setPresets] = useState(initial.presets ?? []);
  const [tab, setTab] = useState<Tab>(startAtPresets ? "presets" : initialButton ? "appearance" : "rules");
  const [panel, setPanel] = useState<LayoutPresetPanel>("parameters");
  const [target, setTarget] = useState<WebReadingToolbarTarget>(initialButton?.target??"shared");
  const [state, setState] = useState<WebReadingToolbarState>(initialButton?.state??"normal");
  const [motion, setMotion] = useState<LayoutMotionPreview>();
  const [ruleId, setRuleId] = useState(initial.rules?.[0]?.id ?? "");
  const [viewportId, setViewportId] = useState<PreviewViewportId>(initialViewport ? "custom" : "standard-desktop");
  const [customViewport, setCustomViewport] = useState(initialViewport ?? { width: 960, height: 620 });
  const [before, setBefore] = useState(false);
  const [presetId, setPresetId] = useState("");
  const [name, setName] = useState("");
  const [saveSections, setSaveSections] = useState<ReadonlySet<Section>>(() => new Set(presetSections));
  const [takeSections, setTakeSections] = useState<ReadonlySet<Section>>(() => new Set(presetSections));
  const [notice, setNotice] = useState("");
  const viewport = PREVIEW_VIEWPORT_PRESETS.find(row => row.id === viewportId) ?? customViewport;
  const device = webLayoutViewportDevice(viewport.width, viewport.height);
  const rules = values.rules ?? [];
  const current = rules.find(row => row.id === ruleId) ?? rules[0];
  const ruleIndex = current ? rules.indexOf(current) : -1;
  const button = values.buttons?.[target] ?? {};
  const effective = resolveWebReadingToolbarButton(values.buttons, target);
  const preset = presets.find(row => row.id === presetId);
  const toolbar: WebReadingToolbar = { ...values, ...(presets.length ? { presets } : {}) };
  const dirty = toolbarSettingsKey(toolbar) !== toolbarSettingsKey(initial);
  const canImport = !!onCommit && !importBlocked && !dirty && presets.length < WEB_READING_TOOLBAR_PRESET_LIMIT;
  const importAllowed = useRef(canImport);
  importAllowed.current = canImport;
  const visible = before ? initial : values;
  const matched = matchingWebLayoutViewportRule(visible.rules, viewport);
  const preview = useMemo(() => {
    if (Object.keys(toolbar).length && !isWebReadingToolbar(toolbar)) return { error: "检查画幅范围、覆盖项与按钮参数。" };
    try {
      const skin = withToolbar(appearance.skin, toolbar, standalone);
      return { skin, draft: applyWebPlayerAppearance(project, { ...appearance, skin }) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [appearance, project, values, presets, standalone]);
  const original = useMemo(() => applyWebPlayerAppearance(project, standalone
    ? { ...appearance, skin: { ...appearance.skin, libraryOnly: standalone } } : appearance), [project, appearance, standalone]);
  const setRules = (next: readonly WebLayoutViewportRule[]) => setValues(({ rules: _rules, ...rest }) =>
    next.length ? { ...rest, rules: next } : rest);
  const updateRule = (next: WebLayoutViewportRule) => setRules(rules.map(row => row.id === next.id ? next : row));
  const addRule = () => {
    const narrow = viewport.width <= 800;
    const id = "viewport_" + crypto.randomUUID().slice(0, 18);
    const rule: WebLayoutViewportRule = {
      id, name: narrow ? "窄屏快捷栏" : "宽屏快捷栏",
      range: { minWidth: narrow ? null : 801, maxWidth: narrow ? 800 : null, minHeight: null, maxHeight: null },
      patch: { "toolbar.gap": narrow ? 6 : 12 },
    };
    setRules([rule, ...rules]);
    setRuleId(id);
    setBefore(false);
  };
  const moveRule = (offset: number) => {
    const next = [...rules], row = next[ruleIndex + offset];
    if (!current || !row) return;
    next[ruleIndex] = row;
    next[ruleIndex + offset] = current;
    setRules(next);
  };
  const updateButton = (next: WebReadingToolbarButton) => {
    const buttons = { ...values.buttons };
    if (next.appearance || next.feedback || next.content) buttons[target] = next;
    else delete buttons[target];
    const { buttons: _buttons, ...rest } = values;
    setValues(Object.keys(buttons).length ? { ...rest, buttons } : rest);
    setBefore(false);
    setMotion(undefined);
  };
  const updateFeedback = (phase: typeof phases[number], cue: WebLayoutMotionCue | undefined) => {
    const feedback = { ...button.feedback };
    if (cue) feedback[phase] = cue;
    else delete feedback[phase];
    const {feedback:_previous,...rest}=button;
    updateButton({ ...rest, ...(Object.keys(feedback).length ? { feedback } : {}) });
  };
  const updateContent = (patch: Partial<WebReadingToolbarContent>) => {
    const content = Object.fromEntries(Object.entries({ ...button.content, ...patch }).filter((entry): entry is [string,string] => typeof entry[1] === "string" && !!entry[1].trim()));
    const {content:_previous,...rest}=button;
    updateButton({ ...rest, ...(Object.keys(content).length ? {content} : {}) });
  };
  const selectPreset = (id: string) => { setPresetId(id); setTakeSections(new Set(presetSections)); setNotice(""); };
  const hasDuplicate = presets.some(row => row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  const stored = copySections({}, values, saveSections);
  const taken = new Set(presetSections.filter(section => takeSections.has(section) && !!preset && sectionPresent(preset, section)));
  const transfer = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (transferTask.current) return;
    const controller = new AbortController();
    transferTask.current = controller;
    setTransferring(true); setNotice("");
    try { await action(controller.signal); }
    catch (error) { setNotice(controller.signal.aborted ? "已停止操作。" : (error as Error).message); }
    finally { transferTask.current = undefined; setTransferring(false); }
  };
  const downloadPreset = async (selected: NonNullable<typeof preset>, signal: AbortSignal) => {
    const bytes = await exportReadingToolbarPreset(project, selected, reader, signal);
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], {type:"application/zip"}));
    const link = document.createElement("a");
    link.href = url; link.download = selected.name.replace(/[<>:"/\\|?*]/gu, "-") + ".worldtoolbar.zip"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("快捷栏预设包已导出。");
  };
  const savePreset = () => {
    if (preview.error || !name.trim() || hasDuplicate || !Object.keys(stored).length || presets.length >= WEB_READING_TOOLBAR_PRESET_LIMIT) return;
    const next = { ...stored, id: "toolbar_" + crypto.randomUUID(), name: name.trim() };
    setPresets([...presets, next]);
    selectPreset(next.id);
    setName("");
    setNotice(`已添加「${next.name}」，应用快捷栏后保存到作品。`);
  };
  const sectionChecks = (source: WebReadingToolbarValues, chosen: ReadonlySet<Section>, setChosen: (next: ReadonlySet<Section>) => void) =>
    presetSections.map(section => {
      const available = sectionPresent(source, section);
      return <label key={section}><input type="checkbox" disabled={!available} checked={available && chosen.has(section)} onChange={event => {
        const next = new Set(chosen);
        if (event.target.checked) next.add(section);
        else next.delete(section);
        setChosen(next);
      }} />{sectionLabels[section]}</label>;
    });
  const component: WebLayoutComponent = {
    id: "layout_reading_toolbar", kind: "button", text: WEB_READING_TOOLBAR_TARGETS[target], action: "preferences", assetId: "", fit: "contain",
    desktop: defaultWebPageLayout("reading").desktop.secondary, mobile: null, ...(button.appearance ? { appearance: button.appearance } : {}),
  };
  return <><dialog ref={dialog} className="native-object-batch-dialog reading-toolbar-dialog" aria-label="编辑阅读快捷栏" data-toolbar-editor data-preset-selection data-narrow-panel={panel}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h3>阅读快捷栏</h3><p>调整阅读时的菜单和画面按钮，在游戏画面中预览后应用。</p></div><button type="button" onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel} />
    <div className="native-batch-body">
      <section ref={inspector} className="native-batch-inspector" aria-label="快捷栏参数">
        <div className="layout-state-nav" role="group" aria-label="快捷栏编辑内容">{Object.entries(tabs).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => {
            if (id === tab) return;
            setTab(id as Tab);
            setMotion(undefined);
            if (inspector.current) inspector.current.scrollTop = 0;
          }}>{label}</button>)}</div>
        {tab === "rules" && <>
          <div className="reading-toolbar-actions"><button type="button" disabled={rules.length >= WEB_LAYOUT_VIEWPORT_RULE_LIMIT} onClick={addRule}>新建快捷栏画幅规则</button></div>
          {!current && <p>可以为手机和桌面单独设置位置、间距和对齐。</p>}
          {current && <>
            <label>当前规则<select aria-label="当前规则" value={current.id} onChange={event => setRuleId(event.target.value)}>{rules.map((row, index) =>
              <option key={row.id} value={row.id}>{index + 1}. {row.name || "未命名规则"}</option>)}</select></label>
            <div className="reading-toolbar-actions">
              <button type="button" disabled={ruleIndex < 1} onClick={() => moveRule(-1)}>提高优先级</button>
              <button type="button" disabled={ruleIndex >= rules.length - 1} onClick={() => moveRule(1)}>降低优先级</button>
              <button type="button" onClick={() => setRules(rules.filter(row => row.id !== current.id))}>删除当前规则</button>
            </div>
            <label>规则名称<input value={current.name} maxLength={48} onChange={event => updateRule({ ...current, name: event.target.value })} /></label>
            <fieldset className="reading-toolbar-grid"><legend>匹配宽高（px）</legend>{Object.entries(rangeLabels).map(([key, label]) => {
              const field = key as keyof typeof rangeLabels & keyof WebLayoutViewportRange;
              return <label key={key}>{label}<input type="number" min={1} max={WEB_LAYOUT_VIEWPORT_BOUND_MAX} placeholder="不限"
                value={current.range[field] ?? ""} onChange={event => updateRule({ ...current, range: {
                  ...current.range, [field]: event.target.value === "" ? null : event.target.valueAsNumber,
                } })} /></label>;
            })}</fieldset>
            <fieldset className="reading-toolbar-grid"><legend>快捷栏覆盖项</legend>{ruleFields.map(([key, control]) => {
              const setField = (value: number | string | undefined) => {
                const patch = { ...current.patch };
                if (value === undefined) delete patch[key];
                else patch[key] = value;
                updateRule({ ...current, patch });
              };
              return <label key={key}>{control.label}{control.kind === "number"
                ? <input type="number" min={control.min} max={control.max} placeholder="继承" value={String(current.patch[key] ?? "")}
                    onChange={event => setField(event.target.value ? event.target.valueAsNumber : undefined)} />
                : control.kind === "select" ? <select aria-label={control.label} value={String(current.patch[key] ?? "")} onChange={event => setField(event.target.value || undefined)}>
                    <option value="">继承</option>{Object.entries(control.values).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select> : null}</label>;
            })}</fieldset>
            <small>优先使用第一条匹配规则。位置与尺寸用于对白和旁白，间距和对齐也用于选项画面。</small>
          </>}
        </>}
        {(tab === "appearance" || tab === "feedback") && <label>编辑按钮<select aria-label="编辑按钮" value={target} onChange={event => {
          setTarget(event.target.value as WebReadingToolbarTarget); setMotion(undefined);
        }}>{targets.map(key => <option key={key} value={key}>{WEB_READING_TOOLBAR_TARGETS[key]}</option>)}</select></label>}
        {tab === "appearance" && <>
          {target === "shared" && <small>选择阅读菜单或欣赏画面后，可以分别编辑按钮文案与图标。</small>}
          {target !== "shared" && onOpenButtonLooks && <button type="button" disabled={dirty} onClick={()=>onOpenButtonLooks(target,state,viewport)}>取用跨页按钮样式</button>}
          {target!=="shared"&&buttonLookShelf?.(target,state,viewport,dirty)}
          {target !== "shared" && <details className="reading-toolbar-content-edit">
            <summary>文案与图标</summary>
            <label>按钮文案<input maxLength={28} placeholder={target === "menu" ? "菜单" : "欣赏画面"} value={button.content?.label ?? ""}
              onChange={event=>updateContent({label:event.target.value})} /></label>
            <div className="reading-toolbar-grid">
              <label>显示内容<select aria-label="显示内容" value={button.content?.display ?? ""} onChange={event=>updateContent({display:event.target.value as NonNullable<WebReadingToolbarContent["display"]>})}>
                <option value="">跟随默认</option><option value="both">图标与文字</option><option value="icon">仅图标</option><option value="text">仅文字</option>
              </select></label>
              <label>内置图标<select aria-label="内置图标" value={button.content?.icon ?? ""} onChange={event=>updateContent({icon:event.target.value as NonNullable<WebReadingToolbarContent["icon"]>})}>
                <option value="">跟随默认</option>{Object.entries(WEB_READING_TOOLBAR_ICONS).filter(([id])=>id!=="default"||button.content?.icon==="default").map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select></label>
            </div>
            <ImageSelect project={project} label="自定义图标图片" value={button.content?.iconAssetId ?? ""} emptyLabel="使用内置图标" onChange={iconAssetId=>updateContent({iconAssetId})} />
            <small>从工程素材选择图标。仅显示图标时仍保留可访问名称。</small>
            {button.content && <button type="button" onClick={()=>{const {content:_previous,...rest}=button;updateButton(rest);}}>恢复本按钮文案与图标默认</button>}
          </details>}
          <div className="layout-state-nav" role="group" aria-label="快捷栏按钮状态">{WEB_READING_TOOLBAR_STATES.map(key => <button key={key} type="button"
            aria-pressed={state === key} onClick={() => { setState(key); setBefore(false); }}>{LAYOUT_STATE_LABELS[key]}</button>)}</div>
          <LayoutComponentStyleSettings component={component} state={state} onState={() => {}} labelPrefix={target === "shared" ? "快捷栏" : "部件"}
            project={project} baseAppearance={target === "shared" ? undefined : values.buttons?.shared?.appearance ?? {}} showStateNav={false} imageInheritsTheme={false}
            onChange={next => { const {appearance:_previous,...rest}=button; updateButton({ ...rest, ...(next ? { appearance: next } : {}) }); }} />
        </>}
        {tab === "feedback" && phases.map(phase => {
          const own = button.feedback?.[phase], resolved = effective.feedback?.[phase];
          const selected = own ? own.effectEnabled === false ? "off" : own.preset : "";
          return <fieldset key={phase} className="reading-toolbar-grid"><legend>{phaseLabels[phase]}</legend>
            <label>动效<select aria-label={`${phaseLabels[phase]}动效`} value={selected} onChange={event => {
              const value = event.target.value;
              updateFeedback(phase, !value ? undefined : value === "off"
                ? { ...defaultWebLayoutMotionCue(phase, phase === "hover" ? "lift" : "press"), effectEnabled: false }
                : defaultWebLayoutMotionCue(phase, value as WebLayoutMotionPreset));
            }}><option value="">{target === "shared" ? "默认反馈" : "继承共用"}</option>
              {target !== "shared" && <option value="off">关闭自定义反馈</option>}
              {Object.entries(WEB_LAYOUT_MOTION_PRESETS[phase]).filter(([key]) => key !== "custom" || own?.preset === "custom")
                .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            {own && own.effectEnabled !== false && <>
              <label>时长（ms）<input type="number" min={100} max={4000} step={10} value={own.duration} onChange={event => updateFeedback(phase, { ...own, duration: event.target.valueAsNumber })} /></label>
              <label>强度（%）<input type="number" min={0} max={100} value={own.strength} onChange={event => updateFeedback(phase, { ...own, strength: event.target.valueAsNumber })} /></label>
            </>}
            <button type="button" disabled={!resolved || resolved.effectEnabled === false || !!preview.error} onClick={() => {
              setBefore(false); setMotion(previous => ({ phase, serial: (previous?.serial ?? 0) + 1 }));
            }}>播放{phaseLabels[phase]}反馈</button>
          </fieldset>;
        })}
        {tab === "presets" && <>
          <fieldset><legend>保存当前设置为预设</legend>
            <label>预设名称<input maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label>
            <div className="reading-toolbar-checks">{sectionChecks(values, saveSections, setSaveSections)}</div>
            <button type="button" disabled={!name.trim() || hasDuplicate || !!preview.error || !Object.keys(stored).length || presets.length >= WEB_READING_TOOLBAR_PRESET_LIMIT} onClick={savePreset}>添加快捷栏预设</button>
            {hasDuplicate && <small>此名称已使用。</small>}
            {presets.length >= WEB_READING_TOOLBAR_PRESET_LIMIT && <small>预设已达到上限。</small>}
          </fieldset>
          <fieldset><legend>取用已有预设</legend>
            <label>快捷栏预设<select aria-label="快捷栏预设" value={presetId} onChange={event => selectPreset(event.target.value)}><option value="">选择预设</option>
              {presets.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            {preset && <><div className="reading-toolbar-checks">{sectionChecks(preset, takeSections, setTakeSections)}</div>
              <div className="reading-toolbar-actions">
                <button type="button" disabled={!taken.size} onClick={() => {
                  setValues(copySections(values, preset, taken)); setBefore(false); setNotice(`已取用「${preset.name}」的所选设置。`);
                }}>取用到当前草稿</button>
                <button type="button" onClick={() => { setPresets(presets.filter(row => row.id !== preset.id)); selectPreset(""); }}>移除预设</button>
                <button type="button" disabled={transferring} onClick={() => void transfer(signal => downloadPreset(preset,signal))}>导出这个预设</button>
              </div>
            </>}
            {notice && <small role="status">{notice}</small>}
          </fieldset>
          <fieldset><legend>跨作品复用</legend>
            <button type="button" ref={importTrigger} disabled={!canImport || transferring}
              onClick={() => packageInput.current?.click()}>导入快捷栏预设包</button>
            <input hidden ref={packageInput} type="file" accept=".worldtoolbar.zip,.zip,application/zip" aria-label="选择快捷栏预设包" disabled={!canImport || transferring} onChange={event => {
              const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
              if (file && canImport) void transfer(async signal => {
                const bytes = await readAssetFile(file,{maxBytes:SKIN_BUNDLE_MAX_BYTES,signal});
                const result = await readReadingToolbarPreset(bytes,signal);
                if (!importAllowed.current) throw Error("外观草稿已变化，应用或取消后可重新导入。");
                setIncoming(result);
              });
            }} />
            {(importBlocked || dirty) && <small>应用或取消当前外观草稿后，可导入预设包。</small>}
            {transferring && <button type="button" onClick={() => transferTask.current?.abort()}>停止传输</button>}
          </fieldset>
        </>}
      </section>
      <section className="native-batch-preview" aria-label="快捷栏静音预览">
        <div className="native-batch-result-summary">
          <strong>{matched ? `匹配规则 · ${matched.name}` : "沿用作品的快捷栏布局"}</strong>
          <label>预览画面<select aria-label="预览画面" value={before ? "before" : "draft"} onChange={event => { setBefore(event.target.value === "before"); setMotion(undefined); }}>
            <option value="draft">编辑后</option><option value="before">编辑前</option>
          </select></label>
        </div>
        <PreviewViewportControls value={viewportId} size={viewport} device={device} editingDevice={undefined} allowFollow={false}
          onSelect={setViewportId} onApply={size => { setCustomViewport(size); setViewportId("custom"); }} onMatchEditingDevice={() => {}} />
        <PlayerSkinPreview project={before ? original : preview.draft ?? original} reader={reader} surface="reading" setSurface={() => {}}
          comparisonViewport={viewport} fixedSurface fitHeight hideStateExperiment
          componentState={tab === "appearance" || tab === "feedback" && !before && motion ? {
            componentId: webReadingToolbarPreviewId(target), state: tab === "appearance" ? state : "normal", ...(motion ? { motionPreview: motion } : {}),
          } : undefined} />
      </section>
    </div>
    {preview.error && <p className="native-batch-error layout-preset-error" role="alert">{preview.error} 预览暂时显示编辑前的画面。</p>}
    <footer><button type="button" onClick={onClose}>取消</button><button type="button" className="native-batch-apply" disabled={!dirty || !preview.skin}
      onClick={() => { if (preview.skin) onApply(preview.skin); }}>应用快捷栏</button></footer>
  </dialog>
  {incoming && onCommit && <ReadingToolbarPresetImport project={project} appearance={appearance} standalone={standalone}
    bundle={incoming.bundle} preset={incoming.preset} reader={reader} viewport={viewport} onCommit={onCommit} onDone={onImported}
    onClose={() => { setIncoming(undefined); requestAnimationFrame(() => importTrigger.current?.focus({preventScroll:true})); }} />}
  </>;
}
