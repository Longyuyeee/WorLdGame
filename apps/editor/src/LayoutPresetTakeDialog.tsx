import { useMemo, useState, type ReactNode } from "react";
import type { CanonicalProject, WebLayoutComponent, WebLayoutComponentTemplate, WebLayoutSurface, WebLayoutViewportSize, WebPageLayout } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { componentLabel } from "./layout-component-authoring";
import { BUILTIN_LAYOUT_TEMPLATES, saveLayoutTemplate } from "./layout-component-templates";
import { LayoutComponentGroupDialog, type RelatedLayoutPreset } from "./LayoutComponentGroupDialog";
import { layoutLibraryPreviewProject, templateEditorSources } from "./layout-template-editing";
import { layoutBatchPreviewProject } from "./layout-batch-plan";
import type { LayoutGroupScope } from "./layout-component-groups";

import type { LayoutIssueNavigation } from "./PlayerLayoutCanvas";

export interface LayoutPresetSelection {
  templateId: string;
  scopes: readonly LayoutGroupScope[];
}

type LayoutPresetKind = WebLayoutComponent["kind"];
export type LayoutPresetRecents = Partial<Record<LayoutPresetKind, LayoutPresetSelection>>;
export interface LayoutPresetHistory {
  recent: LayoutPresetRecents;
  remember: (kind: LayoutPresetKind, selection: LayoutPresetSelection) => void;
}

export function LayoutPresetTakeDialog({ target, templates, page, surface, customPageId, project, previewBlocked, previewSurface, reader, initialViewport, boundActionIds, recent, continuation, importTools, issueNavigation, related, onAdopted, onTemplatesChange, onApply, onMove, onClose }: {
  target: WebLayoutComponent;
  templates: readonly WebLayoutComponentTemplate[];
  page: WebPageLayout;
  surface: WebLayoutSurface;
  customPageId?: string | undefined;
  project: CanonicalProject;
  previewBlocked: boolean;
  previewSurface?: "choice" | undefined;
  reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined;
  boundActionIds: readonly string[];
  recent?: LayoutPresetSelection | undefined;
  continuation?: LayoutPresetSelection | undefined;
  importTools?: ReactNode;
  issueNavigation?: LayoutIssueNavigation | undefined;
  related?: RelatedLayoutPreset | undefined;
  onAdopted: (selection: LayoutPresetSelection) => void;
  onTemplatesChange: (templates: readonly WebLayoutComponentTemplate[]) => void;
  onApply: (page: WebPageLayout, ids: readonly string[]) => void;
  onMove?: (targetId: string, selection: LayoutPresetSelection | undefined, applied?: WebPageLayout) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(() => componentLabel(target));
  const [sameName, setSameName] = useState<"copy" | "replace">("copy");
  const [saveFrom, setSaveFrom] = useState<"current" | "candidate">("current");
  const [message, setMessage] = useState("");
  const { sources, projectIds, templateIds } = useMemo(() => {
    const all = [...BUILTIN_LAYOUT_TEMPLATES, ...templates];
    const groups = templateEditorSources(all);
    return {
      sources: groups.filter((_, index) => all[index]?.component.kind === target.kind),
      projectIds: new Set(groups.slice(BUILTIN_LAYOUT_TEMPLATES.length).map(row => row.id)),
      templateIds: new Map(groups.map((row, index) => [row.id, all[index]!.id] as const)),
    };
  }, [templates, target.kind]);
  const recentGroup = recent && sources.find(row => templateIds.get(row.id) === recent.templateId);
  const continuedGroup = continuation && sources.find(row => templateIds.get(row.id) === continuation.templateId);
  const siblings = page.components.filter(row => row.kind === target.kind && (!row.locked || row.id === target.id));
  const index = siblings.findIndex(row => row.id === target.id);
  const stepTarget = (offset: number) => {
    const row = siblings[index + offset];
    return row ? { id: row.id, label: componentLabel(row) } : undefined;
  };
  const preview = useMemo(() => {
    if (previewBlocked) return { project, error: "请先修正当前页面参数，再取用预设。" };
    try {
      const prepare = previewSurface === "choice" ? layoutBatchPreviewProject : layoutLibraryPreviewProject;
      return { project: prepare(project, page, surface, customPageId), error: "" };
    }
    catch (error) { return { project, error: (error as Error).message }; }
  }, [project, page, surface, customPageId, previewBlocked, previewSurface]);
  const duplicate = templates.some(row => row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  const save = (candidate: WebLayoutComponent | undefined) => {
    const source = saveFrom === "candidate" ? candidate : target;
    return <details>
      <summary>另存工程模板</summary>
      <label>保存内容<select aria-label="模板保存内容" value={saveFrom}
        onChange={event => { setSaveFrom(event.target.value as typeof saveFrom); setMessage(""); }}>
        <option value="current">进入时的组件</option>
        <option value="candidate" disabled={!candidate}>本次取用候选</option>
      </select></label>
      {saveFrom === "candidate" && !candidate && <p>先选一个会改变当前组件的有效候选。</p>}
      <label>模板名称<input aria-label="组件模板名称" maxLength={60} value={name} onChange={event => { setName(event.target.value); setMessage(""); }}/></label>
      {duplicate && <label>已有同名模板<select aria-label="组件模板同名处理" value={sameName}
        onChange={event => setSameName(event.target.value as typeof sameName)}>
        <option value="copy">另存副本</option><option value="replace">覆盖同名模板，保留已插入组件</option>
      </select></label>}
      <button type="button" disabled={!source || !name.trim()} onClick={() => {
        if (!source) return;
        try {
          const result = saveLayoutTemplate(templates, surface, source, name, sameName);
          onTemplatesChange(result.library);
          setMessage(`「${result.template.name}」已存入工程模板。采用预设可另外写入当前组件。`);
        } catch (error) { setMessage((error as Error).message); }
      }}>保存为工程模板</button>
      {message && <p role="status">{message}</p>}
    </details>;
  };
  return <LayoutComponentGroupDialog reuseOnly singleTarget fixedTarget reuseNoun="页面"
    initialTarget={target.id} initialScopes={continuedGroup ? continuation?.scopes : ["appearance", "motion"]}
    initialGroupId={continuedGroup?.id ?? sources.find(row => projectIds.has(row.id))?.id}
    presetPicker={{
      projectIds, save, importTools, issueNavigation, related, error: preview.error, previewSurface,
      recent: recentGroup && recent ? { groupId: recentGroup.id, scopes: recent.scopes } : undefined,
      navigation: onMove && siblings.length > 1 ? {
        previous: stepTarget(-1), next: stepTarget(1), position: `${index + 1} / ${siblings.length}`,
        move: (id, groupId, scopes, applied) => {
          const templateId = groupId ? templateIds.get(groupId) : undefined;
          const selection = templateId && scopes ? { templateId, scopes } : undefined;
          if (applied && selection) onAdopted(selection);
          onMove(id, selection, applied);
        },
      } : undefined,
      onAdopted: (groupId, scopes) => {
        const templateId = templateIds.get(groupId);
        if (templateId) onAdopted({ templateId, scopes });
      },
    }}
    library={sources} page={page} project={preview.project} surface={surface} customPageId={customPageId}
    reader={reader} initialIds={[]} initialViewport={initialViewport} boundActionIds={boundActionIds}
    onLibrary={() => {}} onApply={onApply} onClose={onClose}/>;
}
