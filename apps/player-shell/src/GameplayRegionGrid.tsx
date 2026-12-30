import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { gameplayControlLook, gameplayWindowLayout, gameplayWindowRegions, type GameplayBox, type GameplayButtonId, type GameplayDevice, type GameplayProfiles, type GameplayRegion, type GameplaySurface, type GameplayWindowLayout } from "@world-studio/project-domain";
import "./gameplay-region-grid.css";

const narrow = "(max-width: 620px)";
function mobile() {
  return typeof window.matchMedia === "function" && window.matchMedia(narrow).matches;
}
function subscribe(callback: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(narrow);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const desktop = () => false;

export function useGameplayLayout(surface: GameplaySurface, profiles: GameplayProfiles | undefined, previewDevice?: GameplayDevice, submitting = false) {
  const narrowScreen = useSyncExternalStore(subscribe, mobile, desktop);
  const device = previewDevice ?? (narrowScreen ? "mobile" : "desktop");
  return {
    device,
    regions: gameplayWindowRegions(surface, profiles, device, submitting),
    window: gameplayWindowLayout(profiles, device, submitting),
    look: (action: GameplayButtonId) => gameplayControlLook(profiles, device, action),
  };
}

export function GameplayRegionGrid({ regions, renderRegion }: {
  readonly regions: readonly GameplayRegion[];
  readonly renderRegion: (id: string) => ReactNode;
}) {
  return <div className="gameplay-region-grid">
    {regions.map(region => {
      const content = renderRegion(region.id);
      if (content === null || content === undefined || content === false) return null;
      return <div className="gameplay-region" key={region.id} data-gameplay-region={region.id}
        data-region-align={region.align} style={{ "--gameplay-region-span": region.columns } as CSSProperties}>{content}</div>;
    })}
  </div>;
}

export function gameplayWindowBoxStyle(box: GameplayBox): CSSProperties {
  return {
    "--gameplay-window-x": `${box.x}%`, "--gameplay-window-y": `${box.y}%`,
    "--gameplay-window-width": `${box.width}%`, "--gameplay-window-box-height": `${box.height}%`,
  } as CSSProperties;
}

export function GameplayRegionWindow({ regions, renderRegion, layout }: {
  readonly regions: readonly GameplayRegion[];
  readonly renderRegion: (id: string) => ReactNode;
  readonly layout: GameplayWindowLayout | undefined;
}) {
  if (!layout?.enabled) return <GameplayRegionGrid regions={regions} renderRegion={renderRegion}/>;
  const automatic: GameplayRegion[] = [];
  const positioned = regions.flatMap(region => {
    const content = renderRegion(region.id);
    if (content === null || content === undefined || content === false) return [];
    const box = layout.positions[region.id];
    if (!box) {
      automatic.push(region);
      return [];
    }
    return [{ region, box, content }];
  }).sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  return <div className="gameplay-window-stack">
    {!!positioned.length && <div className="gameplay-window-board" data-gameplay-window-board
      style={{ "--gameplay-window-height": `${layout.height}px` } as CSSProperties}>
      {positioned.map(({ region, box, content }) => <div className="gameplay-region gameplay-window-region"
        data-gameplay-region={region.id} data-window-overlay={layout.overlays?.includes(region.id) || undefined}
        key={region.id} style={gameplayWindowBoxStyle(box)}>{content}</div>)}
    </div>}
    {!!automatic.length && <GameplayRegionGrid regions={automatic} renderRegion={renderRegion}/>}
  </div>;
}
