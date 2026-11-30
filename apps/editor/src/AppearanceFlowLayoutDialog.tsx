import {
  pruneCustomPageDetailBindings, pruneWebLayoutContainers, webLayoutViewportDevice,
  type CanonicalProject, type WebLayoutContainerPreset, type WebPageLayout, type WebPlayerSkin,
} from "@world-studio/project-domain";
import type { AppearanceFlowLayoutRequest } from "./AppearanceFlowDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import { LayoutBatchDialog } from "./LayoutBatchDialog";
import { LayoutContainerDialog } from "./LayoutContainerDialog";
import { LayoutPresetTakeDialog, type LayoutPresetHistory } from "./LayoutPresetTakeDialog";

export function AppearanceFlowLayoutDialog({ request, project, skin, reader, history, onChange, onClose }: {
  request: AppearanceFlowLayoutRequest;
  project: CanonicalProject;
  skin: WebPlayerSkin;
  reader: AssetLibraryReader | null;
  history: LayoutPresetHistory;
  onChange: (skin: WebPlayerSkin, adopted?: boolean) => void;
  onClose: () => void;
}) {
  const layout = skin.layout;
  const custom = request.surface === "custom" ? layout?.pages?.find(row => row.id === request.pageId) : undefined;
  const surface = custom ? "menu" : "title";
  const page = request.surface === "title" ? layout?.title : custom?.layout;
  if (!layout || !page) return null;

  const templates = skin.componentTemplates ?? [];
  const apply = (next: WebPageLayout, library?: readonly WebLayoutContainerPreset[]) => {
    const page = pruneWebLayoutContainers(next);
    const nextLayout = custom ? { ...layout, pages: (layout.pages ?? []).map(row => row.id !== custom.id ? row : {
      ...row, layout: page,
      ...(row.detailBindings ? { detailBindings: pruneCustomPageDetailBindings(row.detailBindings, page) } : {}),
    }) } : { ...layout, title: page };
    onChange({ ...skin, layout: nextLayout, ...(library ? { containerPresets: library } : {}) }, true);
    onClose();
  };
  const initialDevice = request.viewport ? webLayoutViewportDevice(request.viewport.width, request.viewport.height, !!custom) : "desktop";
  const context = { page, surface, customPageId: custom?.id, project, reader, initialViewport: request.viewport, onClose } as const;

  if (request.kind === "container") {
    const ids = request.ids.filter(id => page.containers?.some(row => row.id === id));
    if (!ids.length) return null;
    return <LayoutContainerDialog {...context} initialIds={[]} initialDevice={initialDevice}
      initialPreset={request.presets} initialContainerId={ids[0]} initialContainerIds={ids.length > 1 ? ids : undefined}
      initialLibrary={skin.containerPresets ?? []} onApply={(next, _ids, library) => apply(next, library)} />;
  }

  const selected = request.ids.flatMap(id => page.components.filter(row => row.id === id));
  const target = selected[0];
  if (!target) return null;
  if (selected.length > 1) return <LayoutBatchDialog {...context} initialIds={selected.map(row => row.id)}
    templates={templates} initialPreset initialDevice={initialDevice} onApply={apply} />;
  return <LayoutPresetTakeDialog {...context} target={target} templates={templates} previewBlocked={false}
    boundActionIds={custom?.detailBindings?.actions?.map(action => action.componentId) ?? []}
    recent={history.recent[target.kind]} onAdopted={entry => history.remember(target.kind, entry)}
    onTemplatesChange={componentTemplates => onChange({ ...skin, componentTemplates })} onApply={next => apply(next)} />;
}
