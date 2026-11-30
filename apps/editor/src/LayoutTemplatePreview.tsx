import { useEffect, useMemo, useState } from "react";
import { WEB_LAYOUT_SURFACE_LABELS, webLayoutActions, type CanonicalProject, type WebLayoutAction, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutSurface, type WebLayoutVisualState } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import { layoutComponentPreviewProject } from "./layout-component-preview";

import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";

export function LayoutTemplatePreview({ project, template, source, surface, state, exitPreview, emphasisPreview, triggerTest, motionPreview, onEndPreview, action, reader }: {
  project: CanonicalProject | null; template: WebLayoutComponentTemplate; source: WebLayoutComponent | undefined;
  surface: WebLayoutSurface; state: WebLayoutVisualState; exitPreview?: number | undefined; emphasisPreview?: number | undefined; triggerTest?: boolean | undefined; motionPreview?: LayoutMotionPreview | undefined; onEndPreview?: (() => void) | undefined; action: WebLayoutAction | undefined; reader: AssetLibraryReader | null;
}) {
  const [context, setContext] = useState(!action && template.component.kind === "button" && !webLayoutActions(surface).includes(template.component.action) ? "source" : "target"), [object, setObject] = useState("template");
  useEffect(() => { if (action) setContext("target"); }, [action]);
  const current = object === "current" && source?.kind === template.component.kind;
  const previewSurface = current || context === "target" ? surface : template.surface;
  const result = useMemo(() => {
    if (!project) return { project: null, error: "请先修正外观草稿中的参数，再查看模板预览。" };
    if (!current && context === "target" && template.component.kind === "button" && !action) return { project: null, error: "请先选择本页按钮动作，或切换到来源页面预览。" };
    try { return { project: layoutComponentPreviewProject(project, current ? { ...template, surface, component: source! } : template, previewSurface, current ? source!.action : context === "target" ? action : undefined), error: "" }; }
    catch (error) { return { project: null, error: (error as Error).message }; }
  }, [project, template, source, surface, previewSurface, action, current, context]);
  return <section className="layout-template-real-preview" aria-label="组件模板真实预览">
    <div className="layout-template-preview-context">
      {source?.kind === template.component.kind && <label>预览对照对象<select aria-label="模板预览对照对象" value={object} onChange={event => setObject(event.target.value)}><option value="template">所选模板</option><option value="current">当前页面组件</option></select></label>}
      {!current && template.surface !== surface && <label>预览所在页面<select aria-label="模板预览所在页面" value={context} onChange={event => setContext(event.target.value)}><option value="target">当前页面 · {WEB_LAYOUT_SURFACE_LABELS[surface]}</option><option value="source">来源页面 · {WEB_LAYOUT_SURFACE_LABELS[template.surface]}</option></select></label>}
    </div>
    <p className="layout-template-preview-scope">{current ? "正在对照当前页面组件；模板参数仍独立编辑。" : "正在预览所选模板；继承项使用当前作品风格。"}其他页面组件保持。</p>
    {result.error && <p role="status" className="layout-template-notice">{result.error}</p>}
    <PlayerSkinPreview onEndPreview={onEndPreview} project={result.project} reader={reader} surface={previewSurface} setSurface={() => {}} componentState={{ componentId: "layout_1", state, exitPreview, emphasisPreview, motionPreview, triggerTest: triggerTest || undefined }} fixedSurface allowStop />
    <small>使用真实字体、图片、九宫格与动效。选中／悬停／按下／禁用状态不执行动作；普通状态可检查按钮操作。预览不修改模板、页面或剧情。</small>
  </section>;
}
