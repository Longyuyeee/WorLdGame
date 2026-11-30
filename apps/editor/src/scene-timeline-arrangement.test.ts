import { expect, it } from 'vitest';
import { createScriptSourceSession, executeScriptSourceCommand } from '@world-studio/story-language';
import type { StoryScene } from '@world-studio/story-core';
import { canonicalSceneSource, canonicalScriptWithStoryScene } from './canonical-project-adapter';
import { performanceFixture } from './performance-arrangement.fixture';
import {
  alignSceneTimelineCues, moveSceneTimelineCue, planSceneTimelineBatch, prepareSceneTimeline, reviseSceneTimeline, sceneTimelineBlocks, sceneTimelineEstimate, sceneTimelineTiming,
} from './scene-timeline-arrangement';

it('rebuilds two edited intervals as one source batch while preserving dialogue, branch boundaries and existing cue IDs',()=>{
  const project=performanceFixture(),id=project.manifest.entrySceneId,scene:StoryScene={id,title:'月台',statements:[
    {kind:'narration',id:'first',textId:'words_1',text:'港口已经熄灯。'},
    {kind:'direction',id:'actor',command:'show',summary:'action=show asset=actor slot=primary'},
    {kind:'wait',id:'beat',duration:'200ms'},
    {kind:'direction',id:'camera',command:'camera',summary:'action=move zoom=1.2 duration=100ms'},
    {kind:'wait',id:'hold',duration:'300ms'},
    {kind:'narration',id:'second',textId:'words_2',text:'玻璃上有人影。'},
    {kind:'label',id:'gate',name:'continue'},
    {kind:'wait',id:'fixed',duration:'100ms'},
    {kind:'direction',id:'effect',command:'textbox',summary:'action=motion motion=text-rise'},
    {kind:'narration',id:'third',textId:'words_3',text:'远处传来钟声。'},
    {kind:'end',id:'end',endingName:'完成'},
  ]};
  const preparedProject={...project,scripts:{...project.scripts,[id]:canonicalScriptWithStoryScene(project.scripts[id]!,scene)}};
  const blocks=sceneTimelineBlocks(scene.statements,new Set(['fixed']));
  const [first,second,third]=blocks;
  expect(second!.clips.map(clip=>[clip.id,clip.at])).toEqual([['actor',0],['camera',200]]);
  expect(second!.span).toBe(500);
  expect(third!.original.map(step=>step.id)).toEqual(['effect']);
  let draft=reviseSceneTimeline({},second!,moveSceneTimelineCue(sceneTimelineTiming(second!,{}),'camera',350));
  draft=reviseSceneTimeline(draft,third!,moveSceneTimelineCue(sceneTimelineTiming(third!,draft),'effect',250));
  let serial=0;
  const plan=prepareSceneTimeline(preparedProject,scene,blocks,draft,prefix=>`${prefix}_${++serial}`);
  expect(plan.operations).toHaveLength(3);
  expect(plan.operations.map(op=>op.kind)).toEqual(['update','update','insert']);
  const sceneDoc=preparedProject.scenes[0]!;
  const before=createScriptSourceSession(canonicalSceneSource(sceneDoc,preparedProject.scripts[id]!));
  const result=executeScriptSourceCommand(before,{schemaVersion:0,kind:'script.p0-batch',commandId:'scene_edit',baseRevision:0,operations:plan.operations});
  expect(result.session.committedSource).toBe(canonicalSceneSource(sceneDoc,plan.project.scripts[id]!));
  expect(plan.project.scripts[id]!.statements.filter(step=>step.kind==='narration'||['fixed','gate'].includes(String(step.id))))
    .toEqual(scene.statements.filter(step=>step.kind==='narration'||['fixed','gate'].includes(step.id)));
  expect(sceneTimelineEstimate(scene.statements,blocks,draft).get(first!.line.id)?.start).toBe(0);
  expect(sceneTimelineEstimate(scene.statements,blocks,draft).get('third')!.line).toBe(sceneTimelineEstimate(scene.statements,blocks,{}).get('third')!.line+250);
  const aligned = alignSceneTimelineCues(blocks, draft, new Set(['camera', 'effect']), 600);
  expect(sceneTimelineTiming(second!, aligned)).toMatchObject({ span: 600, clips: [{ id: 'actor', at: 0 }, { id: 'camera', at: 600 }] });
  expect(sceneTimelineTiming(third!, aligned)).toMatchObject({ span: 600, clips: [{ id: 'effect', at: 600 }] });
  expect(sceneTimelineTiming(second!, draft).span).toBe(500);
  expect(() => alignSceneTimelineCues(blocks, draft, new Set(['camera']), -1)).toThrow('对齐起点');
});

it('previews a signed shift as one edit, preserves unselected starts and reports added waits', () => {
  const blocks = sceneTimelineBlocks([
    { kind: 'direction', id: 'background', command: 'background', summary: 'asset=port' },
    { kind: 'wait', id: 'beat', duration: '200ms' },
    { kind: 'direction', id: 'actor', command: 'show', summary: 'asset=speaker' },
    { kind: 'narration', id: 'first', textId: 'words_1', text: '港口已经熄灯。' },
    { kind: 'wait', id: 'second_beat', duration: '50ms' },
    { kind: 'direction', id: 'camera', command: 'camera', summary: 'action=move duration=100ms' },
    { kind: 'wait', id: 'hold', duration: '450ms' },
    { kind: 'narration', id: 'second', textId: 'words_2', text: '玻璃上有人影。' },
  ]);
  const ids = new Set(['actor', 'camera']);
  const plan = planSceneTimelineBatch(blocks, {}, ids, 'shift', 350);
  expect([...plan.starts]).toEqual([['actor', 550], ['camera', 400]]);
  expect(plan.waits).toEqual([{ line: 1, before: 200, after: 550 }]);
  expect(sceneTimelineTiming(blocks[0]!, plan.draft).clips.map(clip => clip.at)).toEqual([0, 550]);
  expect(sceneTimelineTiming(blocks[1]!, plan.draft).span).toBe(500);
  expect(planSceneTimelineBatch(blocks, plan.draft, ids, 'shift', -350).waits).toEqual([]);
  expect(() => planSceneTimelineBatch(blocks, {}, ids, 'shift', -75)).toThrow('超出句前');
  expect(sceneTimelineTiming(blocks[0]!, {}).clips[1]!.at).toBe(200);
  expect(() => planSceneTimelineBatch(blocks, {}, ids, 'align', 120_001)).toThrow('对齐起点');
  expect(planSceneTimelineBatch(blocks, {}, ids, 'shift', 0).draft).toEqual({});
});
