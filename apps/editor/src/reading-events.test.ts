import {expect,it} from 'vitest';
import {advanceReadingEvents,applyReadingEvents,resolveReadingEvents,DEFAULT_WEB_READING_MOTION_TIMING,defaultWebLayoutMotionCue as cue,emptyReadingEventState,isReadingEventAttempts,isReadingEventUsage,isWebReadingEvents,isWebPlayerSkin,loadProject,saveProject,readWebPlayerAppearance,readingEventFontReferences,remapReadingEvent,type ReadingEventContext,type WebReadingEvent,type WebReadingEnsemblePreset} from '@world-studio/project-domain';
import {readingLineFixture,readingLineScope} from './reading-line-fixture';
import {addReadingEventVariable,newReadingEvent,planReadingEvents} from './reading-event-edit';
const source:WebReadingEnsemblePreset={id:'readingensemble_event',name:'纸笺',tracks:[{target:'dialogue',phases:{entrance:cue('entrance','rise'),emphasis:null,exit:cue('exit','sink')}}],text:{reveal:{effect:'typewriter',interval:75,duration:220}},looks:{text:{normal:{font:'serif',color:'#45312c'}},dialogue:{normal:{background:'#fff3df',radius:16}}}};
const project=readingLineFixture(),scope=readingLineScope(project),skin=readWebPlayerAppearance(project)!.skin!,context:ReadingEventContext={entryKey:'line:1',...scope,speakerId:'reader_a',reading:true};
const rule=():WebReadingEvent=>({...newReadingEvent([],source,scope),when:{match:'all',rules:[{variableId:'flag',operator:'eq',value:true}]}});
it('validates bounded unique rules and accepts appearance, text and all native phases',()=>{
 const row=rule();expect(isWebReadingEvents([row])).toBe(true);expect(isWebPlayerSkin({...skin,readingEvents:[row]})).toBe(true);
 for(const rows of [[row,row],[{...row,id:'bad'}],[{...row,name:' '}],[{...row,parts:{...row.parts,looks:['choice']}}],[{...row,parts:{...row.parts,targets:[],phases:[],text:[],looks:[]}}],[{...row,extra:true}]])expect(isWebReadingEvents(rows)).toBe(false);
});
it('responds to live values, restores the base and reapplies without accumulating overrides',()=>{
 const row=rule(),initial=advanceReadingEvents(emptyReadingEventState(),[row],context,{flag:false}),on=advanceReadingEvents(initial.state,[row],context,{flag:true}),off=advanceReadingEvents(on.state,[row],context,{flag:false}),again=advanceReadingEvents(off.state,[row],context,{flag:true});
 expect(initial.reports[0]?.active).toBe(false);expect(on.reports[0]?.active).toBe(true);expect(applyReadingEvents(skin,[row],on.state).readingObjects?.dialogue?.appearance?.normal?.background).toBe('#fff3df');expect(applyReadingEvents(skin,[row],off.state)).toBe(skin);expect(again.state.serial).toBe(2);expect(applyReadingEvents(skin,[row],again.state)).toEqual(applyReadingEvents(skin,[row],on.state));
});
it('distinguishes enter-only, once-per-entry, retain-until-next-line and invalid variables',()=>{
 for(const variant of ['enter','once','line'] as const){const row={...rule(),...(variant==='enter'?{trigger:'enter' as const}:variant==='once'?{replay:'once' as const}:{release:'line' as const})},start=advanceReadingEvents(emptyReadingEventState(),[row],context,{flag:variant!=='enter'}),off=advanceReadingEvents(start.state,[row],context,{flag:false}),on=advanceReadingEvents(off.state,[row],context,{flag:true});expect(on.reports[0]?.active).toBe(variant==='line');const next=advanceReadingEvents(on.state,[row],{...context,entryKey:'line:2'},{flag:true});expect(next.reports[0]?.active).toBe(true);const invalid=advanceReadingEvents(next.state,[row],{...context,entryKey:'line:2'},{});expect(invalid.reports[0]?.status).toBe('invalid');expect(invalid.reports[0]?.active).toBe(false);}
});
it('records the actual operation checks and spends a scene or game limit only on success', () => {
 const event={kind:'button',pageId:'reading',componentId:'layout_cabinet'} as const;
 const sceneRule:WebReadingEvent={...rule(),event,replay:'scene',scope:{kind:'all'}};
 const gameRule:WebReadingEvent={...sceneRule,id:'reading_event_game',replay:'game'};
 const rules=[sceneRule,gameRule], start=advanceReadingEvents(emptyReadingEventState(),rules,context,{flag:false});
 const signal=(ctx:ReadingEventContext,sequence:number)=>({source:event,entryKey:ctx.entryKey,sequence,before:{flag:false}});
 const blocked=advanceReadingEvents(start.state,rules,context,{flag:false},signal(context,1),{flag:false});
 expect(blocked.attempts.map(row=>row.outcome)).toEqual(['blocked','blocked']);
 expect(blocked.state.usage).toEqual({});
 const accepted=advanceReadingEvents(blocked.state,rules,context,{flag:true},signal(context,2),{flag:false});
 expect(isReadingEventAttempts(accepted.attempts)).toBe(true);
 expect(accepted.attempts[0]?.checks).toMatchObject([{variableId:'flag',before:false,actual:true,result:true}]);
 const usage=accepted.state.usage!;
 expect(isReadingEventUsage(usage)).toBe(true);
 expect(advanceReadingEvents(accepted.state,rules,context,{flag:true},signal(context,2),{}).attempts).toEqual([]);
 const newLine={...context,entryKey:'line:next',textId:'next'};
 const restored=advanceReadingEvents(emptyReadingEventState(usage),rules,newLine,{flag:true});
 expect(advanceReadingEvents(restored.state,rules,newLine,{flag:true},signal(newLine,1),{}).attempts.map(row=>row.outcome)).toEqual(['limited','limited']);
 const newScene={...newLine,entryKey:'scene:next',sceneId:'other'};
 const changed=advanceReadingEvents(restored.state,rules,newScene,{flag:true});
 expect(advanceReadingEvents(changed.state,rules,newScene,{flag:true},signal(newScene,2),{}).attempts.map(row=>row.outcome)).toEqual(['triggered','limited']);
});
it('scopes to reading, exact line or speaker and immediately cancels paused rules',()=>{
 const row=rule(),start=advanceReadingEvents(emptyReadingEventState(),[row],context,{flag:true});
 for(const ctx of [{...context,reading:false},{...context,textId:'other'}])expect(advanceReadingEvents(start.state,[row],ctx,{flag:true}).reports[0]?.status).toBe('outside');
 expect(advanceReadingEvents(start.state,[{...row,enabled:false}],context,{flag:true}).reports[0]?.active).toBe(false);
 expect(advanceReadingEvents(start.state,[{...row,scope:{kind:'speaker',speakerId:null}}],{...context,speakerId:null},{flag:true}).reports[0]?.active).toBe(true);
});
it('uses ordered selective overlays and preserves unselected text, phases and source snapshots',()=>{
 const a=rule(),b:WebReadingEvent={...rule(),id:'reading_event_2',source:{...source,looks:{text:{normal:{font:'sans',color:'#112233'}}}},parts:{...a.parts,text:[],targets:[],looks:['text'] as const}},rules=[a,b],state=advanceReadingEvents(emptyReadingEventState(),rules,context,{flag:true}).state,result=applyReadingEvents(skin,rules,state);
 expect(result.readingObjects?.text?.appearance?.normal?.font).toBe('sans');expect(result.readingObjects?.text?.reveal?.interval).toBe(75);expect(result.readingObjects?.dialogue?.appearance?.normal?.background).toBe('#fff3df');expect(source.looks?.text?.normal?.font).toBe('serif');expect(result.readingObjects?.dialogue?.motion?.entrance).toEqual(skin.readingObjects?.dialogue?.motion?.entrance);
});
it('defaults entry/exit-only source selection to useful phases and handles explicit cancellation',()=>{
 const valid=newReadingEvent([],{id:source.id,name:source.name,tracks:[{target:'dialogue',phases:{entrance:null,exit:cue('exit','sink')}}]},scope);expect(valid.parts.phases).toEqual(['entrance','exit']);expect(isWebReadingEvents([valid])).toBe(true);
});
it('adopts inline variables and rules atomically, round-trips and rejects invalid scope, condition and missing fonts',()=>{
 const next=addReadingEventVariable(project.variables,'触发开关','boolean','false'),row={...rule(),when:{match:'all' as const,rules:[{variableId:String(next.variable.id),operator:'eq' as const,value:true}]}},plan=planReadingEvents(project,skin,[row],next.variables),saved=loadProject(saveProject(plan.project));
 expect(saved.variables).toEqual(next.variables);expect(readWebPlayerAppearance(saved)?.skin?.readingEvents).toEqual([row]);expect(saved.scripts).toEqual(project.scripts);expect(project.variables.variables).not.toContainEqual(next.variable);
 expect(()=>planReadingEvents(project,skin,[rule()])).toThrow('条件变量');expect(()=>planReadingEvents(project,skin,[{...row,scope:{kind:'line',sceneId:scope.sceneId,textId:'missing'}}],next.variables)).toThrow('台词');expect(()=>planReadingEvents(project,skin,[{...row,source:{...source,looks:{text:{normal:{font:'asset:missing'}}}}}],next.variables)).toThrow('字体');
 expect(()=>addReadingEventVariable(next.variables,'触发开关','boolean','true')).toThrow('重名');expect(()=>addReadingEventVariable(project.variables,'小数','number','1.5')).toThrow('整数');
});
it('tracks and remaps only actually used font categories while preserving the stored source independently',()=>{
 const row:WebReadingEvent={...rule(),source:{...source,looks:{text:{normal:{font:'asset:used'}},name:{normal:{font:'asset:unused'}}}},parts:{...rule().parts,looks:['text'] as const}};
 expect(readingEventFontReferences(row)).toEqual(['used']);expect(remapReadingEvent(row,id=>`copy_${id}`).source.looks?.text?.normal?.font).toBe('asset:copy_used');expect(row.source.looks?.text?.normal?.font).toBe('asset:used');
});
it('preserves unselected timing fields and blocks an incompatible partial timing layer before adoption',()=>{
 const timing={...DEFAULT_WEB_READING_MOTION_TIMING,when:'appear' as const,until:'text-ready' as const},base={...skin,readingObjects:{...skin.readingObjects,dialogue:{...skin.readingObjects?.dialogue,motionTiming:timing}}},make=(when:'auto'|'page-read'):WebReadingEvent=>({...rule(),when:null,scope:{kind:'all'},source:{id:source.id,name:source.name,tracks:[{target:'dialogue',phases:{},timing:{...DEFAULT_WEB_READING_MOTION_TIMING,when},timingFields:['when']}]},parts:{targets:['dialogue'],phases:['emphasis'],timing:true,text:[],looks:[]}}),good=make('auto'),bad=make('page-read'),state=advanceReadingEvents(emptyReadingEventState(),[good],context,{}).state;
 expect(applyReadingEvents(base,[good],state).readingObjects?.dialogue?.motionTiming).toEqual({...timing,when:'auto'});expect(()=>planReadingEvents(project,base,[bad])).toThrow('冲突');const result=resolveReadingEvents(base,[bad],advanceReadingEvents(emptyReadingEventState(),[bad],context,{}).state);expect(result.skin).toBe(base);expect(result.appliedIds).toEqual([]);expect(result.conflicts[0]?.id).toBe(bad.id);
});
