import { useEffect, useMemo, useState } from 'react';
import { PORTRAIT_MARK_LIMIT, type CanonicalProject, type PortraitMouthMark } from '@world-studio/project-domain';
import { decodePortraitVoiceEnvelope, MAX_PORTRAIT_VOICE_BYTES, PORTRAIT_VOICE_FRAME_MS, portraitVoiceMouthAt, type PortraitVoiceEnvelope } from '@world-studio/player-shell';
import type { AssetLibraryReader } from './asset-library-card';
import { PORTRAIT_MOUTH_TIMELINE_END } from './portrait-mouth-timeline';
import { sceneAudioSource, readSceneAudioBytes } from './scene-audio-waveform';
import { sceneVoicePreviewAt } from './scene-preview-range';

const assetId = (asset: CanonicalProject['assets']['assets'][number] | undefined) => {
  const value = asset?.assetId ?? asset?.id;
  return typeof value === 'string' ? value : undefined;
};

export function portraitVoiceReference(project: CanonicalProject, sceneId: string, textId: string) {
  const locale = project.manifest.defaultLocale;
  const audio = project.assets.assets.filter(row => row.kind === 'audio');
  const clip = sceneVoicePreviewAt(project, sceneId, textId);
  if (clip && audio.some(row => assetId(row) === clip.assetId)) {
    const variant = audio.find(row => row.localeVariantOf === clip.assetId && row.locale === locale);
    return { ...sceneAudioSource(project, assetId(variant) ?? clip.assetId), kind: 'scene' as const, offset: clip.elapsed };
  }
  const direct = audio.filter(row => row.voiceTextId === textId);
  const id = assetId(direct.find(row => row.locale === locale) ?? direct.find(row => row.locale === undefined));
  return id ? { ...sceneAudioSource(project, id), kind: 'line' as const, offset: 0 } : undefined;
}

export function usePortraitVoiceReference(project: CanonicalProject, reader: AssetLibraryReader | null, sceneId: string, textId: string | undefined, active: boolean) {
  const plan = useMemo(() => active && textId ? portraitVoiceReference(project, sceneId, textId) : undefined, [project, sceneId, textId, active]);
  const digest = plan?.digest, size = plan?.size;
  const supported = !!reader && !!digest && (size === undefined || size <= MAX_PORTRAIT_VOICE_BYTES);
  const [loaded, setLoaded] = useState<{ digest: string; envelope?: PortraitVoiceEnvelope }>();
  useEffect(() => {
    if (!reader || !digest || !supported || loaded?.digest === digest) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => { setLoaded({ digest }); controller.abort(); }, 6000);
    void (async () => {
      try {
        const bytes = await readSceneAudioBytes(reader, digest, size);
        const envelope = await decodePortraitVoiceEnvelope(new Uint8Array(bytes).buffer, controller.signal);
        if (!controller.signal.aborted) setLoaded({ digest, envelope });
      } catch {
        if (!controller.signal.aborted) setLoaded({ digest });
      } finally { clearTimeout(timeout); }
    })();
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [reader, digest, size, supported, loaded?.digest]);
  const envelope = supported && loaded?.digest === digest ? loaded?.envelope : undefined;
  const state = !plan ? 'none' : envelope ? 'ready' : supported && loaded?.digest !== digest ? 'loading' : 'unavailable';
  return { plan, envelope, state } as const;
}

export type PortraitVoiceReference = ReturnType<typeof usePortraitVoiceReference>;

export function portraitVoiceBars(envelope: PortraitVoiceEnvelope, offset: number, duration: number, bars = 64) {
  return Array.from({ length: bars }, (_, index) => {
    const first = Math.floor((offset + index / bars * duration) / PORTRAIT_VOICE_FRAME_MS);
    const last = Math.min(envelope.frames.length, Math.ceil((offset + (index + 1) / bars * duration) / PORTRAIT_VOICE_FRAME_MS));
    let peak = 0;
    for (let frame = first; frame < last; frame++) peak = Math.max(peak, envelope.frames[frame] ?? 0);
    return envelope.peak > 0 ? peak / envelope.peak : 0;
  });
}

export function portraitVoiceMarks(envelope: PortraitVoiceEnvelope, offset: number, duration: number, sensitivity: number) {
  const marks: PortraitMouthMark[] = [];
  const limit = Math.min(duration, PORTRAIT_MOUTH_TIMELINE_END, envelope.frames.length * PORTRAIT_VOICE_FRAME_MS - offset);
  let opened: number | undefined;
  let truncated = false;
  function append(at: number, end: number) {
    while (end - at >= 40) {
      if (marks.length >= PORTRAIT_MARK_LIMIT || at > 120000) { truncated = true; return; }
      const remaining = end - at;
      const length = remaining > 5000 && remaining < 5040 ? remaining - 40 : Math.min(5000, remaining);
      marks.push({ at, duration: length });
      at += length;
    }
  }
  for (let at = 0; at < limit;) {
    const absolute = offset + at;
    const next = Math.min(limit, (Math.floor(absolute / PORTRAIT_VOICE_FRAME_MS) + 1) * PORTRAIT_VOICE_FRAME_MS - offset);
    if (portraitVoiceMouthAt(envelope, absolute, sensitivity)) opened ??= at;
    else if (opened !== undefined) { append(opened, at); opened = undefined; }
    at = next;
  }
  if (opened !== undefined) append(opened, limit);
  return { marks, truncated };
}
