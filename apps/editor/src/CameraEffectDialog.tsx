import { useEffect, useMemo, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { STAGE_EASINGS, type P0BatchOperation, type StageEasing } from "@world-studio/story-language";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import { StudioIcon } from "./studio-icon";
import { CAMERA_DEFAULT, CAMERA_STARTERS, cameraApplication, cameraContext, cameraEqual, cameraPreview, readCameraPresets, reuseCamera, validCamera, writeCameraPresets, type CameraMode, type CameraReuse, type CameraSettings } from "./camera-authoring";
import "./styles/motion-workspace.css";
import "./styles/camera-authoring.css";

type CameraForm = Record<"x" | "y" | "zoom" | "rotation" | "duration", string> & { easing: StageEasing };
const formOf = (p: CameraSettings): CameraForm => ({ x: String(p.x), y: String(p.y), zoom: String(p.zoom), rotation: String(p.rotation), duration: String(p.duration), easing: p.easing });
function parsed(form: CameraForm): CameraSettings | null {
  if ([form.x, form.y, form.zoom, form.rotation, form.duration].some(v => !v.trim())) return null;
  const value = { x: Number(form.x), y: Number(form.y), zoom: Number(form.zoom), rotation: Number(form.rotation), duration: Number(form.duration), easing: form.easing };
  return validCamera(value) ? value : null;
}
const easingLabels = { linear: "匀速", "ease-in": "逐渐加速", "ease-out": "逐渐减速", "ease-in-out": "柔和启停" };
export function CameraEffectDialog({ project, statements, selectedId, sceneId, reader, createId, onApply, onProjectChange, onDirtyChange, onClose,scopeNotice }: {
  project: CanonicalProject;scopeNotice?:string; statements: readonly StoryStatement[]; selectedId: string; sceneId: string; reader: AssetLibraryReader | null;
  createId: (prefix: string) => string; onApply: (ops: readonly P0BatchOperation[]) => void; onProjectChange: (project: CanonicalProject) => void;
  onDirtyChange: (dirty: boolean) => void; onClose: () => void;
}) {
  const context = useMemo(() => cameraContext(statements, selectedId), [statements, selectedId]), original = context?.settings ?? CAMERA_DEFAULT;
  const sourceKey = JSON.stringify(context), dialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<{ past: CameraForm[]; present: CameraForm; future: CameraForm[] }>({ past: [], present: formOf(original), future: [] });
  const form = history.present, value = useMemo(() => parsed(form), [form]), dirty = !value || !cameraEqual(value, original);
  const [task, setTask] = useState<"frame" | "movement" | "reuse">("frame"), [mode, setMode] = useState<CameraMode>("pan"), [guides, setGuides] = useState(true);
  const [sample, setSample] = useState(100), [playRequest, setPlayRequest] = useState(0), playSerial = useRef(0), [previewRequest, setPreviewRequest] = useState(0);
  const [notice, setNotice] = useState(""), [name, setName] = useState(""), [query, setQuery] = useState(""), [reuse, setReuse] = useState<CameraReuse>("composition");
  let library: ReturnType<typeof readCameraPresets> = [], libraryError = "";
  try { library = readCameraPresets(project); } catch (e) { libraryError = (e as Error).message; }
  const preview = useMemo(() => value ? cameraPreview(project, statements, selectedId, value) : null, [project, statements, selectedId, value]);
  useEffect(() => { const focus = document.activeElement; dialog.current?.showModal(); return () => { if (focus instanceof HTMLElement && focus.isConnected) focus.focus(); }; }, []);
  useEffect(() => { setHistory({ past: [], present: formOf(original), future: [] }); setSample(100); setPlayRequest(0); }, [sourceKey]);
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), []);
  const edit = (next: CameraForm) => { setHistory(h => JSON.stringify(next) === JSON.stringify(h.present) ? h : { past: [...h.past, h.present].slice(-40), present: next, future: [] }); setSample(100); setPlayRequest(0); setNotice(""); };
  const setValue = (p: CameraSettings) => edit(formOf(p));
  const field = (key: keyof CameraForm, text: string) => edit({ ...form, [key]: text });
  const run = (operation: () => void) => { try { operation(); } catch (e) { setNotice((e as Error).message); } };
  const save = () => run(() => {
    if (!value || libraryError) throw Error(libraryError || "请先修正镜头参数。");
    const preset = { name: name.trim(), camera: { ...value } }, existing = library.some(p => p.name === preset.name);
    onProjectChange(writeCameraPresets(project, existing ? library.map(p => p.name === preset.name ? preset : p) : [...library, preset]));
    setNotice(existing ? "已更新同名镜头方案；剧情草稿保持独立。" : "已保存镜头方案；可只借用构图或运镜节奏。");
  });
  return <dialog ref={dialog} aria-label="镜头构图与运镜" className="entity-edit-dialog motion-preset-dialog motion-workspace motion-workspace--stage-edit camera-effect-dialog" onCancel={e => { if (dirty) { e.preventDefault(); setNotice("还有未应用的镜头修改，请应用后返回，或选择放弃修改。"); } else onClose(); }}>
    <header className="motion-workspace-heading"><span className="motion-workspace-icon"><StudioIcon name="director"/></span><div><h2>让镜头讲故事</h2><p>摆好构图 → 调整运镜 → 应用与复用</p></div><span className="motion-muted-badge">静音预览</span></header>{scopeNotice&&<p className="performance-advanced-notice" role="status">{scopeNotice}</p>}
    <div className="motion-workspace-body"><section className="motion-workspace-editor">
      <div className="camera-summary"><strong>当前对象 · 整个舞台镜头</strong><small>{context?.cue ? "调整本步已有镜头" : "在当前文字之前添加独立镜头"} · 人物站位和动作保持</small></div>
      <nav className="motion-task-nav" aria-label="镜头编辑任务">{([["frame", "摆构图"], ["movement", "调运镜"], ["reuse", "保存复用"]] as const).map(([id, label]) => <button type="button" key={id} aria-pressed={task === id} onClick={() => setTask(id)}>{label}</button>)}</nav>
      <div className="motion-task-body">
        {task === "frame" && <><h3>先选一种构图起点</h3><div className="camera-starters">{CAMERA_STARTERS.map((p, i) => <button type="button" key={p.name} aria-label={p.name} disabled={!value} onClick={() => value && setValue(reuseCamera(value, p, "composition"))}><span className={`camera-mini camera-mini--${i}`} aria-hidden="true"><i/><b/></span><strong>{p.name}</strong><small>{p.camera.zoom}× · {p.camera.rotation}°</small></button>)}</div><p>拖动中心柄平移画面，或切换倍率、旋转。正偏移让画面向右／下移动；构图参考线不写入游戏。</p>
          <div className="camera-mode-nav" aria-label="舞台镜头操作">{([["pan", "移动画面"], ["zoom", "调节倍率"], ["rotation", "旋转画面"]] as const).map(([id, label]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => { setMode(id); setSample(100); setPlayRequest(0); }}>{label}</button>)}</div>
          <div className="camera-values">{([["x", "镜头横向偏移", -100, 100, .1, "%"], ["y", "镜头纵向偏移", -100, 100, .1, "%"], ["zoom", "镜头构图倍率", .5, 3, .01, "倍"], ["rotation", "镜头构图旋转", -30, 30, .1, "°"]] as const).map(([key, label, min, max, step, unit]) => <label key={key}>{label}（{unit}）<input aria-label={label} type="number" min={min} max={max} step={step} value={form[key]} onChange={e => field(key, e.target.value)}/></label>)}</div>
          <label className="camera-check"><input aria-label="镜头三分构图线" type="checkbox" checked={guides} onChange={e => setGuides(e.target.checked)}/>显示三分构图线</label><div className="camera-actions"><button type="button" disabled={!value} onClick={() => value && setValue({ ...value, x: 0, y: 0 })}>只把画面归中</button><button type="button" disabled={!value} onClick={() => value && setValue({ ...value, x: 0, y: 0, zoom: 1, rotation: 0 })}>恢复标准全景</button></div><small>Alt自由拖动；Shift锁定平移方向；方向键微调，Shift加大步长；Esc取消当前拖动。编辑画布缩放只改变查看范围。</small></>}
        {task === "movement" && <><h3>这一段怎样抵达目标构图</h3><div className="camera-from"><strong>起点 · 本步之前的镜头</strong><span>{context?.from.x ?? 0}% / {context?.from.y ?? 0}% · {context?.from.zoom ?? 1}× · {context?.from.rotation ?? 0}°</span><small>目标构图来自“摆构图”。试看只运动镜头，人物采用当前场景的静态参考。</small></div><label>镜头移动用时（毫秒）<input aria-label="镜头移动毫秒" type="number" min={0} max={10000} step={50} value={form.duration} onChange={e => field("duration", e.target.value)}/></label><label>速度变化<select aria-label="镜头速度变化" value={form.easing} onChange={e => field("easing", e.target.value)}>{STAGE_EASINGS.map(v => <option key={v} value={v}>{easingLabels[v]}</option>)}</select></label><small>0ms直接切换，最长10秒。正式播放器使用同一时长与缓动；不自动插入等待或改变故事推进。</small><h3>借用一个运镜节奏</h3><div className="camera-actions">{CAMERA_STARTERS.slice(0, 4).map(p => <button type="button" key={p.name} disabled={!value} onClick={() => value && setValue(reuseCamera(value, p, "timing"))}>{p.name} · {p.camera.duration}ms</button>)}</div></>}
        {task === "reuse" && <><h3>保存自己的镜头方案</h3><label>方案名称<input aria-label="镜头方案名称" maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="例如：告白时缓慢推近"/></label><button type="button" disabled={!value || !name.trim() || !!libraryError} onClick={save}>{library.some(p => p.name === name.trim()) ? "更新同名镜头方案" : "保存镜头方案"}</button><small>保存方案只更新工程库。选择套用内容后先进入草稿，确认画面再应用到剧情。</small><label>查找方案<input aria-label="查找镜头方案" value={query} onChange={e => setQuery(e.target.value)}/></label><label>套用内容<select aria-label="镜头方案套用内容" value={reuse} onChange={e => setReuse(e.target.value as CameraReuse)}><option value="composition">构图（偏移、倍率、旋转）</option><option value="position">只借用画面偏移</option><option value="lens">只借用倍率与旋转</option><option value="timing">只借用用时与缓动</option><option value="all">完整镜头方案</option></select></label>{libraryError && <p role="alert">{libraryError}</p>}<ul className="camera-presets">{library.filter(p => p.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(p => <li key={p.name}><div><strong>{p.name}</strong><small>{p.camera.x}% / {p.camera.y}% · {p.camera.zoom}× · {p.camera.rotation}° · {p.camera.duration}ms</small></div><button type="button" aria-label={`套用镜头方案：${p.name}`} disabled={!value} onClick={() => run(() => { if (value) setValue(reuseCamera(value, p, reuse)); })}>套入草稿</button><button type="button" aria-label={`删除镜头方案：${p.name}`} onClick={() => run(() => { onProjectChange(writeCameraPresets(project, library.filter(item => item.name !== p.name))); setNotice("已删除库中方案，当前剧情与草稿保留。"); })}>删除</button></li>)}</ul>{!library.length && <p>还没有保存的镜头方案。</p>}</>}
      </div>
    </section><section className="motion-workspace-preview"><PlayerSkinPreview storyPathTools={<div className="camera-preview-actions"><button type="button" disabled={!value} onClick={() => { setSample(100); setPlayRequest(++playSerial.current); }}>试播本段运镜</button><button type="button" onClick={() => { setPlayRequest(0); setSample(100); }}>回到目标构图</button><label>时间取样 · {sample}%<input type="range" aria-label="镜头运镜进度" min={0} max={100} step={1} value={sample} onChange={e => { setPlayRequest(0); setSample(Number(e.target.value)); }}/></label></div>} project={preview} storyPreview={preview} reader={reader} surface="reading" setSurface={() => undefined} storyPreviewLabel="本步背景与人物 · 只运动镜头" fitHeight openRequest={previewRequest} stageCamera={value && context ? { value, from: context.from, mode, guides, sample, playRequest, onChange: setValue } : undefined}/></section></div>
    <footer className="motion-workspace-footer"><div role="status">{!value ? "请填写有效参数：偏移−100–100%，倍率0.5–3，旋转±30°，用时0–10000ms。" : notice || (dirty ? "镜头草稿未应用，当前剧情保持。" : "镜头与当前剧情一致。")}</div><div className="motion-footer-actions"><button type="button" disabled={!history.past.length} onClick={() => { setHistory(h => ({ past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] })); setSample(100); setPlayRequest(0); }}>撤销镜头</button><button type="button" disabled={!history.future.length} onClick={() => { setHistory(h => ({ past: [...h.past, h.present], present: h.future[0]!, future: h.future.slice(1) })); setSample(100); setPlayRequest(0); }}>重做镜头</button><button type="button" className="motion-mobile-preview" onClick={() => setPreviewRequest(v => v + 1)}>预览镜头画面</button><button type="button" className="primary" disabled={!context || !value || !dirty} onClick={() => run(() => { if (value) { onApply(cameraApplication(statements, selectedId, sceneId, value, createId)); setNotice("镜头已应用，人物演出与背景保留。"); } })}>{scopeNotice?"采用到本段草稿":"应用镜头到剧情"}</button><button type="button" onClick={onClose}>{dirty ? (scopeNotice?"放弃本次修改并返回整段":"放弃镜头修改并返回") : (scopeNotice?"返回整段编排":"返回故事")}</button></div></footer>
  </dialog>;
}
