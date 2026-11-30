import { expect, it } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from '@world-studio/player-core';
import { createScriptSourceSession, executeScriptSourceCommand } from '@world-studio/story-language';
import type { StoryScene } from '@world-studio/story-core';
import { canonicalSceneSource, canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceFixture } from './performance-arrangement.fixture';
import { prepareSceneFixedCameras, readSceneFixedCameras } from './scene-fixed-cameras';
import { sceneTimelineBlocks } from './scene-timeline-arrangement';

it('stores fixed cameras in the same script transaction without running them when the narrative cursor passes', () => {
  const base = performanceFixture();
  const id = base.manifest.entrySceneId;
  const scene: StoryScene = {id,title:'月台',statements:[
    {kind:'narration',id:'first',textId:'words_1',text:'第一句。'},
    {kind:'direction',id:'relative_camera',command:'camera',summary:'action=move zoom=1.2 duration=200ms'},
    {kind:'narration',id:'second',textId:'words_2',text:'第二句。'},
    {kind:'end',id:'end',endingName:'完成'},
  ]};
  const project = {...base,scripts:{...base.scripts,[id]:canonicalScriptWithStoryScene(base.scripts[id]!,scene)}};
  const plan = prepareSceneFixedCameras(project,scene,[],[
    {id:'draft',at:1400,command:'camera',parameters:{action:'move',zoom:'1.5',duration:'100ms'}},
  ],()=> 'fixed_camera');
  const source = canonicalSceneSource(project.scenes[0]!,project.scripts[id]!);
  const result = executeScriptSourceCommand(createScriptSourceSession(source),{
    schemaVersion:0,kind:'script.p0-batch',commandId:'add_fixed_shot',baseRevision:0,operations:plan.operations,
  });
  expect(result.session.committedSource).toBe(canonicalSceneSource(project.scenes[0]!,plan.project.scripts[id]!));
  const committedScene = {...scene,statements:plan.statements};
  expect(readSceneFixedCameras(committedScene)[0]).toMatchObject({id:'fixed_camera',at:1400});
  const [first,second] = sceneTimelineBlocks(committedScene.statements);
  expect(first!.clips).toEqual([]);
  expect(first!.locked).toEqual([]);
  expect(second!.clips.map(cue=>cue.id)).toEqual(['relative_camera']);

  const compiled = compileProject(plan.project);
  if (!compiled.ok) throw Error(JSON.stringify(compiled.diagnostics));
  expect(compiled.artifacts.story.scenes[0]!.instructions[0]!.operands).toEqual({
    command:'camera',parameters:{action:'move',zoom:'1.5',duration:'100ms'},sceneAtMilliseconds:1400,
  });
  const initial = createPlayerCore(plan.project);
  const firstLine = dispatchPlayerCoreIntentV1(initial,plan.project,{kind:'primary'});
  expect(createPlayerCoreSnapshotV1(firstLine).effects.active).toEqual([]);
  const nextLine = dispatchPlayerCoreIntentV1(firstLine,plan.project,{kind:'primary'});
  expect(createPlayerCoreSnapshotV1(nextLine).effects.active[0]?.payload.zoom).toBe('1.2');
});
