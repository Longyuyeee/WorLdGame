import { applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, defaultWebPageLayout, readWebPlayerAppearance, WEB_OPTIONAL_LAYOUT_SURFACES, type CanonicalProject, type WebLayoutAction, type WebLayoutComponentTemplate, type WebLayoutSurface, type WebPlayerLayout } from "@world-studio/project-domain";
import { insertLayoutTemplate } from "./layout-component-templates";

/** A temporary Player project; never used as an import or save candidate. */
export function layoutComponentPreviewProject(project: CanonicalProject, template: WebLayoutComponentTemplate, surface: WebLayoutSurface, action?: WebLayoutAction): CanonicalProject {
  const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  const { libraryOnly: _libraryOnly, ...skin } = appearance.skin ?? defaultWebPlayerSkin(appearance.theme, appearance.accent);
  const layout = skin.layout ?? defaultWebPlayerLayout();
  const cleanLayout: WebPlayerLayout = { title: { ...layout.title, components: [] }, reading: { ...layout.reading, components: [] }, ...Object.fromEntries(WEB_OPTIONAL_LAYOUT_SURFACES.flatMap(key => layout[key] ? [[key, { ...layout[key]!, components: [] }]] : [])) };
  const page = insertLayoutTemplate(cleanLayout[surface] ?? defaultWebPageLayout(surface), surface, template, action).page;
  let preview = applyWebPlayerAppearance(project, { ...appearance, skin: { ...skin, componentTemplates: [], layout: { ...cleanLayout, [surface]: page } } });
  if (surface === "reading" && !Object.values(project.scripts).some(script => script.statements.some(row => row.kind === "dialogue" || row.kind === "narration"))) {
    const entry = project.manifest.entrySceneId, script = project.scripts[entry];
    if (script) preview = { ...preview, scripts: { ...preview.scripts, [entry]: { ...script, statements: [{ id: "component_preview_line", kind: "narration", textId: "component_preview_words", text: "在这里查看组件的外观与操作。此句只用于预览。" }, { id: "component_preview_end", kind: "end", endingName: "组件预览完成" }] } } };
  }
  return preview;
}
