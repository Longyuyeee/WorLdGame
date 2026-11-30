import {ReadingFeedbackScopeFields,normalizeReadingFeedbackTiming} from "./ReadingFeedbackScopeFields";
import {ReadingContextTestFields} from "./ReadingContextTestFields";
import {readingEnsembleFeedbackMatched} from "./reading-ensemble";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_WEB_READING_MOTION_TIMING, WEB_READING_MOTION_WHEN, WEB_READING_MOTION_REPLAY, WEB_READING_OBJECT_LABELS, defaultWebLayoutMotionCue, isWebReadingObject, type WebReadingObject, type WebReadingObjectTarget, type WebReadingMotionTiming, type CanonicalProject } from "@world-studio/project-domain";
import type { ReadingMotionTest } from "@world-studio/player-shell/layout";
import type { AssetLibraryReader } from "./asset-library-card";
import { readingObjectMotionPreviewProject } from "./reading-object-motion-preview";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/reading-motion-triggers.css";

const initialTest = (): ReadingMotionTest => ({ line: 1, ready: false, unread: false, auto: false, serial: 1 });
export function ReadingMotionTriggerDialog({ object, target, project, reader, onApply, onClose }: { object: WebReadingObject; target: WebReadingObjectTarget; project: CanonicalProject | null; reader: AssetLibraryReader | null; onApply: (next: WebReadingObject) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [base] = useState(() => structuredClone(object));
  const [draft, setDraft] = useState<WebReadingObject>(() => ({ ...structuredClone(object), motionTiming: object.motionTiming ?? { ...DEFAULT_WEB_READING_MOTION_TIMING, when: "text-ready", replay: "line" } }));
  const [test, setTest] = useState<ReadingMotionTest>(initialTest);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const timing = draft.motionTiming, cue = draft.motion?.emphasis, stale = JSON.stringify(object) !== JSON.stringify(base), dirty = JSON.stringify(draft) !== JSON.stringify(base);
  const setTiming = (patch: Partial<Pick<WebReadingMotionTiming, "when" | "replay" | "stop" | "retrigger">>) => setDraft(value => ({ ...value, motionTiming: normalizeReadingFeedbackTiming({ ...(value.motionTiming ?? DEFAULT_WEB_READING_MOTION_TIMING), ...patch }) }));
  const resetTest = () => setTest(value => ({ ...initialTest(), serial: value.serial + 1 }));
  const preset = (when: WebReadingMotionTiming["when"], replay: WebReadingMotionTiming["replay"]) => {
    setDraft(value => ({ ...value, motionTiming: { when, replay, stop: "unmatch", retrigger: "restart" } })); resetTest();
  };
  const preview = useMemo(() => {
    if (!project || !isWebReadingObject(draft, target)) return null;
    try { return readingObjectMotionPreviewProject(project, target, draft, draft.motion ?? {}); } catch { return null; }
  }, [project, draft, target]);
  const matched = readingEnsembleFeedbackMatched(timing,test);
  return <dialog ref={dialog} className="reading-motion-trigger-dialog" aria-label="阅读动效触发与试看" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><small>READING PERFORMANCE</small><h2>{WEB_READING_OBJECT_LABELS[target]} · 什么时候动起来</h2><p>调整触发规则，在右侧模拟阅读；最后一次采用，外观草稿才会改变。</p></div><button type="button" onClick={onClose}>取消触发调整</button></header>
    <div className="reading-motion-trigger-body">
      <section className="reading-motion-trigger-inspector" aria-label="阅读触发设置">
        <div className="reading-object-looks" role="group" aria-label="阅读触发起点"><button type="button" onClick={() => preset("text-ready", "line")}>✧ 每句全文后强调</button><button type="button" onClick={() => preset("page-read", "line")}>▸ 读完后提示</button><button type="button" onClick={() => preset("auto", "each")}>↻ 自动阅读提示</button></div>
        <label className="reading-text-check"><input type="checkbox" aria-label="自定义阅读触发时机" checked={!!timing} onChange={event => { if (event.target.checked) setTiming({}); else setDraft(value => { const { motionTiming: _timing, ...rest } = value; return rest; }); resetTest(); }} />自定义阅读触发时机</label>
        <fieldset disabled={!timing}><legend>强调的阅读触发</legend>
          <label>开始时机<select aria-label="阅读强调开始时机" value={timing?.when ?? "appear"} onChange={event => setTiming({ when: event.target.value as WebReadingMotionTiming["when"] })}>{Object.entries(WEB_READING_MOTION_WHEN).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          {timing && <ReadingFeedbackScopeFields value={timing} onChange={motionTiming=>setDraft(value=>({...value,motionTiming}))}/>}<label>重播范围<select aria-label="阅读强调重播范围" value={timing?.replay ?? "once"} onChange={event => setTiming({ replay: event.target.value as WebReadingMotionTiming["replay"] })}>{Object.entries(WEB_READING_MOTION_REPLAY).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label>不再满足时<select aria-label="阅读强调不再满足时" disabled={!!timing?.until && timing.until!=="condition"} value={timing?.stop ?? "unmatch"} onChange={event => setTiming({ stop: event.target.value as WebReadingMotionTiming["stop"] })}><option value="unmatch">立即停止并释放保留效果</option><option value="keep">继续播放，循环保留到离开</option></select></label>
          <label>还在播放又触发<select aria-label="阅读强调再次触发" value={timing?.retrigger ?? "restart"} onChange={event => setTiming({ retrigger: event.target.value as WebReadingMotionTiming["retrigger"] })}><option value="restart">从头重播</option><option value="ignore">忽略本次，保留正在播放的效果</option></select></label>
        </fieldset>
        <section className="reading-motion-trigger-effect" aria-label="触发使用的强调效果"><strong>使用当前对象的强调阶段</strong>{cue ? <><p>沿用该阶段全部效果、参数与等待。进入完成后才响应阅读触发。</p><label className="reading-text-check"><input type="checkbox" aria-label="阅读强调持续循环" checked={!!cue.loop} onChange={event => setDraft(value => { const { loop: _loop, ...finite } = value.motion!.emphasis!; return { ...value, motion: { ...value.motion, emphasis: event.target.checked ? { ...finite, loop: true } : finite } }; })} />持续循环强调</label></> : <><p role="status">还没有强调效果。添加起点后，可在阶段编辑中细调曲线、组合和参数。</p><button type="button" onClick={() => setDraft(value => ({ ...value, motion: { ...value.motion, emphasis: { ...defaultWebLayoutMotionCue("emphasis", "glow"), duration: 900, delay: 0, strength: 25, loop: true } } }))}>添加柔光强调起点</button></>}</section>
        <small>“本段已读到底”同时要求全文显示完成和滚动读完。每句重播沿用当前窗体，只重播强调；不会逐句重放进入。隐藏页面时取消，返回后仅条件仍满足的循环继续。单阶段独立试播会绕过触发规则。</small>
        <button type="button" onClick={() => { setDraft(structuredClone(base)); resetTest(); }}>恢复打开时的触发与效果</button>
        {stale && <p role="alert">外部对象已改变，请关闭后重新打开，以免覆盖更新。</p>}
      </section>
      <section className="reading-motion-trigger-preview" aria-label="阅读触发静音试验">
        <div className="reading-motion-test-controls"><strong>第 {test.line} 句 · {matched ? "当前条件满足" : "等待条件满足"}</strong><p>信号模拟只用于此窗口，不改作品正文和玩家设置。</p><ReadingContextTestFields value={test} onChange={setTest}/><label className="reading-text-check"><input type="checkbox" aria-label="模拟全文显示完成" checked={test.ready} onChange={event => setTest(value => ({ ...value, ready: event.target.checked }))} />全文显示完成</label><label className="reading-text-check"><input type="checkbox" aria-label="模拟还有未读内容" checked={test.unread} onChange={event => setTest(value => ({ ...value, unread: event.target.checked }))} />本段还有未读内容</label><label className="reading-text-check"><input type="checkbox" aria-label="模拟自动阅读开启" checked={test.auto} onChange={event => setTest(value => ({ ...value, auto: event.target.checked }))} />自动阅读开启</label><div><button type="button" onClick={() => setTest(value => ({ ...value, line: value.line + 1,context:"continuation", ready: false, unread: false }))}>模拟下一句</button><button type="button" onClick={resetTest}>重开本次触发试验</button></div></div>
        <PlayerSkinPreview project={preview} reader={reader} surface="reading" setSurface={() => {}} fixedSurface fitHeight allowStop previewLabel="阅读触发 · 独立静音试验" readingObject={{ target, state: "normal", motionTest: test }} />
      </section>
    </div>
    <footer><p>{dirty ? "有未采用的触发／效果调整。" : "与打开时相同。"}规则随对象样式和对话组合保存；阶段套装只携带视觉效果。</p><button type="button" disabled={stale || !dirty || !cue || !preview} onClick={() => { onApply(draft); onClose(); }}>采用触发设置</button></footer>
  </dialog>;
}
