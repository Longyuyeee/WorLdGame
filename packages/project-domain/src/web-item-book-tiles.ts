import type { JsonObject } from "./types";
import type { GameplayDevice } from "./web-gameplay-layout";
import type { SharedItem, SharedItemCategory } from "./shared-items";
import { canPlaceGameplayBox, isGameplayBox, type GameplayBox } from "./gameplay-box";

export const itemTileContent = { both: "图片和名称", image: "仅图片", name: "仅名称" } as const;
export interface ItemTileOverride extends JsonObject {
  readonly columns?: number;
  readonly selectedEdge?: string;
}

export type ItemTilePosition = GameplayBox;
export interface ItemTileBoardLayout extends JsonObject {
  readonly enabled: boolean;
  readonly height: number;
  readonly positions: Readonly<Record<string, ItemTilePosition>>;
}
export const ITEM_TILE_BOARD_MIN_SPAN = 20;
const tileMinimum = { width: ITEM_TILE_BOARD_MIN_SPAN, height: ITEM_TILE_BOARD_MIN_SPAN };
export const defaultItemTileBoard = (): ItemTileBoardLayout => ({ enabled: true, height: 280, positions: {} });

export interface ItemTileProfile extends JsonObject {
  readonly columns: number;
  readonly gap: number;
  readonly height: number;
  readonly radius: number;
  readonly content: keyof typeof itemTileContent;
  readonly grouped: boolean;
  readonly selectedFill: string;
  readonly selectedInk: string;
  readonly selectedEdge: string;
  readonly order?: readonly string[];
  readonly entries?: Readonly<Record<string, ItemTileOverride>>;
  readonly board?: ItemTileBoardLayout;
}

export function defaultItemTileProfile(device: GameplayDevice): ItemTileProfile {
  return {
    columns: device === "desktop" ? 3 : 2, gap: 8, height: 72, radius: 8, content: "both", grouped: false,
    selectedFill: "#5c4728", selectedInk: "#fff2d3", selectedEdge: "#e7c17c",
  };
}

export function orderedItemTiles<T extends { readonly id: string }>(items: readonly T[], profile: ItemTileProfile | undefined): readonly T[] {
  if (!profile?.order?.length) return items;
  const order = new Map(profile.order.map((id, i) => [id, i]));
  const tail = order.size;
  return [...items].sort((a, b) => (order.get(a.id) ?? tail) - (order.get(b.id) ?? tail));
}

export function partitionItemTileBoard<T extends { readonly id: string }>(items: readonly T[], board: ItemTileBoardLayout | undefined) {
  const placed: { item: T; position: ItemTilePosition }[] = [];
  const automatic: T[] = [];
  for (const item of items) {
    const position = board?.enabled && Object.hasOwn(board.positions, item.id) ? board.positions[item.id] : undefined;
    if (position) placed.push({ item, position });
    else automatic.push(item);
  }
  placed.sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
  return { placed, automatic };
}

type ItemBookSection = { item: SharedItem } | { series: SharedItemCategory; members: SharedItem[] };

export function itemBookSections(items: readonly SharedItem[], categories: readonly SharedItemCategory[]): ItemBookSection[] {
  const catalog = new Map(categories.map(category => [category.id, category]));
  const groups = new Map<string, SharedItem[]>();
  const sections: ItemBookSection[] = [];
  for (const item of items) {
    const series = item.seriesId ? catalog.get(item.seriesId) : undefined;
    if (!series) {
      sections.push({ item });
      continue;
    }
    const members = groups.get(series.id);
    if (members) members.push(item);
    else {
      const next = [item];
      groups.set(series.id, next);
      sections.push({ series, members: next });
    }
  }
  return sections;
}

const object = (v: unknown): v is JsonObject => !!v && typeof v === "object" && !Array.isArray(v);
const integer = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const hex = (v: unknown) => typeof v === "string" && /^#[a-f\d]{6}$/iu.test(v);
const itemId = (v: unknown) => typeof v === "string" && /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(v);

function isItemTilePosition(value: unknown): value is ItemTilePosition {
  return isGameplayBox(value, tileMinimum);
}

export function canPlaceItemTile(positions: ItemTileBoardLayout["positions"], id: string, candidate: ItemTilePosition) {
  return canPlaceGameplayBox(positions, id, candidate, tileMinimum);
}

export function availableItemTilePosition(positions: ItemTileBoardLayout["positions"], id: string) {
  for (const size of [30, ITEM_TILE_BOARD_MIN_SPAN]) {
    for (let y = 0; y <= 100 - size; y += 5) for (let x = 0; x <= 100 - size; x += 5) {
      const candidate = { x, y, width: size, height: size };
      if (canPlaceItemTile(positions, id, candidate)) return candidate;
    }
  }
}

function isItemTileBoard(value: unknown): value is ItemTileBoardLayout {
  if (!object(value) || typeof value.enabled !== "boolean" || !integer(value.height, 240, 640) || !object(value.positions)) return false;
  const entries = Object.entries(value.positions);
  if (entries.length > 25 || !entries.every(([id, position]) => itemId(id) && isItemTilePosition(position))) return false;
  const positions = value.positions as ItemTileBoardLayout["positions"];
  return Object.entries(positions).every(([id, position]) => canPlaceItemTile(positions, id, position));
}

export function isItemTileProfile(value: unknown): value is ItemTileProfile {
  if (!object(value) || !integer(value.columns, 1, 6) || !integer(value.gap, 4, 24) || !integer(value.height, 44, 132) ||
    !integer(value.radius, 0, 32) || typeof value.content !== "string" || !Object.hasOwn(itemTileContent, value.content) ||
    typeof value.grouped !== "boolean" || !hex(value.selectedFill) || !hex(value.selectedInk) || !hex(value.selectedEdge)) return false;
  if (value.order !== undefined && (!Array.isArray(value.order) || !value.order.every(itemId) ||
    new Set(value.order).size !== value.order.length)) return false;
  if (value.board !== undefined && !isItemTileBoard(value.board)) return false;
  return value.entries === undefined || (object(value.entries) && Object.entries(value.entries).every(([id, entry]) =>
    itemId(id) && object(entry) && Object.entries(entry).every(([key, field]) =>
      key === "columns" ? integer(field, 1, 6) : key === "selectedEdge" && hex(field))));
}
