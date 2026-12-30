import { expect, it } from 'vitest';
import { loadProject, saveProject, webProjectSourceForRuntime } from '@world-studio/project-domain';
import type { StoryScene } from '@world-studio/story-core';
import { canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceFixture } from './performance-arrangement.fixture';
import {
  captureSceneFragment, fragmentConflicts, fragmentDurations, fragmentSelection, readSceneFragments, takeSceneFragment, writeSceneFragments,
  type FragmentTimeline, type FragmentTrack,
} from './scene-performance-fragments';
import { prepareSceneTimeline, sceneTimelineBlocks, sceneTimelineEstimate, sceneTimelineTiming } from './scene-timeline-arrangement';

it('round-trips a scene fragment and adopts only selected tracks on remapped lines, retaining the target script', () => {
  const base = performanceFixture();
  const project = { ...base, assets: { ...base.assets, assets: [...base.assets.assets,
    { assetId: 'bell', kind: 'audio', displayName: '月台钟' }, { assetId: 'echo', kind: 'audio', displayName: '走廊回声' },
  ] } };
  const line = (id: string, text: string) => ({ id, text, textId: `${id}_words`, kind: 'narration' as const });
  const source: StoryScene = { id: 'source', title: '月台', statements: [
    { kind: 'direction', id: 'bg_cue', command: 'background', summary: 'action=set asset=bg' },
    { kind: 'wait', id: 'before_camera', duration: '200ms' },
    { kind: 'direction', id: 'camera', command: 'camera', summary: 'action=move zoom=1.2 duration=100ms' },
    line('source_first', '玻璃上有人影。'),
    { kind: 'wait', id: 'before_bell', duration: '100ms' },
    { kind: 'direction', id: 'sound', command: 'audio', summary: 'action=play asset=bell bus=sfx' },
    line('source_second', '远处传来钟声。'),
  ] };
  const original: FragmentTimeline = { timing: {}, voices: [], cameras: [
    { id: 'fixed_camera', command: 'camera', at: 350, parameters: { action: 'reset' } },
  ] };
  const sourceBlocks = sceneTimelineBlocks(source.statements);
  const fragment = captureSceneFragment(project, source.title, '钟声', sourceBlocks, original,
    sceneTimelineEstimate(source.statements, sourceBlocks, {}), new Set(['background', 'camera', 'audio']));
  const stored = loadProject(saveProject(writeSceneFragments(project, [fragment])));
  expect(readSceneFragments(stored)).toEqual([fragment]);
  expect(webProjectSourceForRuntime(stored)).toEqual(project);

  const id = project.manifest.entrySceneId;
  const destination: StoryScene = { id, title: '档案室', statements: [
    line('target_first', '我推开门。'), line('target_second', '墙上映出一道裂痕。'), line('target_third', '走廊尽头有回声。'),
    { kind: 'end', id: 'end', endingName: '完成' },
  ] };
  const blocks = sceneTimelineBlocks(destination.statements);
  const estimates = sceneTimelineEstimate(destination.statements, blocks, {});
  const timeline = { timing: {}, voices: [], cameras: [] };
  const tracks = new Set<FragmentTrack>(['camera', 'audio']);
  expect(fragmentSelection(fragment, tracks)).toMatchObject({ assetIds: ['bell'], count: 3 });
  const mapping = { lines: { source_first: 'target_second', source_second: 'target_third' },
    assets: { bell: 'echo' }, slots: {}, phrases: {}, shift: 150 };
  let serial = 0;
  const take = (options = mapping) => takeSceneFragment(project, fragment, tracks, options, blocks, estimates, timeline, () => `new_${++serial}`);
  const revision = take();
  expect(timeline).toEqual({ timing: {}, voices: [], cameras: [] });
  expect(sceneTimelineTiming(blocks[0]!, revision.timing).clips).toEqual([]);
  expect(sceneTimelineTiming(blocks[1]!, revision.timing).clips).toEqual([
    expect.objectContaining({ command: 'camera', at: 350 }),
  ]);
  expect(sceneTimelineTiming(blocks[2]!, revision.timing).clips).toEqual([
    expect.objectContaining({ command: 'audio', at: 250, parameters: expect.objectContaining({ asset: 'echo' }) }),
  ]);
  const key = fragmentDurations('source_first', fragment.anchors[0]!.cues.find(c => c.command === 'camera')!)[0]!.key;
  const reuse = (ms:string, replace:boolean) => takeSceneFragment(project, fragment, new Set(['camera']),
    {...mapping, durations:{[key]:ms}, replace}, blocks, estimates, revision, () => `reuse_${++serial}`);
  expect(sceneTimelineTiming(blocks[1]!, reuse('680',true).timing).clips.map(c=>c.parameters.duration)).toEqual(['680ms']);
  expect(sceneTimelineTiming(blocks[1]!, reuse('',false).timing).clips.map(c=>c.parameters.duration)).toEqual(['100ms','100ms']);
  expect(()=>reuse('-2',true)).toThrow('整数毫秒');
  expect(readSceneFragments(stored)).toEqual([fragment]);
  expect(revision.cameras[0]!.at).toBe(estimates.get('target_second')!.start + 500);
  const candidate = { ...project, scripts: { ...project.scripts, [id]: canonicalScriptWithStoryScene(project.scripts[id]!, destination) } };
  const applied = prepareSceneTimeline(candidate, destination, blocks, revision.timing, prefix => `${prefix}_${++serial}`);
  expect(applied.project.scripts[id]!.statements.filter(step => step.kind === 'narration')).toEqual(destination.statements.slice(0, 3));
  expect(() => take({ ...mapping, lines: { ...mapping.lines, source_second: 'target_second' } })).toThrow('按台词顺序');
  expect(() => take({ ...mapping, assets: { bell: 'bg' } })).toThrow('同类型');
  expect(() => take({ ...mapping, shift: -300 })).toThrow('平移');
});

it('remaps character slots and voice marker dependencies while keeping offsets inside the recording', () => {
  const base = performanceFixture();
  const project = { ...base, assets: { ...base.assets, assets: [...base.assets.assets,
    { assetId: 'recording', kind: 'audio' }, { assetId: 'different_recording', kind: 'audio' },
    { assetId: 'bell', kind: 'audio' }, { assetId: 'echo', kind: 'audio' },
  ] } };
  const lines = (prefix: string): ReadonlyArray<StoryScene['statements'][number]> => [
    { kind: 'narration', id: `${prefix}_a`, textId: `${prefix}_words_a`, text: '灯亮了。' },
    { kind: 'narration', id: `${prefix}_b`, textId: `${prefix}_words_b`, text: '门开了。' },
  ];
  const statements: StoryScene['statements'] = [
    { kind: 'direction', id: 'actor_enter', command: 'show', summary: 'action=show asset=actor slot=primary' },
    ...lines('source'),
  ];
  const timeline: FragmentTimeline = { timing: {}, cameras: [], voices: [
    { id: 'voice', from: 'source_a', through: 'source_b', asset: 'recording', volume: 85,
      markers: [{ line: 'source_b', phrase: '开了', at: 1700, sound: 'bell' }] },
  ] };
  const blocks = sceneTimelineBlocks(statements), estimates = sceneTimelineEstimate(statements, blocks, {});
  const tracks = new Set<FragmentTrack>(['show', 'voice']);
  expect(captureSceneFragment(project, '月台', '半段', blocks.slice(0, 1), timeline, estimates, tracks).voices).toEqual([]);
  const fragment = captureSceneFragment(project, '月台', '开门', blocks, timeline, estimates, tracks);
  const destination = lines('target'), targets = sceneTimelineBlocks(destination);
  let serial = 0;
  const result = takeSceneFragment(project, fragment, tracks, {
    lines: { source_a: 'target_a', source_b: 'target_b' }, assets: { recording: 'different_recording', bell: 'echo' },
    slots: { primary: 'visitor' }, phrases: { 'voice:0': '门开' }, shift: 150,
  }, targets, sceneTimelineEstimate(destination, targets, {}), { timing: {}, cameras: [], voices: [] }, () => `new_${++serial}`);
  expect(sceneTimelineTiming(targets[0]!, result.timing).clips[0]).toMatchObject({ command: 'show', at: 150, parameters: { slot: 'visitor' } });
  expect(result.voices[0]).toMatchObject({ asset: 'different_recording', from: 'target_a', through: 'target_b', volume: 85,
    markers: [{ line: 'target_b', phrase: '门开', at: 1700, sound: 'echo' }] });
});

it('only replaces the mapped actor and ordinary cameras on the target line', () => {
  const actor=(slot:string)=>({id:slot,command:'show' as const,at:0,parameters:{slot,action:'hide'}});
  const camera={id:'cam',command:'camera' as const,at:0,parameters:{action:'move'}};
  const effect={...camera,id:'fx',parameters:{action:'effect'}};
  const existing=[actor('main'),actor('left'),camera,effect];
  expect(fragmentConflicts(existing,[actor('main'),camera],{main:'left'})).toEqual([actor('left'),camera]);
  expect(fragmentConflicts(existing,[effect],{})).toEqual([]);
});
