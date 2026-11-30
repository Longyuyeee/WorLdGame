import {expect,it} from 'vitest';
import {loadProject,saveProject,type JsonObject} from '@world-studio/project-domain';
import {compileProject} from '@world-studio/project-compiler';
import {readStoryMotion} from '@world-studio/story-core';
import {performanceFixture} from './performance-arrangement.fixture';
import {performancePreview,type PerformanceArrangement,type PerformanceCue} from './performance-arrangement';
import {createStudioSessionFromCanonical} from './studio-session';
import {defaultPerformancePartRecipe,type PerformancePartRecipe} from './performance-part-reuse';
import {bindPerformanceComposition,buildPerformanceComposition,compositionLayer,compositionSource,makePerformanceCompositionPreset,readPerformanceCompositionPresets,writePerformanceCompositionPreset,type PerformanceCompositionLayer} from './performance-composition';
import {compositionFixture} from './performance-composition.fixture';

it('combines independent sources, target exceptions and skip while preserving starts, identity, unrelated parameters and the input',()=>{
 const {s,r,a,one,two}=compositionFixture(),before=JSON.stringify(a),custom={mode:'custom' as const,source:compositionSource(r,'独立构图'),recipe:defaultPerformancePartRecipe(r)},layers=[{...one,overrides:{second:custom}},{...two,recipe:{...two.recipe,groups:{...two.recipe.groups,framing:'keep' as const,rhythm:'replace' as const}},overrides:{second:{mode:'skip' as const}}}];
 const result=buildPerformanceComposition(a,layers),first=result.arrangement.cues.find(c=>c.id==='first')!,second=result.arrangement.cues.find(c=>c.id==='second')!;
 expect(first).toMatchObject({at:2200,parameters:{zoom:'1.5',duration:'700ms',channel:'custom.owner'}});expect(second).toMatchObject({at:3200,parameters:{zoom:'0.95',duration:'500ms'}});expect(result.changed).toBe(2);expect(result.reports[1]!.results[1]!.reason).toBe('此目标跳过本层');expect(result.conflicts).toHaveLength(0);expect(JSON.stringify(a)).toBe(before);expect(result.arrangement.cues[0]).toBe(s);
 const p=performanceFixture(),statements=createStudioSessionFromCanonical(p).project.scenes[0]!.statements,compiled=compileProject(performancePreview(p,statements,'line',result.arrangement));expect(compiled.ok,JSON.stringify(compiled.diagnostics)).toBe(true);
});
it('reports later layer overrides even for equally named layers, supports order and disabled comparisons, and freezes original sources',()=>{
 const {a,one,two,s}=compositionFixture(),layers=[one,{...two,title:one.title}];
 expect(buildPerformanceComposition(a,layers).conflicts.some(c=>c.targetId==='first'&&c.key==='zoom')).toBe(true);
 expect(buildPerformanceComposition(a,layers).arrangement.cues[2]!.parameters.zoom).toBe('0.95');
 expect(buildPerformanceComposition(a,[layers[1]!,one]).arrangement.cues[2]!.parameters.zoom).toBe('1.5');
 expect(buildPerformanceComposition(a,[one,{...two,enabled:false}]).arrangement.cues[2]!.parameters.zoom).toBe('1.5');
 const frozen=buildPerformanceComposition(a,[{...two,targets:['source']},{...one,targets:['first']}]);
 expect(frozen.arrangement.cues[0]!.parameters.zoom).toBe('0.95');expect(frozen.arrangement.cues[2]!.parameters.zoom).toBe('1.5');expect(s.parameters.zoom).toBe('1.5');
});
it('keeps independently copied recipes when shared settings change and restores inheritance by removing the override',()=>{
 const {a,one,r}=compositionFixture(),override={mode:'custom' as const,source:compositionSource(r,'独立'),recipe:defaultPerformancePartRecipe(r)},changed={...one,recipe:{...one.recipe,groups:{...one.recipe.groups,framing:'clear' as const}},overrides:{second:override}};
 const next=buildPerformanceComposition(a,[changed]);expect(next.arrangement.cues[2]!.parameters.zoom).toBe('1');expect(next.arrangement.cues[3]!.parameters.zoom).toBe('0.95');
 expect(buildPerformanceComposition(a,[{...changed,overrides:{}}]).arrangement.cues[3]!.parameters.zoom).toBe('1');
});
it('combines character stages from different sources and cancels one target entrance without changing its other phases or slot',()=>{
 const actor=(id:string,at:number,extra:Record<string,string>):PerformanceCue=>({id,at,command:'show',parameters:{action:'show',asset:'actor',slot:id,motion:'breathe',motionDuration:'1500ms',motionEnter:'fade-in',motionEnterDuration:'400ms',...extra}}),s=actor('s',0,{motion:'float',motionDuration:'2400ms'}),r=actor('r',200,{motionReaction:'nod',motionReactionDuration:'500ms'}),t=actor('t',500,{}),u=actor('u',800,{}),a:PerformanceArrangement={cues:[s,r,t,u],waitForEnd:true,hold:100,restoreText:true};
 const keep=(cue:PerformanceCue):PerformancePartRecipe=>{const d=defaultPerformancePartRecipe(cue);return {...d,phases:Object.fromEntries(Object.keys(d.phases).map(k=>[k,{mode:'keep',content:'all'}]))};},idle={...keep(s),phases:{...keep(s).phases,idle:{mode:'replace' as const,content:'rhythm' as const}}},reaction={...keep(r),phases:{...keep(r).phases,reaction:{mode:'replace' as const,content:'all' as const}}};
 const layers=[compositionLayer('idle',compositionSource(s,'持续节奏'),['t','u'],idle),{...compositionLayer('reaction',compositionSource(r,'点头'),['t','u'],reaction),overrides:{u:{mode:'custom' as const,source:compositionSource(r,'取消入场'),recipe:{...reaction,phases:{...reaction.phases,entrance:{mode:'clear' as const,content:'all' as const}}}}}}];
 const next=buildPerformanceComposition(a,layers),m=readStoryMotion('show','show',next.arrangement.cues[3]!.parameters)!;
 expect(m).toMatchObject({kind:'breathe',duration:2400,phaseModes:{entrance:'cancel',idle:'replace',reaction:'replace'}});expect(next.arrangement.cues[3]).toMatchObject({id:'u',at:800,parameters:{slot:'u',asset:'actor'}});expect(readStoryMotion('show','show',next.arrangement.cues[2]!.parameters)?.phaseModes?.entrance).toBe('replace');
});
it('rejects any broken layer or target atomically, reports incompatible types and source self-use without modifying them',()=>{
 const {a,one,two,s}=compositionFixture(),before=JSON.stringify(a),bad={...two,recipe:{...two.recipe,groups:{...two.recipe.groups,framing:'bad'}}} as unknown as PerformanceCompositionLayer;
 expect(()=>buildPerformanceComposition(a,[one,bad])).toThrow();expect(()=>buildPerformanceComposition(a,[{...one,targets:['missing']}])).toThrow();expect(()=>buildPerformanceComposition(a,[{...one,overrides:{missing:{mode:'skip'}}}])).toThrow();expect(()=>buildPerformanceComposition(a,Array.from({length:13},(_,i)=>({...one,id:`l_${i}`})))).toThrow(/12/);
 const r=buildPerformanceComposition(a,[{...one,targets:['source','background']}]);expect(r.changed).toBe(0);expect(r.skipped).toBe(2);expect(r.arrangement.cues[0]).toBe(s);expect(JSON.stringify(a)).toBe(before);
});
it('persists portable sources, roles, ordered layers and exceptions; rebinds to new targets and keeps story/assets intact',()=>{
 const {a,one,two,r}=compositionFixture(),p=performanceFixture(),layers=[{...one,overrides:{second:{mode:'custom' as const,source:compositionSource(r,'例外来源'),recipe:defaultPerformancePartRecipe(r)}}},{...two,enabled:false}],preset=makePerformanceCompositionPreset('两人不同构图',a,layers,c=>`${c.id} · ${c.at}ms`),saved=writePerformanceCompositionPreset(p,preset),loaded=loadProject(saveProject(saved));
 expect(preset.layers[0]!.source).not.toHaveProperty('sourceId');expect(JSON.stringify(preset)).not.toContain('2200"');expect(preset.roles).toHaveLength(2);expect(readPerformanceCompositionPresets(loaded)).toEqual([preset]);expect(loaded.scripts).toEqual(p.scripts);expect(loaded.assets).toEqual(p.assets);
 const target={...a,cues:a.cues.map(c=>({...c,id:`new_${c.id}`,at:c.at+100}))},bindings={target_1:'new_first',target_2:'new_second'},bound=bindPerformanceComposition(preset,bindings,target),result=buildPerformanceComposition(target,bound);
 expect(bound[0]!.overrides.new_second?.mode).toBe('custom');expect(result.arrangement.cues.find(c=>c.id==='new_second')).toMatchObject({at:3300,parameters:{zoom:'0.95'}});expect(writePerformanceCompositionPreset(saved,preset).ui.preservedFields?.performanceCompositionPresets).toHaveLength(1);
 expect(()=>bindPerformanceComposition(preset,{},target)).toThrow(/对应/);expect(()=>bindPerformanceComposition(preset,{target_1:'new_background',target_2:'new_second'},target)).toThrow(/同类型/);expect(()=>bindPerformanceComposition(preset,{target_1:'new_first',target_2:'new_first'},target)).toThrow(/不同动作/);
});
it('rejects malformed saved combinations and empty target saves instead of silently dropping exceptions',()=>{
 const {a,one}=compositionFixture(),p=performanceFixture(),preset=makePerformanceCompositionPreset('组合',a,[one],c=>c.id);
 expect(()=>makePerformanceCompositionPreset('',a,[one],c=>c.id)).toThrow();expect(()=>makePerformanceCompositionPreset('空',a,[{...one,targets:[]}],c=>c.id)).toThrow(/目标/);
 for(const bad of [{...preset,roles:[...preset.roles,preset.roles[0]!]},{...preset,layers:[{...preset.layers[0]!,source:{...preset.layers[0]!.source,sourceId:'old_id'}}]},{...preset,layers:[{...preset.layers[0]!,overrides:[]}]},{...preset,layers:[{...preset.layers[0]!,recipe:{groups:[],phases:[]}}]}])expect(()=>readPerformanceCompositionPresets({...p,ui:{...p.ui,preservedFields:{performanceCompositionPresets:[bad] as unknown as JsonObject[]}}})).toThrow();
});
