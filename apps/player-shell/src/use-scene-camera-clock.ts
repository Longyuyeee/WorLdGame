import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RuntimeSceneV1 } from '@world-studio/project-compiler';
import type { JsonObject } from '@world-studio/project-domain';
import type { PlayerCoreEffectSnapshotV1 } from '@world-studio/player-core';
import type { SceneCameraPosition } from './scene-playback-position';

interface CameraCue {
  readonly at: number;
  readonly effect: PlayerCoreEffectSnapshotV1;
}

function scheduledCameras(scene: RuntimeSceneV1 | undefined): readonly CameraCue[] {
  return (scene?.instructions ?? []).flatMap(instruction => {
    const { command, parameters, sceneAtMilliseconds: at } = instruction.operands;
    if (instruction.opcode !== 'direction' || command !== 'camera' || typeof at !== 'number'
      || !parameters || typeof parameters !== 'object' || Array.isArray(parameters)) return [];
    const { action, x, y, zoom, rotation, duration, easing } = parameters as JsonObject;
    if (action !== 'move' && action !== 'reset') return [];
    const payload = Object.fromEntries(Object.entries({ action, x, y, zoom, rotation, duration, easing })
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    return [{ at, effect: {
      effectId: `scene_camera.${instruction.instructionId}`, descriptorId: instruction.instructionId,
      channel: 'camera', kind: `camera.${action}`, payload, policy: 'pure' as const, awaitMode: 'detached' as const,
    } }];
  }).sort((a,b) => a.at-b.at);
}

interface VisitClock {
  readonly visit: string;
  readonly cues: readonly CameraCue[];
  elapsed: number;
  next: number;
  source: string | undefined;
  recent: CameraCue | undefined;
  active: boolean;
  started: number | undefined;
}

/** One foreground clock per visit. Only authored trigger times wake the player. */
export function useSceneCameraClock(scene: RuntimeSceneV1 | undefined, visit: string | undefined, running: boolean, source: string | undefined, resume: SceneCameraPosition | undefined) {
  const cues = useMemo(() => scheduledCameras(scene), [scene]);
  const clockRef = useRef<VisitClock | undefined>(undefined);
  const [result, publish] = useState<{visit: string; source: string | undefined; recent: CameraCue; active: boolean}>();

  useLayoutEffect(() => {
    if (!visit || !cues.length) {
      clockRef.current = undefined;
      return;
    }
    const previous = clockRef.current;
    let clock = previous;
    if (!clock || clock.visit!==visit || clock.cues!==cues) {
      const recovered = resume?.recentCueId == null ? -1 : cues.findIndex(cue=>cue.effect.descriptorId===resume.recentCueId && cue.at<=resume.elapsed);
      const recent = cues[recovered];
      clock = { visit,cues,elapsed:resume?.elapsed??0,next:recovered+1,source,recent,
        active:!!recent&&!!resume?.active,started:undefined };
      publish(recent?{visit,source,recent,active:clock.active}:undefined);
    }
    clockRef.current = clock;
    if (clock.source !== source) {
      clock.source = source;
      clock.active = false;
      if (clock.recent) publish({visit,source,recent:clock.recent,active:false});
    }
    if (!running) return;

    const started = performance.now();
    clock.started = started;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const elapsed = clock.elapsed + performance.now() - started;
      let due: CameraCue | undefined;
      for (; clock.next < cues.length && cues[clock.next]!.at <= elapsed; clock.next++) due = cues[clock.next];
      if (due) {
        clock.recent = due;
        clock.active = true;
        publish({visit,source,recent:due,active:true});
      }
      const next = cues[clock.next];
      if (next) timer = setTimeout(tick, Math.max(1, Math.ceil(next.at - elapsed)));
    };
    tick();
    return () => {
      clearTimeout(timer);
      clock.elapsed += performance.now() - started;
      clock.started = undefined;
    };
  }, [cues,visit,running,source,resume]);

  const capture = useCallback((owner: string | undefined): SceneCameraPosition | undefined => {
    const clock = clockRef.current;
    if (!clock || clock.visit!==owner) return undefined;
    const elapsed = Math.min(86_400_000,Math.floor(clock.elapsed+(clock.started===undefined?0:performance.now()-clock.started)));
    return {elapsed,recentCueId:clock.recent?.effect.descriptorId??null,active:clock.active};
  },[]);
  const recent = result && result.visit === visit && cues.includes(result.recent) ? result : undefined;
  return { recent: recent?.recent, camera: recent?.active && recent.source === source ? recent.recent.effect : undefined, capture };
}
