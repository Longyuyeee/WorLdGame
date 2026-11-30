const stableId = /^[A-Za-z][A-Za-z0-9._:-]{0,127}$/u;

export const SCENE_VOICE_MAX_MARKERS = 8;
export const SCENE_VOICE_MAX_MARKER_TIME = 3_600_000;
export const SCENE_VOICE_CHANNEL = 'audio.sceneVoice';

export interface SceneVoiceMarker {
  readonly line: string;
  readonly phrase: string;
  readonly at: number;
  readonly sound: string;
}

export function readSceneVoiceMarkers(value: unknown): readonly SceneVoiceMarker[] | null {
  if (value === undefined) return [];
  if (typeof value !== 'string' || value.length > 8000) return null;
  try {
    const markers: unknown = JSON.parse(decodeURIComponent(value));
    if (!Array.isArray(markers) || markers.length > SCENE_VOICE_MAX_MARKERS) return null;
    if (!markers.every(marker => marker && typeof marker === 'object'
      && typeof marker.line === 'string' && stableId.test(marker.line)
      && typeof marker.phrase === 'string' && marker.phrase.trim() && Array.from(marker.phrase).length <= 32
      && Number.isSafeInteger(marker.at) && marker.at >= 0 && marker.at <= SCENE_VOICE_MAX_MARKER_TIME
      && typeof marker.sound === 'string' && (!marker.sound || stableId.test(marker.sound)))) return null;
    return markers.map(({line,phrase,at,sound}) => ({line,phrase,at,sound}));
  } catch {
    return null;
  }
}

export const sceneVoiceMarkerAssets = (value: unknown) =>
  (readSceneVoiceMarkers(value) ?? []).flatMap(marker => marker.sound ? [marker.sound] : []);
