import { expect, it } from 'vitest';
import { compileProject } from '@world-studio/project-compiler';
import { readSceneVoiceMarkers, SCENE_VOICE_CHANNEL, type StoryScene } from '@world-studio/story-core';
import { createScriptSourceSession, executeScriptSourceCommand } from '@world-studio/story-language';
import { canonicalSceneSource, canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceFixture } from './performance-arrangement.fixture';
import { prepareSceneTimeline, sceneTimelineBlocks } from './scene-timeline-arrangement';
import { prepareSceneVoices, readSceneVoiceClips, type SceneVoiceClip } from './scene-voice-edit';

it('preserves the source batch, separates the voice bus and binds a marker asset across a timed wait', () => {
  const fixture = performanceFixture();
  const id = fixture.manifest.entrySceneId;
  const scene: StoryScene = {id,title:'月台',statements:[
    {kind:'direction',id:'performance_cue_camera',command:'camera',summary:'action=move zoom=1.2 duration=100ms'},
    {kind:'narration',id:'first',textId:'text_a',text:'进去读吧。'},
    {kind:'wait',id:'pause',duration:'300ms'},
    {kind:'narration',id:'second',textId:'text_b',text:'我想先把今天的话说完。'},
    {kind:'label',id:'gate',name:'continue'},
    {kind:'narration',id:'third',textId:'text_c',text:'远处传来钟声。'},
    {kind:'end',id:'end',endingName:'归港'},
  ]};
  const project = {...fixture,assets:{...fixture.assets,assets:[
    {assetId:'recording',kind:'audio',displayName:'录音'},
    {assetId:'chime',kind:'audio',displayName:'钟声'},
  ]},scripts:{...fixture.scripts,[id]:canonicalScriptWithStoryScene(fixture.scripts[id]!,scene)}};
  const clip: SceneVoiceClip = {id:'draft',from:'first',through:'second',asset:'recording',volume:85,
    markers:[{line:'second',phrase:'今天',at:2400,sound:'chime'}]};
  const createId = () => 'scene_voice_take';
  expect(() => prepareSceneVoices(project,scene,[],[{...clip,through:'third'}],createId)).toThrow('同一条剧情路线');
  expect(() => prepareSceneVoices(project,scene,[],[clip,{...clip,id:'duplicate'}],createId)).toThrow('另一段跨句配音');
  const plan = prepareSceneVoices(project,scene,[],[clip],createId);
  const source = canonicalSceneSource(project.scenes[0]!,project.scripts[id]!);
  const applied = executeScriptSourceCommand(createScriptSourceSession(source),{schemaVersion:0,kind:'script.p0-batch',
    commandId:'voice_edit',baseRevision:0,operations:plan.operations});
  expect(applied.session.committedSource).toBe(canonicalSceneSource(project.scenes[0]!,plan.project.scripts[id]!));
  const compiled = compileProject(plan.project);
  if (!compiled.ok) throw Error(JSON.stringify(compiled.diagnostics));
  const operands = compiled.artifacts.story.scenes[0]!.instructions.find(row=>row.instructionId==='scene_voice_take')!.operands;
  expect(operands.parameters).toMatchObject({channel:SCENE_VOICE_CHANNEL,voiceScene:id,voiceStart:3,voiceEnd:5,volumePermille:850});
  expect(readSceneVoiceMarkers((operands.parameters as { voiceMarkers:string }).voiceMarkers)).toEqual(clip.markers);

  const summary = plan.project.scripts[id]!.statements[1]!.summary as string;
  const after: StoryScene = {...scene,statements:[scene.statements[0]!,
    {kind:'direction',id:'scene_voice_take',command:'audio',summary},...scene.statements.slice(1)]};
  const blocks = sceneTimelineBlocks(after.statements);
  expect(readSceneVoiceClips(after)).toEqual([{...clip,id:'scene_voice_take'}]);
  expect(blocks[0]!.clips.map(row=>row.id)).toEqual(['performance_cue_camera']);
  const timing = prepareSceneTimeline(plan.project,after,blocks,{first:{clips:blocks[0]!.clips,span:200}},()=> 'new_wait');
  expect(timing.statements.slice(0,4).map(row=>row.id)).toEqual(['performance_cue_camera','new_wait','scene_voice_take','first']);
});
