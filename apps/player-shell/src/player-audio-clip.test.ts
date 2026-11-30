import { expect, it, vi } from 'vitest';
import { attachPlayerAudioClip, disposePlayerAudioClip, preparePlayerAudioClip, replayPlayerAudioClip } from './player-audio-clip';

it('seeks to the retained range, ends once, and can replay the same slice or loop within it', () => {
  for (const loop of [false, true]) {
    const audio = document.createElement('audio');
    let paused = false;
    Object.defineProperties(audio, { duration: { value: 2 }, readyState: { value: 4 }, paused: { get: () => paused } });
    audio.pause = vi.fn(() => { paused = true; });
    const start = vi.fn(), end = vi.fn();
    attachPlayerAudioClip(audio, { from: 300, to: 900 }, loop, start, end);
    expect(preparePlayerAudioClip(audio)).toBe(true);
    expect(audio.currentTime).toBe(0.3);
    audio.currentTime = 0.9;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(end).toHaveBeenCalledTimes(loop ? 0 : 1);
    expect(paused).toBe(!loop);
    if (loop) expect(audio.currentTime).toBe(0.3);
    else {
      expect(preparePlayerAudioClip(audio)).toBe(false);
      expect(replayPlayerAudioClip(audio)).toBe(true);
      expect(start).toHaveBeenCalledOnce();
      expect(audio.currentTime).toBe(0.3);
    }
    disposePlayerAudioClip(audio);
  }
});
