import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyWebPlayerAppearance, type CanonicalProject } from "@world-studio/project-domain";
import type { StoryAppearanceSource } from "./appearance-navigation";
import type { AssetLibraryReader } from "./asset-library-card";
import { ImportSkinDialog, readSkinBundleFile, type CommitSkinImport } from "./PlayerSkinBundleTools";
import type { SkinBundle } from "./player-skin-bundle";
import type { SkinReadingTarget } from "./skin-reading-transfer";
import { currentSkinAppearance } from "./skin-page-transfer";
import { isSkinLayerRevision, isSkinNativeRevision, restoreSkinScopedRevision, type SkinScopedTake, type SkinScopedTakeMemory } from "./skin-scoped-transfer";

export function useStorySkinTake(project: CanonicalProject | null | undefined, reader: AssetLibraryReader | null,
  onCommit: CommitSkinImport | undefined, source: StoryAppearanceSource | undefined,
  memory: SkinScopedTakeMemory | undefined, onRestore: ((project: CanonicalProject) => void) | undefined, hasDraft: boolean) {
  const input = useRef<HTMLInputElement>(null);
  const returnTrigger = useRef<HTMLButtonElement | null>(null);
  const pendingFocus = useRef<HTMLButtonElement | null>(null);
  const fileTarget = useRef<SkinReadingTarget | null>(null);
  const adjustButton = useRef<HTMLButtonElement>(null);
  const reading = useRef<AbortController | null>(null);
  const [open, setOpen] = useState<{ target: SkinReadingTarget; bundle: SkinBundle; previous?: SkinScopedTake } | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => () => reading.current?.abort(), []);

  const disabled = loading || !!open;
  const recent = memory?.recent;
  useLayoutEffect(() => {
    if (disabled || hasDraft || !pendingFocus.current) return;
    const trigger = pendingFocus.current.isConnected ? pendingFocus.current : adjustButton.current;
    if (!trigger || trigger.disabled) return;
    pendingFocus.current = null;
    trigger.focus({ preventScroll: true });
  }, [disabled, hasDraft, recent]);

  const restoreFocus = () => {
    pendingFocus.current = returnTrigger.current;
    returnTrigger.current = null;
  };
  const start = project && onCommit ? (target: SkinReadingTarget, trigger: HTMLButtonElement) => {
    if (disabled) return;
    setNotice("");
    returnTrigger.current = trigger;
    fileTarget.current = target;
    input.current?.click();
  } : undefined;
  const close = () => {
    setOpen(null);
    restoreFocus();
  };
  const revision = recent?.revision;
  const recentTarget = revision && !isSkinLayerRevision(revision) && !isSkinNativeRevision(revision) ? revision.target : undefined;
  const matches = recentTarget?.type === "line"
    ? source?.kind === "line" && recentTarget.scope.sceneId === source.scope.sceneId && recentTarget.scope.textId === source.scope.textId
    : source?.kind === "choice" && recentTarget?.objects.every(row => row.scope.sceneId === source.sceneId && row.scope.choiceId === source.choiceId);
  const history = project && onCommit && onRestore && memory && recent && recentTarget && matches ? (
    <div className="choice-customization-history" role="group" aria-label="当前写作位置的取用记录">
      <button ref={adjustButton} type="button" disabled={disabled || hasDraft} onClick={event => {
        try {
          restoreSkinScopedRevision(currentSkinAppearance(project), recent.revision);
          returnTrigger.current = event.currentTarget;
          setNotice("");
          setOpen({ target: recentTarget, bundle: recent.bundle, previous: recent });
        } catch (error) { setNotice((error as Error).message); }
      }}>调整上次取用</button>
      {recent.revision.edits.length > 0 && <button type="button" disabled={disabled || hasDraft} onClick={() => {
        try {
          const restored = restoreSkinScopedRevision(currentSkinAppearance(project), recent.revision);
          onRestore(applyWebPlayerAppearance(project, restored));
          pendingFocus.current = adjustButton.current;
          memory.update({ ...recent, revision: { ...recent.revision, edits: [] } });
          setNotice("已恢复所选对象取用前的设置，已导入的素材仍可使用。");
        } catch (error) { setNotice((error as Error).message); }
      }}>撤回这次取用</button>}
    </div>
  ) : null;

  return { start, disabled, loading, history, status: (loading || notice) ? <small role="status">{loading ? "正在读取风格包…" : notice}</small> : null, content: <>
    <input ref={input} type="file" hidden accept=".zip,application/zip" aria-label="为当前故事对象选择风格包"
      onChange={event => {
        const file = event.currentTarget.files?.[0], target = fileTarget.current;
        event.currentTarget.value = "";
        fileTarget.current = null;
        if (!file || !target || reading.current) return;
        const controller = new AbortController();
        reading.current = controller;
        setLoading(true);
        void readSkinBundleFile(file, controller.signal).then(bundle => {
          if (!controller.signal.aborted) setOpen({ bundle, target });
        }).catch(error => {
          if (!controller.signal.aborted) {
            setNotice(error instanceof Error ? error.message : String(error));
            restoreFocus();
          }
        }).finally(() => {
          if (reading.current === controller) reading.current = null;
          if (!controller.signal.aborted) setLoading(false);
        });
      }} />
    {open && project && onCommit && <ImportSkinDialog bundle={open.bundle} project={project} reader={reader}
      scopedTarget={open.target} previousLayerTake={open.previous}
      onLayerApplied={(options, revision) => memory?.update({ bundle: open.bundle, options, revision })}
      onCommit={onCommit} onClose={close} onDone={() => {
        setNotice("已应用所选外观，可以继续写作。");
        close();
      }} />}
  </> };
}
