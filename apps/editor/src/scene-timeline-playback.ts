import { useEffect, useState } from 'react';

interface SceneTimelinePlayback {
  readonly scene: string;
  readonly line: string;
  readonly voiceMark: string;
  readonly voiceMarkAt: string;
  readonly cameraAt: number | null;
  readonly range: string;
}

export function useSceneTimelinePlayback(document: Document | null) {
  const [sample, setSample] = useState<{ document: Document; playback: SceneTimelinePlayback }>();

  useEffect(() => {
    if (!document) return;
    let previous = '';
    const sync = () => {
      const main = document.querySelector<HTMLElement>('main.player-shell');
      if (!main) return;
      const { storyScene, storyText, sceneVoiceMark, sceneVoiceMarkAt, sceneCameraAt, sceneRange } = main.dataset;
      const playback = { scene: storyScene ?? '', line: storyText ?? '', voiceMark: sceneVoiceMark ?? '',
        voiceMarkAt: sceneVoiceMarkAt ?? '', cameraAt: sceneCameraAt === undefined ? null : Number(sceneCameraAt), range: sceneRange ?? '' };
      const key = JSON.stringify(playback);
      if (key === previous) return;
      previous = key;
      setSample({ document, playback });
    };
    const observer = new MutationObserver(sync);
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: [
      'data-story-scene', 'data-story-text', 'data-scene-voice-mark', 'data-scene-voice-mark-at', 'data-scene-camera-at', 'data-scene-range',
    ] });
    sync();
    return () => observer.disconnect();
  }, [document]);

  return sample?.document === document ? sample.playback : null;
}
