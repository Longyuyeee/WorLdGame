export const MAX_AUDIO_CLIP_MS = 86_400_000;

export interface AudioClipRange {
  readonly from: number;
  readonly to: number;
}

export function validAudioClipRange(from: unknown, to: unknown): boolean {
  return typeof from === 'number' && typeof to === 'number' && Number.isSafeInteger(from)
    && Number.isSafeInteger(to) && from >= 0 && from < to && to <= MAX_AUDIO_CLIP_MS;
}

export function readAudioClipRange(parameters: Readonly<Record<string, unknown>>): AudioClipRange | undefined {
  const time = (value: unknown): number => typeof value === 'string' && /^\d{1,8}ms$/u.test(value) ? Number(value.slice(0, -2)) : NaN;
  const from = time(parameters.clipFrom), to = time(parameters.clipTo);
  return validAudioClipRange(from, to) ? { from, to } : undefined;
}
