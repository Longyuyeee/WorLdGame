import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,exportProjectBinaryZip,importProjectBinaryZip,readWebPlayerAppearance,webPlayerSkinReferences,type WebNativeObjectGroup} from '@world-studio/project-domain';
import {applySkinImportPlan,defaultSkinChoices} from './player-skin-bundle';
import {nativeGroupBundleFixture} from './native-group-bundle.fixture';
import {exportNativeGroupBundle,nativeGroupVariableChoiceError,prepareNativeGroupImport,readNativeGroupBundle} from './native-group-bundle';
import {groupObjects} from './native-object-groups.fixture';
it('exports one independent group with real resources, explicitly maps bindings and previews without modifying target pages or story',async()=>{
 const f=await nativeGroupBundleFixture(),snapshot=structuredClone(f.target),files=importProjectBinaryZip(f.bytes);expect(Object.keys(files).filter(key=>!key.startsWith('blobs/'))).toEqual(['native-group.json']);expect(f.bundle.assets.map(row=>row.assetId).sort()).toEqual(['font','frame']);expect(f.bundle.variableReferences).toEqual([{id:'flag',type:'boolean',name:'手札已读'}]);expect(new TextDecoder().decode(files['native-group.json'])).not.toContain('defaultValue');
 const plan=await prepareNativeGroupImport(f.bundle,f.target,defaultSkinChoices(f.bundle,f.target),null,groupObjects,f.options),screens=plan.appearance.skin!.screens!,group=screens.objectGroups![0]!;expect(plan.inputs).toHaveLength(2);expect(plan.inputs.find(row=>row.kind==='font')!.preservedFields!.fontScope).toBe('component');expect(group.members[1]!.content!.textBinding!.variableId).toBe('target_flag');expect(group.members[2]!.content!.states!.confirm!.textBinding!.variableId).toBe('target_flag');expect(group.members[0]!.common!.normal!.font).not.toBe('asset:font');expect(group.members[2]!.content!.states!.confirm!.iconAssetId).not.toBe('frame');expect(screens.objects).toEqual(readWebPlayerAppearance(f.target)!.skin!.screens!.objects);expect(readWebPlayerAppearance(plan.candidateProject)!.skin!.screens!.objects!.save!.dst!.layout!.rowGap).toBe(24);expect(plan.previewProject.variables).toEqual(f.target.variables);expect(plan.previewProject.scripts).toEqual(f.target.scripts);expect(plan.appearance.skin!.fonts).toEqual(readWebPlayerAppearance(f.target)!.skin!.fonts);expect(f.target).toEqual(snapshot);
});
it('requires explicit variable choices even with an identical ID and supports per-reference author-text fallbacks',async()=>{
 const f=await nativeGroupBundleFixture(),resources=defaultSkinChoices(f.bundle,f.target);await expect(prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,variables:{}})).rejects.toThrow('选择');await expect(prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,variables:{flag:'flag'}})).rejects.toThrow('同类型');
 const plan=await prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,variables:{flag:'@fallback'}}),members=plan.group.members;expect(members[1]!.content).toMatchObject({mode:'custom',text:'回退手札'});expect(members[1]!.content!.textBinding).toBeUndefined();expect(members[2]!.content!.states!.confirm).toMatchObject({mode:'custom',text:'确认手札'});expect(members[2]!.content!.states!.confirm!.textBinding).toBeUndefined();expect(nativeGroupVariableChoiceError([{id:'a',name:'甲',type:'boolean'},{id:'b',name:'乙',type:'boolean'}],f.target.variables.variables,{a:'target_flag',b:'target_flag'})).toContain('不能合并');
});
it('adopts only enabled members and range, refuses mapping conflicts before any write and fences stale variables',async()=>{
 const f=await nativeGroupBundleFixture(),resources=defaultSkinChoices(f.bundle,f.target),options={...f.options,purpose:'apply' as const,members:['member_1'],take:{...f.options.take,content:'layout' as const,devices:'current' as const}},plan=await prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,options),objects=plan.appearance.skin!.screens!.objects!.save!;expect(objects.dst!.layout!.rowGap).toBe(24);expect(objects.dst!.mobileLayout).toBeUndefined();expect(objects.dst_title).toBeUndefined();expect(objects.dst_action).toBeUndefined();
 await expect(prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,purpose:'apply',mapping:{member_1:'dst'}})).rejects.toThrow();await expect(prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,purpose:'apply',mapping:{...f.options.mapping,member_3:'dst_title'}})).rejects.toThrow('同一个');await expect(prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,{...f.options,purpose:'apply',mapping:{...f.options.mapping,member_3:'src_title'}})).rejects.toThrow('类型');expect(()=>applySkinImportPlan({...f.target,variables:{...f.target.variables,variables:[]}},plan)).toThrow('变量已变化');expect(readWebPlayerAppearance(f.target)!.skin!.screens!.objectGroups).toBeUndefined();
});
it('round-trips independent member scopes and resets, and applies exclusions without changing the stored recipe',async()=>{
 const f=await nativeGroupBundleFixture();
 const group:WebNativeObjectGroup={...f.group,members:[
  {...f.group.members[0]!,recipe:{fields:['layout.rowGap','mobileLayout.rowGap','common.normal.radius'],inherit:['mobileLayout.rowGap']}},
  {...f.group.members[1]!,recipe:{fields:['content.base.mode','content.base.textBinding']}},
  {...f.group.members[2]!,recipe:{fields:[]}},
 ]};
 const bundle=await readNativeGroupBundle(await exportNativeGroupBundle(f.source,group,f.reader,''));
 expect(bundle.group).toEqual(group);
 const appearance=readWebPlayerAppearance(f.target)!,skin=appearance.skin!;
 const target=applyWebPlayerAppearance(f.target,{...appearance,skin:{...skin,screens:{...skin.screens!,objects:{save:{
  dst:{part:'card',label:'目标卡片',layout:{rowGap:6,direction:'row'},mobileLayout:{rowGap:11,gap:7},common:{normal:{radius:9,background:'#233344'}}},
  dst_title:{part:'text',label:'目标卡片 · 标题',content:{text:'目标保留文字',prefix:'保留 · '}},
 }}}}});
 const plan=await prepareNativeGroupImport(bundle,target,defaultSkinChoices(bundle,target),null,groupObjects,{
  ...f.options,purpose:'apply',take:{...f.options.take,replace:true},excludedFields:{member_1:['common.normal.radius']},
 });
 const objects=plan.appearance.skin!.screens!.objects!.save!;
 expect(objects.dst).toMatchObject({layout:{rowGap:24,direction:'row'},mobileLayout:{gap:7},common:{normal:{radius:9,background:'#233344'}}});
 expect(objects.dst!.mobileLayout!.rowGap).toBeUndefined();
 expect(objects.dst_title!.content).toMatchObject({mode:'variable',text:'目标保留文字',prefix:'保留 · ',textBinding:{variableId:'target_flag'}});
 expect(objects.dst_action).toBeUndefined();
 expect(plan.memberChanges[0]!.fields.map(field=>field.key)).toEqual(['layout.rowGap','mobileLayout.rowGap']);
 expect(plan.group.members[0]!.recipe).toEqual(group.members[0]!.recipe);
 expect(plan.group.members[0]!.mobileLayout!.rowGap).toBe(15);
 const files=importProjectBinaryZip(await exportNativeGroupBundle(f.source,group,f.reader,''));
 const descriptor=JSON.parse(new TextDecoder().decode(files['native-group.json']));
 descriptor.group.members[0].recipe.inherit.push('layout.width');
 files['native-group.json']=new TextEncoder().encode(JSON.stringify(descriptor));
 await expect(readNativeGroupBundle(exportProjectBinaryZip(files))).rejects.toThrow('成员关系或参数无效');
});
it('repairs missing packaged resources through explicit fallbacks or replacement files and rejects corrupt bytes',async()=>{
 const f=await nativeGroupBundleFixture(),files=importProjectBinaryZip(f.bytes),asset=f.bundle.assets.find(row=>row.kind==='font')!;delete files['blobs/'+asset.source.digest.slice(7)];const missing=await readNativeGroupBundle(exportProjectBinaryZip(files));await expect(prepareNativeGroupImport(missing,f.target,{frame:{mode:'package'}},null,groupObjects,f.options)).rejects.toThrow('选择');
 const fallback=await prepareNativeGroupImport(missing,f.target,{frame:{mode:'fallback'},font:{mode:'fallback'}},null,groupObjects,f.options);expect(fallback.inputs).toHaveLength(0);expect(webPlayerSkinReferences(fallback.appearance.skin!)).toEqual([]);expect(fallback.group.members[0]!.layout!.rowGap).toBe(24);
 const repaired=await prepareNativeGroupImport(missing,f.target,{frame:{mode:'file',bytes:f.png,mimeType:'image/png',name:'替代边框.png'},font:{mode:'file',bytes:f.font,mimeType:'font/woff2',name:'替代字体.woff2'}},null,groupObjects,f.options);expect(repaired.inputs).toHaveLength(2);
 const corrupt=importProjectBinaryZip(f.bytes),blob=Object.keys(corrupt).find(key=>key.startsWith('blobs/'))!;corrupt[blob]=new Uint8Array([1,2,3]);await expect(readNativeGroupBundle(exportProjectBinaryZip(corrupt))).rejects.toThrow('摘要或大小');
});
it('rejects undeclared files and tampered variable/graph metadata and requires explicit replacement of a named library entry',async()=>{
 const f=await nativeGroupBundleFixture();for(const mutation of ['extra','variable','cycle']){const files=importProjectBinaryZip(f.bytes),value=JSON.parse(new TextDecoder().decode(files['native-group.json']!));if(mutation==='extra')files['extra.txt']=new Uint8Array([0]);if(mutation==='variable')value.variableReferences[0].type='number';if(mutation==='cycle')value.group.members[0].parentKey='member_2';files['native-group.json']=new TextEncoder().encode(JSON.stringify(value));await expect(readNativeGroupBundle(exportProjectBinaryZip(files))).rejects.toThrow();}
 const resources=defaultSkinChoices(f.bundle,f.target),first=await prepareNativeGroupImport(f.bundle,f.target,resources,null,groupObjects,f.options),target=first.previewProject,choices=defaultSkinChoices(f.bundle,target);await expect(prepareNativeGroupImport(f.bundle,target,choices,first.reader,groupObjects,f.options)).rejects.toThrow('同名');const replace=await prepareNativeGroupImport(f.bundle,target,choices,first.reader,groupObjects,{...f.options,sameName:'replace'});expect(replace.appearance.skin!.screens!.objectGroups).toHaveLength(1);expect(replace.group.id).toBe(first.group.id);expect(replace.inputs).toHaveLength(0);
});
it('stops cancelled export, read and preparation without changing either project',async()=>{
 const f=await nativeGroupBundleFixture(),controller=new AbortController();controller.abort();await expect(exportNativeGroupBundle(f.source,f.group,f.reader,'',false,controller.signal)).rejects.toThrow();await expect(readNativeGroupBundle(f.bytes,controller.signal)).rejects.toThrow();await expect(prepareNativeGroupImport(f.bundle,f.target,defaultSkinChoices(f.bundle,f.target),null,groupObjects,f.options,controller.signal)).rejects.toThrow();
});
