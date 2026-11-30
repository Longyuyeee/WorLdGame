import {expect,it} from 'vitest';
import {defaultWebLayoutSizingRules,defaultWebLayoutSizeLimits} from '@world-studio/project-domain';
import {containerFixture} from './layout-container.fixture';
import {captureLayoutComponentGroup,applyLayoutComponentGroup,emptyLayoutGroupPlan} from './layout-component-groups';
import {copyLayoutSizing} from './layout-sizing-editing';
import {layoutGroupChanges,restoreLayoutGroupChanges} from './layout-group-editing';
import {exportLayoutGroupBundle,readLayoutGroupBundle} from './layout-group-bundle';
import {resizeLayoutSelection} from './layout-multi-edit';
import {applyLayoutArrangement,newArrangementStep} from './layout-arrangement';
const rules={...defaultWebLayoutSizingRules(),heightMode:'content' as const,maxWidth:300,maxHeight:240};
it('keeps component and container viewport rules in a portable group with scoped replacement', async () => {
 const f=containerFixture();
 const rule={id:'viewport_1',name:'平板',range:{minWidth:700,maxWidth:1100,minHeight:null,maxHeight:null},patch:{widthMode:'fill',maxWidth:null,visibility:'show',textOverflow:'ellipsis'}};
 const frameRule={...rule,patch:{direction:'row',gap:6,maxHeight:240,overflow:'scroll-y'}};
 const source={...f.page,components:f.rows.map((row,index)=>index===0?{...row,viewportRules:[rule]}:row),containers:[{...f.container,viewportRules:[frameRule]}]};
 const group=captureLayoutComponentGroup(source,'menu',f.ids,'component_group_1','画幅组合');
 const imported=(await readLayoutGroupBundle(await exportLayoutGroupBundle(f.project,group,null,'',false))).group;
 expect(imported).toEqual(group);
 const {containers:_,...target}=f.page;
 const plan={...emptyLayoutGroupPlan(imported,target),mode:'replace' as const,scopes:['layout' as const]};
 const both=applyLayoutComponentGroup(target,'menu',imported,plan,f.project).page;
 expect(both.components[0]!.viewportRules).toEqual([rule]);
 expect(both.containers![0]!.viewportRules).toEqual([frameRule]);
 const phone=applyLayoutComponentGroup(target,'menu',imported,{...plan,device:'mobile'},f.project).page;
 expect(phone.components[0]!.viewportRules).toBeUndefined();
 expect(phone.containers![0]!.viewportRules).toBeUndefined();
});
it('roundtrips text and axis rules in a standalone complete group and replaces only the selected device',async()=>{
 const f=containerFixture(),flow={wrap:'wrap' as const,overflow:'ellipsis' as const,maxLines:3},page={...f.page,components:f.rows.map((row,i)=>i?row:{...row,sizing:{desktop:{...rules,textFlow:flow},mobile:{...rules,textFlow:{...flow,wrap:'nowrap' as const,maxLines:1}}}}),containers:[{...f.container,desktop:{...f.container.desktop,overflowAxes:{x:'clip' as const,y:'scroll' as const}},mobile:{...f.container.desktop,overflowAxes:{x:'scroll' as const,y:'clip' as const}}}]},group=captureLayoutComponentGroup(page,'menu',f.ids,'component_group_1','滚动摘要组合'),read=await readLayoutGroupBundle(await exportLayoutGroupBundle(f.project,group,null,'',false));expect(read.group).toEqual(group);
 const {containers:_,...free}=f.page,next=applyLayoutComponentGroup(free,'menu',read.group,{...emptyLayoutGroupPlan(read.group,free),mode:'replace',scopes:['layout'],mapping:Object.fromEntries(f.ids.map(id=>[id,id])),device:'mobile'},f.project).page;
 expect(next.components[0]!.sizing?.mobile?.textFlow).toEqual({wrap:'nowrap',overflow:'ellipsis',maxLines:1});expect(next.components[0]!.sizing?.desktop).not.toHaveProperty('textFlow');expect(next.containers![0]!.mobile?.overflowAxes).toEqual({x:'scroll',y:'clip'});expect(next.containers![0]!.desktop.overflowAxes).toEqual({x:'clip',y:'scroll'});expect(f.page.components[0]).not.toHaveProperty('sizing');
});
it('copies only the chosen device without silently changing inherited rules on the other device',()=>{
 const target={desktop:{...rules,maxWidth:500},mobile:null},source={desktop:rules,mobile:{...rules,maxWidth:180}},desktop=copyLayoutSizing(target,source,'desktop')!,phone=copyLayoutSizing(target,source,'mobile')!;
 expect(desktop.desktop.maxWidth).toBe(300);expect(desktop.mobile!.maxWidth).toBe(500);expect(phone.desktop.maxWidth).toBe(500);expect(phone.mobile!.maxWidth).toBe(180);expect(copyLayoutSizing(target,undefined,'both',false)).toBe(target);expect(copyLayoutSizing(target,undefined,'both')).toBeUndefined();
});
it('preserves width intent and weight in a standalone complete group and device-limited replacement, protecting legacy fixed-size tools',async()=>{
 const f=containerFixture(),page={...f.page,components:f.rows.map((row,i)=>i?row:{...row,sizing:{desktop:{...rules,widthMode:'fill' as const,grow:2},mobile:{...rules,widthMode:'content' as const}}}),containers:[{...f.container,desktop:{...f.container.desktop,widthMode:'content' as const}}]},group=captureLayoutComponentGroup(page,'menu',f.ids,'component_group_1','宽度规则'),read=await readLayoutGroupBundle(await exportLayoutGroupBundle(f.project,group,null,'',false));expect(read.group).toEqual(group);
 const copied=copyLayoutSizing(page.components[0]!.sizing,undefined,'mobile',false);expect(copied?.desktop.grow).toBe(2);expect(copied?.mobile?.widthMode).toBe('content');
 const {containers:_,...free}=page,resized=resizeLayoutSelection(free,'desktop',[f.ids[0]!],{width:80,height:60});expect(resized.components[0]!.desktop).toEqual(free.components[0]!.desktop);
 const result=applyLayoutArrangement(free,'menu',[newArrangementStep('move','width_step',[f.ids[0]!],'desktop')],f.areas,true);expect(result.page.components[0]!.desktop).toEqual(free.components[0]!.desktop);expect(result.steps[0]!.notes.join()).toContain('自动宽度');
});
it('includes sizing in layout-only replacement, change review/restoration and complete standalone group reuse',async()=>{
 const f=containerFixture(),page={...f.page,components:f.rows.map((row,i)=>i?row:{...row,sizing:{desktop:rules,mobile:null}}),containers:[{...f.container,desktop:{...f.container.desktop,limits:{...defaultWebLayoutSizeLimits(),maxWidth:700}}}]},group=captureLayoutComponentGroup(page,'menu',f.ids,'component_group_1','自适应区块'),read=await readLayoutGroupBundle(await exportLayoutGroupBundle(f.project,group,null,'',false));expect(read.group).toEqual(group);
 const {containers:_,...free}=f.page,result=applyLayoutComponentGroup(free,'menu',group,{...emptyLayoutGroupPlan(group,free),mode:'replace',scopes:['layout'],mapping:Object.fromEntries(f.ids.map(id=>[id,id])),device:'mobile'},f.project);
 expect(result.page.components[0]!.sizing?.mobile?.heightMode).toBe('content');expect(result.page.components[0]!.sizing?.desktop.heightMode).toBe('box');expect(result.page.containers![0]!.mobile?.limits?.maxWidth).toBe(700);
 const changed={...group,components:group.components.map((c,i)=>i?c:{...c,sizing:{desktop:{...rules,maxHeight:400},mobile:null}})},delta=layoutGroupChanges(group,changed).find(c=>c.field==='sizing')!;expect(delta.task).toBe('layout');expect(restoreLayoutGroupChanges(changed,group,[delta.id])).toEqual(group);
});
