import type { CanonicalProject, JsonObject } from "./types";

export interface CharacterPortrait extends JsonObject { readonly assetId: string; readonly name: string; }
export interface CharacterPortraitGroup extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly characterId?: string;
  readonly portraits: readonly CharacterPortrait[];
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const name = (value: unknown): value is string => typeof value === "string" && value === value.trim() && value.length > 0 && value.length <= 48;
const assetId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(value);
export function isCharacterPortraitGroups(value: unknown): value is readonly CharacterPortraitGroup[] {
  return Array.isArray(value) && value.length <= 32 && value.every(group =>
    record(group) && Object.keys(group).every(key => ["id", "name", "characterId", "portraits"].includes(key)) &&
    typeof group.id === "string" && /^portrait_group_[A-Za-z0-9_-]{1,100}$/u.test(group.id) && name(group.name) &&
    (group.characterId === undefined || assetId(group.characterId)) && Array.isArray(group.portraits) && group.portraits.length <= 96 &&
    group.portraits.every(item => record(item) && Object.keys(item).length === 2 && assetId(item.assetId) && name(item.name)) &&
    new Set(group.portraits.map(item => item.assetId)).size === group.portraits.length) &&
    new Set(value.map(group => group.id)).size === value.length &&
    new Set(value.map(group => group.name.toLocaleLowerCase())).size === value.length;
}
export function readCharacterPortraitGroups(project: CanonicalProject): readonly CharacterPortraitGroup[] {
  const value = project.characters.preservedFields?.portraitGroups;
  if (value === undefined) return [];
  if (!isCharacterPortraitGroups(value)) throw Error("人物表情分组配置无效，请保留工程并修复；仍可从全部立绘中选择图片。");
  return value;
}
/** Authoring metadata only; changing groups never rewrites assets or story cues. */
export function writeCharacterPortraitGroups(project: CanonicalProject, groups: readonly CharacterPortraitGroup[]): CanonicalProject {
  if (!isCharacterPortraitGroups(groups)) throw Error("分组名称需为1–48字且不能重名；最多32组，每组96张不同立绘。");
  return { ...project, characters: { ...project.characters, preservedFields: {
    ...project.characters.preservedFields, portraitGroups: structuredClone(groups)
  } } };
}
export function characterPortraitAsset(project: CanonicalProject, id: string) {
  return project.assets.assets.find(asset => asset.kind === "character" && String(asset.assetId ?? asset.id) === id);
}
