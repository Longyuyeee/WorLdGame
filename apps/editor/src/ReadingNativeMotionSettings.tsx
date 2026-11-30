import { ChoiceMotionTriggerDialog } from "./ChoiceMotionTriggerDialog";
import { ChoiceStateEffectsDialog } from "./ChoiceStateEffectsDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import { useContext, useRef, useState } from "react";
import { ReadingMotionTriggerDialog } from "./ReadingMotionTriggerDialog";
import { ReadingWorkspaceContext } from "./reading-workspace-context";
import { defaultWebLayoutMotionCue, isWebReadingNativeMotion, webReadingObjectIsChoice, webReadingObjectHasReadingTiming, WEB_READING_NATIVE_MOTION_PHASES, WEB_READING_OBJECT_LABELS, webReadingObjectComponent, type CanonicalProject, type WebLayoutComponentMotion, type WebLayoutMotionPhase, type WebPlayerSkin, type WebReadingObject, type WebReadingObjectTarget } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { LayoutComponentMotionSettings } from "./LayoutComponentMotionSettings";

/** Preserve legacy fields so switching back is reversible, including explicit no-motion. */
export function nativeMotionFromEntrance(object: WebReadingObject, skin: WebPlayerSkin): WebLayoutComponentMotion {
  if (object.entrance === "none") return {};
  const entrance = { ...defaultWebLayoutMotionCue("entrance", "custom"), duration: object.duration ?? skin.motion.duration,
    custom: { path: "once" as const, tracks: { opacity: { from: 0, to: 100 },
      ...(object.entrance === "rise" ? { y: { from: object.distance ?? 24, to: 0 } } : {}),
      ...(object.entrance === "scale" ? { scale: { from: 94, to: 100 } } : {}) } } };
  return { entrance };
}
const starts = [
  { name: "柔和开合", icon: "◌", entrance: "fade", emphasis: "glow", exit: "fade-out" },
  { name: "轻盈悬浮", icon: "↑", entrance: "rise", emphasis: "float", exit: "sink" },
  { name: "轻弹铭牌", icon: "✦", entrance: "pop", emphasis: "pulse", exit: "shrink" }
] as const;
export function ReadingNativeMotionSettings({ target, object, skin, project, onChange, onSkinChange, onPreview, onReplay, reader }: {
  reader?:AssetLibraryReader|null|undefined; target: WebReadingObjectTarget; object: WebReadingObject; skin: WebPlayerSkin; project: CanonicalProject;
  onChange: (object: WebReadingObject) => void; onSkinChange: (skin: WebPlayerSkin) => void;
  onPreview?: ((preview: LayoutMotionPreview | undefined) => void) | undefined; onReplay: () => void;
}) {
  const [phase, setPhase] = useState<WebLayoutMotionPhase>("entrance"), [error, setError] = useState("");
  const workspace = useContext(ReadingWorkspaceContext);
  const [triggerOpen,setTriggerOpen]=useState(false), triggerEntry=useRef<HTMLButtonElement>(null);
  const [choiceTriggerOpen,setChoiceTriggerOpen]=useState(false), choiceTriggerEntry=useRef<HTMLButtonElement>(null);
  const [choiceStatesOpen,setChoiceStatesOpen]=useState(false), choiceStatesEntry=useRef<HTMLButtonElement>(null);
  const enabled = object.motion !== undefined;
  const choice = webReadingObjectIsChoice(target), sequence = object.stagger ?? { enabled: false, delay: 100, order: "forward" as const };
  const change = (motion: WebLayoutComponentMotion | undefined) => {
    if (!isWebReadingNativeMotion(motion ?? {})) { setError("本阶段最多5000ms；请减少等待、重复次数或效果时长，并检查阶段参数。"); return; }
    setError(""); onChange({ ...object, motion: structuredClone(motion ?? {}) });
  };
  const preview = (request: LayoutMotionPreview | undefined) => onPreview?.(request);
  return <section aria-label="阅读对象多阶段动效" className="reading-native-motion">
    <p>{WEB_READING_OBJECT_LABELS[target]}可分别设置进入、强调和退出。{choice ? (target === "choiceNumber" ? "随本次分支出现；选择后退出，新剧情立即可用。未覆盖的编号继承统一效果；可在各状态窗口按具体选项覆盖。" : "随本次分支出现；选择后退出，新剧情立即可用。") : target === "name" ? "姓名框随说话角色出现；同一角色连续发言时保持。" : "对象随阅读窗体出现；连续翻页保持窗体，不重播进入阶段。"}{!choice && "强调可按每句的阅读状态触发。"}各阶段支持属性、曲线、关键帧及最多8项组合。</p>
    <label className="reading-text-check"><input type="checkbox" aria-label="启用对象多阶段动效" checked={enabled} onChange={event => {
      setError(""); preview(undefined);
      if (event.target.checked) change(nativeMotionFromEntrance(object, skin));
      else { const { motion: _motion, ...legacy } = object; onChange(legacy); }
    }} />使用独立的多阶段动效</label>
    <small>{enabled ? (target === "indicator" ? "此模式优先于原入场及继续提示的闪烁／弹跳。关闭开关可恢复原设置；清空阶段则保持静止。" : "此模式优先于原入场。关闭开关可恢复原设置；清空阶段则保持静止。") : "当前沿用原入场设置。开启时以原入场方式和数值作为起点；新版位移按对象宽高百分比计，请按画面调整。"}</small>
    {enabled && <>
      {webReadingObjectHasReadingTiming(target) && <button type="button" ref={triggerEntry} onClick={()=>{preview(undefined);setTriggerOpen(true);}}>阅读触发与试看</button>}
      {choice && <><button type="button" ref={choiceStatesEntry} onClick={()=>{preview(undefined);setChoiceStatesOpen(true);}}>各状态独立效果与试看</button><button type="button" ref={choiceTriggerEntry} disabled={!!object.choiceStateMotion?.enabled} title={object.choiceStateMotion?.enabled ? "各状态效果正在使用；在独立效果窗口关闭后恢复共用强调与规则。" : undefined} onClick={()=>{preview(undefined);setChoiceTriggerOpen(true);}}>分支状态联动与试看</button>{object.choiceStateMotion?.enabled && <small>正在使用各状态独立效果。共用强调与规则已保留；关闭独立模式即可恢复。</small>}</>}
      {choiceStatesOpen && <ChoiceStateEffectsDialog object={object} target={target} project={workspace.project ?? project} reader={reader ?? workspace.reader} library={skin.motionPresets ?? []} objectPresets={skin.readingObjectPresets ?? []} onApply={(next, motionPresets, readingObjectPresets)=>onSkinChange({...skin,readingObjects:{...skin.readingObjects,[target]:next},motionPresets,readingObjectPresets})} onClose={()=>{setChoiceStatesOpen(false);requestAnimationFrame(()=>choiceStatesEntry.current?.focus({preventScroll:true}));}}/>}
      {choiceTriggerOpen && <ChoiceMotionTriggerDialog object={object} target={target} project={workspace.project ?? project} reader={reader ?? workspace.reader} onApply={onChange} onClose={()=>{setChoiceTriggerOpen(false);requestAnimationFrame(()=>choiceTriggerEntry.current?.focus({preventScroll:true}));}}/>}
      {triggerOpen && <ReadingMotionTriggerDialog object={object} target={target} project={workspace.project ?? project} reader={reader ?? workspace.reader} onApply={onChange} onClose={()=>{setTriggerOpen(false);requestAnimationFrame(()=>triggerEntry.current?.focus({preventScroll:true}));}}/>}
      <div className="reading-object-looks" role="group" aria-label="原生对象动效起点">{starts.map(row => <button type="button" key={row.name} onClick={() => {
        change({ entrance: { ...defaultWebLayoutMotionCue("entrance", row.entrance), duration: 400 }, emphasis: { ...defaultWebLayoutMotionCue("emphasis", row.emphasis), duration: 1000, strength: 20 }, exit: { ...defaultWebLayoutMotionCue("exit", row.exit), duration: 300 } });
        preview({ phase: "entrance", serial: Date.now() });
      }}><span aria-hidden="true">{row.icon}</span>{row.name}</button>)}</div>
      <small>起点替换当前对象的三个阶段。需要保留部分阶段时使用“阶段搭配与套装”。</small>
      {target === "choiceNumber" && <fieldset className="reading-text-fields"><legend>编号逐项入场</legend><label className="reading-text-check"><input type="checkbox" aria-label="编号逐项入场" checked={sequence.enabled} onChange={event=>onChange({...object,stagger:{...sequence,enabled:event.target.checked}})}/>按选项顺序错开编号</label><label>相邻编号间隔 ms<input type="number" aria-label="相邻编号入场间隔" min={0} max={240} step={10} value={Number.isFinite(sequence.delay)?sequence.delay:""} onChange={event=>onChange({...object,stagger:{...sequence,delay:event.target.value === ""?NaN:Number(event.target.value)}})}/></label><label>编号出现顺序<select aria-label="编号出现顺序" value={sequence.order} onChange={event=>onChange({...object,stagger:{...sequence,order:event.target.value as "forward"|"reverse"}})}><option value="forward">从第一项开始</option><option value="reverse">从最后一项开始</option></select></label><small>每项最多额外等待1200ms。仅错开编号的进入；按钮入场和强调参数各自独立。单阶段试播按一轮展示。</small></fieldset>}
      <LayoutComponentMotionSettings component={{ ...webReadingObjectComponent(target, object), motion: object.motion! }}
        allowedPhases={WEB_READING_NATIVE_MOTION_PHASES} maximum={5000} automaticOnly clearAllLabel={choice && object.choiceStateMotion?.enabled ? "清除共用进入、强调和退出" : undefined}
        phaseHelp={choice ? { entrance: target === "choiceNumber" ? "每次分支出现时播放；编号可按独立顺序错开。" : "每次分支出现时播放。", emphasis: object.choiceStateMotion?.enabled ? "正在使用各状态独立效果；这里编辑保留的共用强调，单阶段可试看。游戏使用独立效果窗口中的设置。" : "进入完成后按已设置的分支状态响应；未设置时自动强调。可有限次或循环，在“分支状态联动与试看”检查实际条件。", exit: "选择后播放不可操作的副本，剧情立即继续。若选项按钮已设置点击／整组退场，则使用包含提示和编号的整组副本，避免重复。" } : { entrance: "对象出现时播放；连续对白保持窗体，姓名随角色出现。", emphasis: "进入完成后响应已设置的阅读触发；未设置时自动播放。单阶段试播绕过触发规则，可在“阅读触发与试看”检查完整过程。", exit: "离开阅读或角色更换时播放不接收操作的画面副本；新内容立即可用。整窗退场包含子对象，不重复叠加姓名和提示副本。" }}
        motionPresets={skin.motionPresets ?? []} onMotionPresetsChange={motionPresets => onSkinChange({ ...skin, motionPresets })}
        previewContext={{ project: workspace.project ?? project, reader: reader ?? workspace.reader, surface: "reading", native: { target, object } }}
        onChange={change} onPhaseChange={next => { setPhase(next); preview(undefined); }} onPreviewMotion={preview} />
      <div className="layout-motion-actions"><button type="button" disabled={!object.motion?.[phase]} onClick={() => { if (onPreview) preview({ phase, serial: Date.now() }); else onReplay(); }}>重播对象当前阶段</button><button type="button" onClick={() => preview(undefined)}>恢复正常阅读</button></div>
      <small>单阶段每轮最多5000ms。单项预设、整套阶段、阅读样式和对话组合均可保存复用；应用外观后随工程保存。</small>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
