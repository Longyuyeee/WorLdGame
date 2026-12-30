import {
  applyWebPlayerAppearance,
  DEFAULT_WEB_PLAYER_APPEARANCE,
  defaultWebPlayerLayout,
  defaultWebPlayerSkin,
  exportProjectBinaryZip,
  importProjectBinaryZip,
  hasItemFeedback,
  isItemArchiveNote,
  isItemSourceFeedback,
  isItemSourceRules,
  itemFeedbackCueAssets,
  itemSourceFeedbackStatuses,
  itemSourceRuleProblem,
  newWebAssetSourceRecord,
  readWebAssetSources,
  readWebPlayerAppearance,
  sharedItemCaseOrigin,
  sharedItemWipeArtSlots,
  sharedItemWipeButtonLabels,
  sharedItemWipeButtonTextureStates,
  sharedItemWipeLookEntries,
  sharedItemWipePhases,
  webPlayerCoverAssets,
  webPlayerFontAssets,
  type CanonicalProject,
  type ItemCommand,
  type ItemSource,
  type ItemSourceFeedback,
  type ItemSourceRules,
  type SharedInventory,
  type SharedItem,
  type SharedItemInspectionPoint,
  type SharedItemInspectionWipe,
  type SharedItemWipeButton,
  type SharedItemWipeArtSlot,
} from "@world-studio/project-domain";
import type { AssetImportInput, BlobDigest } from "@world-studio/project-persistence";
import { browserBlobDigest } from "./browser-blob-digest";
import { inspectAssetBytes, mediaInspectionToJson } from "./media-inspection-client";
import type { AssetLibraryReader } from "./asset-library-card";
import { rehearsalAnchors } from "./item-command-authoring";
import {
  exportItemCommandPackage,
  newReference,
  prepareItemCommandImport,
  readItemCommandPackage,
  remapRuleFeedbackStage,
  withImportedRuleVariables,
  type ItemCommandPackage,
} from "./item-command-package";
import {
  buttonLookForPackage,
  isRuleButtonLook,
  placePackagedButton,
  prepareRuleButtonPlacement,
  ruleButtonLookAssets,
  type RuleButtonLook,
  type RuleButtonPlacement,
} from "./item-command-button-look";

const manifest = "rule.json";
const descriptorLimit = 512 * 1024;
const imageLimit = 8 * 1024 * 1024;
const fontLimit = 32 * 1024 * 1024;
export const RULE_ARCHIVE_LIMIT = 64 * 1024 * 1024 + 1024 * 1024;
const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const label = (value: unknown, max = 500): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= max;
const mimeTypes = ["image/png", "image/jpeg", "image/webp"];
const fontMimeTypes = ["font/woff", "font/woff2", "font/ttf", "font/otf"];
const blobPath = (digest: BlobDigest, kind = "cg") =>
  (kind === "font" ? "fonts/" : "images/") + digest.slice(7);
export const inspectionViewArtKey = (item: string, view: string) => item + "/" + view;
const wipeArtLabels = { ...sharedItemWipeArtSlots, initialImage: "处理前底图" };
const wipeSlots = [...Object.keys(sharedItemWipeArtSlots) as SharedItemWipeArtSlot[], "initialImage"] as const;
const wipeArtKey = (item: string, view: string, point: string, slot: string) =>
  [item, view, point, slot].join("/");
const wipeButtonSlots = ["icon", ...Object.keys(sharedItemWipeButtonTextureStates) as (keyof typeof sharedItemWipeButtonTextureStates)[]] as const;
function wipeButtonArtwork(wipe: SharedItemInspectionWipe) {
  return sharedItemWipeLookEntries(wipe.buttonLooks).flatMap(({ phase, button, look }) => {
    const labels: Partial<Record<SharedItemWipeButton, string>> = sharedItemWipeButtonLabels[phase];
    return wipeButtonSlots.map(slot => ({ phase, button, slot, key: `button:${phase}:${button}:${slot}`,
      label: `${sharedItemWipePhases[phase]} · ${look.label ?? labels[button]} · ${slot === "icon" ? "图标" : sharedItemWipeButtonTextureStates[slot] + "纹理"}`,
      assetId: slot === "icon" ? look.iconAssetId : look.textures?.[slot],
    }));
  });
}
function wipeArtPoints(item: Pick<SharedItem, "inspection" | "inspectionViews">) {
  return [
    { id: "", points: item.inspection ?? [] },
    ...(item.inspectionViews ?? []),
  ].flatMap(view => view.points.flatMap(point => point.tool?.wipe ? [{ view: view.id, point, wipe: point.tool.wipe }] : []));
}
export function inspectionWipeArtLabels(item: Pick<SharedItem, "id" | "inspection" | "inspectionViews">, art: PortableItemCommand["art"]) {
  return wipeArtPoints(item).flatMap(({ view, point, wipe }) => [
    ...wipeSlots.map(key => ({ key, label: wipeArtLabels[key] })), ...wipeButtonArtwork(wipe),
  ].flatMap(({ key, label }) => Object.hasOwn(art, wipeArtKey(item.id, view, point.id, key)) ? [point.label + " · " + label] : []));
}

interface PackagedSource {
  item: string;
  name: string;
  amount: number;
  once: boolean;
  rules?: ItemSourceRules;
  feedback?: ItemSourceFeedback;
  archiveNote?: string;
}
interface PackagedButton {
  id: string;
  name: string;
  look?: RuleButtonLook;
}
interface ImageDescriptor {
  digest: BlobDigest;
  name: string;
  mimeType: string;
  credit: string;
  kind?: "font";
}
interface PackedImage extends ImageDescriptor {
  input: Pick<AssetImportInput, "bytes" | "mimeType" | "preservedFields">;
}
export interface PortableItemCommand {
  rule: ItemCommandPackage;
  sources: PackagedSource[];
  buttons: PackagedButton[];
  art: Record<string, BlobDigest>;
  buttonAssets?: Record<string, BlobDigest>;
  images: Map<BlobDigest, PackedImage>;
}
export const ruleWithoutDependencies = (rule: ItemCommandPackage): PortableItemCommand => ({
  rule,
  sources: [],
  buttons: [],
  art: {},
  images: new Map(),
});
export const ruleReadingButtons = (project: CanonicalProject) => {
  const page = readWebPlayerAppearance(project)?.skin?.layout?.reading;
  return page?.enabled ? page.components.filter((row) => row.kind === "button" && !row.hidden) : [];
};
export function ruleAcquisitionAnchors(project: CanonicalProject) {
  return [
    ...project.scenes
      .filter((scene) => project.scripts[scene.id]?.statements.length)
      .map((scene) => ({
        key: JSON.stringify([scene.id]),
        sceneId: scene.id,
        stepId: "",
        optionId: "",
        label: scene.title + " · 进入场景时",
      })),
    ...rehearsalAnchors(project),
  ];
}
export function alreadyGrantsAtRuleAnchor(
  project: CanonicalProject,
  item: SharedItem,
  sources: readonly ItemSource[],
  anchor: ReturnType<typeof ruleAcquisitionAnchors>[number],
) {
  const matches = (source: Pick<ItemSource, "scene" | "step" | "option">) =>
    source.scene === anchor.sceneId && source.step === anchor.stepId && source.option === anchor.optionId;
  const native = sharedItemCaseOrigin(project, item);
  return (
    sources.some((source) => source.item === item.id && matches(source)) ||
    (!!native && (matches(native) || (native.scene === anchor.sceneId && !native.option && !anchor.stepId)))
  );
}

export async function exportPortableItemCommand(
  project: CanonicalProject,
  config: SharedInventory,
  command: ItemCommand,
  reader: AssetLibraryReader | null,
  signal?: AbortSignal,
) {
  const commandRule = exportItemCommandPackage(project, config, command);
  const itemIds = new Set(commandRule.references.filter((ref) => ref.kind === "item").map((ref) => ref.id));
  const anchors = new Map(
    ruleAcquisitionAnchors(project).map((row) => [
      JSON.stringify([row.sceneId, row.stepId, row.optionId]),
      row.label,
    ]),
  );
  const sources: PackagedSource[] = config.sources
    .filter((row) => itemIds.has(row.item))
    .map((row) => ({
      item: row.item,
      name: (anchors.get(JSON.stringify([row.scene, row.step, row.option])) ?? row.scene).slice(0, 500),
      amount: row.amount,
      once: row.once,
      ...(row.rules ? { rules: row.rules } : {}),
      ...(row.feedback ? { feedback: row.feedback } : {}),
      ...(row.archiveNote?.trim() ? { archiveNote: row.archiveNote.trim() } : {}),
    }));
  const ruleVariables = sources.flatMap(({ rules }) => [
    ...(rules?.cycleVariableId ? [rules.cycleVariableId] : []),
    ...(rules?.conditions?.map((row) => row.variableId) ?? []),
  ]);
  const sourceFeedbacks = sources.flatMap((row) => row.feedback ? [row.feedback] : []);
  const rule = ruleVariables.length || sourceFeedbacks.length ? exportItemCommandPackage(project, config, command, ruleVariables, sourceFeedbacks) : commandRule;
  const referencedItems = config.items.filter((row) => itemIds.has(row.id));
  for (const item of referencedItems) {
    const origin = sharedItemCaseOrigin(project, item);
    if (origin)
      sources.push({ item: item.id, name: ("原案件 · " + origin.label).slice(0, 500), amount: 1, once: true });
  }
  const buttons: PackagedButton[] = ruleReadingButtons(project)
    .filter((row) => row.itemCommandIds?.includes(command.id))
    .map((row) => ({
      id: row.id,
      name: (row.name || row.text || "阅读页按钮").slice(0, 200),
      look: buttonLookForPackage(row, project.variables.variables),
    }));
  const files: Record<string, Uint8Array> = {};
  const pictures = webPlayerCoverAssets(project),
    fonts = webPlayerFontAssets(project);
  const records = readWebAssetSources(project).records;
  const art: Record<string, BlobDigest> = Object.create(null);
  const buttonAssets: Record<string, BlobDigest> = Object.create(null);
  const images = new Map<BlobDigest, ImageDescriptor>();
  let bytes = 0;
  async function rememberAsset(assetId: string, kind: "cg" | "font", owner: string) {
    signal?.throwIfAborted();
    const asset = (kind === "font" ? fonts : pictures).find((row) => (row.assetId ?? row.id) === assetId);
    const source = asset?.source;
    const types = kind === "font" ? fontMimeTypes : mimeTypes;
    if (
      !object(source) ||
      typeof source.digest !== "string" ||
      !/^sha256:[a-f0-9]{64}$/u.test(source.digest) ||
      typeof source.mimeType !== "string" ||
      !types.includes(source.mimeType)
    )
      throw Error("「" + owner + "」引用的素材不可用，请检查素材库或导出仅规则版。");
    const digest = source.digest as BlobDigest;
    const credit = records.find((row) => row.assetId === assetId && row.digest === digest)?.credit ?? "";
    const known = images.get(digest);
    if (known) {
      const merged = [...new Set([known.credit, credit].filter(Boolean))].join("\n\n");
      if (merged.length > 2000) throw Error("同一素材的公开署名超过 2000 字，请在素材库整理署名后再导出。");
      images.set(digest, { ...known, credit: merged });
      return digest;
    }
    const raw = await reader?.read(digest);
    if (
      !raw ||
      raw.byteLength !== source.byteLength ||
      raw.byteLength > (kind === "font" ? fontLimit : imageLimit) ||
      (await browserBlobDigest(raw)) !== digest
    )
      throw Error("「" + owner + "」引用的素材缺失或大小异常，请检查素材库。");
    bytes += raw.byteLength;
    if (bytes > 64 * 1024 * 1024 || images.size >= 24) throw Error("规则包最多携带 24 项素材、合计 64 MB。");
    images.set(digest, {
      digest,
      name: String(asset?.displayName || owner).slice(0, 200),
      mimeType: source.mimeType,
      credit,
      ...(kind === "font" ? { kind } : {}),
    });
    files[blobPath(digest, kind)] = raw;
    return digest;
  }
  for (const item of referencedItems) {
    if (item.image) art[item.id] = await rememberAsset(item.image, "cg", item.name);
    for (const view of item.inspectionViews ?? [])
      if (view.image) art[inspectionViewArtKey(item.id, view.id)] = await rememberAsset(view.image, "cg", item.name + " · " + view.label);
    for (const { view, point, wipe } of wipeArtPoints(item)) {
      for (const slot of wipeSlots) {
        const image = wipe[slot];
        if (image) art[wipeArtKey(item.id, view, point.id, slot)] = await rememberAsset(image, "cg", point.label + " · " + wipeArtLabels[slot]);
      }
      for (const { key, label, assetId } of wipeButtonArtwork(wipe)) {
        if (assetId) art[wipeArtKey(item.id, view, point.id, key)] = await rememberAsset(assetId, "cg", point.label + " · " + label);
      }
    }
  }
  for (const button of buttons)
    for (const { id, kind } of ruleButtonLookAssets(button.look!.component))
      buttonAssets[id] ??= await rememberAsset(id, kind, button.name);
  files[manifest] = enc.encode(
    JSON.stringify({
      kind: "worldStudio.portableItemCommand",
      version: buttons.length ? 2 : 1,
      rule,
      sources,
      buttons,
      art,
      images: [...images.values()],
      ...(buttons.length ? { buttonAssets } : {}),
    }),
  );
  if (files[manifest].byteLength > descriptorLimit) throw Error("规则包说明超过 512 KB，请精简命令后重试。");
  signal?.throwIfAborted();
  return exportProjectBinaryZip(files);
}

function isSource(row: unknown): row is PackagedSource {
  return (
    object(row) &&
    label(row.item, 128) &&
    label(row.name) &&
    typeof row.amount === "number" &&
    Number.isSafeInteger(row.amount) &&
    row.amount >= 1 &&
    row.amount <= 999999 &&
    typeof row.once === "boolean" &&
    (row.rules === undefined || isItemSourceRules(row.rules) && (!row.once || !row.rules.cycleVariableId)) &&
    (row.feedback === undefined || isItemSourceFeedback(row.feedback)) &&
    (row.archiveNote === undefined || isItemArchiveNote(row.archiveNote))
  );
}
function isButton(row: unknown): row is PackagedButton {
  return (
    object(row) &&
    label(row.id, 128) &&
    label(row.name, 200) &&
    (row.look === undefined || (isRuleButtonLook(row.look) && row.look.component.id === row.id))
  );
}
function isImage(row: unknown): row is ImageDescriptor {
  return (
    object(row) &&
    typeof row.digest === "string" &&
    /^sha256:[a-f0-9]{64}$/u.test(row.digest) &&
    label(row.name, 200) &&
    typeof row.mimeType === "string" &&
    (row.kind === undefined
      ? mimeTypes.includes(row.mimeType)
      : row.kind === "font" && fontMimeTypes.includes(row.mimeType)) &&
    typeof row.credit === "string" &&
    row.credit.length <= 2000
  );
}
export async function readPortableItemCommand(
  bytes: Uint8Array,
  signal?: AbortSignal,
): Promise<PortableItemCommand> {
  if (bytes.byteLength > RULE_ARCHIVE_LIMIT) throw Error("规则包超过大小限制。");
  signal?.throwIfAborted();
  const files = importProjectBinaryZip(bytes, {
    maxEntries: 25,
    maxEntryBytes: fontLimit,
    maxTotalBytes: RULE_ARCHIVE_LIMIT,
  });
  if (!files[manifest] || files[manifest].byteLength > descriptorLimit) throw Error("缺少有效的规则包说明。");
  const info: unknown = JSON.parse(dec.decode(files[manifest]));
  if (
    !object(info) ||
    info.kind !== "worldStudio.portableItemCommand" ||
    (info.version !== 1 && info.version !== 2) ||
    !Array.isArray(info.sources) ||
    !info.sources.every(isSource) ||
    !Array.isArray(info.buttons) ||
    !info.buttons.every(isButton) ||
    new Set(info.buttons.map((row) => row.id)).size !== info.buttons.length ||
    !object(info.art) ||
    (info.buttonAssets !== undefined && !object(info.buttonAssets)) ||
    !Array.isArray(info.images) ||
    info.images.length > 24 ||
    !info.images.every(isImage)
  )
    throw Error("规则包的获取来源、插画或按钮说明格式错误。");
  const rule = readItemCommandPackage(JSON.stringify(info.rule));
  const itemRefs = rule.references.filter((row) => row.kind === "item");
  const itemIds = new Set(itemRefs.map((row) => row.id));
  const itemArtKeys = new Set(itemRefs.flatMap(row => [row.id,
    ...(row.inspectionViews ?? []).map(view => inspectionViewArtKey(row.id, view.id)),
    ...wipeArtPoints(row).flatMap(({ view, point, wipe }) =>
      [...wipeSlots, ...wipeButtonArtwork(wipe).map(({ key }) => key)].map(slot => wipeArtKey(row.id, view, point.id, slot))),
  ]));
  const variables = new Set(rule.references.filter((row) => row.kind === "variable").map((row) => row.id));
  const stageAssets = new Map(rule.references.flatMap((row) => row.kind === "stage-asset" ? [[row.id, row.type] as const] : []));
  const imageIndex = new Map(info.images.map((row) => [row.digest, row]));
  const resources = info.buttons.flatMap((row) => (row.look ? ruleButtonLookAssets(row.look.component) : []));
  const buttonAssets = Object.assign(Object.create(null) as Record<string, BlobDigest>, info.buttonAssets);
  const digestsInUse = new Set([...Object.values(info.art), ...Object.values(buttonAssets)]);
  if (
    info.sources.some((row) => !itemIds.has(row.item) ||
      !!row.rules?.cycleVariableId && !variables.has(row.rules.cycleVariableId) ||
      row.rules?.conditions?.some((condition) => !variables.has(condition.variableId)) ||
      itemSourceFeedbackStatuses.some((status) => row.feedback?.[status]?.stage?.cues.some((cue) =>
        itemFeedbackCueAssets(cue).some(({ id, type }) => stageAssets.get(id) !== type)))) ||
    imageIndex.size !== info.images.length ||
    Object.entries(info.art).some(
      ([item, digest]) =>
        !itemArtKeys.has(item) ||
        imageIndex.get(digest as BlobDigest)?.kind !== undefined ||
        !imageIndex.has(digest as BlobDigest),
    ) ||
    Object.keys(buttonAssets).length !== new Set(resources.map((row) => row.id)).size ||
    resources.some(({ id, kind }) => {
      const image = imageIndex.get(buttonAssets[id]!);
      return !image || (image.kind ?? "cg") !== kind;
    }) ||
    imageIndex.size !== digestsInUse.size ||
    Object.keys(files).length !== imageIndex.size + 1
  )
    throw Error("规则包的道具和插画对应不完整。");
  const images = new Map<BlobDigest, PackedImage>();
  let totalBytes = 0;
  for (const image of info.images) {
    signal?.throwIfAborted();
    const kind = image.kind ?? "cg";
    const raw = files[blobPath(image.digest, kind)];
    if (
      !raw ||
      raw.byteLength > (kind === "font" ? fontLimit : imageLimit) ||
      (await browserBlobDigest(raw)) !== image.digest
    )
      throw Error("「" + image.name + "」的素材文件缺失或已变化。");
    totalBytes += raw.byteLength;
    if (totalBytes > 64 * 1024 * 1024) throw Error("规则包的插画超过 64 MB。");
    const checked = await inspectAssetBytes(raw.slice(), image.mimeType, kind, signal);
    if (
      (kind === "cg" &&
        (!checked.report.width ||
          !checked.report.height ||
          checked.report.width * checked.report.height > 4_194_304)) ||
      checked.report.detectedMimeType !== image.mimeType ||
      (await browserBlobDigest(checked.bytes)) !== image.digest
    )
      throw Error("「" + image.name + "」的素材格式与包内说明不符。");
    images.set(image.digest, {
      ...image,
      input: {
        bytes: checked.bytes,
        mimeType: image.mimeType,
        preservedFields: { inspection: mediaInspectionToJson(checked.report) },
      },
    });
  }
  return {
    rule,
    sources: info.sources,
    buttons: info.buttons,
    art: info.art as Record<string, BlobDigest>,
    buttonAssets,
    images,
  };
}

export const packageArt = ":package";
export const noArt = ":none";
export interface ItemDependencyChoices {
  sources: Record<number, { anchor: string; amount: number; once: boolean; useCycle?: boolean }>;
  buttons: Record<string, string>;
  art: Record<string, string>;
  placements?: Record<string, RuleButtonPlacement>;
}
export const emptyDependencyChoices = (): ItemDependencyChoices => ({ sources: {}, buttons: {}, art: {} });

function commandSteps(command: ItemCommand) {
  return new Set(
    [...command.origins, ...(command.lines ?? [])].map((row) => JSON.stringify([row.sceneId, row.stepId])),
  );
}
export function preparePortableItemCommand(
  bundle: PortableItemCommand,
  project: CanonicalProject,
  config: SharedInventory,
  choices: Readonly<Record<string, string>>,
  dependencies: ItemDependencyChoices,
  fresh: (prefix: string) => string,
) {
  const rule = prepareItemCommandImport(bundle.rule, project, config, choices, fresh);
  const referencedAssets = webPlayerCoverAssets(project);
  const inputByDigest = new Map<BlobDigest, { input: AssetImportInput; digest: BlobDigest; credit: string }>();
  function stageMedia(digest: BlobDigest | undefined, owner: string) {
    const media = digest && bundle.images.get(digest);
    if (!media) throw Error("规则包缺少「" + owner + "」的素材。");
    const prior = inputByDigest.get(media.digest);
    if (prior) return prior.input.assetId;
    const kind = media.kind ?? "cg";
    const input: AssetImportInput = {
      ...media.input,
      kind,
      assetId: fresh("rule_art_"),
      tags: [kind === "font" ? "按钮字体" : "道具玩法"],
      displayName: media.name,
      ...(kind === "font"
        ? { preservedFields: { ...media.input.preservedFields, fontScope: "component" } }
        : {}),
    };
    inputByDigest.set(media.digest, { input, digest: media.digest, credit: media.credit });
    return input.assetId;
  }
  const mappedArt = new Map<string, { digest: BlobDigest | undefined; choice: string }>();
  const newInspectionArt = new Map<string, string>();
  for (const [from, to] of rule.itemMappings) {
    const created = choices["item:" + from] === newReference;
    const choice = Object.hasOwn(dependencies.art, from)
      ? dependencies.art[from]!
      : created
        ? packageArt
        : "";
    if (created && choice === packageArt) newInspectionArt.set(to, from);
    if (!Object.hasOwn(bundle.art, from)) continue;
    const digest = bundle.art[from];
    if (!choice) continue;
    const prev = mappedArt.get(to);
    if (prev && (prev.choice !== choice || (choice === packageArt && prev.digest !== digest)))
      throw Error("合并到同一道具的多个插画选择不一致，请保留其中一项。");
    mappedArt.set(to, { digest, choice });
  }
  let linkedArt = 0;
  const items = rule.config.items.map((item) => {
    const source = newInspectionArt.get(item.id);
    function attachWipeArt(view: string, point: SharedItemInspectionPoint): SharedItemInspectionPoint {
      if (!source || !point.tool?.wipe) return point;
      const wipe = { ...point.tool.wipe };
      for (const slot of wipeSlots) {
        const digest = bundle.art[wipeArtKey(source, view, point.id, slot)];
        if (digest) wipe[slot] = stageMedia(digest, point.label + " · " + wipeArtLabels[slot]);
      }
      for (const { phase, button, slot, key, label } of wipeButtonArtwork(wipe)) {
        const digest = bundle.art[wipeArtKey(source, view, point.id, key)];
        if (!digest) continue;
        const assetId = stageMedia(digest, point.label + " · " + label);
        const look = wipe.buttonLooks?.[phase]?.[button];
        const updated = slot === "icon" ? { ...look, iconAssetId: assetId } : { ...look, textures: { ...look?.textures, [slot]: assetId } };
        wipe.buttonLooks = { ...wipe.buttonLooks, [phase]: { ...wipe.buttonLooks?.[phase], [button]: updated } };
      }
      return { ...point, tool: { ...point.tool, wipe } };
    }
    const inspection = source ? item.inspection?.map(point => attachWipeArt("", point)) : undefined;
    const views = source ? item.inspectionViews?.map(view => {
      const digest = bundle.art[inspectionViewArtKey(source, view.id)];
      return { ...view, image: digest ? stageMedia(digest, item.name + " · " + view.label) : view.image,
        points: view.points.map(point => attachWipeArt(view.id, point)) };
    }) : undefined;
    const withViews = { ...item, ...(inspection ? { inspection } : {}), ...(views ? { inspectionViews: views } : {}) };
    const mapping = mappedArt.get(item.id);
    if (!mapping) return withViews;
    const { digest, choice } = mapping;
    if (choice === noArt) return { ...withViews, image: "" };
    if (choice !== packageArt) {
      if (!referencedAssets.some((row) => (row.assetId ?? row.id) === choice))
        throw Error("请重新选择「" + item.name + "」的本地插画。");
      linkedArt += 1;
      return { ...withViews, image: choice };
    }
    return { ...withViews, image: stageMedia(digest, item.name) };
  });
  const itemArtCount = inputByDigest.size;
  const sources = [...config.sources];
  const allAnchors = new Map(ruleAcquisitionAnchors(project).map((anchor) => [anchor.key, anchor]));
  const variableTypes = new Map([...project.variables.variables, ...rule.variables].map((row) => [String(row.id), row.type]));
  let reusedSources = 0;
  let skippedSourceStageCues = 0;
  for (const [i, original] of bundle.sources.entries()) {
    const choice = dependencies.sources[i];
    if (!choice?.anchor) continue;
    const mapped = rule.itemMappings.get(original.item);
    if (!mapped) continue;
    const item = items.find((row) => row.id === mapped);
    const anchor = allAnchors.get(choice.anchor);
    if (!item || !anchor) throw Error("请重新对应「" + original.name + "」的获取来源。");
    if (alreadyGrantsAtRuleAnchor(project, item, sources, anchor)) {
      reusedSources += 1;
      continue;
    }
    if (!Number.isSafeInteger(choice.amount) || choice.amount < 1 || choice.amount > item.limit)
      throw Error("「" + item.name + "」的发放数量须在 1～" + item.limit + " 件之间。");
    const localVariable = (id: string) => {
      const target = rule.variableMappings.get(id);
      const ref = bundle.rule.references.find((row) => row.kind === "variable" && row.id === id);
      if (!target) throw Error(`请对应领取规则使用的变量「${ref?.name ?? id}」。`);
      return target;
    };
    const cycle = choice.once || choice.useCycle === false ? undefined : original.rules?.cycleVariableId;
    const rules: ItemSourceRules = {
      ...(original.rules?.capacity ? { capacity: original.rules.capacity } : {}),
      ...(cycle ? { cycleVariableId: localVariable(cycle) } : {}),
      ...(original.rules?.conditions ? { conditions: original.rules.conditions.map((row) => ({ ...row, variableId: localVariable(row.variableId) })) } : {}),
    };
    const issue = itemSourceRuleProblem(rules, variableTypes);
    if (issue) throw Error(issue);
    const feedback: ItemSourceFeedback = {};
    for (const status of itemSourceFeedbackStatuses) {
      const originalCue = original.feedback?.[status];
      if (!originalCue) continue;
      const { stage: originalStage, ...text } = originalCue;
      const { stage, skipped } = remapRuleFeedbackStage(originalStage, (id) => rule.stageAssetMappings.get(id) ?? "");
      skippedSourceStageCues += skipped;
      const cue = { ...text, ...(stage ? { stage } : {}) };
      if (hasItemFeedback(cue)) feedback[status] = cue;
    }
    sources.push({
      id: fresh("grant_"),
      item: item.id,
      scene: anchor.sceneId,
      step: anchor.stepId,
      option: anchor.optionId,
      amount: choice.amount,
      once: choice.once,
      ...(Object.keys(rules).length ? { rules } : {}),
      ...(Object.keys(feedback).length ? { feedback } : {}),
      ...(original.archiveNote ? { archiveNote: original.archiveNote } : {}),
    });
  }
  const bindings = bundle.buttons.flatMap((row) => {
    const id = Object.hasOwn(dependencies.buttons, row.id) ? dependencies.buttons[row.id] : "";
    return id ? [{ source: row, id }] : [];
  });
  if (bindings.length > 1)
    throw Error("请为这条命令选择一个阅读页按钮。同一按钮可以在其他剧情片段执行其他命令。");
  const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  const skin = appearance.skin ?? defaultWebPlayerSkin(appearance.theme, appearance.accent);
  const layout = skin.layout ?? defaultWebPlayerLayout();
  let nextAppearance;
  let previewButton;
  const binding = bindings[0];
  if (binding) {
    let reading = layout.reading;
    if (binding.id === placePackagedButton) {
      const look = binding.source.look;
      const placement = dependencies.placements?.[binding.source.id];
      if (!look || !placement) throw Error("请选择要带入的阅读页按钮外观。");
      previewButton = prepareRuleButtonPlacement(
        reading,
        look,
        placement,
        rule.command.id,
        withImportedRuleVariables(project, rule.variables).variables.variables,
        (id) => stageMedia(bundle.buttonAssets?.[id], binding.source.name),
      );
      reading = { ...reading, enabled: true, components: [...reading.components, previewButton] };
    } else {
      const steps = commandSteps(rule.command);
      const button = ruleReadingButtons(project).find((row) => row.id === binding.id);
      if (!button) throw Error("所选阅读页按钮已不可用。");
      if (
        config.commands?.some(
          (command) =>
            button.itemCommandIds?.includes(command.id) &&
            [...commandSteps(command)].some((step) => steps.has(step)),
        )
      )
        throw Error("「" + (button.name || button.text) + "」在该处剧情已有命令，请另选按钮或保留原入口。");
      previewButton = { ...button, itemCommandIds: [...(button.itemCommandIds ?? []), rule.command.id] };
      reading = {
        ...reading,
        components: reading.components.map((row) => (row.id === button.id ? previewButton! : row)),
      };
    }
    const { libraryOnly: _libraryOnly, ...activeSkin } = skin;
    nextAppearance = { ...appearance, skin: { ...activeSkin, layout: { ...layout, reading } } };
  }
  const resources = [...inputByDigest.values()].map((row) => ({
    input: row.input,
    digest: row.digest,
    record: { ...newWebAssetSourceRecord(row.input.assetId, row.digest), credit: row.credit },
  }));
  if (nextAppearance) applyWebPlayerAppearance(withRuleArt(project, resources), nextAppearance);
  return {
    ...rule,
    unboundStageCues: rule.unboundStageCues + skippedSourceStageCues,
    config: { ...rule.config, items, sources },
    appearance: nextAppearance,
    resources,
    previewButton,
    itemArtCount,
    placedButton: binding?.id === placePackagedButton,
    importedSources: sources.length - config.sources.length,
    reusedSources,
    linkedArt,
    boundButtons: bindings.length,
  };
}
export type PortableItemCommandPlan = ReturnType<typeof preparePortableItemCommand>;
export type RuleArtResource = PortableItemCommandPlan["resources"][number];
export function ruleArtEntity({ input, digest }: RuleArtResource) {
  return {
    assetId: input.assetId,
    kind: input.kind,
    displayName: input.displayName,
    source: { digest, byteLength: input.bytes.byteLength, mimeType: input.mimeType },
    ...(input.tags ? { tags: [...input.tags] } : {}),
    ...(input.preservedFields ? { assetIndexMetadata: input.preservedFields } : {}),
  };
}
export function withRuleArt(
  project: CanonicalProject,
  resources: readonly RuleArtResource[],
): CanonicalProject {
  return resources.length
    ? {
        ...project,
        assets: { ...project.assets, assets: [...project.assets.assets, ...resources.map(ruleArtEntity)] },
      }
    : project;
}
