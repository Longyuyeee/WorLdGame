import {expect,it} from 'vitest';
import {advanceReadingEvents,emptyReadingEventState,isWebReadingEvents,isWebReadingEventStage,readingEventStageReferences,readingEventFontReferences,remapReadingEventStage,readWebPlayerAppearance,loadProject,saveProject,webPlayerSkinReferences,type WebReadingEvent} from '@world-studio/project-domain';
import {createPlayerCore,dispatchPlayerCoreIntentV1,createPlayerCoreSnapshotV1} from '@world-studio/player-core';
import {deriveRuntimeVisualDirectionV1} from '@world-studio/runtime';
import {conditionalStagePresentation} from '../../player-shell/src/conditional-stage-presentation';
import {updateReadingEventCues} from '../../player-shell/src/use-reading-event-execution';
import type {ReadingEventExecution} from '@world-studio/project-domain';
import {derivePlayerStagePresentationV1} from '../../player-shell/src/player-presentation-adapter';
import {conditionalJointFixture} from './conditional-joint.fixture';
import {planReadingEvents} from './reading-event-edit';
it('validates visual-only snapshots and preserves old reading rules and project round trips',()=>{
 const f=conditionalJointFixture();expect(isWebReadingEvents([f.rule])).toBe(true);expect(readWebPlayerAppearance(loadProject(saveProject(f.project)))?.skin?.readingEvents).toEqual([f.rule]);
 for(const stage of [{...f.rule.stage,cues:[]},{...f.rule.stage,readingAt:-1},{...f.rule.stage,cues:[{...f.rule.stage!.cues[0],command:'audio'}]},{...f.rule.stage,cues:[{...f.rule.stage!.cues[0],parameters:{channel:'external'}}]},{...f.rule.stage,cues:[{...f.rule.stage!.cues[0],parameters:{effectPolicy:'barrier'}}]}])expect(isWebReadingEventStage(stage)).toBe(false);
 expect(planReadingEvents(f.project,f.skin,[f.rule]).skin.readingEvents).toEqual([f.rule]);expect(webPlayerSkinReferences(f.skin)).toContain('actor');
});
it('collects/remaps selected visual dependencies and refuses missing mappings instead of dropping actions',()=>{
 const f=conditionalJointFixture();expect(readingEventStageReferences(f.rule.stage)).toContain('actor');expect(remapReadingEventStage(f.rule.stage!,id=>'copy_'+id).cues.at(-1)?.parameters.asset).toBe('copy_actor');expect(()=>remapReadingEventStage(f.rule.stage!,()=> '')).toThrow('尚未对应');
});
it('allows a genuinely stage-only rule without demanding unused reading parts or fonts',()=>{
 const f=conditionalJointFixture(),rule:WebReadingEvent={...f.rule,stage:{...f.rule.stage!,takeReading:false},source:{...f.rule.source,looks:{text:{normal:{font:'asset:unused_font'}}}},parts:{targets:[],phases:[],text:[],looks:[],timing:false}};expect(isWebReadingEvents([rule])).toBe(true);expect(readingEventFontReferences(rule)).toEqual([]);expect(planReadingEvents(f.project,f.skin,[rule]).skin.readingEvents).toEqual([rule]);
});
it('derives native visual effects without mutating cursor, variables, history or gallery progress',()=>{
 const f=conditionalJointFixture(),core=dispatchPlayerCoreIntentV1(createPlayerCore(f.project),f.project,{kind:'primary'}),runtime=core.runtimeState!,before=structuredClone(runtime),result=deriveRuntimeVisualDirectionV1(runtime,'show',{action:'show',asset:'actor',slot:'primary',x:'70',scale:'1.2'},'conditional_test')!;
 expect(result.effect.payload).toMatchObject({asset:'actor',x:70,scale:'1.2'});expect(result.state.cursor).toBe(runtime.cursor);expect(result.state.variables).toBe(runtime.variables);expect(result.state.metaProgress).toBe(runtime.metaProgress);expect(runtime).toEqual(before);expect(deriveRuntimeVisualDirectionV1(runtime,'audio',{action:'play',asset:'music'},'conditional_test')).toBeUndefined();
});
it('layers native channels in rule order, restores the latest base and keeps cue identity stable on unrelated state changes',()=>{
 const f=conditionalJointFixture(),core=dispatchPlayerCoreIntentV1(createPlayerCore(f.project),f.project,{kind:'primary'}),snapshot=createPlayerCoreSnapshotV1(core),ctx={entryKey:'one',...f.scope,speakerId:null,reading:true},second:WebReadingEvent={...f.rule,id:'reading_event_top',stage:{...f.rule.stage!,cues:[{id:'top',command:'camera',at:0,parameters:{action:'move',zoom:'2.2',duration:'0ms'}}]}},rules=[f.rule,second],state=advanceReadingEvents(emptyReadingEventState(),rules,ctx,{[f.flag]:true}).state,clocks={reading_event_1:{elapsed:500,started:true},reading_event_top:{elapsed:500,started:true}},resolve=(rs:readonly WebReadingEvent[])=>conditionalStagePresentation(snapshot.effects.active,core.runtimeState,rs,state,clocks,f.media),top=resolve(rules),bottom=resolve([f.rule]);
 expect(derivePlayerStagePresentationV1({...snapshot,effects:{...snapshot.effects,active:top.effects}},f.media).cameraTransform).toContain('scale(2.2)');expect(derivePlayerStagePresentationV1({...snapshot,effects:{...snapshot.effects,active:bottom.effects}},f.media).cameraTransform).toContain('scale(1.8)');expect(resolve([f.rule]).effects).toEqual(bottom.effects);expect(snapshot.effects.active.some(e=>e.effectId.startsWith('conditional_'))).toBe(false);
});
it('keeps sent actions and records pending actions skipped on leaving the line or blocked by a runtime conflict',()=>{
 const f=conditionalJointFixture(),ctx={entryKey:'one',...f.scope,speakerId:null,reading:true};
 const checked=advanceReadingEvents(emptyReadingEventState(),[f.rule],ctx,{[f.flag]:true},null,{[f.flag]:false});
 const execution:ReadingEventExecution={
  key:'test:1',attempt:checked.attempts[0]!,route:{mode:'actual',steps:['当前台词']},
  cues:[{id:'one',command:'camera',action:'move',at:0,status:'pending'},{id:'two',command:'background',action:'set',at:1000,status:'pending'}],
 };
 const sent=updateReadingEventCues(execution,true,false,{due:{[f.rule.id]:1},conflicts:[]});
 expect(sent.map(cue=>cue.status)).toEqual(['sent','pending']);
 const last={...execution,cues:sent};
 expect(updateReadingEventCues(last,false,true,{due:{},conflicts:[]})).toMatchObject([{status:'sent'},{status:'skipped',reason:'已离开台词'}]);
 expect(updateReadingEventCues(last,true,false,{due:{},conflicts:[{id:f.rule.id,cueId:'two',message:'舞台图片不可用'}]}))
   .toMatchObject([{status:'sent'},{status:'blocked',reason:'舞台图片不可用'}]);
});
