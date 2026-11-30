import type { CanonicalProject } from '@world-studio/project-domain';
import { readSceneVoiceMarkers, type SceneVoiceMarker, type StoryScene, type StoryStatement } from '@world-studio/story-core';
import { inspectDirectiveArguments, type P0BatchOperation } from '@world-studio/story-language';
import { canonicalScriptWithStoryScene } from './canonical-project-adapter';

export interface SceneVoiceClip {
  readonly id: string;
  readonly from: string;
  readonly through: string;
  readonly asset: string;
  readonly volume: number;
  readonly markers: readonly SceneVoiceMarker[];
}

type ReadingLine = Extract<StoryStatement, {kind: 'narration' | 'dialogue'}>;
type AudioDirection = Extract<StoryStatement, {kind: 'direction'}>;

export function isSceneVoice(row: StoryStatement | undefined): boolean {
  return row?.kind === 'direction' && row.command === 'audio'
    && Object.hasOwn(inspectDirectiveArguments(row.summary).parameters, 'voiceFrom');
}

const isLine = (row: StoryStatement): row is ReadingLine => row.kind === 'dialogue' || row.kind === 'narration';

export function sceneVoiceAssets(project: CanonicalProject) {
  return project.assets.assets.flatMap(asset => {
    const id = asset.assetId ?? asset.id;
    return asset.kind === 'audio' && typeof id === 'string' ? [{ id, name: String(asset.displayName ?? id) }] : [];
  });
}

export function readSceneVoiceClips(scene: StoryScene): readonly SceneVoiceClip[] {
  return scene.statements.filter((row): row is AudioDirection => isSceneVoice(row)).map(row => {
    const parameters = inspectDirectiveArguments(row.summary).parameters;
    return {
      id: row.id,
      from: parameters.voiceFrom ?? '',
      through: parameters.voiceThrough ?? '',
      asset: parameters.asset ?? '',
      volume: Math.round(Number(parameters.volume ?? 1) * 100),
      markers: readSceneVoiceMarkers(parameters.voiceMarkers) ?? [],
    };
  });
}

/** A clip can keep playing through directions and waits, within one linear route. */
export function sceneVoiceSuccessors(scene: StoryScene, from: string): readonly ReadingLine[] {
  const start = scene.statements.findIndex(row => row.id === from && isLine(row));
  if (start < 0) return [];
  const lines: ReadingLine[] = [];
  for (const row of scene.statements.slice(start + 1)) {
    if (isLine(row)) lines.push(row);
    else if (row.kind !== 'direction' && row.kind !== 'wait') break;
  }
  return lines;
}

export function prepareSceneVoices(project: CanonicalProject, scene: StoryScene, original: readonly SceneVoiceClip[], draft: readonly SceneVoiceClip[], createId: (prefix: string) => string) {
  const script = project.scripts[scene.id]!;
  const assets = new Set(sceneVoiceAssets(project).map(row => row.id));
  const operations: P0BatchOperation[] = [];
  const statements = [...scene.statements];
  const lines = statements.filter(isLine);
  const index = new Map(lines.map((row, i) => [row.id, i]));
  const known = new Set(Object.values(project.scripts).flatMap(row => row.statements.map(step => step.id)));
  for (const clip of original) {
    if (draft.some(row => row.id === clip.id)) continue;
    operations.push({ kind: 'delete', statementId: clip.id });
    statements.splice(statements.findIndex(row => row.id === clip.id), 1);
  }
  for (const clip of draft) {
    const prior = original.find(row => row.id === clip.id);
    if (JSON.stringify(prior) === JSON.stringify(clip)) continue;
    const first = index.get(clip.from);
    const last = index.get(clip.through);
    if (first === undefined || last === undefined || !sceneVoiceSuccessors(scene, clip.from).some(line => line.id === clip.through)) {
      throw Error('跨句配音需要在同一条剧情路线中选择至少两句连续台词。');
    }
    if (draft.some(other => other.id !== clip.id && (index.get(other.from) ?? Infinity) <= last && (index.get(other.through) ?? -1) >= first)) {
      throw Error('这些台词已被另一段跨句配音使用，请调整两段的范围。');
    }
    if (!assets.has(clip.asset)) throw Error('请为跨句配音选择音频素材。');
    if (!Number.isInteger(clip.volume) || clip.volume < 0 || clip.volume > 100) throw Error('配音音量请输入 0 至 100 的整数。');
    const encoded = encodeURIComponent(JSON.stringify(clip.markers));
    if (!readSceneVoiceMarkers(encoded)) throw Error('请补全词标记，词句最多 32 个字，时间须为 0 至 3600000 毫秒。');
    for (const marker of clip.markers) {
      if (!lines.slice(first, last + 1).some(line => line.id === marker.line && line.text.includes(marker.phrase))) {
        throw Error('词标记需要填写所选台词里实际出现的词句。');
      }
      if (marker.sound && !assets.has(marker.sound)) throw Error('词标记所用的音效已缺失，请重新选择。');
    }
    const summary = [
      'action=play', `asset=${clip.asset}`, 'bus=voice', `volume=${clip.volume / 100}`,
      `voiceFrom=${clip.from}`, `voiceThrough=${clip.through}`, ...(clip.markers.length ? [`voiceMarkers=${encoded}`] : []),
    ].join(' ');
    const id = prior?.id ?? createId('scene_voice');
    if (!prior && (!id || known.has(id))) throw Error('配音标识重复，请重新打开时间轴。');
    known.add(id);
    const row: AudioDirection = {kind: 'direction', id, command: 'audio', summary};
    const previous = statements.findIndex(step => step.id === id);
    const old = previous >= 0 ? statements.splice(previous, 1)[0] : undefined;
    const position = statements.findIndex(step => step.id === clip.from);
    const afterId = statements[position - 1]?.id ?? scene.id;
    if (!old) operations.push({ kind: 'insert', afterId, node: { kind: 'directive', id, command: 'audio', argumentsRaw: summary } });
    else {
      if (position !== previous) operations.push({ kind: 'move', statementId: id, afterId });
      if (old.kind === 'direction' && old.summary !== summary) operations.push({ kind: 'update', statementId: id, patch: { argumentsRaw: summary } });
    }
    statements.splice(position, 0, row);
  }
  if (!operations.length) return { operations, project };
  return { operations, project: { ...project, scripts: { ...project.scripts, [scene.id]: canonicalScriptWithStoryScene(script, {...scene, statements}) } } };
}
