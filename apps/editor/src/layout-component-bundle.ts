import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, defaultWebPageLayout, exportProjectBinaryZip, importProjectBinaryZip, isWebLayoutComponentTemplates, ProjectArchiveError, readWebPlayerAppearance, type CanonicalProject, type JsonObject, type WebLayoutAction, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutSurface } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { applySkinImportPlan, defaultSkinChoices, prepareSkinImport, readSkinBundleFiles, skinBundleAssets, skinBundleFiles, SKIN_BUNDLE_MAX_BYTES, type SkinAssetChoice, type SkinBundle, type SkinImportPlan } from "./player-skin-bundle";
import { insertLayoutTemplate, saveLayoutTemplate } from "./layout-component-templates";
import { layoutVariableReferences, remapLayoutInteraction, suggestLayoutVariableMapping, withoutLayoutInteraction, type LayoutVariableMapping, type LayoutVariableReference } from "./layout-interaction-reuse";
import {layoutGroupPageReferences,prepareLayoutBundleImport,type LayoutGroupBundle,type LayoutGroupImportOptions,type LayoutGroupPageReference,type LayoutTransferImportPlan} from './layout-group-bundle';

export const COMPONENT_BUNDLE_MAX_BYTES = SKIN_BUNDLE_MAX_BYTES;
const descriptorPath = "component.json";
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export interface ComponentBundle extends SkinBundle { readonly template: WebLayoutComponentTemplate; readonly variableReferences: readonly LayoutVariableReference[]; readonly pageReferences?:readonly LayoutGroupPageReference[]; }
export interface ComponentImportOptions { readonly name: string; readonly sameName: "copy" | "replace"; readonly insert: boolean; readonly surface: WebLayoutSurface; readonly action?: WebLayoutAction | undefined; readonly variableMode?: "map" | "discard"; readonly variableMapping?: LayoutVariableMapping; }
export interface ComponentImportPlan extends SkinImportPlan {
  readonly contentKind: "component";
  readonly templateId: string;
  readonly templateName: string;
  readonly placedId?: string | undefined;
  readonly previewSurface: WebLayoutSurface;
  readonly componentPreviewProject: CanonicalProject;
}
function componentAppearance(template: WebLayoutComponentTemplate) {
  const skin = defaultWebPlayerSkin();
  return { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, fonts: { ...skin.fonts, body: "sans" as const }, componentTemplates: [template] } };
}
function portableTemplate(component: WebLayoutComponent, surface: WebLayoutSurface, name: string): WebLayoutComponentTemplate {
  return saveLayoutTemplate([], surface, component, name, "copy").template;
}
export function componentBundleAssets(project: CanonicalProject, component: WebLayoutComponent, surface: WebLayoutSurface, name: string) {
  return skinBundleAssets(project, componentAppearance(portableTemplate(component, surface, name)));
}
export async function exportComponentBundle(project: CanonicalProject, component: WebLayoutComponent, surface: WebLayoutSurface, name: string, reader: AssetLibraryReader | null, publicCredits: string, includePrivateSources = false, signal?: AbortSignal): Promise<Uint8Array> {
  const template = portableTemplate(component, surface, name), files = await skinBundleFiles(project, componentAppearance(template), template.name, reader, publicCredits, includePrivateSources, signal);
  const skin = JSON.parse(new TextDecoder().decode(files["skin.json"]!)) as { assets: unknown; sources: unknown; publicCredits: string };
  delete files["skin.json"];
  const variableReferences = layoutVariableReferences(component, project.variables.variables);
  files[descriptorPath] = new TextEncoder().encode(JSON.stringify({ format: "world-layout-component-bundle", schemaVersion: 1, template, assets: skin.assets, publicCredits: skin.publicCredits, sources: skin.sources, variableReferences, pageReferences:layoutGroupPageReferences(componentBundleGroup(template),project) }));
  if (files[descriptorPath].byteLength > 512 * 1024) throw Error("组件说明过大，请精简来源记录。");
  signal?.throwIfAborted(); return exportProjectBinaryZip(files);
}
export async function readComponentBundle(bytes: Uint8Array, signal?: AbortSignal): Promise<ComponentBundle> {
  signal?.throwIfAborted();
  if (bytes.byteLength > COMPONENT_BUNDLE_MAX_BYTES) throw Error("组件包最大 64 MB 素材加 512 KB 说明。");
  let files: Record<string, Uint8Array>;
  try { files = importProjectBinaryZip(bytes, { maxEntries: 25, maxEntryBytes: 32 * 1024 * 1024, maxTotalBytes: COMPONENT_BUNDLE_MAX_BYTES }); }
  catch (error) { throw Error(error instanceof ProjectArchiveError && error.code === "UNSUPPORTED_COMPRESSION" ? "请选择本应用导出的 .worldcomponent.zip，保留原包无需重新压缩。" : "组件包目录或内容校验失败，请重新选择完整的组件包。"); }
  if (!files[descriptorPath] || files[descriptorPath].byteLength > 512 * 1024) throw Error("缺少有效的组件说明 component.json；整套皮肤请使用皮肤导入入口。");
  let value: unknown; try { value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(files[descriptorPath])); } catch { throw Error("组件说明不是有效的 UTF-8 JSON。"); }
  if (!object(value) || !["assets,format,publicCredits,schemaVersion,sources,template", "assets,format,publicCredits,schemaVersion,sources,template,variableReferences", "assets,format,pageReferences,publicCredits,schemaVersion,sources,template,variableReferences", "assets,format,pageReferences,publicCredits,schemaVersion,sources,template"].includes(Object.keys(value).sort().join(",")) || value.format !== "world-layout-component-bundle" || value.schemaVersion !== 1 || !isWebLayoutComponentTemplates([value.template]) || !Array.isArray(value.assets)) throw Error("组件包格式或组件参数不受支持。");
  const template = value.template as WebLayoutComponentTemplate, appearance = componentAppearance(template);
  const inferredPages=layoutGroupPageReferences(componentBundleGroup(template)),pageReferences=Object.hasOwn(value,'pageReferences')?value.pageReferences:inferredPages;
  if(!Array.isArray(pageReferences)||pageReferences.length!==inferredPages.length||new Set(pageReferences.map(row=>object(row)?row.id:undefined)).size!==pageReferences.length||!pageReferences.every(row=>object(row)&&Object.keys(row).sort().join(',')==='id,name'&&typeof row.name==='string'&&!!row.name.trim()&&row.name.length<=200&&inferredPages.some(ref=>ref.id===row.id)))throw Error('组件包的页面说明与按钮去向不一致。');
  const inferred = layoutVariableReferences(template.component);
  let variableReferences = inferred;
  if (Object.hasOwn(value, "variableReferences")) {
    const refs = value.variableReferences;
    if (!Array.isArray(refs) || refs.length !== inferred.length || new Set(refs.map(row => object(row) ? row.id : undefined)).size !== refs.length || !refs.every(row => object(row) && Object.keys(row).sort().join(",") === "id,name,type" && typeof row.name === "string" && !!row.name.trim() && row.name.length <= 200 && inferred.some(reference => reference.id === row.id && reference.type === row.type))) throw Error("组件包的变量引用说明与变量内容、条件或动作不符。");
    variableReferences = refs as LayoutVariableReference[];
  }
  const assets = value.assets.map(row => { const asset = object(row) ? row : {}, source = object(asset.source) ? asset.source : {}; return { assetId: asset.assetId, displayName: asset.displayName, digest: source.digest }; });
  const configuration = JSON.stringify({ format: "world-player-skin", schemaVersion: 1, name: template.name, appearance, assets });
  delete files[descriptorPath];
  if (Object.hasOwn(files, "skin.json")) throw Error("组件包包含未声明的皮肤文件。");
  files["skin.json"] = new TextEncoder().encode(JSON.stringify({ format: "world-player-skin-bundle", schemaVersion: 1, configuration, assets: value.assets, publicCredits: value.publicCredits, sources: value.sources }));
  const bundle = await readSkinBundleFiles(files, signal);
  return { ...bundle, template, variableReferences, pageReferences };
}
const componentBundleGroup=(template:WebLayoutComponentTemplate)=>({id:'component_group_transfer',name:template.name,surface:template.surface,components:[template.component]});
export function componentBundleAsGroup(bundle:ComponentBundle):LayoutGroupBundle {const group=componentBundleGroup(bundle.template);return {...bundle,group,pageReferences:bundle.pageReferences??layoutGroupPageReferences(group)};}
export interface ComponentTransferImportPlan extends ComponentImportPlan,Omit<LayoutTransferImportPlan,'contentKind'|'templateId'|'templateName'> {}
export async function prepareComponentTransfer(bundle:ComponentBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,options:LayoutGroupImportOptions,signal?:AbortSignal):Promise<ComponentTransferImportPlan>{
 const plan=await prepareLayoutBundleImport(componentBundleAsGroup(bundle),project,choices,reader,options,'component',signal);
 if(!plan.templateId||!plan.templateName)throw Error('组件模板尚未准备好，请重新检查。');
 return {...plan,contentKind:'component',templateId:plan.templateId,templateName:plan.templateName,placedId:plan.placedIds[0],previewSurface:options.surface,componentPreviewProject:plan.candidateProject};
}
export { defaultSkinChoices as defaultComponentChoices };
export async function prepareComponentImport(bundle: ComponentBundle, project: CanonicalProject, choices: Readonly<Record<string, SkinAssetChoice>>, reader: AssetLibraryReader | null, options: ComponentImportOptions, signal?: AbortSignal): Promise<ComponentImportPlan> {
  const transfer = options.variableMode === "discard" ? { ...bundle, appearance: componentAppearance({ ...bundle.template, component: withoutLayoutInteraction(bundle.template.component) }) } : bundle;
  const resources = await prepareSkinImport(transfer, project, choices, reader, signal);
  const incoming = resources.appearance.skin!.componentTemplates![0]!.component;
  const component = options.variableMode === "discard" ? withoutLayoutInteraction(incoming) : remapLayoutInteraction(incoming, bundle.variableReferences, project.variables.variables, options.variableMapping ?? suggestLayoutVariableMapping(bundle.variableReferences, project.variables.variables));
  const storedAppearance = readWebPlayerAppearance(project), original = storedAppearance ?? DEFAULT_WEB_PLAYER_APPEARANCE, skin = original.skin ?? { ...defaultWebPlayerSkin(original.theme, original.accent), libraryOnly: storedAppearance ? "base" as const : "native" as const };
  const saved = saveLayoutTemplate(skin.componentTemplates ?? [], bundle.template.surface, component, options.name, options.sameName);
  let layout = skin.layout ?? defaultWebPlayerLayout(), placedId: string | undefined;
  if (options.insert) { const inserted = insertLayoutTemplate(layout[options.surface] ?? defaultWebPageLayout(options.surface), options.surface, saved.template, options.action); layout = { ...layout, [options.surface]: inserted.page }; placedId = inserted.selection; }
  const scopedFontIds = new Set(resources.inputs.filter(row => row.kind === "font").map(row => row.assetId));
  const inputs = resources.inputs.map(row => scopedFontIds.has(row.assetId) ? { ...row, preservedFields: { ...row.preservedFields, fontScope: "component" } } : row);
  const assets = { ...resources.previewProject.assets, assets: resources.previewProject.assets.assets.map(row => scopedFontIds.has(String(row.assetId ?? row.id)) ? { ...row, assetIndexMetadata: { ...(row.assetIndexMetadata as JsonObject), fontScope: "component" } } : row) };
  const nextSkin = { ...skin, componentTemplates: saved.library, ...(options.insert ? { layout } : {}) };
  if (options.insert) delete nextSkin.libraryOnly;
  const appearance = { ...original, skin: nextSkin };
  const plan = { ...resources, inputs, appearance, contentKind: "component" as const, templateId: saved.template.id, templateName: saved.template.name, placedId, previewSurface: options.insert ? options.surface : bundle.template.surface };
  const previewProject = applySkinImportPlan({ ...project, assets }, plan);
  // The transfer preview isolates the incoming object; actual insertion preserves every existing object.
  const previewPage = { ...(layout[plan.previewSurface] ?? defaultWebPageLayout(plan.previewSurface)), components: [] }, allowedPreview = insertLayoutTemplate(previewPage, plan.previewSurface, saved.template, options.insert ? options.action : undefined).page;
  const actual = readWebPlayerAppearance(previewProject)!;
  const { libraryOnly: _libraryOnly, ...activeSkin } = actual.skin!;
  let componentPreviewProject = applyWebPlayerAppearance(previewProject, { ...actual, skin: { ...activeSkin, layout: { ...(actual.skin!.layout ?? defaultWebPlayerLayout()), [plan.previewSurface]: allowedPreview } } });
  if (plan.previewSurface === "reading" && !Object.values(project.scripts).some(script => script.statements.some(row => row.kind === "dialogue" || row.kind === "narration"))) {
    const entry = project.manifest.entrySceneId, script = project.scripts[entry];
    if (script) componentPreviewProject = { ...componentPreviewProject, scripts: { ...componentPreviewProject.scripts, [entry]: { ...script, statements: [{ id: "component_preview_line", kind: "narration", textId: "component_preview_words", text: "在这里查看导入组件的外观与操作。此句只用于预览。" }, { id: "component_preview_end", kind: "end", endingName: "组件预览完成" }] } } };
  }
  signal?.throwIfAborted(); return { ...plan, previewProject, componentPreviewProject };
}
