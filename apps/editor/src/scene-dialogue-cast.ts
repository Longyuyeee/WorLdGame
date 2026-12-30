import {
  layeredPortraitBindings, layeredPortraitDefaults, layeredPortraitOf, portraitMouthCues, type CanonicalProject,
} from '@world-studio/project-domain';
import type { StoryStatement } from '@world-studio/story-core';
import { performanceRaw, type PerformanceCue } from './performance-arrangement';
import { clearSimplePerformanceMotion } from './performance-objects';
import { compilePreviewStageTimeline, resolvePreviewCharacterGeometry, type PreviewVisualLayerPlan } from './preview-media-runtime';
import {
  reviseSceneTimeline, sceneTimelineTiming, SCENE_TIMELINE_MAX_CLIPS, type SceneTimelineBlock, type SceneTimelineDraft,
} from './scene-timeline-arrangement';

export function dialoguePortraits(project: CanonicalProject, sceneId: string) {
  const defaults = layeredPortraitDefaults(layeredPortraitBindings(project), sceneId);
  const assets = new Map(project.assets.assets.map(asset => [String(asset.assetId ?? asset.id), asset]));
  const looks = new Map<string, { label: string; effective: string; speaker?: string; rhythm?: string }>();
  for (const [id, asset] of assets) {
    if (asset.kind !== 'character') continue;
    const effective = defaults.get(id) ?? id;
    const portrait = layeredPortraitOf(assets.get(effective) ?? asset);
    const mouth = portrait?.performance?.mouth;
    const label = String(asset.displayName ?? id);
    const layer = portrait?.layers.find(layer => layer.layerId === mouth?.layerId);
    const usable = mouth && layer?.visible && layer.opacity > 0 && assets.has(mouth.imageAssetId) && assets.has(layer.assetId);
    looks.set(id, { label, effective, ...(usable ? {
      speaker: mouth.speakerId, rhythm: { reveal: '随字显示', text: '文字节奏', voice: '跟随配音' }[mouth.source],
    } : {}) });
  }
  const names = new Map(project.characters.characters.map(row => [row.id, String(row.displayName ?? row.id)]));
  const marked = new Set(portraitMouthCues(project).filter(cue => cue.sceneId === sceneId)
    .map(cue => JSON.stringify([cue.textId, cue.portraitAssetId])));
  return { looks, names, marked };
}

// Use the same local stage simulation as the inspector. Locked cues still affect the cast,
// but never become editable just because they supply the current pose.
export function dialogueCast(catalog: ReturnType<typeof dialoguePortraits>, blocks: readonly SceneTimelineBlock[], draft: SceneTimelineDraft) {
  const steps: StoryStatement[] = [];
  const lines = blocks.flatMap((block, index) => {
    for (const step of block.locked) if (step.command === 'show') steps.push(step);
    for (const cue of [...sceneTimelineTiming(block, draft).clips].sort((a, b) => a.at - b.at)) {
      if (cue.command === 'show') steps.push({ kind: 'direction', command: 'show', id: cue.id, summary: performanceRaw(cue.parameters) });
    }
    steps.push(block.line);
    return block.line.kind === 'dialogue' ? [{ block, line: block.line, number: index + 1, at: steps.length - 1 }] : [];
  });
  const stage = compilePreviewStageTimeline(steps);
  return lines.map(({ block, line, number, at }) => {
    const actors = stage[at]!.characters.filter(layer => !layer.exiting).map(layer => {
      const look = catalog.looks.get(layer.assetId);
      return { ...layer, slot: layer.slot ?? 'primary', look, label: look?.label ?? layer.assetId };
    });
    const speaker = catalog.names.get(line.speakerId) ?? line.speakerId;
    const matches = actors.filter(actor => actor.look?.speaker === line.speakerId);
    const matched = matches.length === 1 ? matches[0] : undefined;
    const marked = matched && catalog.marked.has(JSON.stringify([line.textId, matched.look?.effective]));
    const status = matched ? (marked ? '逐句口型' : matched.look!.rhythm!) :
      matches.length ? '多人同说' : actors.length ? '未绑定' : '未见入场';
    const guidance = matched ? '其余位置不会跟随本句开口。' : matches.length
      ? '多个位置绑定同一说话人，会同时开口。请核对听者的立绘。'
      : actors.length ? '未找到对应的分层口型。可以保留原画，或选择带口型的立绘。'
        : '本场还没有人物入场。可保留画外音或从上一场接续。';
    return { block, line, number, actors, speaker, status, guidance, matched };
  });
}

export type DialogueRow = ReturnType<typeof dialogueCast>[number];
export type CastEdit = { asset?: string; x?: string; y?: string; scale?: string; motion?: string; exit?: boolean };

export function directActor(draft: SceneTimelineDraft, block: SceneTimelineBlock, actor: PreviewVisualLayerPlan | undefined,
  slot: string, edit: CastEdit, allocate: () => string): SceneTimelineDraft {
  const timing = sceneTimelineTiming(block, draft);
  const current = timing.clips.find(cue => cue.command === 'show' && cue.id === actor?.statementId);
  const replace = edit.asset && edit.asset !== actor?.assetId;
  const reuse = current && !edit.exit && (!replace || (current.parameters.action ?? 'show') === 'show');
  if (!reuse && timing.clips.length >= SCENE_TIMELINE_MAX_CLIPS) throw Error('本句已有 24 个动作，请先移除一个动作。');
  const pose = actor ? resolvePreviewCharacterGeometry(actor) : { x: 50, y: 100, scale: 1, anchorX: 0.5, anchorY: 1 };
  let parameters: Record<string, string>;
  if (reuse) parameters = { ...current.parameters };
  else if (edit.exit) parameters = { action: 'hide', slot };
  else if (replace) {
    parameters = { action: 'show', slot, ...Object.fromEntries(Object.entries(pose).map(([key, value]) => [key, String(value)])) };
    if (actor?.mirrored) parameters.facing = 'mirror';
    if (actor?.z !== undefined) parameters.z = String(actor.z);
  } else parameters = { action: 'move', slot, x: String(pose.x), y: String(pose.y), duration: '0ms' };
  if (edit.asset) parameters.asset = edit.asset;
  if (edit.x !== undefined) parameters.x = edit.x;
  if (edit.y !== undefined) parameters.y = edit.y;
  if (edit.scale !== undefined) parameters.scale = edit.scale;
  if (edit.motion) {
    if (parameters.motionHandoff === 'keep') delete parameters.motionHandoff;
    parameters.motion = edit.motion;
    if (edit.motion === 'none') parameters = clearSimplePerformanceMotion(parameters);
    else {
      parameters.motionDuration ??= '480ms';
      parameters.motionLoop ??= 'false';
    }
  }
  const next: PerformanceCue = { command: 'show', id: reuse ? current.id : allocate(), at: reuse ? current.at : timing.span, parameters };
  const clips = reuse ? timing.clips.map(cue => cue === current ? next : cue) : [...timing.clips, next];
  return reviseSceneTimeline(draft, block, { ...timing, clips });
}
