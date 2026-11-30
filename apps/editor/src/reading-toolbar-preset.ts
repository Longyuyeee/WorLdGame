import {
  applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, exportProjectBinaryZip, importProjectBinaryZip,
  WEB_PLAYER_SKIN_MAX_ASSETS, WEB_READING_TOOLBAR_TARGETS,
  webReadingToolbarFontReferences, webReadingToolbarImageReferences,
  type CanonicalProject, type WebPlayerAppearance, type WebPlayerSkin,
  type WebReadingToolbar, type WebReadingToolbarButtons, type WebReadingToolbarPreset, type WebReadingToolbarTarget, type WebReadingToolbarValues,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { applySkinImportPlan, prepareSkinCandidate, readSkinBundleFiles, skinBundleFiles, SKIN_BUNDLE_MAX_BYTES, type SkinAssetChoice, type SkinBundle } from "./player-skin-bundle";

export const toolbarSections = { rules: "画幅布局", content: "文案与图标", appearance: "按钮外观", feedback: "反馈动效" } as const;
export type ToolbarSection = keyof typeof toolbarSections;
export const toolbarSectionKeys = Object.keys(toolbarSections) as ToolbarSection[];
export const toolbarTargets = Object.keys(WEB_READING_TOOLBAR_TARGETS) as WebReadingToolbarTarget[];

export function toolbarSectionPresent(value: WebReadingToolbarValues, section: ToolbarSection) {
  return section === "rules" ? !!value.rules?.length : toolbarTargets.some(target => !!value.buttons?.[target]?.[section]);
}

export function copyToolbarSections(base: WebReadingToolbarValues, source: WebReadingToolbarValues, sections: ReadonlySet<ToolbarSection>): WebReadingToolbarValues {
  const rules = sections.has("rules") ? source.rules : base.rules;
  const buttons: WebReadingToolbarButtons = Object.fromEntries(toolbarTargets.flatMap(target => {
    const appearance = (sections.has("appearance") ? source : base).buttons?.[target]?.appearance;
    const feedback = (sections.has("feedback") ? source : base).buttons?.[target]?.feedback;
    const content = (sections.has("content") ? source : base).buttons?.[target]?.content;
    return appearance || feedback || content ? [[target, { ...(appearance ? { appearance } : {}), ...(feedback ? { feedback } : {}), ...(content ? { content } : {}) }]] : [];
  }));
  return { ...(rules?.length ? { rules } : {}), ...(Object.keys(buttons).length ? { buttons } : {}) };
}

export function withToolbar(skin: WebPlayerSkin, toolbar: WebReadingToolbar, standalone: WebPlayerSkin["libraryOnly"]): WebPlayerSkin {
  const { readingToolbar: _previous, ...rest } = skin;
  return { ...rest, ...(standalone ? { libraryOnly: standalone } : {}), ...(Object.keys(toolbar).length ? { readingToolbar: toolbar } : {}) };
}

export const toolbarSettingsKey = (value: WebReadingToolbar) => JSON.stringify(value, (_key, row: unknown) =>
  row && typeof row === "object" && !Array.isArray(row) ? Object.fromEntries(Object.entries(row).sort(([left], [right]) => left.localeCompare(right))) : row);

const packageAppearance = (preset: WebReadingToolbarPreset) => ({
  ...DEFAULT_WEB_PLAYER_APPEARANCE,
  skin: { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, readingToolbar: { presets: [preset] } },
});

export async function exportReadingToolbarPreset(project: CanonicalProject, preset: WebReadingToolbarPreset, reader: AssetLibraryReader | null, signal: AbortSignal) {
  const {"skin.json":descriptor,...resources} = await skinBundleFiles(project, packageAppearance(preset), preset.name, reader, "", false, signal);
  return exportProjectBinaryZip({...resources,"toolbar.json":descriptor!});
}

export async function readReadingToolbarPreset(bytes: Uint8Array, signal: AbortSignal) {
  if (bytes.byteLength > SKIN_BUNDLE_MAX_BYTES) throw Error("快捷栏预设包超过大小限制。");
  signal.throwIfAborted();
  let files: Record<string, Uint8Array>;
  try {
    files = importProjectBinaryZip(bytes,{maxEntries:WEB_PLAYER_SKIN_MAX_ASSETS+1,maxEntryBytes:32*1024*1024,maxTotalBytes:SKIN_BUNDLE_MAX_BYTES});
  } catch {
    throw Error("无法读取快捷栏预设包，请选择本应用导出的完整 ZIP 文件。");
  }
  const {"toolbar.json":descriptor,...resources} = files;
  if (!descriptor || resources["skin.json"]) throw Error("请选择从快捷栏预设导出的 .worldtoolbar.zip 文件。");
  const bundle = await readSkinBundleFiles({...resources,"skin.json":descriptor}, signal);
  const toolbar = bundle.appearance.skin.readingToolbar;
  const preset = toolbar?.presets?.[0];
  if (!preset || toolbar?.buttons || toolbar?.rules || toolbar?.presets?.length !== 1) throw Error("请选择从快捷栏预设导出的 .worldtoolbar.zip 文件。");
  return { bundle, preset };
}

export function toolbarPresetAssetIds(values: WebReadingToolbarValues) {
  return new Set([...webReadingToolbarImageReferences(values), ...webReadingToolbarFontReferences(values)]);
}

export async function prepareReadingToolbarPreset(bundle: SkinBundle, project: CanonicalProject,
  appearance: WebPlayerAppearance & {skin: WebPlayerSkin}, standalone: WebPlayerSkin["libraryOnly"], preset: WebReadingToolbarPreset,
  sections: ReadonlySet<ToolbarSection>, choices: Readonly<Record<string, SkinAssetChoice>>, applyNow: boolean,
  reader: AssetLibraryReader | null, signal: AbortSignal) {
  const staged = await prepareSkinCandidate({ ...bundle, publicCredits: "" }, project, packageAppearance(preset), choices, reader, signal);
  const incoming = staged.appearance.skin?.readingToolbar?.presets?.[0];
  if (!incoming) throw Error("快捷栏预设未能生成，请重新对应素材。");
  const current = appearance.skin.readingToolbar ?? {};
  const presets = [...(current.presets ?? []), incoming];
  const after = copyToolbarSections(current, incoming, sections);
  const appliedSkin = withToolbar(appearance.skin, { ...after, presets }, standalone);
  const commitSkin = applyNow ? appliedSkin : withToolbar(appearance.skin, { ...current, presets }, standalone);
  const plan = { ...staged, contentKind: "reading-toolbar" as const, appearance: { ...appearance, skin: commitSkin } };
  return { plan: { ...plan, previewProject: applySkinImportPlan(staged.previewProject, plan) },
    preview: applyWebPlayerAppearance(staged.previewProject, { ...appearance, skin: appliedSkin }) };
}
