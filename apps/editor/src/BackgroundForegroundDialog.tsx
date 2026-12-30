import { useRef, useState } from "react";
import { readBackgroundForeground, validForegroundRegion, writeBackgroundForeground, type CanonicalProject, type ForegroundPoint, type ForegroundRegion, type JsonObject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { backgroundAsset } from "./background-authoring";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";
import "./styles/background-foreground.css";

const percent = (n: number) => Math.max(0, Math.min(100, Math.round(n * 10) / 10));

export function BackgroundForegroundDialog({ project, assetId, reader, onApply, onClose }: {
  project: CanonicalProject; assetId: string; reader: AssetLibraryReader | null; onApply: (project: CanonicalProject) => void; onClose: () => void;
}) {
  const asset = backgroundAsset(project, assetId);
  const url = useWipeArtwork(asset?.source as JsonObject | undefined, reader);
  const [regions, setRegions] = useState<readonly ForegroundRegion[]>(() => readBackgroundForeground(project, assetId));
  const [region, selectRegion] = useState(0);
  const [vertex, selectVertex] = useState(-1);
  const picture = useRef<HTMLDivElement>(null);
  const points = regions[region] ?? [];
  const active = points[vertex];
  const valid = regions.every(validForegroundRegion);

  function edit(points: ForegroundRegion) {
    setRegions(rows => rows.length ? rows.map((row, i) => i === region ? points : row) : [points]);
  }
  function pointAt(x: number, y: number) {
    const rect = picture.current!.getBoundingClientRect();
    return { x: percent((x - rect.left) * 100 / rect.width), y: percent((y - rect.top) * 100 / rect.height) };
  }
  function append(point: ForegroundPoint) { edit([...points, point]); selectVertex(points.length); }
  function move(index: number, point: ForegroundPoint) { edit(points.map((p, i) => i === index ? point : p)); }

  return <WorkspaceDialog title="前景遮挡" location={String(asset?.displayName ?? assetId)} onClose={onClose} className="background-foreground-dialog"
    footer={<footer><button type="button" onClick={onClose}>取消</button><button type="button" className="primary-button" disabled={!valid}
      onClick={() => { onApply(writeBackgroundForeground(project, assetId, regions)); onClose(); }}>应用到这张背景</button></footer>}>
    <nav aria-label="遮挡区域">
      {regions.map((_, index) => <button type="button" key={index} aria-pressed={region === index} onClick={() => { selectRegion(index); selectVertex(-1); }}>区域 {index + 1}</button>)}
      <button type="button" disabled={!valid} onClick={() => { setRegions([...regions, []]); selectRegion(regions.length); selectVertex(-1); }}>＋ 新区域</button>
    </nav>
    {url ? <div className="background-foreground-picture" ref={picture} aria-label="前景轮廓画布"
      onClick={event => { if (!(event.target instanceof Element && event.target.closest("button"))) append(pointAt(event.clientX, event.clientY)); }}>
      <img src={url} alt={String(asset?.displayName ?? assetId)} draggable={false}/>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {regions.map((row, index) => <polygon key={index} data-active={index === region} vectorEffect="non-scaling-stroke" points={row.map(p => `${p.x},${p.y}`).join(" ")}/>)}
      </svg>
      {points.map((p, i) => <button type="button" className="foreground-vertex" key={i} aria-label={`顶点 ${i + 1}`} aria-pressed={vertex === i}
        style={{ left: p.x + "%", top: p.y + "%" }} onFocus={() => selectVertex(i)}
        onPointerDown={e => { if (e.button === 0) { selectVertex(i); e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(i, pointAt(e.clientX, e.clientY)); }}
        onClick={e => { e.stopPropagation(); selectVertex(i); }}
        onKeyDown={e => {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
          e.preventDefault();
          const step = e.shiftKey ? 1 : .1;
          move(i, { x: percent(p.x + (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0)), y: percent(p.y + (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0)) });
        }}/>)}
    </div> : <p role="status">等待背景图片载入。</p>}
    <p>沿桌台或栏杆的边缘依次点图，圈内的背景会挡住人物。拖动顶点或用方向键微调。这张图的所有镜头共用这些区域。</p>
    <div className="foreground-tools">
      <button type="button" onClick={() => append({x:50, y:50})}>添加顶点</button>
      {active && (["x", "y"] as const).map(axis => <label key={axis}>{axis === "x" ? "横向 (%)" : "纵向 (%)"}<input aria-label={axis === "x" ? "顶点横向位置" : "顶点纵向位置"} type="number" min="0" max="100" step=".1"
        value={active[axis]} onChange={e => { if (Number.isFinite(e.currentTarget.valueAsNumber)) move(vertex, {...active, [axis]:percent(e.currentTarget.valueAsNumber)}); }}/></label>)}
      <button type="button" disabled={!active} onClick={() => { edit(points.filter((_, i) => i !== vertex)); selectVertex(Math.min(vertex, points.length - 2)); }}>删除顶点</button>
      <button type="button" disabled={!regions.length} onClick={() => { setRegions(regions.filter((_, i) => i !== region)); selectRegion(Math.max(0, region - 1)); selectVertex(-1); }}>删除区域</button>
    </div>
    {!valid && <small role="status">每个区域需要至少三个不共线的顶点。</small>}
  </WorkspaceDialog>;
}
