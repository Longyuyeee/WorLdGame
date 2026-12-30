import type { AudioClipRange } from '@world-studio/story-core';

interface ClipPlayback {
  prepare(): boolean;
  replay(): void;
  dispose(): void;
}

const clips = new WeakMap<HTMLAudioElement, ClipPlayback>();

export const preparePlayerAudioClip = (element: HTMLAudioElement): boolean => clips.get(element)?.prepare() ?? true;

export function replayPlayerAudioClip(element: HTMLAudioElement): boolean {
  const clip = clips.get(element);
  clip?.replay();
  return !!clip;
}

export function disposePlayerAudioClip(element: HTMLAudioElement): void {
  clips.get(element)?.dispose();
  clips.delete(element);
}

export function attachPlayerAudioClip(element: HTMLAudioElement, range: AudioClipRange, loop: boolean,
  resume: () => void, ended: () => void,
  saved?: {readonly elapsed:number; readonly ended:boolean}): void {
  if (clips.has(element)) return;
  const start = range.from / 1000;
  const end = () => Math.min(range.to / 1000, Number.isFinite(element.duration) ? element.duration : Infinity);
  let initialized = false, complete = !!saved?.ended && !loop, playAfterSeek = false;
  if (complete) element.dataset.playerPlayback = 'ended';
  let position = saved ? Math.max(start, Math.min(range.to, saved.elapsed) / 1000) : start;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const finish = () => {
    complete = true;
    ended();
    if (!element.paused) element.pause();
  };
  const seekToStart = (play: boolean) => {
    playAfterSeek = play;
    element.currentTime = start;
    if (play && !element.seeking) {
      playAfterSeek = false;
      resume();
    }
  };
  const prepare = (): boolean => {
    if (complete || element.readyState < 1) return false;
    if (!initialized) {
      initialized = true;
      if (end() <= start) { finish(); return false; }
      if (position >= end()) {
        if (!loop) { finish(); return false; }
        position = start;
      }
      if (Math.abs(element.currentTime - position) > .001) {
        // The caller starts playback after the seek commits.
        playAfterSeek = true;
        element.currentTime = position;
        if (!element.seeking) playAfterSeek = false;
      }
    }
    return !element.seeking;
  };
  const schedule = () => {
    clearTimeout(timer);
    if (complete || !initialized || element.paused || element.seeking || element.readyState < 2) return;
    const remaining = end() - element.currentTime;
    if (remaining <= .001) {
      if (loop) seekToStart(false);
      else finish();
      return;
    }
    // Use the media clock for the cut. A stalled stream can wake the timer
    // without having reached the boundary.
    timer = setTimeout(schedule, Math.min(2000, Math.max(8, remaining * 1000 / element.playbackRate)));
  };
  const seeked = () => {
    if (playAfterSeek) { playAfterSeek = false; if (element.paused) resume(); }
    schedule();
  };
  const metadata = () => { if (prepare() && element.paused) resume(); };
  const naturalEnd = () => {
    clearTimeout(timer);
    if (complete) return;
    if (loop && end() > start) seekToStart(true);
    else finish();
  };
  const listeners = { loadedmetadata: metadata, seeked, ended: naturalEnd,
    playing: schedule, timeupdate: schedule, pause: schedule, ratechange: schedule, seeking: schedule };
  for (const [event, listener] of Object.entries(listeners)) element.addEventListener(event, listener);
  clips.set(element, {
    prepare,
    replay: () => {
      position = start;
      complete = false;
      if (element.readyState < 1 || end() <= start) { initialized = false; return; }
      initialized = true;
      seekToStart(true);
    },
    dispose: () => {
      clearTimeout(timer);
      for (const [event, listener] of Object.entries(listeners)) element.removeEventListener(event, listener);
    },
  });
}
