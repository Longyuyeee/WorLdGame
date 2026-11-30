import {expect,it} from 'vitest';
import {createVariableEntity,createWebCustomPage} from '@world-studio/project-domain';
import {jointPageTransferFixture} from './joint-page-transfer.fixture';
import {copyJointPageGraph,prepareJointPerformancePlacement} from './joint-performance-placement';
import {makeJointMappingRecipe,readJointMappingRecipe,restoreJointMappingRecipe} from './joint-mapping-recipe';
import {keepJointStageParameters,reuseStageSelection} from './joint-stage-parameters';
it('restores the whole mapping including chosen responses and draft definitions into a private candidate',()=>{
 const f=jointPageTransferFixture(),copy=copyJointPageGraph(f.file,f.targetSkin,f.mapping,{}),recipe=makeJointMappingRecipe(f.file,f.target,copy.mapping,f.variables,copy.drafts,[f.rule.id]),before=JSON.stringify([f.target,f.targetSkin]),restored=restoreJointMappingRecipe(readJointMappingRecipe(JSON.stringify(recipe),f.file,f.target),f.file,f.target,f.targetSkin),plan=prepareJointPerformancePlacement(f.file,restored.mapping,f.target,f.targetSkin,f.scope,restored.variables,restored.pages);
 expect(plan.createdPages).toHaveLength(2);expect(plan.createdVariables).toHaveLength(1);expect(restored.events).toEqual([f.rule.id]);expect(JSON.stringify([f.target,f.targetSkin])).toBe(before);
 // Reuse after adoption keeps author-edited bodies and variable defaults instead of copying over them.
 const edited={...plan.project,variables:{...plan.variables,variables:plan.variables.variables.map(v=>v.id===plan.createdVariables[0]!.id?{...v,defaultValue:'作者的新初值'}:v)}},again=restoreJointMappingRecipe(recipe,f.file,edited,plan.skin),next=prepareJointPerformancePlacement(f.file,again.mapping,edited,plan.skin,f.scope,again.variables,again.pages);expect(next.createdPages).toHaveLength(0);expect(next.createdVariables).toHaveLength(0);expect(next.variables).toEqual(edited.variables);expect(next.skin.layout!.pages).toEqual(plan.skin.layout!.pages);
});
it('reallocates candidate identities occupied by unrelated content and rejects a wrong source/target or malformed mapping',()=>{
 const f=jointPageTransferFixture(),copy=copyJointPageGraph(f.file,f.targetSkin,f.mapping,{}),recipe=makeJointMappingRecipe(f.file,f.target,copy.mapping,f.variables,copy.drafts,[f.rule.id]),occupiedId=f.variables.page_note!.id,project={...f.target,variables:{...f.target.variables,variables:[...f.target.variables.variables,createVariableEntity(occupiedId,'另一个开关','boolean',false,'story')]}},pageId=Object.values(copy.drafts)[0]!.id,skin={...f.targetSkin,layout:{...f.targetSkin.layout!,pages:[...f.targetSkin.layout!.pages!,createWebCustomPage(pageId,'另一个页面','info')]}},next=restoreJointMappingRecipe(recipe,f.file,project,skin);
 expect(next.variables.page_note!.id).not.toBe(occupiedId);expect(next.pages.page_letter!.id).not.toBe(pageId);expect(()=>prepareJointPerformancePlacement(f.file,next.mapping,project,skin,f.scope,next.variables,next.pages)).not.toThrow();
 expect(()=>readJointMappingRecipe(JSON.stringify(recipe),{...f.file,name:'另一组合'},f.target)).toThrow('其他来源');expect(()=>readJointMappingRecipe(JSON.stringify(recipe),f.file,{...f.target,manifest:{...f.target.manifest,projectId:'another'}})).toThrow('另一部目标');expect(()=>readJointMappingRecipe(JSON.stringify({...recipe,mapping:{...recipe.mapping,assets:{bad:null}}}),f.file,f.target)).toThrow('对象设置');
});
it('round-trips a partial stage selection and restores old recipes as a full replacement',()=>{
 const f=jointPageTransferFixture();
 const older=makeJointMappingRecipe(f.file,f.target,f.mapping,{}, {},[]);
 const current=makeJointMappingRecipe(f.file,f.target,f.mapping,{}, {},[],{cueIds:[],mode:'append',offset:0});
 expect(restoreJointMappingRecipe(current,f.file,f.target,f.targetSkin).stage).toEqual({cueIds:[],mode:'append',offset:0});
 expect(restoreJointMappingRecipe(older,f.file,f.target,f.targetSkin).stage).toEqual({cueIds:f.file.stage.cues.map(c=>c.id),mode:'replace',offset:0});
 expect(()=>readJointMappingRecipe(JSON.stringify({...current,stage:{cueIds:['missing'],mode:'append',offset:0}}),f.file,f.target)).toThrow('舞台动作或偏移');
});
it('saves action parameters and only preselects their target on the original line',()=>{
 const f=jointPageTransferFixture(),cue=f.file.stage.cues[0]!;
 const selection={cueIds:[cue.id],mode:'parameters' as const,offset:0,parameters:{scope:f.scope,picks:{[cue.id]:{targetId:'draft_1',recipe:keepJointStageParameters(cue)}}}};
 const saved=makeJointMappingRecipe(f.file,f.target,f.mapping,{},{},[],selection);
 const restored=restoreJointMappingRecipe(saved,f.file,f.target,f.targetSkin).stage;
 expect(reuseStageSelection(restored,f.scope)).toEqual(selection);
 const scope={...f.scope,textId:'another-line'};
 expect(reuseStageSelection(restored,scope).parameters).toEqual({scope,picks:{[cue.id]:{targetId:'',recipe:keepJointStageParameters(cue)}}});
});
it('round-trips mixed choices and rejects a time or parameter scope for an unselected action',()=>{
 const f=jointPageTransferFixture(),cue=f.file.stage.cues[0]!;
 const selection={cueIds:[cue.id],mode:'mixed' as const,offset:250,parameterCueIds:[],appendTimes:{[cue.id]:560}};
 const recipe=makeJointMappingRecipe(f.file,f.target,f.mapping,{},{},[],selection);
 expect(restoreJointMappingRecipe(recipe,f.file,f.target,f.targetSkin).stage).toEqual(selection);
 expect(()=>readJointMappingRecipe(JSON.stringify({...recipe,stage:{...selection,appendTimes:{missing:100}}}),f.file,f.target)).toThrow('逐动作开始时间');
 expect(()=>readJointMappingRecipe(JSON.stringify({...recipe,stage:{...selection,parameterCueIds:['missing']}}),f.file,f.target)).toThrow('逐动作取用范围');
});
