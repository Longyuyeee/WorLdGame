import type { CanonicalProject } from '@world-studio/project-domain';
import type { BlobDigest } from '@world-studio/project-persistence';
import type { AssetLibraryReader } from './asset-library-card';
import { browserBlobDigest } from './browser-blob-digest';

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function sceneAudioSource(project: CanonicalProject, assetId: string | undefined) {
  const asset = project.assets.assets.find(row => (row.assetId ?? row.id) === assetId);
  const source = object(asset?.source);
  const inspected = object(object(asset?.assetIndexMetadata)?.inspection)?.durationSeconds;
  return {
    title: String(asset?.displayName ?? (assetId || '声音素材')),
    digest: typeof source?.digest === 'string' ? source.digest as BlobDigest : undefined,
    mimeType: typeof source?.mimeType === 'string' && source.mimeType.startsWith('audio/') ? source.mimeType : undefined,
    size: typeof source?.byteLength === 'number' ? source.byteLength : undefined,
    seconds: typeof inspected === 'number' && Number.isFinite(inspected) && inspected > 0 ? inspected : 0,
  };
}

export async function readSceneAudioBytes(reader: AssetLibraryReader, digest: BlobDigest, size: number | undefined) {
  const bytes = await reader.read(digest);
  if (!bytes || (size !== undefined && bytes.byteLength !== size) || await browserBlobDigest(bytes) !== digest) {
    throw Error('声音素材不完整');
  }
  return bytes;
}

export async function sceneAudioWaveform(bytes: Uint8Array): Promise<number[]> {
  const context = new OfflineAudioContext(1, 1, 12000);
  const buffer = await context.decodeAudioData(new Uint8Array(bytes).buffer);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const peaks = Array.from({ length: 96 }, (_, index) => {
    const first = Math.floor(index / 96 * buffer.length), last = Math.floor((index + 1) / 96 * buffer.length);
    const step = Math.max(1, Math.floor((last - first) / 192));
    let peak = 0;
    for (const channel of channels) for (let sample = first; sample < last; sample += step) peak = Math.max(peak, Math.abs(channel[sample]!));
    return peak;
  });
  const scale = Math.max(.05, ...peaks);
  return peaks.map(peak => peak / scale);
}
