import { useEffect, useMemo, useState } from "react";
import { applyWebPlayerAppearance, defaultWebPlayerSkin, defaultWebPlayerSkinImages, WEB_PLAYER_SKIN_SURFACE_LABELS,
  type CanonicalProject, type WebLayoutViewportSize, type WebPlayerAppearance, type WebPlayerSkinImages, type WebPlayerSkinSurface } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinBackgroundSettings } from "./PlayerSkinImageSettings";
import { PlayerSkinPreview } from "./player-skin-preview";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function PageBackgroundDialog({ project, appearance, surface, reader, viewport, onOpenAssets, onDraftChange, onApply, onClose }: {
  readonly project: CanonicalProject;
  readonly appearance: WebPlayerAppearance;
  readonly surface: WebPlayerSkinSurface;
  readonly reader: AssetLibraryReader | null;
  readonly viewport: WebLayoutViewportSize | undefined;
  readonly onOpenAssets?: (() => void) | undefined;
  readonly onDraftChange: (dirty: boolean) => void;
  readonly onApply: (images: WebPlayerSkinImages) => void;
  readonly onClose: () => void;
}) {
  const skin = appearance.skin ?? defaultWebPlayerSkin(appearance.theme, appearance.accent);
  const original = skin.images ?? defaultWebPlayerSkinImages();
  const [images, setImages] = useState(original);
  const changed = JSON.stringify(images.backgrounds[surface]) !== JSON.stringify(original.backgrounds[surface]);
  useEffect(() => { onDraftChange(changed); }, [changed, onDraftChange]);
  useEffect(() => () => onDraftChange(false), [onDraftChange]);
  const preview = useMemo(() => {
    try {
      return applyWebPlayerAppearance(project, { ...appearance, skin: { ...skin, images } });
    } catch {
      return null;
    }
  }, [project, appearance, skin, images]);

  return <WorkspaceDialog title="编辑页面背景" location={WEB_PLAYER_SKIN_SURFACE_LABELS[surface]} className="page-background-dialog"
    initialFocusLabel="本页背景图片" onClose={onClose}>
    <div className="page-background-layout">
      <PlayerSkinPreview project={preview} reader={reader} surface={surface} setSurface={() => {}} fixedSurface
        fitHeight initialViewport={viewport} hideStateExperiment />
      <PlayerSkinBackgroundSettings project={project} images={images} surface={surface} onChange={setImages} onOpenAssets={onOpenAssets} />
    </div>
    <footer className="page-background-actions">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!changed} onClick={() => onApply(images)}>应用到外观草稿</button>
    </footer>
  </WorkspaceDialog>;
}
