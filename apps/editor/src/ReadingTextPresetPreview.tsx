import { useMemo, useState, type RefObject } from "react";
import {
  applyWebPlayerAppearance, mergeWebReadingDevices, readWebPlayerAppearance,
  type CanonicalProject, type WebReadingLineScope, type WebReadingObject, type WebReadingTextEffectPart,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";

export interface ReadingTextPresetPreview {
  projectFor(object: WebReadingObject): CanonicalProject;
  reader: AssetLibraryReader | null;
  device: "desktop" | "mobile";
  scope?: WebReadingLineScope | undefined;
  lineBase?: "native" | "base" | undefined;
}

export function ReadingTextPresetPreviewPane({ preview, before, after, labels, sample, replay, headingRef, onBack, backLabel, auditionParts }: {
  preview: ReadingTextPresetPreview;
  before: WebReadingObject;
  after: WebReadingObject | undefined;
  labels: readonly [string, string];
  sample: string;
  replay?: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
  backLabel: string;
  auditionParts?: readonly WebReadingTextEffectPart[];
}) {
  const [side, setSide] = useState<"before" | "after">("after");
  const [device, setDevice] = useState(preview.device);
  const object = side === "before" ? before : after;
  const result = useMemo(() => {
    if (!object) return undefined;
    try {
      const project = preview.projectFor(object);
      if (!auditionParts?.length) return { project };
      const appearance = readWebPlayerAppearance(project);
      if (!appearance?.skin) return { project };
      // Audition this snapshot on the chosen layout, including stages cleared in the editor.
      const patch = Object.fromEntries(auditionParts.map(part => [`text:${part}`, object[part] ?? null]));
      const devices = mergeWebReadingDevices(appearance.skin.readingDevices, { [device]: patch });
      return { project: applyWebPlayerAppearance(project, { ...appearance, skin: { ...appearance.skin, ...(devices ? { readingDevices: devices } : {}) } }) };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [preview, object, auditionParts, device]);

  return <section className="reading-text-preset-preview" aria-label="静音试读">
    <div className="reading-text-preset-preview-heading">
      <h3 tabIndex={-1} ref={headingRef}>静音试读</h3>
      <button className="reading-text-preset-jump" type="button" onClick={onBack}>{backLabel}</button>
    </div>
    <div className="reading-text-preset-preview-actions">
      <button type="button" aria-pressed={side === "before"} onClick={() => setSide("before")}>{labels[0]}</button>
      <button type="button" aria-pressed={side === "after"} disabled={!after} onClick={() => setSide("after")}>{labels[1]}</button>
    </div>
    {auditionParts && <small>试读使用预设的效果参数，可切换桌面和手机布局。</small>}
    {result?.project ? <PlayerSkinPreview project={result.project} reader={preview.reader}
      surface="reading" setSurface={() => {}} fixedSurface hideObjectPicker hideStateExperiment fitHeight
      previewDevice={device} onPreviewDevice={setDevice} readingScope={preview.scope} readingLineBase={preview.lineBase} readingSample={sample}
      readingObject={{ target: "text", state: "normal" }} readingReplay={replay ?? 0} previewLabel={side === "before" ? labels[0] : labels[1]}/>
      : <p role="status">{result?.error ?? "修正参数后可继续试读。"}</p>}
  </section>;
}
