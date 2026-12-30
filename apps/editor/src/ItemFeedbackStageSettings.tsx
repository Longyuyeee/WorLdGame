import { useMemo, useState, type ReactNode } from "react";
import {
  isItemFeedbackStageCue, itemFeedbackCueAssets, itemFeedbackStageAssetOptions,
  type CanonicalProject, type ItemFeedbackCue, type ItemFeedbackStage, type ItemFeedbackStageCue,
} from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import type { AssetLibraryReader } from "./asset-library-card";
import { projectCanonicalForEditor } from "./canonical-project-adapter";
import { readJointPerformances } from "./joint-performance";
import { readPerformancePresets, type PerformanceCue } from "./performance-arrangement";
import { performanceLabel, performanceStarter, PerformanceCueFields } from "./PerformanceCueFields";
import { PlayerSkinPreview } from "./player-skin-preview";
import { stageEffectPreviewProject } from "./stage-effect-authoring";

export interface ItemFeedbackStageLocation { sceneId: string; stepId?: string }
const nextId = () => `result_${crypto.randomUUID().replaceAll("-", "")}`;

export function feedbackPreviewProject(project: CanonicalProject, location: ItemFeedbackStageLocation | undefined, previousSceneId?: string) {
  const scenes = projectCanonicalForEditor(project).project.scenes;
  const scene = scenes.find((row) => row.id === location?.sceneId) ?? scenes[0];
  const line = scene?.statements.find((row) => row.id === location?.stepId) ??
    scene?.statements.find((row) => row.kind === "dialogue" || row.kind === "narration");
  const seed: readonly StoryStatement[] = line && scene ? scene.statements : [
    { id: "result_reference", kind: "narration", textId: "result_words", text: "结果演出预览" },
  ];
  const previous = previousSceneId && scenes.find(row => row.id === previousSceneId);
  const inherited = previous ? previous.statements.filter(row => row.kind === "direction") : [];
  const preview = stageEffectPreviewProject(project, [...inherited, ...seed], line?.id ?? "result_reference");
  if (!preview) return null;
  const { sharedInventory: _inventory, ...preservedFields } = preview.variables.preservedFields ?? {};
  return { ...preview, variables: { ...preview.variables, preservedFields } };
}

export function itemFeedbackStageProblem(project: CanonicalProject, stage?: ItemFeedbackStage, lines: readonly string[] = []) {
  if (!stage) return "";
  for (const cue of stage.cues) {
    if (cue.command === "show" && cue.onReply?.when === "phrase" &&
      (!cue.onReply.phrase?.trim() || !lines[cue.onReply.line - 1]?.includes(cue.onReply.phrase)))
      return `第 ${cue.onReply.line} 句的台词中找不到触发词语，请在「舞台动作」中重新选词。`;
    if (!isItemFeedbackStageCue(cue)) return "请检查动作的开始时间、参数和提示音素材。";
    if (cue.command === "show" && (cue.parameters.action ?? "show") === "show" && !cue.parameters.asset)
      return "请为显示人物的动作选择立绘。";
    if (itemFeedbackCueAssets(cue).some(({id,type}) => !itemFeedbackStageAssetOptions(project,type).some(asset => (asset.assetId??asset.id)===id)))
      return "部分动作使用了缺失的素材，请更换素材或移除对应动作。";
  }
  return "";
}

export function ItemFeedbackStageSettings({ project, reader, location, previousSceneId, previewOrigin, value, previewValue, previewItem, onChange }: {
  project: CanonicalProject;
  reader: AssetLibraryReader | null;
  location: ItemFeedbackStageLocation | undefined;
  value: ItemFeedbackCue;
  previousSceneId: string;
  previewOrigin: ReactNode;
  previewValue?: ItemFeedbackCue;
  previewItem?: Pick<import("@world-studio/project-domain").SharedItem,"name"|"detail"|"image"> | undefined;
  onChange: (value: ItemFeedbackCue) => void;
}) {
  const [source, setSource] = useState("");
  const [take, setTake] = useState<string[]>([]);
  const [selected, setSelected] = useState(value.stage?.cues[0]?.id ?? "");
  const [preview, setPreview] = useState<{ key: string; cue: ItemFeedbackCue }>();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const sample = useMemo(() => feedbackPreviewProject(project, location, previousSceneId), [project, location?.sceneId, location?.stepId, previousSceneId]);
  const sources = useMemo(() => {
    const entries: { id: string; name: string; cues: readonly PerformanceCue[] }[] = [];
    const errors: string[] = [];
    try { entries.push(...readPerformancePresets(project).map(({ name, arrangement }) => ({ id: `stage:${name}`, name, cues: arrangement.cues }))); }
    catch { errors.push("无法读取整段演出方案库。"); }
    try { entries.push(...readJointPerformances(project).map(({ name, stage }) => ({ id: `joint:${name}`, name: `${name} · 舞台与阅读组合`, cues: stage.cues }))); }
    catch { errors.push("无法读取舞台与阅读组合库。"); }
    return { entries, errors };
  }, [project]);
  const candidate = sources.entries.find((row) => row.id === source);
  const current = value.stage?.cues ?? [];
  const cue = current.find((row) => row.id === selected) ?? current[0];
  const lines = value.look?.dialogue ? [value.message, ...value.look.dialogue.replies.map(row => row.text)] : [];
  const issue = itemFeedbackStageProblem(project, value.stage, lines);
  const previewStale = preview && preview.cue.stage !== value.stage;
  const write = (cues: readonly ItemFeedbackStageCue[], name = value.stage?.name ?? "自定义舞台动作") => {
    if (!cues.length) setPreview(undefined);
    onChange({ ...value, stage: cues.length ? { ...value.stage, name, cues } : undefined });
  };
  const update = (next: ItemFeedbackStageCue) => write(current.map((row) => row.id === next.id ? next : row));
  function add(kind: "camera" | "show" | "audio") {
    const id = nextId();
    const starter = kind === "audio"
      ? { id, at: 0, command: "audio" as const, parameters: { action: "play", bus: "ui", volume: "0.6", asset: "" } }
      : performanceStarter(kind, project, id, 0) as ItemFeedbackStageCue;
    write([...current, starter]);
    setSelected(id);
  }

  return (
    <div className="item-feedback-author-grid item-feedback-stage-grid">
      <section aria-label="结算舞台动作">
        <h3>结算后播放的动作</h3>
        {value.stage && <label><input type="checkbox" checked={value.stage.endOnDismiss === true}
          onChange={event => {
            const {endOnDismiss: _ending, ...stage} = value.stage!;
            onChange({...value, stage:event.target.checked ? {...stage, endOnDismiss:true} : stage});
          }}/>关闭反馈时切回剧情舞台</label>}
        <label>取用已保存的演出
          <select aria-label="取用已保存的演出" value={source} onChange={(event) => {
            const id = event.target.value;
            setSource(id);
            setTake(sources.entries.find((row) => row.id === id)?.cues.filter(isItemFeedbackStageCue).map((row) => row.id) ?? []);
          }}>
            <option value="">{sources.entries.length ? "选择演出方案" : "还没有已保存的演出方案"}</option>
            {sources.entries.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        {sources.errors.length > 0 && <small role="status">{sources.errors.join(" ")}</small>}
        {candidate && <fieldset className="item-feedback-stage-source">
          <legend>取用哪些动作</legend>
          {candidate.cues.map((row) => {
            const supported = isItemFeedbackStageCue(row);
            return <label key={row.id}><input type="checkbox" disabled={!supported} checked={take.includes(row.id)}
              onChange={(event) => setTake(event.target.checked ? [...take, row.id] : take.filter((id) => id !== row.id))} />
              {performanceLabel(row, project)} · {row.at} ms{!supported && " · 此动作无法在结算中播放"}</label>;
          })}
          <button type="button" disabled={!take.length || current.length + take.length > 24} onClick={() => {
            const adopted = candidate.cues.filter(isItemFeedbackStageCue).filter((row) => take.includes(row.id))
              .map((row) => ({ ...row, id: nextId(), parameters: { ...row.parameters } }));
            write([...current, ...adopted], current.length ? undefined : candidate.name.slice(0, 60));
            setSelected(adopted[0]?.id ?? "");
            setSource("");
          }}>追加所选动作</button>
        </fieldset>}
        <div className="item-feedback-preview-tools">
          <button type="button" disabled={current.length >= 24} onClick={() => add("camera")}>添加镜头</button>
          <button type="button" disabled={current.length >= 24} onClick={() => add("show")}>添加人物</button>
          <button type="button" disabled={current.length >= 24} onClick={() => add("audio")}>添加提示音</button>
        </div>
        {current.length > 0 && <div className="item-feedback-stage-list" aria-label="舞台动作列表">
          {[...current].sort((a, b) => a.at - b.at).map((row) => <button type="button" key={row.id} aria-pressed={cue?.id === row.id}
            onClick={() => setSelected(row.id)}><span>{performanceLabel(row, project)}</span><small>{row.command !== "audio" && row.onReply ? `第 ${row.onReply.line} 句 · ${poseMomentLabels[row.onReply.when]}` : `${row.at} ms`}</small></button>)}
        </div>}
        {cue && <>
          <div className="item-feedback-stage-when">
            {(cue.command === "show" && (cue.parameters.action ?? "show") === "show" || cue.command === "camera" && (cue.parameters.action ?? "move") === "move") && lines.length > 0 && <label>显示时机
              <select aria-label="显示时机" value={cue.onReply?.line ?? 0} onChange={event => {
                const {onReply, untilSpeech, ...rest} = cue;
                const line = Number(event.currentTarget.value);
                update(line ? {...rest, at:0, onReply:{...onReply ?? {when:"line" as const}, line}} : rest);
              }}><option value={0}>按舞台时间</option>{lines.map((text,i) =>
                <option key={i} value={i+1}>第 {i+1} 句 · {text.slice(0,18)}</option>)}</select></label>}
            {cue.command === "show" && cue.onReply && <label>姿势持续时段
              <select aria-label="姿势持续时段" value={cue.onReply.when} onChange={event => {
                const when = event.currentTarget.value as keyof typeof poseMomentLabels;
                const line = cue.onReply!.line;
                update({...cue, onReply:when === "phrase" ? {line, when, phrase:""} : {line, when}});
              }}>
                {Object.entries(poseMomentLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
              </select></label>}
            {cue.command === "show" && cue.onReply?.when === "phrase" && <label>触发词语
              <input aria-label="触发词语" maxLength={64} value={cue.onReply.phrase} onChange={event =>
                update({...cue, onReply:{line:cue.onReply!.line, when:"phrase", phrase:event.currentTarget.value}})}/>
              <small>词语首次出现时切换。可在下方台词中划选。</small>
              </label>}
            {cue.command === "show" && cue.onReply?.when === "phrase" && <textarea aria-label="划选触发词语" readOnly rows={2}
              value={lines[cue.onReply.line - 1] ?? ""} onSelect={event => {
                const {value:text, selectionStart, selectionEnd} = event.currentTarget;
                const phrase = text.slice(selectionStart, selectionEnd);
                if (phrase.trim() && phrase.length <= 64) update({...cue, onReply:{line:cue.onReply!.line, when:"phrase", phrase}});
              }}/>}
            {cue.command === "show" && !cue.onReply && (cue.parameters.action ?? "show") === "show" && (value.look?.dialogue?.leadInMs || cue.untilSpeech) && <label>
              <input type="checkbox" checked={!!cue.untilSpeech} onChange={event => {
                const {untilSpeech, ...rest} = cue;
                update(event.currentTarget.checked ? {...rest, untilSpeech:true} : rest);
              }}/>仅在首句开口前显示此姿势</label>}
            {!(cue.command !== "audio" && cue.onReply) && <label>开始时间（ms）<input type="number" step="1" min="0" max="120000" value={cue.at}
              onChange={(event) => update({ ...cue, at: Math.max(0, Math.min(120000, Math.trunc(Number(event.target.value)))) })} /></label>}
            <button type="button" onClick={() => write(current.filter((row) => row.id !== cue.id))}>移除此动作</button>
          </div>
          <PerformanceCueFields cue={cue} project={project} feedbackAudio={cue.command === "audio"}
            onChange={(next) => {
              if (cue.command === "camera" && cue.onReply && (next.parameters.action ?? "move") !== "move" || cue.command === "show" && (cue.untilSpeech || cue.onReply) && (next.parameters.action ?? "show") !== "show") {
                const {untilSpeech, onReply, ...rest} = cue;
                update({...rest, parameters:next.parameters});
              } else update({ ...cue, parameters: next.parameters });
            }} />
        </>}
      </section>
      <section aria-label="舞台演出预览">
        <h3>玩家预览</h3>
        {previewOrigin}
        <div className="item-feedback-preview-tools">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>横屏</button>
          <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>手机</button>
          <button type="button" disabled={!current.length || !!issue || !sample} onClick={() => setPreview({ key: nextId(), cue: previewValue ?? value })}>静音重播舞台</button>
        </div>
        {preview && sample ? <PlayerSkinPreview key={preview.key + previousSceneId} project={project} storyPreview={sample} reader={reader}
          surface="reading" setSurface={() => {}} fixedSurface hideStateExperiment hideObjectPicker fitHeight readOnlyStage
          previewDevice={device} onPreviewDevice={setDevice} itemFeedback={preview.cue} itemFeedbackItem={previewItem} /> : <div className="item-feedback-stage" data-device={device}>
          <p>{current.length ? "点击「静音重播舞台」查看当前动作。" : "添加动作或从方案库取用。"}</p>
        </div>}
        <small>{previewStale ? "参数已修改，点「静音重播舞台」查看新效果。" : "预览保持静音。正式游戏使用玩家的提示音或音效音量。"}</small>
        {issue && <p role="alert">{issue}</p>}
      </section>
    </div>
  );
}

const poseMomentLabels = { line:"整句", speaking:"出字时", phrase:"读到指定词语后", waiting:"读完等待时" } as const;
