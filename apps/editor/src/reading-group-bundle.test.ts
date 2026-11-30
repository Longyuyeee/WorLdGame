import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  applyWebPlayerAppearance, captureWebReadingGroup, createProjectTemplate, defaultWebPlayerSkin,
  DEFAULT_WEB_PLAYER_APPEARANCE, isWebReadingGroupPresets, readWebPlayerAppearance, type CanonicalProject, type WebPlayerSkin,
} from '@world-studio/project-domain';
import { createBlobDigest, inspectUntrustedMedia, type BlobDigest } from '@world-studio/project-persistence';
import { choiceOptionProject, optionScope, otherOptionChoice, otherOptionScene } from './choice-option-test-fixture';
import { choiceEffectBranchKey } from './choice-option-effects';
import { applySkinImportPlan, defaultSkinChoices } from './player-skin-bundle';
import { buildReadingSelection } from './reading-selection-presets';
import { mediaInspectionToJson } from './media-inspection-client';
import { exportReadingGroupBundle, mapReadingGroupBranches, prepareReadingGroupBundle, readingGroupImportPlan, readReadingGroupBundle, restrictReadingGroup } from './reading-group-bundle';

const targetScope = { sceneId: otherOptionScene, choiceId: otherOptionChoice, optionId: 'station_left' };
const targetLook = { ...targetScope, optionId: 'station_right', appearance: { normal: { background: '#4d3711' } } };

async function fixture() {
  const story = choiceOptionProject(), skin = defaultWebPlayerSkin();
  const font = new Uint8Array(readFileSync('assets/skin-demo/letter-demo.woff2'));
  const digest = createBlobDigest(font), reader = { read: async (id: BlobDigest) => id === digest ? font : null };
  const sourceSkin: WebPlayerSkin = { ...skin, readingObjects: {
    dialogue: { appearance: { normal: { background: '#553355', font: 'asset:unselected' } } },
    choice: { appearance: { normal: { radius: 18, font: 'asset:letter' } }, choiceOptionLooks: [{ ...optionScope, appearance: { normal: { background: '#622446' } } }] },
  } };
  const inspection = mediaInspectionToJson(inspectUntrustedMedia(font, 'font/woff2', 'font'));
  const assets = ['letter', 'unselected'].map(assetId => ({ assetId, kind: 'font', displayName: assetId, source: { digest, byteLength: font.length, mimeType: 'font/woff2' }, assetIndexMetadata: { inspection } }));
  const source: CanonicalProject = { ...story, assets: { ...story.assets, assets } };
  const identity = createProjectTemplate('目标阅读', 'reading-target-test');
  const targetSkin: WebPlayerSkin = { ...skin, readingObjects: { choice: { appearance: { normal: { radius: 9 } }, choiceOptionLooks: [targetLook] } } };
  const target = applyWebPlayerAppearance({ ...story, manifest: { ...story.manifest, projectId: identity.manifest.projectId } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: targetSkin });
  const group = restrictReadingGroup(captureWebReadingGroup(sourceSkin, 'readinggroup_test', '一封来信'), { targets: ['choice'], parts: ['style', 'options'] });
  const bundle = await readReadingGroupBundle(await exportReadingGroupBundle(source, group, reader));
  const mapping = { [choiceEffectBranchKey(optionScope)]: { target: choiceEffectBranchKey(targetScope), options: { [optionScope.optionId]: targetScope.optionId } } };
  return { bundle, source, reader, target, targetSkin, mapping };
}

it('packages only scoped references, maps explicit choices and adopts selected fields without changing other options', async () => {
  const { bundle, target, targetSkin, mapping } = await fixture();
  expect(bundle.assets.map(row => row.assetId)).toEqual(['letter']);
  expect(bundle.group.scope).toEqual({ targets: ['choice'], parts: ['style', 'options'] });
  expect(bundle.group.objects.dialogue).toEqual({});
  expect(() => mapReadingGroupBranches(bundle, target, {})).toThrow('选择目标分支');
  const mapped = mapReadingGroupBranches(bundle, target, mapping);
  expect(mapped.objects.choice?.choiceOptionLooks?.[0]).toMatchObject(targetScope);
  const prepared = await prepareReadingGroupBundle(bundle, target, mapped, defaultSkinChoices(bundle, target), null);
  const result = buildReadingSelection(targetSkin, { group: prepared.group }, ['dialogue', 'choice'], ['style', 'options'], {
    choice: { fields: ['object.appearance.normal.radius'] },
  }, false).skin;
  const plan = readingGroupImportPlan(prepared, target, '目标组合', result), final = readWebPlayerAppearance(plan.previewProject)?.skin;
  expect(plan.inputs).toHaveLength(1);
  expect(plan.inputs[0]?.preservedFields?.fontScope).toBe('component');
  expect(final?.readingObjects?.choice?.appearance?.normal).toEqual({ radius: 9, font: `asset:${plan.inputs[0]?.assetId}` });
  expect(final?.readingObjects?.choice?.choiceOptionLooks).toEqual([targetLook, { ...targetScope, appearance: { normal: { background: '#622446' } } }]);
  expect(final?.readingObjects?.dialogue).toBeUndefined();
  expect(final?.readingGroupPresets?.[0]?.scope?.targets).toEqual(['choice']);
  expect(readWebPlayerAppearance(target)?.skin).toEqual(targetSkin);
  const stale = { ...target, scripts: { ...target.scripts, [otherOptionScene]: { ...target.scripts[otherOptionScene]!, statements: [] } } };
  expect(() => applySkinImportPlan(stale, plan)).toThrow('分支或选项已变化');
});

it('skips explicitly unmapped rows and can store a group without modifying the target reading appearance', async () => {
  const { bundle, target, targetSkin } = await fixture();
  const mapped = mapReadingGroupBranches(bundle, target, { [choiceEffectBranchKey(optionScope)]: { target: '', options: {} } });
  expect(mapped.objects.choice?.choiceOptionLooks).toBeUndefined();
  const prepared = await prepareReadingGroupBundle(bundle, target, mapped, { letter: { mode: 'fallback' } }, null);
  const plan = readingGroupImportPlan(prepared, target, '仅入库');
  const saved = readWebPlayerAppearance(plan.previewProject)?.skin;
  expect(plan.inputs).toHaveLength(0);
  expect(saved?.readingObjects).toEqual(targetSkin.readingObjects);
  expect(saved?.readingGroupPresets?.[0]?.objects.choice?.choiceOptionLooks).toBeUndefined();
});

it('transfers only recipe fields and their assets, and keeps an explicit inheritance reset after import', async () => {
  const { bundle, source, reader, target, targetSkin } = await fixture();
  const radius = 'object.appearance.normal.radius', background = 'object.appearance.normal.background';
  const group = { ...bundle.group, recipe: { merge: false, fields: { choice: [radius, background] } } };
  expect(isWebReadingGroupPresets([group])).toBe(true);
  expect(isWebReadingGroupPresets([{ ...group, recipe: { ...group.recipe, fields: { choice: ['object.__proto__.radius'] } } }])).toBe(false);
  const scoped = restrictReadingGroup(group, { targets: ['choice'], parts: ['style'] });
  const transfer = await readReadingGroupBundle(await exportReadingGroupBundle(source, scoped, reader));
  expect(transfer.assets).toEqual([]);
  expect(transfer.branches).toEqual([]);
  expect(transfer.group.recipe).toEqual(group.recipe);
  const prepared = await prepareReadingGroupBundle(transfer, target, mapReadingGroupBranches(transfer, target, {}), {}, null);
  const current: WebPlayerSkin = { ...targetSkin, readingObjects: { choice: { ...targetSkin.readingObjects?.choice,
    appearance: { normal: { radius: 9, background: '#125678', color: '#ddddff' } },
  } } };
  const result = buildReadingSelection(current, { group: prepared.group }, ['choice'], ['style'], {}, prepared.group.recipe!.merge);
  expect(result.skin.readingObjects?.choice?.appearance?.normal).toEqual({ radius: 18, color: '#ddddff' });
  expect(result.skin.readingObjects?.choice?.choiceOptionLooks).toEqual([targetLook]);
});
