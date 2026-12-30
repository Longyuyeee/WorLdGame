import type { JsonObject } from "./types";

export interface GameplayBox extends JsonObject {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

type BoxLimits = { readonly width: number; readonly height: number };
export function isGameplayBox(value: unknown, minimum: BoxLimits): value is GameplayBox {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { x, y, width, height } = value as Partial<GameplayBox>;
  return typeof x === "number" && typeof y === "number" && typeof width === "number" && typeof height === "number" &&
    Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(width) && Number.isInteger(height) &&
    x >= 0 && y >= 0 && width >= minimum.width && height >= minimum.height && x + width <= 100 && y + height <= 100;
}

export function canPlaceGameplayBox(positions: Readonly<Record<string, GameplayBox>>, id: string, box: GameplayBox,
  minimum: BoxLimits, canOverlap?: (id: string, otherId: string) => boolean) {
  return isGameplayBox(box, minimum) && Object.entries(positions).every(([otherId, other]) => otherId === id || canOverlap?.(id, otherId) ||
    box.x >= other.x + other.width || other.x >= box.x + box.width ||
    box.y >= other.y + other.height || other.y >= box.y + box.height);
}

export function availableGameplayBox(positions: Readonly<Record<string, GameplayBox>>, id: string,
  size: BoxLimits, minimum: BoxLimits) {
  for (let y = 0; y <= 100 - size.height; y += 1) {
    for (let x = 0; x <= 100 - size.width; x += 1) {
      const box = { x, y, ...size };
      if (canPlaceGameplayBox(positions, id, box, minimum)) return box;
    }
  }
}
