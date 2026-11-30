import {expect,it} from 'vitest';
import {loadProject,saveProject,readWebPlayerAppearance,webReadingLinePerformance} from '@world-studio/project-domain';
import {placementFixture} from './joint-performance-placement.fixture';
import {readJointPerformanceFile} from './joint-performance-file';
import {prepareJointPerformancePlacement} from './joint-performance-placement';
import {commitJointPerformance,withJointReading} from './joint-performance';
import {createStudioSessionFromCanonical,reduceStudioSession,type StudioAction} from './studio-session';
import {performanceApplication} from './performance-arrangement';

it('creates only selected variables/pages in a private candidate and binds the copied entry to them',()=>{
 const f=placementFixture(),before=JSON.stringify([f.target,f.targetSkin]),plan=prepareJointPerformancePlacement(f.file,f.mapping,f.target,f.targetSkin,f.scope,f.variables,f.pages);
 expect(plan.createdVariables).toHaveLength(1);expect(plan.variables.variables.at(-1)).toMatchObject({id:f.variable.id,name:'组合新开关',defaultValue:true});expect(plan.createdPages[0]).toMatchObject({id:f.page.id,name:'我的月台手札'});
 expect(plan.skin.layout!.reading.components[1]!.navigation).toEqual({kind:'page',pageId:f.page.id});expect(plan.skin.layout!.reading.components[1]!.conditions!.visible!.rules[0]!.variableId).toBe(f.variable.id);
 expect(JSON.stringify([f.target,f.targetSkin])).toBe(before);const saved=loadProject(saveProject(withJointReading(plan.project,plan.skin)));expect(saved.variables).toEqual(plan.variables);expect(readWebPlayerAppearance(saved)!.skin!.layout!.pages!.at(-1)!.name).toBe('我的月台手札');
});
it('does not create unused drafts and rejects bad names, type mismatches or fractional runtime defaults atomically',()=>{
 const f=placementFixture(),mapping={...f.mapping,components:{layout_bookmark:'layout_bookmark',layout_note:'$skip'},events:{}},file={...f.file,events:[]};
 const plan=prepareJointPerformancePlacement(file,mapping,f.target,f.targetSkin,f.scope,f.variables,f.pages);expect(plan.createdPages).toEqual([]);expect(plan.createdVariables).toEqual([]);
 expect(()=>prepareJointPerformancePlacement(f.file,f.mapping,f.target,f.targetSkin,f.scope,{[f.flag]:{...f.variables[f.flag]!,type:'number'}},f.pages)).toThrow('新变量配置');
 expect(()=>prepareJointPerformancePlacement(f.file,f.mapping,f.target,f.targetSkin,f.scope,f.variables,{page_source_guide:{...f.pages.page_source_guide,name:''}})).toThrow('新增关联页面');
 const numberFile=readJointPerformanceFile(JSON.stringify({...f.file,variables:f.file.variables.map(r=>({...r,type:'number'})),components:f.file.components.map(c=>c.conditions?{...c,conditions:{visible:{match:'all',rules:[{variableId:f.flag,operator:'gte',value:1}]}}}:c)}));
 expect(()=>prepareJointPerformancePlacement(numberFile,f.mapping,f.target,f.targetSkin,f.scope,{[f.flag]:{...f.variables[f.flag]!,type:'number',initial:'1.5'}},f.pages)).toThrow('安全整数');
});
it('commits generated variables, pages, reading and stage as one ordinary history entry and restores session variables',()=>{
 const f=placementFixture(),project=withJointReading(f.target,f.targetSkin),session=createStudioSessionFromCanonical(project),scene=session.project.scenes[0]!,plan=prepareJointPerformancePlacement(f.file,f.mapping,project,f.targetSkin,f.scope,f.variables,f.pages);let serial=0;
 const action:StudioAction={type:'p0-batch',commandId:'joint_created',operations:performanceApplication(scene.statements,'line',scene.id,plan.stage,p=>p+'_'+ ++serial),jointReadingEdit:{skin:plan.skin,variables:plan.variables}},applied=commitJointPerformance(project,session,action);
 expect(applied.project.variables.variables.some(v=>v.id===f.variable.id)).toBe(true);expect(applied.session.project.variables!.some(v=>v.id===f.variable.id)).toBe(true);expect(webReadingLinePerformance(readWebPlayerAppearance(applied.project)!.skin,f.scope)).toBeDefined();
 const undone=commitJointPerformance(applied.project,applied.session,{type:'undo'},applied.history);expect(undone.project.variables).toEqual(project.variables);expect(readWebPlayerAppearance(undone.project)!.skin).toEqual(f.targetSkin);expect(undone.session.project.variables!.some(v=>v.id===f.variable.id)).toBe(false);
 const redone=commitJointPerformance(undone.project,undone.session,{type:'redo'},applied.history);expect(redone.project.variables).toEqual(plan.variables);expect(redone.project.scripts).toEqual(applied.project.scripts);
 const edited=reduceStudioSession(redone.session,{type:'select-statement',statementId:'line'});expect(edited.project.variables!.some(v=>v.id===f.variable.id)).toBe(true);
 expect(()=>commitJointPerformance({...applied.project,variables:{...plan.variables,variables:plan.variables.variables.map(v=>v.id===f.variable.id?{...v,defaultValue:false}:v)}},applied.session,{type:'undo'},applied.history)).toThrow('变量已有后续修改');
});
