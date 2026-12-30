import { useState, type ComponentPropsWithRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { ItemTilePosition, ItemTileProfile } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { NativeAtlasImage } from "./NativeAtlasImage";
import "./item-book-tiles.css";

function tileStyle(profile: ItemTileProfile): CSSProperties {
  return {
    "--item-tile-columns": profile.columns,
    "--item-tile-gap": `${profile.gap}px`,
    "--item-tile-height": `${profile.height}px`,
    "--item-tile-radius": `${profile.radius}px`,
    "--item-tile-selected-background": profile.selectedFill,
    "--item-tile-selected-ink": profile.selectedInk,
    "--item-tile-selected-edge": profile.selectedEdge,
  } as CSSProperties;
}

export function ItemBookTileGrid({ profile, children }: { profile: ItemTileProfile; children: ReactNode }) {
  return <div className="item-book-tile-grid" style={tileStyle(profile)}>{children}</div>;
}

export function ItemBookTileBoard({ profile, height, children }: { profile: ItemTileProfile; height: number; children: ReactNode }) {
  return <div className="item-book-tile-board-scroll"><div className="item-book-tile-board" data-item-tile-board
    style={{ ...tileStyle(profile), height }}>{children}</div></div>;
}

export function ItemBookTile({ itemId, name, badge, image, profile, position, ...props }: ComponentPropsWithRef<"button"> & {
  readonly itemId: string;
  readonly name: string;
  readonly badge?: string | undefined;
  readonly image?: PlayerMediaAssetSourceV1 | undefined;
  readonly profile: ItemTileProfile;
  readonly position?: ItemTilePosition | undefined;
}) {
  const entry = Object.hasOwn(profile.entries ?? {}, itemId) ? profile.entries?.[itemId] : undefined;
  const [failedImage, setFailedImage] = useState<string>();
  const art = profile.content !== "name" && image && image.url !== failedImage ? image : undefined;
  const iconOnly = profile.content === "image" && !!art;
  const style = {
    "--item-tile-span": entry?.columns ?? 1, "--item-tile-entry-edge": entry?.selectedEdge,
    ...(position ? { left: `${position.x}%`, top: `${position.y}%`, width: `${position.width}%`, height: `${position.height}%` } : {}),
  } as CSSProperties;
  const fail = () => setFailedImage(art?.url);
  return <button type="button" {...props} className="item-book-tile" data-item-tile={itemId}
    aria-label={[name, badge].filter(Boolean).join(" ")} title={name} data-item-tile-placed={!!position || undefined}
    data-item-tile-icon-only={iconOnly || undefined} style={style}>
    {art && <div className="item-book-tile-art" aria-hidden="true">
      <NativeAtlasImage src={art.url} atlas={art.atlas} canvasSampling={art.canvasSampling} alt="" draggable={false}
        hideResourceError onError={fail} onResourceFailure={fail}/>
    </div>}
    {!iconOnly && <span className="item-book-tile-name">{name}</span>}
    {badge && <small className="item-book-tile-badge">{badge}</small>}
  </button>;
}

const moveKeys = {
  ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["y", -1], ArrowDown: ["y", 1],
} as const;

export function navigateItemBookTiles(event: KeyboardEvent<HTMLElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const current = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-item-tile]");
  const direction = moveKeys[event.key as keyof typeof moveKeys];
  if (!current || (!direction && event.key !== "Home" && event.key !== "End")) return;
  const visible = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-item-tile]:enabled")]
    .filter(node => !node.closest("[hidden]"));
  let candidate = event.key === "Home" ? visible[0] : event.key === "End" ? visible.at(-1) : undefined;
  if (direction) {
    const [axis, sign] = direction;
    const vertical = axis === "y";
    const source = current.getBoundingClientRect();
    let shortest = Infinity;
    for (const node of visible) {
      if (node === current) continue;
      const target = node.getBoundingClientRect();
      const along = vertical ? target.y + target.height / 2 - source.y - source.height / 2
        : target.x + target.width / 2 - source.x - source.width / 2;
      if (along * sign <= 2) continue;
      const across = vertical ? Math.max(source.left - target.right, target.left - source.right, 0)
        : Math.max(source.top - target.bottom, target.top - source.bottom, 0);
      const alignment = vertical ? Math.abs(source.x + source.width / 2 - target.x - target.width / 2)
        : Math.abs(source.y + source.height / 2 - target.y - target.height / 2);
      const distance = along * sign + 4 * across + .2 * alignment;
      if (distance < shortest) {
        shortest = distance;
        candidate = node;
      }
    }
  }
  event.preventDefault();
  event.stopPropagation();
  if (candidate && candidate !== current) {
    candidate.focus();
    candidate.click();
  }
}
