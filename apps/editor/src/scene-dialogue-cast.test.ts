import { expect, it } from 'vitest';
import type { StoryStatement } from '@world-studio/story-core';
import { performanceFixture } from './performance-arrangement.fixture';
import { dialogueCast, dialoguePortraits, directActor } from './scene-dialogue-cast';
import { prepareSceneTimeline, sceneTimelineBlocks } from './scene-timeline-arrangement';

function example() {
  const base = performanceFixture();
  const pose = { x: 0, y: 0, width: 100, opacity: 100, visible: true, anchorX: 0, anchorY: 0 };
  const rig = (id: string, speakerId: string) => ({
    kind: 'character', assetId: id, assetIndexMetadata: { layeredPortrait: {
      schemaVersion: 1, bodyAssetId: 'actor',
      layers: [{ ...pose, assetId: 'actor', layerId: 'person', role: 'body' }, { ...pose, assetId: 'actor', layerId: 'lips', role: 'mouth' }],
      performance: { fadeMs: 0, mouth: { layerId: 'lips', imageAssetId: 'open', speakerId, cadenceMs: 120, sensitivity: 50, source: 'reveal' } },
    } },
  });
  const project = { ...base, assets: { ...base.assets, assets: [...base.assets.assets, { kind: 'character', assetId: 'open' },
    rig('quiet', 'q'), rig('angry', 'q'), rig('traveller', 't')] } };
  const statements: StoryStatement[] = [
    { kind: 'direction', id: 'first', command: 'show', summary: 'action=show slot=a asset=quiet x=74 y=97 facing=mirror' },
    { kind: 'direction', id: 'second', command: 'show', summary: 'action=show slot=b asset=traveller x=23 scale=1.2 motion=nod' },
    { kind: 'dialogue', id: 'ask', speakerId: 't', textId: 'w1', text: '到了吗？' },
    { kind: 'dialogue', id: 'reply', speakerId: 'q', textId: 'w2', text: '还没有。' },
    { kind: 'direction', id: 'leave', command: 'show', summary: 'action=hide slot=a' },
    { kind: 'dialogue', id: 'offstage', speakerId: 'q', textId: 'w3', text: '快点！' },
  ];
  const scene = { id: project.manifest.entrySceneId, title: '问路', statements };
  const blocks = sceneTimelineBlocks(statements);
  const catalog = dialoguePortraits(project, scene.id);
  return { catalog, project, blocks, scene, rows: dialogueCast(catalog, blocks, {}) };
}

it('matches the right speaker even when slot order differs, and respects exits', () => {
  const { rows } = example();
  expect(rows.map(row => row.matched?.slot)).toEqual(['b', 'a', undefined]);
  expect(rows[2]!.actors.map(actor => actor.slot)).toEqual(['b']);
});

it('changes an inherited reaction without rewriting the previous pose or moving the listener', () => {
  const { catalog, project, blocks, scene, rows } = example();
  const draft = directActor({}, blocks[1]!, rows[1]!.matched, 'a', { asset: 'angry', motion: 'shake' }, () => 'new');
  const after = dialogueCast(catalog, blocks, draft);
  expect(after[0]!.actors[0]!.assetId).toBe('quiet');
  expect(after[1]!.matched).toMatchObject({ assetId: 'angry', mirrored: true, x: 74, y: 97 });
  expect(after[1]!.actors[1]).toEqual(rows[1]!.actors[1]);
  const plan = prepareSceneTimeline(project, scene, blocks, draft, () => 'inserted');
  expect(plan.operations.map(op => op.kind)).toEqual(['insert']);
  expect(dialogueCast(catalog, sceneTimelineBlocks(plan.statements), {})[1]!.matched?.assetId).toBe('angry');
});

it('warns on ambiguous or missing mouths, and keeps a locked entrance intact', () => {
  const { catalog, scene } = example();
  const blocks = sceneTimelineBlocks(scene.statements, new Set(['second']));
  const row = dialogueCast(catalog, blocks, {})[0]!;
  const draft = directActor({}, blocks[0]!, row.matched, 'b', { asset: 'quiet' }, () => 'new');
  expect(draft.ask!.clips[0]!.id).toBe('new');
  expect(dialogueCast(catalog, blocks, draft).map(row => row.status)).toEqual(['未绑定', '多人同说', '随字显示']);
});
