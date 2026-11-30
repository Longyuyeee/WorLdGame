import { useLayoutEffect, useRef, useState } from "react";
import { readWebPlayerAppearance, type CanonicalProject } from "@world-studio/project-domain";
import type { SkinImportPlan } from "./player-skin-bundle";
import { PlayerSkinPreview } from "./player-skin-preview";
import type { PreviewViewportSize } from "./PreviewViewportControls";
import "./styles/appearance-flow.css";

const ignorePreviewNavigation = () => {};

export function SkinComboPlaytestDialog({ project, plan, initialViewport, onClose }: {
  project: CanonicalProject;
  plan: SkinImportPlan;
  initialViewport: PreviewViewportSize | undefined;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [candidate, setCandidate] = useState(true);
  // The preview uses one story session. Swapping appearance and media keeps the current scene and panel.
  const [baseline] = useState(() => readWebPlayerAppearance(project));
  useLayoutEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, []);

  return <dialog ref={dialog} className="native-object-batch-dialog appearance-flow-dialog skin-combo-playtest"
    aria-labelledby="skin-combo-playtest-heading" onCancel={event => {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    }}>
    <header>
      <div><h3 id="skin-combo-playtest-heading">整套组合试玩</h3><p>静音试玩。可在当前画面比较两版外观，返回清单后再决定是否应用。</p></div>
      <button type="button" onClick={onClose}>返回组合清单</button>
    </header>
    <div className="skin-combo-playtest-controls appearance-flow-compare" role="group" aria-label="比较整套外观">
      <button type="button" aria-pressed={!candidate} onClick={() => setCandidate(false)}>当前外观</button>
      <button type="button" aria-pressed={candidate} onClick={() => setCandidate(true)}>组合结果</button>
    </div>
    <div className="appearance-flow-body">
      <PlayerSkinPreview project={plan.previewProject} storyPreview={plan.previewProject} reader={plan.reader}
        flowAppearance={candidate ? plan.appearance : baseline} flowProject={candidate ? plan.previewProject : project}
        surface="title" setSurface={ignorePreviewNavigation} onFlowLocation={ignorePreviewNavigation} initialViewport={initialViewport}
        respectReadingLineOverrides hideStateExperiment fixedSurface fitHeight viewportComparison resetProgressOnReplay />
    </div>
  </dialog>;
}
