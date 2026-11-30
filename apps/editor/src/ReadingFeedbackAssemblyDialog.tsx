import { useId, useMemo, useRef, useState } from "react";
import {
  ALL_WEB_READING_TIMING_FIELDS, WEB_READING_DEVICE_PARTS, WEB_READING_ENSEMBLE_TARGETS, WEB_READING_OBJECT_LABELS, WEB_READING_TIMING_FIELDS,
  resolveWebReadingDeviceSkin, resolveWebReadingEnsembleMotion, webReadingTimingFields,
  type CanonicalProject, type WebPlayerSkin, type WebReadingDevice, type WebReadingEnsemblePhase, type WebReadingEnsemblePreset,
  type WebReadingDevicePart, type WebReadingEnsembleTarget, type WebReadingLineScope, type WebReadingTimingField,
} from "@world-studio/project-domain";
import type { ReadingMotionTest, ReadingPlaybackStatus } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import { readAssetFile } from "./asset-file-import";
import { ensembleCueStart } from "./choice-ensemble";
import { PlayerSkinPreview } from "./player-skin-preview";
import { ReadingEnsembleTestControls, initialReadingEnsembleTest } from "./ReadingEnsembleTestControls";
import {
  CLEAR_FEEDBACK_STAGE, CURRENT_FEEDBACK_STAGE, CUSTOM_FEEDBACK_RULE, DEFAULT_FEEDBACK_RULE,
  READING_FEEDBACK_FILE_LIMIT, READING_FEEDBACK_PHASE_LABELS, READING_FEEDBACK_PHASES, READING_FEEDBACK_RULE_VALUES,
  assembleReadingFeedback, feedbackTrack, readReadingFeedbackFile, readingFeedbackPicksFromPreset,
  saveReadingFeedbackPreset, writeReadingFeedbackFile, type ReadingFeedbackPicks,
} from "./reading-feedback-assembly";
import { readingScopeTestContext } from "./reading-scope-context";
import { readingTimingFieldLabel } from "./ReadingTimingReuseFields";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/reading-feedback-assembly.css";

interface ReadingFeedbackAssemblyDialogProps {
  readonly project: CanonicalProject;
  readonly skin: WebPlayerSkin;
  readonly presets: readonly WebReadingEnsemblePreset[];
  readonly reader: AssetLibraryReader | null;
  readonly preview: (skin: WebPlayerSkin) => CanonicalProject;
  readonly sample: string;
  readonly scope?: WebReadingLineScope | undefined;
  readonly lineBase?: "native" | "base" | undefined;
  readonly initialTarget: WebReadingEnsembleTarget;
  readonly initialDevice: WebReadingDevice;
  readonly onAdopt: (skin: WebPlayerSkin) => void;
  readonly onSave: (preset: WebReadingEnsemblePreset) => void;
  readonly onClose: () => void;
}

const keepSettings = "保留当前设置";
const emptyPicks: ReadingFeedbackPicks = {};

export function ReadingFeedbackAssemblyDialog({
  project, skin, presets, reader, preview, sample, scope, lineBase, initialTarget, initialDevice, onAdopt, onSave, onClose,
}: ReadingFeedbackAssemblyDialogProps) {
  const [target, setTarget] = useState(initialTarget);
  const [picks, setPicks] = useState(emptyPicks);
  const [name, setName] = useState("");
  const [incoming, setIncoming] = useState<WebReadingEnsemblePreset>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [pane, setPane] = useState<"settings" | "preview">("settings");
  const [side, setSide] = useState<"before" | "after">("after");
  const [device, setDevice] = useState(initialDevice);
  const [phase, setPhase] = useState<WebReadingEnsemblePhase>("emphasis");
  const [generated, setGenerated] = useState(false);
  const [replay, setReplay] = useState(0);
  const [playbackStatus, setPlaybackStatus] = useState<ReadingPlaybackStatus>();
  const initialContext = scope ? readingScopeTestContext(project, scope) : undefined;
  const [test, setTest] = useState<ReadingMotionTest>(() => ({ ...initialReadingEnsembleTest(initialContext), playback: { complete: 0, bottom: 0 } }));
  const fileInput = useRef<HTMLInputElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const editorId = useId();
  const previewId = useId();
  const sources = useMemo(() => [...presets, ...(incoming ? [incoming] : [])], [presets, incoming]);
  const choices = picks[target];
  const assembly = useMemo(() => assembleReadingFeedback(skin, sources, picks), [skin, sources, picks]);
  const currentTrack = feedbackTrack(assembly.preset, target);
  const currentMotion = resolveWebReadingEnsembleMotion(skin, target);
  const currentTiming = skin.readingObjects?.[target]?.motionTiming;
  const issueTargets = WEB_READING_ENSEMBLE_TARGETS.filter(object => assembly.issues[object]);
  const sourceAvailable = presets.some(row => row.tracks.length);
  const previewSkin = side === "after" ? assembly.skin : skin;
  const previewProject = useMemo(() => generated && previewSkin ? preview(previewSkin) : null, [generated, previewSkin, preview]);
  const testedSkin = useMemo(() => previewSkin ? resolveWebReadingDeviceSkin(previewSkin, device) : skin, [previewSkin, skin, device]);
  const deviceParts = assembly.preset?.tracks.flatMap(track => [
    ...Object.keys(track.phases).map(stage => `${track.target}:${stage}` as WebReadingDevicePart),
    ...(track.timing ? [`${track.target}:timing` as const] : []),
  ]).filter(part => {
    const value = skin.readingDevices?.[device]?.[part];
    return value !== undefined && value !== false;
  }).map(part => WEB_READING_DEVICE_PARTS[part]);

  const changePicks = (next: ReadingFeedbackPicks) => {
    setPicks(next);
    setGenerated(false);
    setError("");
    setStatus("");
  };
  const chooseStage = (stage: WebReadingEnsemblePhase, source: string, start?: string) => {
    changePicks({ ...picks, [target]: { ...choices, stages: { ...choices?.stages, [stage]: { source, ...(start === undefined ? {} : { start }) } } } });
  };
  const chooseRule = (field: WebReadingTimingField, source: string) => {
    changePicks({ ...picks, [target]: { ...choices, rules: { ...choices?.rules, [field]: source } } });
  };
  const startFrom = (source: WebReadingEnsemblePreset) => {
    changePicks(readingFeedbackPicksFromPreset(source));
    setTarget(source.tracks[0]!.target);
    setPane("settings");
    setStatus(`已载入「${source.name}」的动作和规则，可逐项调整。`);
  };
  const resetPlayback = () => {
    setPlaybackStatus(undefined);
    setReplay(value => value + 1);
    setTest(value => ({ ...value, serial: value.serial + 1, ...(value.playback ? { playback: { complete: 0, bottom: 0 } } : {}) }));
  };
  const showPreview = () => {
    const selectedTrack = currentTrack ?? assembly.preset?.tracks[0];
    if (selectedTrack) {
      const firstPhase = READING_FEEDBACK_PHASES.find(stage => Object.hasOwn(selectedTrack.phases, stage));
      setTarget(selectedTrack.target);
      setPhase(selectedTrack.timing || Object.hasOwn(selectedTrack.phases, "emphasis") ? "emphasis" : firstPhase ?? "emphasis");
    }
    resetPlayback();
    setSide("after");
    setGenerated(true);
    setPane("preview");
    requestAnimationFrame(() => previewHeading.current?.focus({ preventScroll: true }));
  };
  const fileName = name.trim() || "阅读反馈搭配";
  const importFile = async (file: File) => {
    setImporting(true);
    setError("");
    setStatus("");
    try {
      if (file.size > READING_FEEDBACK_FILE_LIMIT) throw Error("阅读反馈搭配文件最多 256 KB。");
      const bytes = await readAssetFile(file, { maxBytes: READING_FEEDBACK_FILE_LIMIT });
      const row = readReadingFeedbackFile(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      setIncoming(row);
      setName(row.name);
      startFrom(row);
    } catch (problem) {
      setError(problem instanceof TypeError ? "阅读反馈搭配须为 UTF-8 文件。" : (problem as Error).message);
    } finally {
      setImporting(false);
    }
  };
  const exportFile = () => {
    if (!assembly.preset) return;
    try {
      const json = writeReadingFeedbackFile(assembly.preset, fileName);
      const href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = href;
      link.download = fileName.replace(/[<>:"/\\|?*]/gu, "-") + ".worldfeedback.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      setError("");
      setStatus("已导出阅读反馈搭配文件。");
    } catch (problem) { setError((problem as Error).message); }
  };

  return <WorkspaceDialog title="组合阅读反馈" location="对白窗体、姓名框和继续提示" className="reading-feedback-assembly-dialog" onClose={onClose}>
    <nav className="reading-feedback-assembly-mobile" aria-label="反馈工作台面板">
      <button type="button" aria-pressed={pane === "settings"} aria-controls={editorId} onClick={() => setPane("settings")}>编排设置</button>
      <button type="button" aria-pressed={pane === "preview"} aria-controls={previewId} onClick={() => setPane("preview")}>静音试看</button>
    </nav>
    <div className="reading-feedback-assembly-body" data-pane={pane}>
      <section id={editorId} className="reading-feedback-assembly-settings" aria-label="反馈编排设置">
        <p>编排共用动作和触发规则。已有桌面或手机例外时，试玩按对应设备的设置显示。</p>
        <details className="reading-feedback-assembly-library">
          <summary>用已有搭配开始</summary>
          <label>读取搭配<select aria-label="用已有阅读搭配开始" value="" disabled={!sourceAvailable || importing} onChange={event => {
            const source = presets.find(row => row.id === event.target.value);
            if (source) startFrom(source);
          }}><option value="">选择一份搭配</option>{presets.filter(row => row.tracks.length).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
          <button type="button" disabled={importing} onClick={() => fileInput.current?.click()}>{importing ? "正在导入…" : "导入反馈搭配文件"}</button>
          <input ref={fileInput} type="file" accept=".worldfeedback.json,application/json" aria-label="选择阅读反馈搭配文件" hidden
            onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importFile(file); }}/>
        </details>
        <nav className="reading-feedback-assembly-toggle" aria-label="阅读反馈对象">
          {WEB_READING_ENSEMBLE_TARGETS.map(object => {
            const stages = Object.values(picks[object]?.stages ?? {}).filter(selection => selection.source).length;
            const rules = Object.values(picks[object]?.rules ?? {}).filter(Boolean).length;
            return <button type="button" key={object} aria-pressed={object === target} onClick={() => setTarget(object)}>
              <strong>{WEB_READING_OBJECT_LABELS[object]}</strong>
              <small>{assembly.issues[object] ? "待修正" : stages || rules ? `${stages} 阶段 · ${rules} 规则` : "保留原设置"}</small>
            </button>;
          })}
        </nav>
        {assembly.issues[target] && <p className="reading-feedback-assembly-error" role="alert">{assembly.issues[target]}</p>}
        <fieldset className="reading-feedback-assembly-group">
          <legend>动作阶段</legend>
          {READING_FEEDBACK_PHASES.map(stage => {
            const label = READING_FEEDBACK_PHASE_LABELS[stage];
            const selection = choices?.stages?.[stage];
            const cue = selection?.source === CURRENT_FEEDBACK_STAGE ? currentMotion[stage]
              : feedbackTrack(sources.find(row => row.id === selection?.source), target)?.phases[stage];
            const rows = sources.filter(row => Object.hasOwn(feedbackTrack(row, target)?.phases ?? {}, stage));
            return <div key={stage} className="reading-feedback-assembly-stage">
              <label>{label}动作
                <select aria-label={`${label}动作来源`} value={selection?.source ?? ""} onChange={event => chooseStage(stage, event.target.value)}>
                  <option value="">{keepSettings}</option><option value={CLEAR_FEEDBACK_STAGE}>关闭此阶段</option>
                  {currentMotion[stage] && <option value={CURRENT_FEEDBACK_STAGE}>沿用当前动作，调整起点</option>}
                  {rows.length > 0 && <optgroup label="从搭配取用">{rows.map(row => <option key={row.id} value={row.id}>{row.name}{feedbackTrack(row, target)?.phases[stage] === null ? " · 关闭" : ""}</option>)}</optgroup>}
                </select>
              </label>
              {cue && <label>起点（ms）<input aria-label={`${label}起点（毫秒）`} type="number" min={0} max={5000} step={1}
                placeholder={String(ensembleCueStart(cue, stage))} value={selection?.start ?? ""}
                onChange={event => chooseStage(stage, selection!.source, event.target.value)}/></label>}
            </div>;
          })}
        </fieldset>
        <fieldset className="reading-feedback-assembly-group reading-feedback-assembly-rules">
          <legend>反馈触发规则</legend>
          {ALL_WEB_READING_TIMING_FIELDS.map(field => {
            const label = WEB_READING_TIMING_FIELDS[field];
            const rows = sources.filter(row => webReadingTimingFields(feedbackTrack(row, target) ?? {}).includes(field));
            const current = readingTimingFieldLabel(currentTiming, field);
            const next = currentTrack?.timing ? readingTimingFieldLabel(currentTrack.timing, field) : current;
            return <label key={field}>{label}
              <select aria-label={label} value={choices?.rules?.[field] ?? ""} onChange={event => chooseRule(field, event.target.value)}>
                <option value="">{keepSettings}</option><option value={DEFAULT_FEEDBACK_RULE}>恢复阅读默认值</option>
                <optgroup label="直接设置">{Object.entries(READING_FEEDBACK_RULE_VALUES[field]).map(([value, title]) =>
                  <option value={CUSTOM_FEEDBACK_RULE + value} key={value}>{title}</option>)}</optgroup>
                {rows.length > 0 && <optgroup label="从搭配取用">{rows.map(row => <option key={row.id} value={row.id}>{row.name} · {readingTimingFieldLabel(feedbackTrack(row, target)?.timing, field)}</option>)}</optgroup>}
              </select>
              <small>{current === next ? `当前 · ${current}` : `${current} → ${next}`}</small>
            </label>;
          })}
        </fieldset>
      </section>
      <section id={previewId} className="reading-feedback-assembly-preview" aria-label="阅读反馈静音试看">
        <header><h3 ref={previewHeading} tabIndex={-1}>阅读反馈试看</h3></header>
        {generated && previewProject ? <>
          <div className="reading-feedback-assembly-preview-controls">
            <nav className="reading-feedback-assembly-toggle" aria-label="试看版本">
              <button type="button" aria-pressed={side === "before"} onClick={() => { setSide("before"); resetPlayback(); }}>原设置</button>
              <button type="button" aria-pressed={side === "after"} onClick={() => { setSide("after"); resetPlayback(); }}>组合效果</button>
            </nav>
            <nav className="reading-feedback-assembly-toggle" aria-label="试看阶段">
              {READING_FEEDBACK_PHASES.map(stage => <button type="button" key={stage} aria-pressed={phase === stage}
                onClick={() => { setPhase(stage); resetPlayback(); }}>{READING_FEEDBACK_PHASE_LABELS[stage]}</button>)}
            </nav>
            {side === "after" && !!deviceParts?.length && <small className="reading-feedback-assembly-device-note">
              {device === "mobile" ? "手机" : "桌面"}独立设置生效 · {deviceParts.join("、")}
            </small>}
          </div>
          <PlayerSkinPreview project={previewProject} reader={reader} surface="reading" setSurface={() => {}} fixedSurface fitHeight
            hideObjectPicker hideStateExperiment onReplay={resetPlayback} previewDevice={device} onPreviewDevice={value => { setDevice(value); resetPlayback(); }}
            readingScope={scope} readingLineBase={lineBase} readingSample={sample} readingReplay={replay} onReadingPlaybackStatus={setPlaybackStatus}
            readingObject={{ target, state: "normal", readingEnsemblePhase: phase, ...(phase === "emphasis" ? { motionTest: test, appearanceOnly: !test.playback } : {}) }}/>
          {phase === "emphasis" && <details open className="reading-feedback-assembly-test"><summary>试读控制</summary>
            <ReadingEnsembleTestControls skin={testedSkin} value={test} status={playbackStatus} initialContext={initialContext} onChange={setTest}/>
          </details>}
        </> : <div className="reading-feedback-assembly-empty">
          <strong>用当前台词查看实际演出</strong>
          <p>选择动作或规则后，可比较原设置和组合效果，并切换桌面或手机。</p>
          <button type="button" disabled={!assembly.skin} onClick={showPreview}>生成静音试看</button>
        </div>}
      </section>
    </div>
    <footer className="reading-feedback-assembly-footer">
      <div className="reading-feedback-assembly-message">
        {error ? <small role="alert">{error}</small> : issueTargets.length ? <small role="status">请先修正{issueTargets.map(object => WEB_READING_OBJECT_LABELS[object]).join("、")}的设置。</small>
          : status ? <small role="status">{status}</small> : null}
      </div>
      <label>搭配名称<input aria-label="反馈搭配名称" value={name} maxLength={48} placeholder="例如 雨夜对白" onChange={event => { setName(event.target.value); setError(""); }}/></label>
      <div className="reading-feedback-assembly-actions">
        <button type="button" disabled={!assembly.preset || importing} onClick={exportFile}>导出搭配</button>
        <button type="button" disabled={!assembly.preset || !name.trim() || importing} onClick={() => {
          if (!assembly.preset) return;
          try {
            const saved = saveReadingFeedbackPreset(assembly.preset, skin.readingEnsemblePresets ?? [], name);
            onSave(saved);
            setError("");
            setStatus(`已存为「${saved.name}」。可继续试看或采用。`);
          }
          catch (problem) { setError((problem as Error).message); }
        }}>存为阅读搭配</button>
        <button type="button" className="studio-primary" disabled={!assembly.skin || importing} onClick={() => {
          if (!assembly.skin) return;
          try { onAdopt(assembly.skin); }
          catch (problem) { setError((problem as Error).message); }
        }}>采用到当前草稿</button>
      </div>
    </footer>
  </WorkspaceDialog>;
}
