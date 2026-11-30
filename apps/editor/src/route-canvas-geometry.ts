import type { RouteSceneNodeV1 } from "@world-studio/route-graph";

export const ROUTE_CARD_WIDTH = 250;
export const ROUTE_CARD_HEIGHT = 112;
const DETOUR_GAP = 20;

export function routeConnectionPath(source: RouteSceneNodeV1, target: RouteSceneNodeV1, nodes: readonly RouteSceneNodeV1[]): string {
  const direction = target.layout.x < source.layout.x ? -1 : 1;
  const startX = source.layout.x + (direction === 1 ? ROUTE_CARD_WIDTH : 0);
  const endX = target.layout.x + (direction === 1 ? 0 : ROUTE_CARD_WIDTH);
  const startY = source.layout.y + ROUTE_CARD_HEIGHT / 2;
  const endY = target.layout.y + ROUTE_CARD_HEIGHT / 2;

  if (startY === endY && (endX - startX) * direction > 0) {
    const left = Math.min(startX, endX);
    const right = Math.max(startX, endX);
    const blockers = nodes.filter(node => node !== source && node !== target &&
      node.layout.x < right && node.layout.x + ROUTE_CARD_WIDTH > left &&
      node.layout.y <= startY && node.layout.y + ROUTE_CARD_HEIGHT >= startY);
    if (blockers.length > 0) {
      const sourceCenter = source.layout.x + ROUTE_CARD_WIDTH / 2;
      const targetCenter = target.layout.x + ROUTE_CARD_WIDTH / 2;
      const detourY = Math.min(source.layout.y, ...blockers.map(node => node.layout.y)) - DETOUR_GAP;
      return `M${sourceCenter} ${source.layout.y} V${detourY} H${targetCenter} V${target.layout.y}`;
    }
  }

  const bend = direction * Math.max(12, Math.abs(endX - startX) / 2);
  return `M${startX} ${startY} C${startX + bend} ${startY},${endX - bend} ${endY},${endX} ${endY}`;
}
