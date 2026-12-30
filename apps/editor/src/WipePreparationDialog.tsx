import { useId, useRef, useState } from "react";
import { defaultSharedItemInspectionWipe, defaultSharedItemWipeMicrophone, defaultSharedItemWipePreparation, sharedItemWipeClearBatch,
  sharedItemWipeMicHold, sharedItemWipeMicThreshold, sharedItemWipeOperations, sharedItemWipeOrderProblem, sharedItemWipePreparationThreshold,
  sharedItemWipeStageLabel, sharedItemWipeStageList, sharedItemWipeTraceBeforeClear, sharedItemWipeTraceTargets,
  type JsonObject, type SharedItemInspectionWipe, type SharedItemWipeOperation, type SharedItemWipePhase } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";

export type WipePreparationDraft = Pick<SharedItemInspectionWipe, "instruction" | "preparation" | "clearBatch" | "clearMicrophone" |
  "initialImage" | "operationOrder" | "traceMiss">;
const defaultBatchInstruction = "按下按钮，分批清除覆盖层。";

function adjacentOrder(order: readonly SharedItemWipeOperation[], index: number, delta: -1 | 1) {
  const other = order[index + delta];
  if (!other) return undefined;
  const next = [...order];
  next[index + delta] = next[index]!;
  next[index] = other;
  return sharedItemWipeOrderProblem(next) ? undefined : next;
}

export function WipePreparationDialog({ settings, images, reader, location, onApply, onClose }: {
  settings: SharedItemInspectionWipe;
  images: readonly JsonObject[];
  reader: AssetLibraryReader | null;
  location: string;
  onApply: (draft: WipePreparationDraft) => void;
  onClose: () => void;
}) {
  const [order, setOrder] = useState(() => sharedItemWipeStageList(settings).filter(step => step !== "record"));
  const [active, setActive] = useState<SharedItemWipePhase>(() => order[0] ?? "record");
  const stepsHeading = useRef<HTMLHeadingElement>(null);
  const detailId = useId();
  const [preparation, setPreparation] = useState(() => settings.preparation ?? defaultSharedItemWipePreparation);
  const [initialImage, setInitialImage] = useState(settings.initialImage ?? "");
  const [returnOnMiss, setReturnOnMiss] = useState(settings.traceMiss === "return");
  const [usingBatch, setUsingBatch] = useState(settings.clearBatch !== undefined);
  const [batch, setBatch] = useState(settings.clearBatch ?? sharedItemWipeClearBatch.start);
  const [allowMic, setAllowMic] = useState(!!settings.clearMicrophone);
  const [microphone, setMicrophone] = useState(() => settings.clearMicrophone ?? defaultSharedItemWipeMicrophone);
  const [instruction, setInstruction] = useState(settings.instruction);
  const locateBefore = sharedItemWipeTraceBeforeClear({ operationOrder: order });
  const useInitial = active === "apply" || active === "trace" && locateBefore;
  const selectedImage = images.find(asset => initialImage && (asset.assetId ?? asset.id) === initialImage);
  const preview = useWipeArtwork(useInitial ? selectedImage?.source as JsonObject | undefined : undefined, reader);
  const clearSettings = usingBatch ? { clearBatch: batch } : {};
  const valid = (!order.includes("wipe") || !!instruction.trim()) && (!order.includes("apply") || !!preparation.instruction.trim()) &&
    (!order.includes("apply") && !locateBefore || !initialImage || !!selectedImage);
  const traceCount = settings.trace ? sharedItemWipeTraceTargets(settings.trace).length : 0;
  const stepText = {
    apply: `覆盖达到 ${preparation.threshold}%`,
    wipe: usingBatch ? allowMic ? "按按钮或用声音清除" : "按按钮分批清除" : "拖动擦拭",
    trace: `${settings.trace?.order === "sequence" ? "依次确认" : "确认"} ${traceCount} 处`,
    record: "确认后结算道具和剧情",
  };
  const available = sharedItemWipeOperations.filter(step => !order.includes(step) && (step !== "trace" || settings.trace));

  function addStep(step: SharedItemWipeOperation) {
    const wipeIndex = order.indexOf("wipe");
    const at = step === "apply" && wipeIndex >= 0 ? wipeIndex : order.length;
    setOrder([...order.slice(0, at), step, ...order.slice(at)]);
    setActive(step);
    stepsHeading.current?.focus();
  }

  function removeStep(step: SharedItemWipeOperation) {
    const next = order.filter(operation => operation !== step);
    if (sharedItemWipeOrderProblem(next)) return;
    setOrder(next);
    if (step === active) setActive(next[Math.min(order.indexOf(step), next.length - 1)] ?? "record");
    stepsHeading.current?.focus();
  }

  return <WorkspaceDialog title="表面操作流程" className="shared-item-inspection-editor item-inspection-wipe-preparation"
    location={location} onClose={onClose} footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!valid} onClick={() => onApply({
        instruction: instruction.trim() || settings.instruction, ...clearSettings, operationOrder: order,
        ...(usingBatch && allowMic ? { clearMicrophone: microphone } : {}),
        ...(order.includes("apply") || settings.preparation ? { preparation: { ...preparation,
          instruction: preparation.instruction.trim() || settings.preparation?.instruction || defaultSharedItemWipePreparation.instruction } } : {}),
        ...(initialImage && selectedImage ? { initialImage } : {}),
        ...(returnOnMiss ? { traceMiss: "return" } : {}),
      })}>采用流程</button>
    </footer>}>
    <div className="item-inspection-wipe-preparation__workbench">
      <section>
        <h3 ref={stepsHeading} tabIndex={-1}>操作步骤</h3>
        <ol className="item-inspection-wipe-preparation__steps" aria-label="操作顺序">
          {([...order, "record"] as const).map((step, index) => {
            const name = sharedItemWipeStageLabel(clearSettings, step);
            const up = step === "record" ? undefined : adjacentOrder(order, index, -1);
            const down = step === "record" ? undefined : adjacentOrder(order, index, 1);
            return <li key={step} data-active={active === step || undefined}>
              <button type="button" className="item-inspection-wipe-preparation__step" aria-pressed={active === step}
                aria-controls={detailId} aria-label={`编辑${name}`} onClick={() => setActive(step)}>
                <strong>{name}</strong><small>{stepText[step]}</small>
              </button>
              {step !== "record" && <div className="item-inspection-wipe-preparation__actions">
                <button type="button" aria-label={`上移${name}`} aria-disabled={!up} onClick={() => { if (up) setOrder(up); }}>↑</button>
                <button type="button" aria-label={`下移${name}`} aria-disabled={!down} onClick={() => { if (down) setOrder(down); }}>↓</button>
                <button type="button" aria-label={`移除${name}`} disabled={order.length === 1} onClick={() => removeStep(step)}>移除</button>
              </div>}
            </li>;
          })}
        </ol>
        {available.length > 0 && <div className="item-inspection-wipe-preparation__add">{available.map(step => <button type="button" key={step}
          onClick={() => addStep(step)}>添加{sharedItemWipeStageLabel(clearSettings, step)}</button>)}</div>}
        {!settings.trace && <small>在检查点设置痕迹后，可将定位加入流程。</small>}
        {order.includes("apply") && order.includes("wipe") && <small>施加介质和清除同时存在时，先施加再清除。</small>}
      </section>
      <section className="item-inspection-wipe-preparation__detail" id={detailId} aria-label={`${sharedItemWipeStageLabel(clearSettings, active)}设置`}>
        <h3>{sharedItemWipeStageLabel(clearSettings, active)}</h3>
        {active === "apply" && <ReadingEffectNumberField label="施加达标比例（%）" {...sharedItemWipePreparationThreshold} step={1}
          value={preparation.threshold} onChange={threshold => setPreparation(current => ({ ...current, threshold }))} />}
        {useInitial && <label>处理前底图<select aria-label="处理前底图" value={initialImage} onChange={event => setInitialImage(event.currentTarget.value)}>
          <option value="">{active === "trace" ? "定位沿用显露底图" : "使用内置底色"}</option>
          {initialImage && !selectedImage && <option value={initialImage}>原图片不可用</option>}
          {images.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
            {String(asset.displayName ?? asset.name ?? asset.assetId ?? asset.id)}
          </option>)}
        </select></label>}
        {active === "apply" && <label>施加操作说明<textarea aria-label="施加操作说明" maxLength={240} rows={3} value={preparation.instruction}
          onChange={event => setPreparation({ ...preparation, instruction: event.currentTarget.value })} /></label>}
        {preview && <img className="item-inspection-wipe-preparation__image" src={preview} alt="处理前底图预览" />}
        {active === "apply" && order.includes("wipe") && <small>施加和清除共用目标区域。已施加的部分才可清除。</small>}
        {active === "trace" && <>
          <label>点错位置时<select aria-label="点错位置时" value={returnOnMiss ? "return" : "retry"}
            onChange={event => setReturnOnMiss(event.currentTarget.value === "return")}>
            <option value="retry">提示并留在这一步</option><option value="return">返回选择道具</option>
          </select></label>
          {returnOnMiss && <p className="item-inspection-wipe-preparation__notice">返回选物时会清空本次进度。玩家可以再次使用道具。</p>}
          <small>在检查点的「编辑痕迹」里设置痕迹位置和说明。</small>
        </>}
        {active === "record" && <p>其他步骤完成后，玩家确认记录才会更新道具及剧情状态。</p>}
        {active === "wipe" && <>
          <div className="item-inspection-wipe-style__columns">
            <label>清除方式<select aria-label="清除方式" value={usingBatch ? "button" : "gesture"} onChange={event => {
              const useButton = event.currentTarget.value === "button";
              setUsingBatch(useButton);
              if (useButton && instruction === defaultSharedItemInspectionWipe.instruction) setInstruction(defaultBatchInstruction);
              if (!useButton && instruction === defaultBatchInstruction) setInstruction(defaultSharedItemInspectionWipe.instruction);
            }}><option value="gesture">拖动擦拭</option><option value="button">按按钮清除</option></select></label>
            {usingBatch && <ReadingEffectNumberField label="每次清除格数" min={sharedItemWipeClearBatch.min} max={sharedItemWipeClearBatch.max}
              step={1} value={batch} onChange={setBatch} />}
          </div>
          {usingBatch && <label className="item-inspection-wipe-preparation__toggle"><input type="checkbox" checked={allowMic}
            onChange={event => setAllowMic(event.currentTarget.checked)} />允许麦克风触发</label>}
          {usingBatch && allowMic && <>
            <div className="item-inspection-wipe-style__columns">
              <ReadingEffectNumberField label="触发音量（%）" {...sharedItemWipeMicThreshold} step={1}
                value={microphone.threshold} onChange={threshold => setMicrophone(current => ({ ...current, threshold }))} />
              <ReadingEffectNumberField label="持续时间（毫秒）" {...sharedItemWipeMicHold} step={10}
                value={microphone.holdMs} onChange={holdMs => setMicrophone(current => ({ ...current, holdMs }))} />
            </div>
            <small>达到音量和持续时间会清除一批。停顿后可再次触发，玩家也可以使用清除按钮。</small>
          </>}
          <label>清除操作说明<textarea aria-label="清除操作说明" maxLength={240} rows={2} value={instruction}
            onChange={event => setInstruction(event.currentTarget.value)} /></label>
        </>}
      </section>
    </div>
  </WorkspaceDialog>;
}
