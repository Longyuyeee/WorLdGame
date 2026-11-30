export interface PortraitVoiceEnvelope {
  readonly frames: Float32Array;
  readonly peak: number;
}
export const PORTRAIT_VOICE_FRAME_MS = 50;
export const MAX_PORTRAIT_VOICE_BYTES = 12 * 1024 * 1024;

export async function decodePortraitVoiceEnvelope(bytes: ArrayBuffer, signal?: AbortSignal): Promise<PortraitVoiceEnvelope> {
  signal?.throwIfAborted();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PORTRAIT_VOICE_BYTES || typeof OfflineAudioContext !== "function") throw Error("配音波形不可用。");
  const decoded = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(bytes);
  signal?.throwIfAborted();
  const block = Math.ceil(decoded.sampleRate * PORTRAIT_VOICE_FRAME_MS / 1000);
  const frames = new Float32Array(Math.ceil(decoded.length / block));
  const channels = Array.from({ length: Math.min(decoded.numberOfChannels, 2) }, (_, index) => decoded.getChannelData(index));
  let peak = 0;
  for (let frame = 0; frame < frames.length; frame++) {
    const start = frame * block, end = Math.min(decoded.length, start + block);
    let energy = 0;
    for (const samples of channels) for (let index = start; index < end; index += 4) energy += samples[index]! ** 2;
    const level = Math.sqrt(energy / (Math.ceil((end - start) / 4) * channels.length));
    frames[frame] = level;
    peak = Math.max(peak, level);
  }
  return { frames, peak };
}

export function portraitVoiceMouthAt(envelope: PortraitVoiceEnvelope, ms: number, sensitivity: number): boolean {
  const value = envelope.frames[Math.floor(ms / PORTRAIT_VOICE_FRAME_MS)] ?? 0;
  return value > Math.max(0.009, envelope.peak * (0.43 - sensitivity * 0.0036));
}
