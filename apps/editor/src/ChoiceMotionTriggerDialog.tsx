import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_WEB_CHOICE_MOTION_TIMING, WEB_CHOICE_MOTION_WHEN, WEB_READING_OBJECT_LABELS, defaultWebLayoutMotionCue, isWebReadingObject, type WebChoiceMotionTiming, type WebReadingObject, type WebReadingObjectTarget, type CanonicalProject } from "@world-studio/project-domain";
import { choiceMotionOwner, type ChoiceMotionTest } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import { readingObjectMotionPreviewProject } from "./reading-object-motion-preview";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/reading-motion-triggers.css";

const initialTest = (): ChoiceMotionTest => ({ hovered: null, focused: null, current: 0, serial: 1 });
export function ChoiceMotionTriggerDialog({ object, target, project, reader, onApply, onClose }: { object: WebReadingObject; target: WebReadingObjectTarget; project: CanonicalProject | null; reader: AssetLibraryReader | null; onApply: (object: WebReadingObject) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [base] = useState(() => structuredClone(object));
  const [draft, setDraft] = useState<WebReadingObject>(() => ({ ...structuredClone(object), choiceMotionTiming: object.choiceMotionTiming ?? { ...DEFAULT_WEB_CHOICE_MOTION_TIMING } }));
  const [test, setTest] = useState<ChoiceMotionTest>(initialTest);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const timing = draft.choiceMotionTiming, cue = draft.motion?.emphasis, stale = JSON.stringify(object) !== JSON.stringify(base), dirty = JSON.stringify(draft) !== JSON.stringify(base);
  const setTiming = (patch: Partial<Pick<WebChoiceMotionTiming, "when" | "replay" | "stop" | "retrigger">>) => setDraft(value => ({ ...value, choiceMotionTiming: { ...(value.choiceMotionTiming ?? DEFAULT_WEB_CHOICE_MOTION_TIMING), ...patch } }));
  const resetTest = () => setTest(value => ({ ...initialTest(), serial: value.serial + 1 }));
  const preset = (when: WebChoiceMotionTiming["when"]) => { setDraft(value => ({ ...value, choiceMotionTiming: { ...DEFAULT_WEB_CHOICE_MOTION_TIMING, when } })); resetTest(); };
  const options = useMemo(() => {
    const choice = project?.scenes.flatMap(scene => project.scripts[scene.id]?.statements ?? []).find(row => row.kind === "choice");
    return Array.isArray(choice?.options) ? choice.options.map((value, index) => value && typeof value === "object" && !Array.isArray(value) && typeof value.label === "string" ? value.label : `选项 ${index + 1}`) : ["现在就去约定的站台", "把心意写进下一封信"];
  }, [project]);
  const preview = useMemo(() => { if (!project || !isWebReadingObject(draft, target)) return null; try { return readingObjectMotionPreviewProject(project, target, draft, draft.motion ?? {}); } catch { return null; } }, [project, draft, target]);
  const owner = choiceMotionOwner(timing, test), active = target === "choiceNumber" ? options.flatMap((_, index) => choiceMotionOwner(timing, test, index) !== null ? [index + 1] : []) : [];
  const status = !timing ? "进入后自动强调" : owner === null ? "等待状态满足" : target === "choiceNumber" ? `当前条件满足 · 编号 ${active.join("、")}` : owner < 0 ? "当前条件满足 · 分支出现" : `当前条件满足 · 提问跟随第 ${owner + 1} 项`;
  const setLoop = (checked: boolean) => setDraft(value => { const { loop: _loop, ...finite } = value.motion!.emphasis!; return { ...value, motion: { ...value.motion, emphasis: checked ? { ...finite, loop: true } : finite } }; });
  return <dialog ref={dialog} className="reading-motion-trigger-dialog choice-motion-trigger-dialog" aria-label="分支状态联动与试看" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><small>CHOICE PERFORMANCE</small><h2>{WEB_READING_OBJECT_LABELS[target]} · 跟随选项状态</h2><p>先选响应时机，再在右侧切换选项状态，采用后写入外观草稿。</p></div><button type="button" onClick={onClose}>取消分支联动调整</button></header>
    <div className="reading-motion-trigger-body">
      <section className="reading-motion-trigger-inspector" aria-label="分支联动设置">
        <div className="reading-object-looks" role="group" aria-label="分支联动起点"><button type="button" onClick={() => preset("engaged")}>✧ 悬停与焦点提示</button><button type="button" onClick={() => preset("focus")}>⌨ 只跟随键盘焦点</button><button type="button" onClick={() => preset("current")}>◆ 当前高亮项</button></div>
        <label className="reading-text-check"><input type="checkbox" aria-label="启用分支状态联动" checked={!!timing} onChange={event => { if (event.target.checked) setTiming({}); else setDraft(value => { const { choiceMotionTiming: _timing, ...rest } = value; return rest; }); resetTest(); }} />按选项状态触发强调</label>
        <fieldset disabled={!timing}><legend>强调的响应规则</legend>
          <label>响应时机<select aria-label="分支强调响应时机" value={timing?.when ?? "engaged"} onChange={event => setTiming({ when: event.target.value as WebChoiceMotionTiming["when"] })}>{Object.entries(WEB_CHOICE_MOTION_WHEN).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>重播范围<select aria-label="分支强调重播范围" value={timing?.replay ?? "each"} onChange={event => setTiming({ replay: event.target.value as WebChoiceMotionTiming["replay"] })}><option value="each">每次重新满足或提问切换对应项时</option><option value="once">本次分支出现只触发一次</option></select></label>
          <label>不再满足时<select aria-label="分支强调不再满足时" value={timing?.stop ?? "unmatch"} onChange={event => setTiming({ stop: event.target.value as WebChoiceMotionTiming["stop"] })}><option value="unmatch">立即停止并释放保留效果</option><option value="keep">继续播放，循环保留到离开</option></select></label>
          <label>仍在播放又触发<select aria-label="分支强调再次触发" value={timing?.retrigger ?? "restart"} onChange={event => setTiming({ retrigger: event.target.value as WebChoiceMotionTiming["retrigger"] })}><option value="restart">从头重播</option><option value="ignore">忽略本次，保留当前效果</option></select></label>
        </fieldset>
        <section className="reading-motion-trigger-effect"><strong>使用当前对象的强调阶段</strong>{cue ? <><p>沿用全部效果、参数与等待；进入完成后才响应。其他阶段保持。</p><label className="reading-text-check"><input type="checkbox" aria-label="分支强调持续循环" checked={!!cue.loop} onChange={event => setLoop(event.target.checked)} />持续循环强调</label></> : <><p role="status">先添加强调起点，再到阶段编辑中调整属性、路径或组合。</p><button type="button" onClick={() => setDraft(value => ({ ...value, motion: { ...value.motion, emphasis: { ...defaultWebLayoutMotionCue("emphasis", "glow"), duration: 900, delay: 0, strength: 25, loop: true } } }))}>添加分支柔光起点</button></>}</section>
        <small>编号只响应所属选项，提问响应任一选项；提问在悬停与焦点同时存在时优先跟随悬停。同一编号同时悬停和聚焦不重复触发，触屏点按不模拟悬停。当前高亮不等于确认分支，初始高亮也可触发。</small>
        <button type="button" onClick={() => { setDraft(structuredClone(base)); resetTest(); }}>恢复打开时的分支设置</button>
        {stale && <p role="alert">外部对象已改变，请关闭后重新打开，以免覆盖更新。</p>}
      </section>
      <section className="reading-motion-trigger-preview" aria-label="分支状态静音试验">
        <div className="reading-motion-test-controls choice-motion-test-controls"><strong>{status}</strong><p>模拟只用于此窗口。保留按钮外观和悬停反馈，不执行分支跳转。</p>{([ ["hovered", "模拟悬停选项"], ["focused", "模拟焦点选项"], ["current", "模拟当前高亮项"] ] as const).map(([key, label]) => <label key={key}>{label}<select aria-label={label} value={test[key] ?? "none"} onChange={event => setTest(value => ({ ...value, [key]: event.target.value === "none" ? null : Number(event.target.value) }))}><option value="none">无</option>{options.map((text, index) => <option key={index} value={index}>第 {index + 1} 项 · {text.slice(0, 24)}</option>)}</select></label>)}<div><button type="button" onClick={() => setTest(value => ({ ...value, hovered: null, focused: null, current: null }))}>清空模拟状态</button><button type="button" onClick={resetTest}>重开本次分支试验</button></div></div>
        <PlayerSkinPreview project={preview} reader={reader} surface="choice" setSurface={() => {}} fixedSurface fitHeight allowStop previewLabel="分支联动 · 独立静音试验" readingObject={{ target, state: "normal", choiceMotionTest: test }} />
      </section>
    </div>
    <footer><p>{dirty ? "有未采用的联动／效果调整。" : "与打开时相同。"}规则可随对象／组合样式保存，也可单独借用。</p><button type="button" disabled={stale || !dirty || !preview || !!timing && !cue} onClick={() => { onApply(draft); onClose(); }}>采用分支联动设置</button></footer>
  </dialog>;
}
