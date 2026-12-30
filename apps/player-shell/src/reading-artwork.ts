import type { PlayerCoreSnapshotV1 } from "@world-studio/player-core";
import { primeOrdinaryCanvas } from "./native-atlas";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

type Sources = ReadonlyMap<string, PlayerMediaAssetSourceV1>;

// Only follow the straight path to the next reading stop. Never evaluate a branch
// or dispatch a direction to predict its result.
export function upcomingPortraits(
  steps: readonly { opcode: string; operands: { readonly [key:string]: unknown } }[],
  start: number,
  sources: Sources,
  defaults: ReadonlyMap<string,string>,
) {
  const urls = new Set<string>();
  for (const step of steps.slice(start, start + 12)) {
    if (step.opcode !== "direction") break;
    const { command, parameters } = step.operands;
    if (command !== "show" || !parameters || typeof parameters !== "object" || !("asset" in parameters)) continue;
    const id = parameters.asset;
    if (typeof id !== "string") continue;
    const image = sources.get(defaults.get(id) ?? id);
    if (image?.canvasSampling && !image.atlas) urls.add(image.url);
    if (urls.size === 2) break;
  }
  return [...urls];
}

export function restoredArtwork(snapshot: PlayerCoreSnapshotV1, sources: Sources) {
  const urls = new Set<string>();
  for (const effect of snapshot.effects.active) {
    if (!effect.kind.startsWith("background.") && !effect.kind.startsWith("show.")) continue;
    const id = effect.payload.asset;
    const image = typeof id === "string" ? sources.get(id) : undefined;
    if (image?.canvasSampling && !image.atlas) urls.add(image.url);
    if (urls.size === 3) break;
  }
  return [...urls];
}

// Decode sequentially. If we leave the line during a decode, let that one
// operation settle and discard it rather than cancelling a shared bitmap.
export function primeReadingArtwork(urls: readonly string[]) {
  let closed = false;
  const leases: (() => void)[] = [];
  const ready = (async () => {
    for (const url of urls) {
      if (closed) break;
      const release = await primeOrdinaryCanvas(url);
      if (closed) release?.();
      else if (release) leases.push(release);
    }
  })();
  function release() {
    closed = true;
    for (const free of leases.splice(0)) free();
  }
  return { release, ready };
}
