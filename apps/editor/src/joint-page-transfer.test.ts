import {expect,it} from 'vitest';
import {loadProject,saveProject,readWebPlayerAppearance} from '@world-studio/project-domain';
import {jointPageTransferFixture} from './joint-page-transfer.fixture';
import {readJointPerformanceFile,jointImportDependencies} from './joint-performance-file';
import {copyJointPageGraph,prepareJointPerformancePlacement} from './joint-performance-placement';
import {withJointReading} from './joint-performance';
it('carries exactly the reachable graph and copies real text, lists, assets, variables and cyclic/shared links atomically',()=>{
 const f=jointPageTransferFixture(),file=readJointPerformanceFile(JSON.stringify(f.file)),before=JSON.stringify([f.target,f.targetSkin]),copy=copyJointPageGraph(file,f.targetSkin,f.mapping,{}),plan=prepareJointPerformancePlacement(file,copy.mapping,f.target,f.targetSkin,f.scope,f.variables,copy.drafts);
 expect(file.pages!.map(p=>p.name)).toEqual(['月台手札','照片背面']);expect(file.resources.some(r=>r.key==='image:source_picture')).toBe(true);expect(plan.createdPages).toHaveLength(2);expect(plan.createdVariables).toHaveLength(1);
 const root=plan.createdPages.find(p=>p.name==='月台手札')!,detail=plan.createdPages.find(p=>p.name==='照片背面')!;expect(root.id).not.toBe('page_keep');expect(root.layout.components[1]).toMatchObject({text:'这封信，等下一班车再打开。',textBinding:{variableId:f.mapping.variables.page_note}});expect(root.lists![0]!.items[0]!.readVariableId).toBe('target_flag');expect(root.lists![0]!.items[0]!.button.navigation).toEqual({kind:'page',pageId:detail.id});expect(detail.backgroundAssetId).toBe('target_picture');expect(detail.layout.components[2]!.navigation).toEqual({kind:'page',pageId:root.id});
 expect(plan.skin.layout!.pages![0]).toEqual(f.targetSkin.layout!.pages![0]);expect(JSON.stringify([f.target,f.targetSkin])).toBe(before);const saved=loadProject(saveProject(withJointReading(plan.project,plan.skin)));expect(readWebPlayerAppearance(saved)!.skin!.layout!.pages).toEqual(plan.skin.layout!.pages);
});
it('prunes page dependencies at an existing destination and requires every actually copied link/media/variable',()=>{
 const f=jointPageTransferFixture(),existing={...f.mapping,pages:{page_letter:'page_keep'}};
 expect(jointImportDependencies(f.file,existing).variables.some(r=>r.id===f.note)).toBe(false);expect(jointImportDependencies(f.file,existing).resources.some(r=>r.id==='source_picture')).toBe(false);expect(prepareJointPerformancePlacement(f.file,existing,f.target,f.targetSkin,f.scope).createdPages).toEqual([]);
 const copy=copyJointPageGraph(f.file,f.targetSkin,f.mapping,{});expect(()=>prepareJointPerformancePlacement(f.file,{...copy.mapping,assets:{...copy.mapping.assets,'image:source_picture':''}},f.target,f.targetSkin,f.scope,f.variables,copy.drafts)).toThrow('素材');expect(()=>prepareJointPerformancePlacement(f.file,copy.mapping,f.target,f.targetSkin,f.scope,{},copy.drafts)).toThrow('变量');expect(()=>prepareJointPerformancePlacement(f.file,copy.mapping,f.target,f.targetSkin,f.scope,f.variables,{})).toThrow('独立候选');
 const skip={...copy.mapping,components:Object.fromEntries(f.file.components.map(c=>[c.id,'$skip'])),events:{}};expect(prepareJointPerformancePlacement({...f.file,events:[]},skip,f.target,f.targetSkin,f.scope,f.variables,copy.drafts).createdVariables).toEqual([]);
});
it('rejects broken/extra page graphs and tampered page dependency manifests',()=>{
 const f=jointPageTransferFixture();expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,pages:f.file.pages!.slice(0,1)}))).toThrow('页面');expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,resources:f.file.resources.filter(r=>r.role!=='image')}))).toThrow('素材清单');expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,variables:f.file.variables.filter(r=>r.id!==f.note)}))).toThrow('变量清单');expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,pages:f.file.pages!.map(p=>({...p,script:'alert(1)'}))}))).toThrow('页面');
});
