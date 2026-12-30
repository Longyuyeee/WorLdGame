import { useRef, type MouseEvent } from "react";
import {
  PORTRAIT_EYE_DEFAULTS, PORTRAIT_MOUTH_DEFAULTS,
  type JsonObject, type PortraitBlink, type PortraitLayer, type PortraitMouth, type PortraitMouthMark, type PortraitPerformance,
} from "@world-studio/project-domain";

const name = (row: JsonObject) => String(row.displayName ?? row.assetId ?? row.id);
const identity = (row: JsonObject) => String(row.assetId ?? row.id);
const emptyPerformance: PortraitPerformance = { fadeMs: 0 };

function DurationField({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  return <label>{label}<input type="number" aria-label={label} value={value} min={min} max={max} onChange={event => {
    const value = event.currentTarget.valueAsNumber;
    if (Number.isFinite(value)) onChange(Math.trunc(value));
  }}/></label>;
}

export function LayeredPerformancePanel({ performance, layers, sources, characters, lineSpeaker, marks, canPreviewMarks, onPerformance, onEditMarks, onClearMarks, onImport }: {
  performance?: PortraitPerformance | undefined;
  layers: readonly PortraitLayer[];
  sources: readonly JsonObject[];
  characters: readonly JsonObject[];
  lineSpeaker?: string | undefined;
  marks?: readonly PortraitMouthMark[] | undefined;
  canPreviewMarks: boolean;
  onPerformance: (value: PortraitPerformance) => void;
  onEditMarks: (event: MouseEvent<HTMLButtonElement>) => void;
  onClearMarks: () => void;
  onImport: (file: File, channel: "blink" | "mouth") => void;
}) {
  const value = performance ?? emptyPerformance;
  const eyes = layers.filter(row => row.role === "eyes" && row.visible && row.opacity > 0);
  const mouths = layers.filter(row => row.role === "mouth" && row.visible && row.opacity > 0);
  const imported = useRef<"blink" | "mouth">("blink");
  const input = useRef<HTMLInputElement>(null);
  const changeBlink = (blink?: PortraitBlink) => {
    const { blink: _before, ...rest } = value;
    onPerformance(blink ? { ...rest, blink } : rest);
  };
  const changeMouth = (mouth?: PortraitMouth) => {
    const { mouth: _before, ...rest } = value;
    onPerformance(mouth ? { ...rest, mouth } : rest);
  };
  const layerOptions = (rows: readonly PortraitLayer[]) => rows.map(row =>
    <option key={row.layerId} value={row.layerId}>{name(sources.find(asset => identity(asset) === row.assetId) ?? row)}</option>);
  const assetOptions = sources.map(row => <option key={identity(row)} value={identity(row)}>{name(row)}</option>);
  const chooseFile = (channel: "blink" | "mouth") => { imported.current = channel; input.current?.click(); };
  const manualAvailable = !!lineSpeaker && value.mouth?.speakerId === lineSpeaker && !!value.mouth.imageAssetId;

  return <div className="portrait-performance">
    <input ref={input} type="file" hidden accept=".png,.jpg,.jpeg,.webp" aria-label="动态表演图片文件" onChange={event => {
      const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
      if (file) onImport(file, imported.current);
    }}/>
    <details open><summary>眨眼 <small>{value.blink ? "已启用" : "关闭"}</small></summary>
      <label className="portrait-rig-check">
        <input type="checkbox" aria-label="启用自动眨眼" checked={!!value.blink} disabled={!eyes.length && !value.blink} onChange={event => changeBlink(event.target.checked ?
          { ...PORTRAIT_EYE_DEFAULTS, layerId: eyes[0]?.layerId ?? "", imageAssetId: "" } : undefined)}/>自动眨眼
      </label>
      {!eyes.length && <p>先在图层构图中添加并显示眼睛图层。</p>}
      {value.blink && (() => {
        const blink = value.blink;
        return <>
          <div className="portrait-rig-fields">
            <label>眼睛图层<select aria-label="眨眼的眼睛图层" value={blink.layerId} onChange={event => changeBlink({ ...blink, layerId: event.target.value })}>
              {!eyes.some(row => row.layerId === blink.layerId) && <option value={blink.layerId}>请选择可见的眼睛图层</option>}{layerOptions(eyes)}
            </select></label>
            <label>闭眼图片<select aria-label="闭眼图片" value={blink.imageAssetId} onChange={event => changeBlink({ ...blink, imageAssetId: event.target.value })}>
              <option value="">请选择图片</option>{assetOptions}
            </select></label>
          </div>
          <button type="button" onClick={() => chooseFile("blink")}>导入闭眼图</button>
          <div className="portrait-rig-numbers">
            <DurationField label="眨眼间隔 ms" min={600} max={12000} value={blink.intervalMs} onChange={intervalMs => changeBlink({ ...blink, intervalMs, variationMs: Math.min(blink.variationMs, Math.max(0, Math.floor(intervalMs / 4))) })}/>
            <DurationField label="随机偏移 ms" min={0} max={Math.floor(blink.intervalMs / 4)} value={blink.variationMs} onChange={variationMs => changeBlink({ ...blink, variationMs })}/>
            <DurationField label="闭眼时长 ms" min={50} max={300} value={blink.closedMs} onChange={closedMs => changeBlink({ ...blink, closedMs })}/>
          </div>
        </>;
      })()}
    </details>
    <details open><summary>口型 <small>{value.mouth ? value.mouth.source === "voice" ? "配音优先" : value.mouth.source === "reveal" ? "随台词显示" : "文字节奏" : "关闭"}</small></summary>
      <label className="portrait-rig-check">
        <input type="checkbox" aria-label="启用角色口型" checked={!!value.mouth} disabled={!mouths.length && !value.mouth} onChange={event => changeMouth(event.target.checked ?
          { ...PORTRAIT_MOUTH_DEFAULTS, layerId: mouths[0]?.layerId ?? "", imageAssetId: "", speakerId: lineSpeaker ?? "", source: "voice" } : undefined)}/>对白时切换张嘴图片
      </label>
      {!mouths.length && <p>先在图层构图中添加并显示闭嘴图层。</p>}
      {value.mouth && (() => {
        const mouth = value.mouth;
        return <>
          <div className="portrait-rig-fields">
            <label>嘴型图层<select aria-label="口型的嘴部图层" value={mouth.layerId} onChange={event => changeMouth({ ...mouth, layerId: event.target.value })}>
              {!mouths.some(row => row.layerId === mouth.layerId) && <option value={mouth.layerId}>请选择可见的嘴型图层</option>}{layerOptions(mouths)}
            </select></label>
            <label>张嘴图片<select aria-label="张嘴图片" value={mouth.imageAssetId} onChange={event => changeMouth({ ...mouth, imageAssetId: event.target.value })}>
              <option value="">请选择图片</option>{assetOptions}
            </select></label>
            <label>说话角色<select aria-label="口型对应角色" value={mouth.speakerId} onChange={event => changeMouth({ ...mouth, speakerId: event.target.value })}>
              <option value="">请选择对白角色</option>{characters.map(row => <option key={String(row.id)} value={String(row.id)}>{name(row)}</option>)}
            </select></label>
            <label>节奏来源<select aria-label="口型节奏来源" value={mouth.source} onChange={event => changeMouth({ ...mouth, source: event.target.value as PortraitMouth["source"] })}>
              <option value="voice">跟随配音，无配音时跟随文字</option><option value="text">跟随文字</option>
              <option value="reveal">随台词显示，整句出现即闭口</option>
            </select></label>
          </div>
          <button type="button" onClick={() => chooseFile("mouth")}>导入张嘴图</button>
          <div className="portrait-rig-fields">
            <DurationField label="文字节拍 ms" min={80} max={320} value={mouth.cadenceMs} onChange={cadenceMs => changeMouth({ ...mouth, cadenceMs })}/>
            {mouth.source === "voice" && <DurationField label="配音灵敏度" min={1} max={100} value={mouth.sensitivity} onChange={sensitivity => changeMouth({ ...mouth, sensitivity })}/>}
          </div>
        </>;
      })()}
    </details>
    <section className="portrait-mouth-entry" aria-label="本句口型">
      <div className="portrait-rig-row"><strong>本句口型</strong><small>{marks === undefined ? "沿用自动" : marks.length ? `手动 · ${marks.length} 段` : "保持闭嘴"}</small></div>
      <button type="button" aria-haspopup="dialog" disabled={!manualAvailable || !canPreviewMarks} onClick={onEditMarks}>编辑本句口型时间轴</button>
      {marks?.length && value.mouth?.source==="reveal" ? <p>台词显示期间按本句时间轴开口，整句出现后收口。</p> : null}
      {!manualAvailable && <p>为当前对白的说话角色启用口型并选择张嘴图后，即可编排这句的口型。</p>}
      {marks && !manualAvailable && <button type="button" onClick={onClearMarks}>清除本句口型覆盖</button>}
    </section>
    <details><summary>表情过渡 <small>{value.fadeMs ? `${value.fadeMs} ms 淡变` : "直接切换"}</small></summary>
      <DurationField label="表情淡变 ms" min={0} max={1600} value={value.fadeMs} onChange={fadeMs => onPerformance({ ...value, fadeMs })}/>
      <p>演出步骤已有自己的过渡时，优先使用该步骤的设置。</p>
    </details>
  </div>;
}
