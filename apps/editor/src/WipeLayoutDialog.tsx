import { useState } from "react";
import {
  defaultSharedItemWipeBoard, sharedItemWipeButtonLabels, sharedItemWipeDialogTitle, sharedItemWipeStageLabel,
  sharedItemWipeStageList, sharedItemWipeTraceBeforeClear, sharedItemWipeWindowHeight, sharedItemWipeWindowRegions,
  type GameplayDevice, type GameplayWindowLayout, type JsonObject, type SharedItemInspectionWipe,
  type SharedItemWipeBoards, type SharedItemWipeHeading, type SharedItemWipeLayoutSettings, type SharedItemWipePhase,
  type SharedItemWipePhaseHeadings,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { GameplayWindowBoardEditor } from "./GameplayWindowBoardEditor";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";

const regions = Object.entries(sharedItemWipeWindowRegions).map(([id, label]) => ({ id, label, sample: "" }));

function withBoard(boards: SharedItemWipeBoards | undefined, device: GameplayDevice, layout: GameplayWindowLayout | undefined) {
  const next = { ...boards };
  if (layout) next[device] = layout;
  else delete next[device];
  return Object.keys(next).length ? next : undefined;
}

export function WipeLayoutDialog({ settings, initialSource, coverSource, revealSource, reader, location, onApply, onClose }: {
  settings: SharedItemInspectionWipe;
  initialSource: JsonObject | undefined;
  coverSource: JsonObject | undefined;
  revealSource: JsonObject | undefined;
  reader: AssetLibraryReader | null;
  location: string;
  onApply: (layout: SharedItemWipeLayoutSettings) => void;
  onClose: () => void;
}) {
  const [device, setDevice] = useState<GameplayDevice>("desktop");
  const [phase, setPhase] = useState<SharedItemWipePhase>(() => sharedItemWipeStageList(settings)[0] ?? "wipe");
  const [draft, setDraft] = useState<SharedItemWipeLayoutSettings>(() => ({
    ...(settings.boards ? { boards: settings.boards } : {}),
    ...(settings.phaseBoards ? { phaseBoards: settings.phaseBoards } : {}),
    ...(settings.phaseHeadings ? { phaseHeadings: settings.phaseHeadings } : {}),
  }));
  const preview = useWipeArtwork(phase === "apply" || phase === "record" && sharedItemWipeStageList(settings).at(-2) === "apply" ? initialSource : phase === "trace" && sharedItemWipeTraceBeforeClear(settings) ? initialSource ?? revealSource
    : phase === "wipe" ? coverSource ?? revealSource : revealSource ?? coverSource, reader);
  const current = phase === "wipe" ? draft.boards?.[device] : draft.phaseBoards?.[phase]?.[device];
  const heading = draft.phaseHeadings?.[phase];
  const defaultTitle = sharedItemWipeDialogTitle({ ...settings, phaseHeadings: {} }, phase);
  const availableRegions = regions.filter(region => (phase === "wipe" || region.id !== "assist") &&
    (region.id !== "mic" || phase === "wipe" && !!settings.clearMicrophone)).map(region => ({ ...region,
    sample: region.id === "heading" ? heading?.title?.trim() || defaultTitle : region.id === "back"
      ? settings.buttonLooks?.[phase]?.back?.label ?? sharedItemWipeButtonLabels[phase].back : region.id === "mic"
        ? settings.buttonLooks?.wipe?.mic?.label ?? sharedItemWipeButtonLabels.wipe.mic : region.sample,
  }));

  function updateHeading(change: SharedItemWipeHeading) {
    setDraft(previous => ({ ...previous, phaseHeadings: { ...previous.phaseHeadings,
      [phase]: { ...previous.phaseHeadings?.[phase], ...change },
    } }));
  }

  function apply() {
    const { phaseHeadings, ...layout } = draft;
    const headings: SharedItemWipePhaseHeadings = {};
    for (const stage of Object.keys(phaseHeadings ?? {}) as SharedItemWipePhase[]) {
      const entry = phaseHeadings?.[stage];
      const title = entry?.title?.trim();
      if (title || entry?.hideContext) headings[stage] = { ...(title ? { title } : {}), ...(entry?.hideContext ? { hideContext: true } : {}) };
    }
    onApply(Object.keys(headings).length ? { ...layout, phaseHeadings: headings } : layout);
  }

  function changeBoard(layout: GameplayWindowLayout | undefined) {
    setDraft(previous => {
      if (phase === "wipe") {
        const { boards, ...rest } = previous;
        const next = withBoard(boards, device, layout);
        return next ? { ...rest, boards: next } : rest;
      }
      const { phaseBoards, ...rest } = previous;
      const next = { ...phaseBoards };
      const updated = withBoard(phaseBoards?.[phase], device, layout);
      if (updated) next[phase] = updated;
      else delete next[phase];
      return Object.keys(next).length ? { ...rest, phaseBoards: next } : rest;
    });
  }
  return <WorkspaceDialog title="取证窗口布局" location={location} onClose={onClose}
    className="shared-item-inspection-editor item-inspection-wipe-layout"
    footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={apply}>采用布局</button>
    </footer>}>
    <div className="item-inspection-author-sections" role="group" aria-label="取证阶段">
      {sharedItemWipeStageList(settings)
        .map(id => <button type="button" key={id} aria-pressed={phase === id} onClick={() => setPhase(id)}>{sharedItemWipeStageLabel(settings, id)}</button>)}
    </div>
    <GameplayWindowBoardEditor key={`${phase}:${device}`} device={device} current={current}
      preset={defaultSharedItemWipeBoard(device, phase)} previewLabel="取证窗口画布" initialRegion="picture" regions={availableRegions}
      inheritance={phase === "wipe" ? undefined : { layout: draft.boards?.[device], label: `沿用${sharedItemWipeStageLabel(settings, "wipe")}布局`,
        notice: "正在沿用该设备的基础布局。选择「自由摆放」可单独调整当前阶段。" }}
      image={preview} heightLimits={sharedItemWipeWindowHeight} overlayAnchor="picture"
      controls={<><div className="gameplay-layout-device" role="group" aria-label="画布设备">
        <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>宽屏画布</button>
        <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>窄屏画布</button>
      </div><div className="item-inspection-wipe-layout__heading">
        <label>阶段标题<input aria-label="阶段标题" maxLength={48} value={heading?.title ?? ""} placeholder={defaultTitle}
          onChange={event => updateHeading({ title: event.currentTarget.value })} /></label>
        <label><input type="checkbox" checked={!heading?.hideContext}
          onChange={event => updateHeading({ hideContext: !event.currentTarget.checked })} />显示检查点与道具名称</label>
        <small>标题和返回按钮可放入画布。移出画布后回到窗口顶部。</small>
      </div></>}
      onChange={changeBoard} />
  </WorkspaceDialog>;
}
