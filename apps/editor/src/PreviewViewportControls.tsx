import { useState } from "react";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/preview-viewport.css";

export interface PreviewViewportSize {
  readonly width: number;
  readonly height: number;
}

export const PREVIEW_VIEWPORT_PRESETS = [
  { id: "standard-phone", label: "手机竖屏", width: 390, height: 740 },
  { id: "small-phone", label: "小屏手机", width: 360, height: 640 },
  { id: "landscape-phone", label: "手机横屏", width: 844, height: 390 },
  { id: "portrait-tablet", label: "平板竖屏", width: 768, height: 1024 },
  { id: "landscape-tablet", label: "平板横屏", width: 1024, height: 768 },
  { id: "narrow-desktop", label: "窄桌面", width: 900, height: 600 },
  { id: "standard-desktop", label: "标准桌面", width: 960, height: 620 },
] as const;

export type PreviewViewportId = "follow" | "custom" | typeof PREVIEW_VIEWPORT_PRESETS[number]["id"];
type Device = "desktop" | "mobile";
const ruleLabels: Record<Device, string> = { desktop: "桌面规则", mobile: "手机与窄屏规则" };
const WIDTH = { min: 320, max: 2560 };
const HEIGHT = { min: 240, max: 1600 };
const validDimension = (value: number, range: { min: number; max: number }) => Number.isInteger(value) && value >= range.min && value <= range.max;

function ViewportDimensions({ size, onApply }: {
  size: PreviewViewportSize;
  onApply: (size: PreviewViewportSize) => void;
}) {
  const [width, setWidth] = useState(String(size.width));
  const [height, setHeight] = useState(String(size.height));
  const next = { width: Number(width), height: Number(height) };
  const widthValid = validDimension(next.width, WIDTH);
  const heightValid = validDimension(next.height, HEIGHT);
  const valid = widthValid && heightValid;
  const changed = next.width !== size.width || next.height !== size.height;
  return <div className="preview-viewport-dimensions">
    <label>宽度（px）
      <input type="number" aria-label="预览画幅宽度" aria-invalid={!widthValid || undefined} {...WIDTH} step={1} value={width} onChange={event => setWidth(event.target.value)} />
    </label>
    <label>高度（px）
      <input type="number" aria-label="预览画幅高度" aria-invalid={!heightValid || undefined} {...HEIGHT} step={1} value={height} onChange={event => setHeight(event.target.value)} />
    </label>
    <button type="button" disabled={!valid || !changed} onClick={() => onApply(next)}>应用预览宽高</button>
    {!valid && <small role="alert">请输入整数宽高。宽度 {WIDTH.min}–{WIDTH.max} px，高度 {HEIGHT.min}–{HEIGHT.max} px。</small>}
  </div>;
}

interface ViewportControlsProps {
  value: PreviewViewportId;
  size: PreviewViewportSize;
  device: Device;
  editingDevice: Device | undefined;
  onSelect: (value: PreviewViewportId) => void;
  onApply: (size: PreviewViewportSize) => void;
  onMatchEditingDevice: () => void;
  allowFollow?: boolean;
  dialogOptions?: {
    followSize: PreviewViewportSize;
    customSize: PreviewViewportSize | null;
    resolveDevice: (size: PreviewViewportSize) => Device;
    matchDevice: (device: Device) => void;
  };
}

function ViewportOptions({ allowFollow }: { allowFollow: boolean }) {
  return <>
    {allowFollow && <option value="follow">跟随设备选择</option>}
    {PREVIEW_VIEWPORT_PRESETS.map(preset => <option key={preset.id} value={preset.id}>{preset.label} · {preset.width} × {preset.height}</option>)}
    <option value="custom">自定义宽高</option>
  </>;
}

function PreviewViewportDialog({ value, size, editingDevice, onSelect, onApply, allowFollow = true, options, onClose }: ViewportControlsProps & {
  options: NonNullable<ViewportControlsProps["dialogOptions"]>;
  onClose: () => void;
}) {
  const [draftMode, setDraftMode] = useState(value);
  const [width, setWidth] = useState(String(options.customSize?.width ?? size.width));
  const [height, setHeight] = useState(String(options.customSize?.height ?? size.height));
  const custom = draftMode === "custom";
  const widthValid = validDimension(Number(width), WIDTH), heightValid = validDimension(Number(height), HEIGHT);
  const valid = !custom || widthValid && heightValid;
  const nextSize = custom ? { width: Number(width), height: Number(height) }
    : draftMode === "follow" ? options.followSize : PREVIEW_VIEWPORT_PRESETS.find(preset => preset.id === draftMode) ?? size;
  const nextDevice = valid ? options.resolveDevice(nextSize) : undefined;
  const changed = draftMode !== value || (custom && (nextSize.width !== size.width || nextSize.height !== size.height));
  const mismatch = nextDevice !== undefined && editingDevice !== undefined && nextDevice !== editingDevice;
  const apply = (match: boolean) => {
    if (!valid || (!match && !changed)) return;
    onSelect(draftMode);
    if (custom) onApply(nextSize);
    if (match && nextDevice) options.matchDevice(nextDevice);
    onClose();
  };
  return <WorkspaceDialog title="画幅与规则" location={`当前预览 · ${size.width} × ${size.height} px`} className="appearance-viewport-dialog" initialFocusLabel="预览画幅" onClose={onClose}>
    <form className="appearance-viewport-form" onSubmit={event => { event.preventDefault(); apply(false); }}>
      <div className="appearance-viewport-fields">
        <label>预览画幅
          <select aria-label="预览画幅" value={draftMode} onChange={event => setDraftMode(event.target.value as PreviewViewportId)}>
            <ViewportOptions allowFollow={allowFollow} />
          </select>
        </label>
        {custom && <div className="preview-viewport-dimensions">
          <label>宽度（px）<input type="number" aria-label="预览画幅宽度" aria-invalid={!widthValid || undefined} {...WIDTH} step={1} value={width} onChange={event => setWidth(event.target.value)} /></label>
          <label>高度（px）<input type="number" aria-label="预览画幅高度" aria-invalid={!heightValid || undefined} {...HEIGHT} step={1} value={height} onChange={event => setHeight(event.target.value)} /></label>
        </div>}
        {valid && nextDevice ? <p className="appearance-viewport-summary" aria-live="polite">
          {nextSize.width} × {nextSize.height} px · {ruleLabels[nextDevice]}
          {mismatch && <small>当前正在编辑{ruleLabels[editingDevice]}。切换编辑规则后，可直接在此画幅的画面上操作。</small>}
        </p> : <p role="alert">请输入整数宽高。宽度 {WIDTH.min}–{WIDTH.max} px，高度 {HEIGHT.min}–{HEIGHT.max} px。</p>}
      </div>
      <footer>
        <button type="button" onClick={onClose}>取消</button>
        {mismatch && <button type="button" onClick={() => apply(true)}>应用并匹配编辑规则</button>}
        <button type="submit" className="studio-primary" disabled={!valid || !changed}>应用画幅</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export function PreviewViewportControls(props: ViewportControlsProps) {
  const { value, size, device, editingDevice, onSelect, onApply, onMatchEditingDevice, allowFollow = true, dialogOptions } = props;
  const [open, setOpen] = useState(false);
  const mismatch = editingDevice !== undefined && editingDevice !== device;
  if (dialogOptions) return <>
    <button type="button" className="appearance-viewport-trigger" aria-label="画幅与规则" aria-haspopup="dialog"
      title={`${size.width} × ${size.height} px · ${ruleLabels[device]}`} onClick={() => setOpen(true)}>
      <strong>画幅与规则</strong><small>{size.width} × {size.height}</small>
    </button>
    {open && <PreviewViewportDialog {...props} options={dialogOptions} onClose={() => setOpen(false)} />}
  </>;
  return <details className="preview-viewport">
    <summary>
      <strong>画幅与规则</strong>
      <span>{size.width} × {size.height} px · {ruleLabels[device]}</span>
      {mismatch && <span className="preview-viewport-mismatch">正在编辑{ruleLabels[editingDevice]}</span>}
    </summary>
    <div className="preview-viewport-body">
      <label>预览画幅
        <select aria-label="预览画幅" value={value} onChange={event => onSelect(event.target.value as PreviewViewportId)}>
          <ViewportOptions allowFollow={allowFollow} />
        </select>
      </label>
      {value === "custom" && <ViewportDimensions size={size} onApply={onApply} />}
      <small>画幅按实际像素交给播放器，缩放仅用于放进预览区。此设置用于当前试看。</small>
      {editingDevice && <small>{mismatch ? "按当前画幅编辑后，可在画布中操作。" : "画幅与编辑规则一致。"}</small>}
      {mismatch && <button type="button" onClick={onMatchEditingDevice}>按当前画幅编辑</button>}
    </div>
  </details>;
}
