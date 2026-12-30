import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { investigationPanoramaAspect, type GameplayButtonId, type GameplayButtonLook, type InvestigationPanorama } from '@world-studio/project-domain';
import { GameplayActionButton } from './GameplayActionButton';
import type { PlayerMediaAssetSourceV1 } from './player-presentation-adapter';

function limit(element: HTMLDivElement) {
  return Math.max(0, element.scrollWidth - element.clientWidth);
}

export function InvestigationPanoramaViewport({ settings, children, hint, detachLeft, detachRight, look, media, render }: {
  settings: InvestigationPanorama;
  children: ReactNode;
  hint?: ReactNode;
  detachLeft?: boolean;
  detachRight?: boolean;
  look?: ((id: GameplayButtonId) => GameplayButtonLook | undefined) | undefined;
  media: readonly PlayerMediaAssetSourceV1[];
  render?: (picture: ReactNode, controls: ReactNode, left: ReactNode, right: ReactNode) => ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(settings.startPercent);
  const positionRef = useRef(settings.startPercent);
  const drag = useRef<{ pointerId: number; x: number; left: number } | null>(null);
  const frameStyle = {
    '--investigation-pan-width': settings.widthPercent + '%',
    '--investigation-pan-aspect': investigationPanoramaAspect(settings),
  } as CSSProperties;

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const restore = () => { element.scrollLeft = limit(element) * positionRef.current / 100; };
    restore();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(restore);
    resize?.observe(element);
    return () => resize?.disconnect();
  }, []);

  function seek(value: number) {
    const element = viewport.current;
    if (!element) return;
    positionRef.current = value;
    setPosition(value);
    element.scrollLeft = limit(element) * value / 100;
  }

  function step(direction: -1 | 1) {
    const element = viewport.current;
    if (!element) return;
    const target = Math.min(limit(element), Math.max(0, element.scrollLeft + direction * element.clientWidth * .65));
    if (Math.abs(target - element.scrollLeft) < 1) return;
    const prefersReduced = element.closest('[data-settings-reduce-motion="true"]') !== null ||
      element.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ left: target, behavior: prefersReduced ? 'instant' : 'smooth' });
  }

  function stop() {
    drag.current = null;
    viewport.current?.removeAttribute('data-dragging');
  }

  const picture = <div className="player-investigation-pan-frame" style={frameStyle}>
      <div ref={viewport} className="player-investigation-pan-viewport" role="region" aria-label="可平移的调查画面"
        onScroll={event => {
          const element = event.currentTarget;
          const range = limit(element);
          if (!range) return;
          const value = Math.round(Math.max(0, Math.min(range, element.scrollLeft)) / range * 100);
          positionRef.current = value;
          setPosition(value);
        }}
        onPointerDown={event => {
          if (event.pointerType !== 'mouse' || event.button !== 0 ||
            (event.target instanceof Element && event.target.closest('button'))) return;
          drag.current = { pointerId: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft };
        }}
        onPointerMove={event => {
          const active = drag.current;
          if (!active || active.pointerId !== event.pointerId) return;
          const delta = event.clientX - active.x;
          const element = event.currentTarget;
          if (!element.hasPointerCapture(event.pointerId)) {
            if (Math.abs(delta) < 6) return;
            element.setPointerCapture(event.pointerId);
            element.dataset.dragging = 'true';
          }
          element.scrollLeft = active.left - delta;
        }}
        onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
        onPointerLeave={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) stop(); }}>
        {children}
      </div>
      {hint}
    </div>;
  const left = <GameplayActionButton action="panLeft" look={look?.("panLeft")} media={media} aria-disabled={position === 0 || undefined}
    onClick={() => step(-1)}>向左观察</GameplayActionButton>;
  const right = <GameplayActionButton action="panRight" look={look?.("panRight")} media={media} aria-disabled={position === 100 || undefined}
    onClick={() => step(1)}>向右观察</GameplayActionButton>;
  const controls = <div className="player-investigation-pan-controls" role="group" aria-label="调整横向视野"
      data-pan-left={!detachLeft} data-pan-right={!detachRight}>
      {!detachLeft && left}
      <input type="range" aria-label="横向视野" min={0} max={100} value={position}
        onChange={event => seek(event.currentTarget.valueAsNumber)} />
      {!detachRight && right}
    </div>;
  return render ? render(picture, controls, left, right) : <div className="player-investigation-panorama">{picture}{controls}</div>;
}
