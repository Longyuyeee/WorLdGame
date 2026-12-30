import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { itemInspectionBoxFaces, type ItemInspectionBoxFace, type SharedItemInspectionBox, type SharedItemInspectionPoint } from "@world-studio/project-domain";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./item-inspection-object.css";

export interface ItemInspectionPose { readonly yaw: number; readonly pitch: number }

export function itemInspectionBackVisible({ yaw }: ItemInspectionPose) {
  return yaw > 90 && yaw < 270;
}

export const inspectionBoxFaceOrder = Object.keys(itemInspectionBoxFaces) as ItemInspectionBoxFace[];
export const inspectionBoxFacePose: Readonly<Record<ItemInspectionBoxFace, ItemInspectionPose>> = {
  front: { yaw: 0, pitch: 0 }, right: { yaw: 270, pitch: 0 }, back: { yaw: 180, pitch: 0 }, left: { yaw: 90, pitch: 0 },
  top: { yaw: 0, pitch: -90 }, bottom: { yaw: 0, pitch: 90 },
};

export function itemInspectionFacingBoxSide({ yaw, pitch }: ItemInspectionPose): ItemInspectionBoxFace {
  const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
  const front = Math.cos(p) * Math.cos(y), right = -Math.cos(p) * Math.sin(y), top = -Math.sin(p);
  const horizontal = Math.max(Math.abs(front), Math.abs(right));
  if (Math.abs(top) > horizontal) return top >= 0 ? "top" : "bottom";
  if (Math.abs(right) > Math.abs(front)) return right >= 0 ? "right" : "left";
  return front >= 0 ? "front" : "back";
}

type InspectionFaceArt = { readonly art: PlayerMediaAssetSourceV1 | undefined; readonly label: string };

function ObjectFace({ side, art, label, visible, onArtLayout, children }: {
  side: ItemInspectionBoxFace;
  art: PlayerMediaAssetSourceV1 | undefined;
  label: string;
  visible: boolean;
  onArtLayout?: (() => void) | undefined;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => { onArtLayout?.(); }, [ratio, failed, onArtLayout]);
  const ready = (image?: HTMLImageElement) => {
    const canvas = image ? undefined : frame.current?.querySelector("canvas");
    const width = image?.naturalWidth ?? canvas?.width ?? 0;
    const height = image?.naturalHeight ?? canvas?.height ?? 0;
    if (width > 0 && height > 0) setRatio(width / height);
  };
  return <div className="player-item-inspection__object-face" data-face={side} aria-hidden={!visible} inert={!visible}>
    {art && (failed ? <p>该面插画暂不可用。</p> : <div className="player-item-inspection__object-art" ref={frame} data-ready={ratio > 0}
      style={{ "--inspection-face-ratio": ratio || 1 } as CSSProperties}>
      <NativeAtlasImage src={art.url} atlas={art.atlas} canvasSampling={art.canvasSampling} alt={label} draggable={false}
        hideResourceError onLoad={event => ready(event.currentTarget)} onError={() => setFailed(true)}
        onResourceState={status => { if (status === "ready") ready(); }} onResourceFailure={() => setFailed(true)}/>
      {visible && ratio > 0 && children}
    </div>)}
  </div>;
}

export function SharedItemInspectionObject({ faces, box, name, pose, zoom, hotspots, surfacePoints, onRotate }: {
  faces: Partial<Record<ItemInspectionBoxFace, InspectionFaceArt | undefined>>;
  box?: SharedItemInspectionBox;
  name: string;
  pose: ItemInspectionPose;
  zoom: number;
  hotspots?: ReactNode;
  surfacePoints?: { readonly points: readonly SharedItemInspectionPoint[];
    readonly render: (point: SharedItemInspectionPoint, index: number, x: number, y: number) => ReactNode };
  onRotate: (pose: ItemInspectionPose) => void;
}) {
  const drag = useRef<{ pointer: number; x: number; y: number; width: number; height: number; pose: ItemInspectionPose }>(undefined);
  const stage = useRef<HTMLDivElement>(null);
  const [projected, setProjected] = useState<ReadonlyMap<string, { x: number; y: number }>>(() => new Map());
  const side = box ? itemInspectionFacingBoxSide(pose) : itemInspectionBackVisible(pose) ? "back" : "front";
  const sides = box ? inspectionBoxFaceOrder : ["front", "back"] as const;
  const pitchLimit = box ? 90 : 55;
  const points = surfacePoints?.points;
  // Measure projected anchors after applying the pose. Buttons stay on a flat layer for reliable hit testing and a full-size touch target.
  const measure = useCallback(() => {
    const element = stage.current;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    for (const anchor of element.querySelectorAll<HTMLElement>("[data-object-anchor]")) {
      const { left, top } = anchor.getBoundingClientRect();
      const x = (left - bounds.left) * 100 / bounds.width, y = (top - bounds.top) * 100 / bounds.height;
      if (x >= 0 && y >= 0 && x <= 100 && y <= 100) next.set(anchor.dataset.objectAnchor!, { x, y });
    }
    setProjected(current => current.size === next.size && [...next].every(([id, point]) => {
      const previous = current.get(id);
      return previous?.x === point.x && previous.y === point.y;
    }) ? current : next);
  }, []);
  useLayoutEffect(() => { if (box) measure(); }, [box, pose, zoom, points, measure]);
  useLayoutEffect(() => {
    if (!box || !stage.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [box, measure]);
  const rotate = (yaw: number, pitch: number) => onRotate({ yaw: (yaw % 360 + 360) % 360, pitch: Math.max(-pitchLimit, Math.min(pitchLimit, pitch)) });
  return <div ref={stage} className="player-item-inspection__object" tabIndex={0} role="group" aria-label={box ? "旋转六面立体物件" : "旋转双面物件"}
    aria-description="拖动或按方向键旋转，按 Home 摆正当前面。" data-object-side={side} data-object-kind={box ? "box" : "sheet"}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0 || drag.current || (event.target instanceof Element && event.target.closest("button"))) return;
      const surface = event.currentTarget;
      drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, width: Math.max(1, surface.clientWidth),
        height: Math.max(1, surface.clientHeight), pose };
      surface.setPointerCapture(event.pointerId);
    }} onPointerMove={event => {
      const start = drag.current;
      if (!start || start.pointer !== event.pointerId) return;
      rotate(start.pose.yaw + (event.clientX - start.x) * 360 / start.width,
        start.pose.pitch - (event.clientY - start.y) * (box ? 175 : 145) / start.height);
    }} onLostPointerCapture={event => {
      if (drag.current?.pointer === event.pointerId) drag.current = undefined;
    }} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      switch (event.key) {
        case "ArrowLeft": rotate(pose.yaw - 15, pose.pitch); break;
        case "ArrowRight": rotate(pose.yaw + 15, pose.pitch); break;
        case "ArrowUp": rotate(pose.yaw, pose.pitch + 15); break;
        case "ArrowDown": rotate(pose.yaw, pose.pitch - 15); break;
        case "Home": onRotate(inspectionBoxFacePose[side]); break;
        default: return;
      }
      event.preventDefault();
    }}>
    <div className="player-item-inspection__object-pose" style={{ "--inspection-yaw": `${pose.yaw}deg`,
      "--inspection-pitch": `${pose.pitch}deg`, "--inspection-object-zoom": zoom,
      ...(box ? { "--inspection-box-height-ratio": box.height / 100, "--inspection-box-depth-ratio": box.depth / 100,
        "--inspection-box-color": box.color } : {}) } as CSSProperties}>
      {sides.map(face => <ObjectFace key={`${face}:${faces[face]?.art?.assetId ?? "plain"}`} side={face} art={faces[face]?.art}
        label={`${name} · ${faces[face]?.label ?? itemInspectionBoxFaces[face]}`} visible={side === face} onArtLayout={box ? measure : undefined}>
        {box ? points?.map(point => <span key={point.id} className="player-item-inspection__object-anchor" data-object-anchor={point.id}
          aria-hidden="true" style={{ left: `${point.x}%`, top: `${point.y}%` }}/>) : hotspots}
      </ObjectFace>)}
    </div>
    {box && surfacePoints && <div className="player-item-inspection__object-hotspots">
      {surfacePoints.points.map((point, index) => {
        const location = projected.get(point.id);
        return location ? surfacePoints.render(point, index, location.x, location.y) : null;
      })}
    </div>}
  </div>;
}
