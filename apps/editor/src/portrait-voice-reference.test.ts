import { expect, it } from 'vitest';
import { isPortraitMouthMarks } from '@world-studio/project-domain';
import { portraitVoiceBars, portraitVoiceMarks, portraitVoiceReference } from './portrait-voice-reference';
import { performanceFixture } from './performance-arrangement.fixture';

it('uses the scene recording and its estimated entry before the localized single-line fallback', () => {
  const base = performanceFixture(), sceneId = base.manifest.entrySceneId, locale = base.manifest.defaultLocale;
  const project = { ...base, assets: { ...base.assets, assets: [
    { assetId: 'voice', kind: 'audio', displayName: '整段录音' },
    { assetId: 'voice_locale', kind: 'audio', localeVariantOf: 'voice', locale, displayName: '整段译配' },
    { assetId: 'voice_one', kind: 'audio', voiceTextId: 'second_words', displayName: '单句录音' },
    { assetId: 'outside_default', kind: 'audio', voiceTextId: 'outside_words', displayName: '无语言录音' },
    { assetId: 'outside_locale', kind: 'audio', voiceTextId: 'outside_words', locale, displayName: '当前语言录音' },
  ] }, scripts: { ...base.scripts, [sceneId]: { ...base.scripts[sceneId]!, statements: [
    { id: 'recording', kind: 'direction', command: 'audio', summary: 'action=play bus=voice asset=voice voiceFrom=first voiceThrough=second' },
    { id: 'first', kind: 'narration', textId: 'first_words', text: '一句。' },
    { id: 'wait', kind: 'wait', duration: '500ms' },
    { id: 'second', kind: 'narration', textId: 'second_words', text: '两句。' },
    { id: 'outside', kind: 'narration', textId: 'outside_words', text: '录音片段以外。' },
  ] } } };
  expect(portraitVoiceReference(project, sceneId, 'first_words')).toMatchObject({ kind: 'scene', offset: 0 });
  expect(portraitVoiceReference(project, sceneId, 'second_words')).toMatchObject({ title: '整段译配', kind: 'scene', offset: 1700 });
  expect(portraitVoiceReference(project, sceneId, 'outside_words')).toMatchObject({ title: '当前语言录音', kind: 'line', offset: 0 });
});

it('extracts intervals in line time from the selected recording region', () => {
  const wave = { frames: Float32Array.of(0, 1, 1, 0, 1, 0), peak: 1 };
  expect(portraitVoiceMarks(wave, 75, 300, 55)).toEqual({ marks: [{ at: 0, duration: 75 }, { at: 125, duration: 50 }], truncated: false });
  expect(portraitVoiceMarks(wave, 125, 75, 55).marks).toEqual([]);
  expect(portraitVoiceMarks(wave, 1000, 300, 55).marks).toEqual([]);
  expect(portraitVoiceBars(wave, 50, 100, 2)).toEqual([1, 1]);
  expect(portraitVoiceBars(wave, 250, 100, 2)).toEqual([0, 0]);
});

it('splits long intervals into valid marks and reports when maximum marks are reached', () => {
  const sustained = { frames: new Float32Array(121).fill(1), peak: 1 };
  const result = portraitVoiceMarks(sustained, 25, 6000, 55);
  expect(result.marks).toEqual([{ at: 0, duration: 5000 }, { at: 5000, duration: 1000 }]);
  const pulses = { frames: Float32Array.from({ length: 100 }, (_, i) => i % 2), peak: 1 };
  const cut = portraitVoiceMarks(pulses, 0, 5000, 55);
  expect(cut.truncated).toBe(true);
  expect(cut.marks).toHaveLength(32);
  expect(isPortraitMouthMarks(cut.marks)).toBe(true);
});
