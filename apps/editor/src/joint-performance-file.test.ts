import {expect,it} from 'vitest';
import {defaultWebPlayerSkin,loadProject,saveProject,resolveWebReadingPerformanceSkin,resolveWebReadingDeviceSkin,webReadingLinePerformance,readWebPlayerAppearance} from '@world-studio/project-domain';
import {jointFileFixture} from './joint-performance-file.fixture';
import {jointImportDependencies,jointStageCueSelection,placeJointStage,prepareJointPerformanceImport,readJointPerformanceFile,saveImportedJointPerformance,selectJointFileContent,selectJointFileEvents} from './joint-performance-file';
import {applyJointReading,applyJointResponses,captureJointReading,readJointPerformances,saveJointPerformance,withJointReading} from './joint-performance';
import {applyJointStageParameters,jointStageParameterResources,keepJointStageParameters} from './joint-stage-parameters';

it('transfers stage, fonts, two device layouts, independent components and explicitly mapped responses together',()=>{
 const f=jointFileFixture(),before=JSON.stringify([f.target,f.targetSkin,f.file]),plan=prepareJointPerformanceImport(readJointPerformanceFile(JSON.stringify(f.file)),f.mapping,f.target,f.targetSkin,f.scope);
 expect(plan.stage.cues.find(c=>c.command==='show')!.parameters.asset).toBe('target_actor');
 expect(plan.skin.layout!.reading.components[0]).toEqual(f.targetSkin.layout!.reading.components[0]);
 const added=plan.skin.layout!.reading.components[1]!;expect(added.id).not.toBe('layout_bookmark');expect(added.conditions!.visible!.rules[0]!.variableId).toBe('target_flag');
 const local=webReadingLinePerformance(plan.skin,f.scope)!.value;expect(local.looks!.text!.normal!.font).toBe('asset:target_font');
 const mobile=resolveWebReadingDeviceSkin(resolveWebReadingPerformanceSkin(plan.skin,f.scope,null),'mobile');expect(mobile.layout!.reading.mobile!.primary).toMatchObject({width:90,height:50,y:-8});expect(mobile.layout!.reading.components.find(c=>c.id===added.id)).toMatchObject({locked:true,mobile:{x:12}});
 const event=plan.skin.readingEvents!.at(-1)!;expect(event.event).toEqual(JSON.parse(f.mapping.events[f.rule.id]!));expect(event.scope).toEqual({kind:'line',...f.scope});expect(event.id).not.toBe(f.rule.id);expect(event.stage!.cues.find(c=>c.command==='show')!.parameters.asset).toBe('target_actor');
 const saved=loadProject(saveProject(withJointReading(f.target,plan.skin)));expect(readWebPlayerAppearance(saved)!.skin).toEqual(plan.skin);expect(JSON.stringify([f.target,f.targetSkin,f.file])).toBe(before);
});
it('maps local component identities explicitly and preserves existing component content/actions',()=>{
 const f=jointFileFixture(),mapping={...f.mapping,components:{layout_bookmark:'layout_bookmark',layout_note:'$skip'}},plan=prepareJointPerformanceImport(f.file,mapping,f.target,f.targetSkin,f.scope);
 expect(plan.skin.layout!.reading.components).toEqual(f.targetSkin.layout!.reading.components);
 expect(webReadingLinePerformance(plan.skin,f.scope)!.value.devices!.mobile!.layout).toMatchObject({components:{layout_bookmark:{locked:true}}});
 expect(JSON.stringify(webReadingLinePerformance(plan.skin,f.scope)!.value.devices)).not.toContain('layout_note');
 expect(jointImportDependencies(f.file,mapping).variables).toHaveLength(0);
});
it('prunes response dependencies and requires actual interaction identities without widening scope',()=>{
 const f=jointFileFixture();expect(()=>prepareJointPerformanceImport(f.file,{...f.mapping,events:{}},f.target,f.targetSkin,f.scope)).toThrow('实际互动');
 const file=selectJointFileEvents(f.file,[]),mapping={...f.mapping,components:{layout_bookmark:'$skip',layout_note:'$skip'},variables:{},events:{}};
 const plan=prepareJointPerformanceImport(file,mapping,f.target,f.targetSkin,f.scope);expect(plan.skin.readingEvents).toEqual(f.targetSkin.readingEvents);expect(jointImportDependencies(file,mapping).variables).toEqual([]);
});
it('omits unselected stage dependencies and appends mapped actions without replacing the target timing',()=>{
 const f=jointFileFixture(),kept=selectJointFileContent(f.file,[],[]);
 expect(kept.resources.map(r=>r.key)).not.toContain('character:actor');
 expect(kept.resources.map(r=>r.key)).toContain('font:source_font');
 const ids=f.file.stage.cues.filter(c=>c.command==='show').map(c=>c.id),selection={cueIds:ids,mode:'append' as const,offset:400};
 const source=prepareJointPerformanceImport(selectJointFileContent(f.file,[],ids),f.mapping,f.target,f.targetSkin,f.scope).stage;
 const target={cues:[],waitForEnd:false,hold:80,restoreText:false};
 expect(placeJointStage(target,kept.stage,{...selection,cueIds:[]})).toBe(target);
 const current={...target,cues:[{...source.cues[0]!,id:'transfer_cue_1',at:30}]};
 const combined=placeJointStage(current,source,selection);
 expect(combined).toMatchObject({waitForEnd:false,hold:80,restoreText:false});
 expect(combined.cues).toHaveLength(current.cues.length+source.cues.length);
 expect(combined.cues[0]).toEqual(current.cues[0]);
 expect(combined.cues[1]).toMatchObject({id:'transfer_cue_2',at:source.cues[0]!.at+400,parameters:{asset:'target_actor'}});
 const retimed=placeJointStage(current,source,{...selection,appendTimes:{[source.cues[0]!.id]:240}});
 expect(retimed.cues).toEqual([current.cues[0],{...combined.cues[1],at:240}]);
 expect(()=>placeJointStage(current,source,{...selection,offset:-1})).toThrow('偏移');
});
it('takes only a foreign background duration and easing without needing the source image',()=>{
 const f=jointFileFixture();
 const cue={id:'original_background',command:'background' as const,at:10,parameters:{action:'set',asset:'remote_art',transition:'dissolve',duration:'900ms',easing:'ease-in-out'}};
 const file={...f.file,stage:{...f.file.stage,cues:[cue]}};
 const target={...cue,id:cue.id,at:220,parameters:{...cue.parameters,asset:'target_bg',transition:'fade',duration:'450ms',easing:'linear'}};
 const original={...f.file.stage,cues:[target]};
 const recipe={...keepJointStageParameters(cue),fields:{duration:'replace' as const,easing:'replace' as const}};
 const picks={scope:f.scope,picks:{[cue.id]:{targetId:target.id,recipe}}};
 expect(jointStageParameterResources(file,[cue.id],picks)).toEqual([]);
 const result=applyJointStageParameters(file,[cue.id],picks,original,f.mapping,f.target);
 expect(result.stage).toEqual({...original,cues:[{...target,parameters:{...target.parameters,duration:'900ms',easing:'ease-in-out'}}]});
 expect(result.results[0]!.changes.map(change=>change.key)).toEqual(['duration','easing']);
 expect(original.cues[0]!.parameters.duration).toBe('450ms');
 const another={...cue,id:'another_background'};
 expect(()=>applyJointStageParameters({...file,stage:{...file.stage,cues:[cue,another]}},[cue.id,another.id],
  {...picks,picks:{...picks.picks,[another.id]:{targetId:target.id,recipe}}},original,f.mapping,f.target)).toThrow('同一目标动作');
});
it('appends only the whole sources after patching the existing stage, with independent start times',()=>{
 const background={id:'original_background',command:'background' as const,at:30,parameters:{action:'set',asset:'target_bg',duration:'450ms'}};
 const portrait={id:'portrait',command:'show' as const,at:200,parameters:{action:'show',asset:'target_actor',slot:'guest'}};
 const camera={id:'camera',command:'camera' as const,at:120,parameters:{action:'move',zoom:'1.1'}};
 const selection={cueIds:[background.id,portrait.id,camera.id],mode:'mixed' as const,offset:300,parameterCueIds:[background.id],appendTimes:{portrait:560}};
 expect(jointStageCueSelection(selection)).toEqual({whole:['portrait','camera'],parameters:['original_background']});
 const stage={cues:[{...background,parameters:{...background.parameters,duration:'750ms'}}],waitForEnd:false,hold:80,restoreText:false};
 const appended=placeJointStage(stage,{...stage,cues:[portrait,camera]},selection);
 expect(appended.cues).toEqual([stage.cues[0],{...portrait,id:'transfer_cue_1',at:560},{...camera,id:'transfer_cue_2',at:420}]);
 expect(appended).toMatchObject({waitForEnd:false,hold:80,restoreText:false});
 expect(()=>placeJointStage(stage,{...stage,cues:[portrait,camera]},{...selection,appendTimes:{portrait:-1}})).toThrow('开始时间');
});
it('rejects mismatched media, variables, duplicate targets and tampered manifests atomically',()=>{
 const f=jointFileFixture(),original=JSON.stringify(f.targetSkin);
 expect(()=>prepareJointPerformanceImport(f.file,{...f.mapping,assets:{...f.mapping.assets,'font:source_font':'target_actor'}},f.target,f.targetSkin,f.scope)).toThrow('类型不符');
 expect(()=>prepareJointPerformanceImport(f.file,{...f.mapping,variables:{[f.flag]:'missing'}},f.target,f.targetSkin,f.scope)).toThrow();
 const twoButtons=readJointPerformanceFile(JSON.stringify({...f.file,components:f.file.components.map(c=>({...c,kind:'button'}))}));
 expect(()=>prepareJointPerformanceImport(twoButtons,{...f.mapping,components:{layout_bookmark:'layout_bookmark',layout_note:'layout_bookmark'}},f.target,f.targetSkin,f.scope)).toThrow('同一个目标');
 expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,resources:[]}))).toThrow('素材清单');
 expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,components:f.file.components.map(c=>({...c,script:'alert(1)'}))}))).toThrow('组件配置');
 expect(()=>readJointPerformanceFile(JSON.stringify({...f.file,schemaVersion:2}))).toThrow('版本');expect(JSON.stringify(f.targetSkin)).toBe(original);
});
it('keeps device layouts in named combinations and preserves portable library snapshots through save/reopen',()=>{
 const f=jointFileFixture(),saved=saveJointPerformance(f.project,'双端组合',f.preset.stage,f.skin,f.scope),stored=readJointPerformances(loadProject(saveProject(saved))).find(p=>p.name==='双端组合')!;
 expect(stored.reading.devices).toEqual(captureJointReading(f.project,f.skin,f.scope).devices);
 const plan=prepareJointPerformanceImport(f.file,f.mapping,f.target,f.targetSkin,f.scope),library=saveImportedJointPerformance(withJointReading(f.target,plan.skin),plan.preset),reopened=loadProject(saveProject(library.project));expect(readJointPerformances(reopened).at(-1)!.events).toEqual(plan.preset.events);
});
it('honors per-category device preservation and reuses responses at the target line with fresh identities',()=>{
 const f=jointFileFixture(),plan=prepareJointPerformanceImport(f.file,f.mapping,f.target,f.targetSkin,f.scope),kept=applyJointReading(f.target,plan.skin,f.scope,{looks:{text:{normal:{fontSize:40}}},devices:{mobile:{'text:appearance':{fontSize:18}}}},{'text:appearance':'keep'});
 expect(webReadingLinePerformance(kept,f.scope)!.value.devices!.mobile!['text:appearance']).toEqual({fontSize:20});
 const scope={...f.scope,textId:'another'},reused=applyJointResponses(kept,plan.preset.events!,scope);expect(reused.readingEvents!.at(-1)!.scope).toEqual({kind:'line',...scope});expect(new Set(reused.readingEvents!.map(e=>e.id)).size).toBe(reused.readingEvents!.length);
});
it('activates an untouched native skin when importing real reading components into a blank work',()=>{
 const f=jointFileFixture(),native={...defaultWebPlayerSkin(),libraryOnly:'native' as const},file=selectJointFileEvents(f.file,[]),plan=prepareJointPerformanceImport(file,f.mapping,f.target,native,f.scope);
 expect(plan.skin.libraryOnly).toBeUndefined();expect(plan.skin.layout!.reading.components).toHaveLength(2);expect(()=>withJointReading(f.target,plan.skin)).not.toThrow();expect(native.libraryOnly).toBe('native');
});
