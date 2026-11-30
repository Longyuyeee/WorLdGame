import type { CanonicalProject } from '@world-studio/project-domain';
import { inspectDirectiveArguments, SCENE_CAMERA_MAX_TIME, type P0BatchOperation } from '@world-studio/story-language';
import type { StoryScene, StoryStatement } from '@world-studio/story-core';
import { canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceRaw, type PerformanceCue } from './performance-arrangement';

type Direction = Extract<StoryStatement,{kind:'direction'}>;

export function isSceneFixedCamera(row: StoryStatement | undefined): boolean {
  return row?.kind === 'direction' && row.command === 'camera'
    && inspectDirectiveArguments(row.summary).parameters.sceneAt !== undefined;
}

export function readSceneFixedCameras(scene: StoryScene): readonly PerformanceCue[] {
  return scene.statements.filter((row): row is Direction => isSceneFixedCamera(row)).map(row => {
    const { sceneAt, ...parameters } = inspectDirectiveArguments(row.summary).parameters;
    const at = Number(sceneAt?.slice(0, -2));
    return {id:row.id,command:'camera',at:Number.isSafeInteger(at) ? at : 0,parameters};
  });
}

export function prepareSceneFixedCameras(project: CanonicalProject, scene: StoryScene, original: readonly PerformanceCue[], cameras: readonly PerformanceCue[], createId: (prefix: string) => string) {
  const operations: P0BatchOperation[] = [];
  const removed = new Set(original.filter(old => !cameras.some(cue => cue.id === old.id)).map(cue => cue.id));
  const statements = scene.statements.filter(row => !removed.has(row.id));
  for (const id of removed) operations.push({kind:'delete',statementId:id});

  let prefixLength = statements.findIndex(row => !isSceneFixedCamera(row));
  if (prefixLength < 0) prefixLength = statements.length;
  for (const cue of cameras) {
    const old = original.find(row => row.id === cue.id);
    if (old && JSON.stringify(old) === JSON.stringify(cue)) continue;
    if (!Number.isSafeInteger(cue.at) || cue.at < 0 || cue.at > SCENE_CAMERA_MAX_TIME) throw Error('固定镜头时点需要在 0 至 24 小时内。');
    const summary = performanceRaw({...cue.parameters,sceneAt:`${cue.at}ms`});
    const id = old?.id ?? createId('scene_camera');
    const node: Direction = { id,kind:'direction',command:'camera',summary };
    if (old) {
      const index = statements.findIndex(row => row.id === id);
      if (index < 0) throw Error('找不到这个固定镜头，请重新打开时间轴。');
      statements[index] = node;
      operations.push({kind:'update',statementId:id,patch:{argumentsRaw:summary}});
    } else {
      const afterId = statements[prefixLength-1]?.id ?? scene.id;
      operations.push({kind:'insert',afterId,node:{kind:'directive',id,command:'camera',argumentsRaw:summary}});
      statements.splice(prefixLength++,0,node);
    }
  }
  if (!operations.length) return {operations,project,statements};
  const script = canonicalScriptWithStoryScene(project.scripts[scene.id]!,{...scene,statements});
  return {operations,project:{...project,scripts:{...project.scripts,[scene.id]:script}},statements};
}
