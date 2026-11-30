import {expect,it} from 'vitest';
import {advanceReadingEvents,emptyReadingEventState,isReadingEventReports,isWebReadingEvent,isWebReadingEventSource,readWebPlayerAppearance,webLayoutVariableValues,type ReadingEventSignal} from '@world-studio/project-domain';
import {interactionPerformanceFixture} from './interaction-performance.fixture';
import {planReadingEvents} from './reading-event-edit';
import {findReadingEventSource,prepareReadingEventReply,readingEventSources,simulateReadingEventSource} from './reading-event-source-edit';
import {planInventoryStart} from './custom-inventory-edit';
const context={entryKey:'line:1',sceneId:'scene_1',textId:'words',speakerId:null,reading:true};
it('validates exact source identities and saves source bindings without rewriting prose, defaults or libraries',()=>{
 const f=interactionPerformanceFixture();expect(isWebReadingEvent(f.rule)).toBe(true);expect(isWebReadingEventSource({...f.source,extra:true})).toBe(false);expect(isWebReadingEvent({...f.rule,event:{kind:'contact',actionId:'only'}})).toBe(false);const result=planReadingEvents(f.project,f.skin,[f.rule]);expect(readWebPlayerAppearance(JSON.parse(JSON.stringify(result.project)))!.skin!.readingEvents![0]!.event).toEqual(f.source);expect(result.project.scripts).toEqual(f.project.scripts);expect(result.variables).toEqual(f.project.variables);
});
it('requires a fresh matching successful event and restarts repeated events even with unchanged variables',()=>{
 const f=interactionPerformanceFixture(),rule={...f.rule,scope:{kind:'all' as const}},ctx=context,signal=(sequence:number,entryKey=ctx.entryKey):ReadingEventSignal=>({source:f.source,sequence,entryKey});let state=advanceReadingEvents(emptyReadingEventState(),[rule],ctx,f.values).state;expect(state.rows[rule.id]!.active).toBe(false);state=advanceReadingEvents(state,[rule],ctx,f.values,signal(1)).state;expect(state.rows[rule.id]!.activation).toBe(1);state=advanceReadingEvents(state,[rule],ctx,f.values,signal(2)).state;expect(state.rows[rule.id]!.activation).toBe(2);expect(advanceReadingEvents(state,[rule],ctx,f.values,signal(2)).state.serial).toBe(2);expect(advanceReadingEvents(state,[rule],{...ctx,entryKey:'line:2'},f.values,signal(2)).state.rows[rule.id]!.active).toBe(false);
});
it('checks post-action conditions, never retriggers from value changes alone and honors once/cancel policies',()=>{
 const f=interactionPerformanceFixture(),id=f.item.contact!.affinityVariableId,rule={...f.rule,scope:{kind:'all' as const},replay:'once' as const,when:{match:'all' as const,rules:[{variableId:id,operator:'gte' as const,value:30}]}};let state=advanceReadingEvents(emptyReadingEventState(),[rule],context,f.values).state;const after={...f.values,[id]:30},signal={source:f.source,sequence:1,entryKey:context.entryKey};state=advanceReadingEvents(state,[rule],context,after,signal).state;expect(state.rows[rule.id]!.active).toBe(true);state=advanceReadingEvents(state,[rule],context,f.values,signal).state;expect(state.rows[rule.id]!.active).toBe(false);expect(advanceReadingEvents(state,[rule],context,after,{...signal,sequence:2}).state.rows[rule.id]!.active).toBe(false);
 const repeat={...rule,replay:'repeat' as const};state=advanceReadingEvents(emptyReadingEventState(),[repeat],context,f.values).state;state=advanceReadingEvents(state,[repeat],context,f.values,signal).state;expect(advanceReadingEvents(state,[repeat],context,after,signal).state.rows[rule.id]!.active).toBe(false);
});
it('distinguishes identical action/reply IDs by item, topic and node, and rejects removed bindings',()=>{
 const f=interactionPerformanceFixture();expect(findReadingEventSource(f.skin,f.reply)).toBeDefined();expect(findReadingEventSource(f.skin,{...f.reply,itemId:'other'})).toBeUndefined();const skin={...f.skin,layout:{...f.skin.layout!,pages:[]}};expect(()=>planReadingEvents(f.project,skin,[f.rule])).toThrow('来源互动或回复已移除');const rows=readingEventSources(f.skin);expect(new Set(rows.map(r=>JSON.stringify(r.source))).size).toBe(rows.length);
});
it('rehearses actual clamped contact effects and branched reply progress in isolated values',()=>{
 const f=interactionPerformanceFixture(),id=f.item.contact!.affinityVariableId,before={...f.values,[id]:99},result=simulateReadingEventSource(f.project,f.skin,f.source,before);expect(result.values[id]).toBe(100);expect(before[id]).toBe(99);expect(()=>simulateReadingEventSource(f.project,f.skin,f.source,{...before,[f.item.contact!.knownVariableId]:false})).toThrow();const after=simulateReadingEventSource(f.project,f.skin,f.reply,f.values);expect(after.values[f.item.conversation!.stateVariableId]).not.toBe('');expect(f.project.variables.variables.find(v=>v.id===id)!.defaultValue).toBe(25);expect(prepareReadingEventReply(f.project,f.skin,f.reply,after.values)[f.item.conversation!.stateVariableId]).toBe('');
});

it('walks to a downstream reply through actual effects and keeps repeated reply IDs distinct by node',()=>{
 const f=interactionPerformanceFixture(),c=f.item.conversation!,target=c.nodes[1]!,reply={...c.nodes[0]!.replies[0]!,id:'reply_1',nextNodeId:'',effects:[{variableId:f.item.contact!.affinityVariableId,operation:'add' as const,value:2}]},conversation={...c,nodes:c.nodes.map(n=>n.id===target.id?{...n,replies:[reply]}:n)},skin={...f.skin,layout:{...f.skin.layout!,pages:f.skin.layout!.pages!.map(p=>p.id===f.origin.pageId?{...p,lists:p.lists!.map(l=>l.id===f.origin.listId?{...l,items:l.items.map(i=>i.button.id===f.origin.itemId?{...i,conversation}:i)}:l)}:p)}},source={...f.reply,kind:'reply' as const,entryId:'$base',nodeId:target.id,replyId:reply.id},prepared=prepareReadingEventReply(f.project,skin,source,f.values);expect(prepared[f.item.contact!.affinityVariableId]).toBe(30);expect(simulateReadingEventSource(f.project,skin,source,prepared).values[f.item.contact!.affinityVariableId]).toBe(32);
 const rule={...f.rule,event:source,scope:{kind:'all' as const}},state=advanceReadingEvents(emptyReadingEventState(),[rule],context,f.values).state,signal={source:f.reply,sequence:1,entryKey:context.entryKey};expect(advanceReadingEvents(state,[rule],context,prepared,signal).state.rows[rule.id]!.active).toBe(false);expect(advanceReadingEvents(state,[rule],context,prepared,{...signal,source}).state.rows[rule.id]!.active).toBe(true);
});

it('rehearses successful inventory commits and distinguishes them from same-item button actions',()=>{
 const f=interactionPerformanceFixture();
 const bag=planInventoryStart(f.project,{...readWebPlayerAppearance(f.project)!,skin:f.skin},{name:'月台背包',count:1,entry:'none'});
 const skin=bag.appearance.skin,rows=readingEventSources(skin).map(row=>row.source);
 const source=rows.find(row=>row.kind==='inventory')!,button=rows.find(row=>row.kind==='button'&&row.pageId===bag.rootPageId)!;
 const defaults=webLayoutVariableValues(bag.variables.variables),stock=String(bag.created[0]!.id),used=String(bag.created[2]!.id);
 expect(isWebReadingEventSource({...source,componentId:'layout_token'})).toBe(false);
 expect(isWebReadingEventSource(source)).toBe(true);
 expect(isWebReadingEventSource(button)).toBe(true);
 const result=simulateReadingEventSource(bag.preview,skin,source,defaults);
 expect(result.values).toMatchObject({[stock]:0,[used]:true});
 expect(()=>simulateReadingEventSource(bag.preview,skin,source,result.values)).toThrow();
 expect(simulateReadingEventSource(bag.preview,skin,button,defaults).values[stock]).toBe(2);
 const rule={...f.rule,scope:{kind:'all' as const},event:source,when:{match:'all' as const,rules:[{variableId:used,operator:'eq' as const,value:true}]}};
 const initial=advanceReadingEvents(emptyReadingEventState(),[rule],context,defaults).state;
 const ignored=advanceReadingEvents(initial,[rule],context,result.values,{source:button,entryKey:context.entryKey,sequence:1});
 expect(ignored.reports[0]?.active).toBe(false);
 const activated=advanceReadingEvents(ignored.state,[rule],context,result.values,{source,entryKey:context.entryKey,sequence:2});
 expect(isReadingEventReports(activated.reports)).toBe(true);
 expect(activated.reports[0]).toMatchObject({status:'active',activation:1,reason:'来源操作成功，条件已通过'});
});
