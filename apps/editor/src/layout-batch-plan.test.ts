import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,createWebCustomPageList,defaultWebLayoutMotionCue,defaultWebPageLayout,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,isWebLayoutComponent,webLayoutActions,loadProject,readWebPlayerAppearance,saveProject,type WebLayoutComponent,type WebLayoutComponentTemplate} from '@world-studio/project-domain';
import {applyLayoutBatch,emptyLayoutBatchPlan,layoutBatchPreviewProject} from './layout-batch-plan';
export const batchRows:WebLayoutComponent[]=[{id:'layout_1',kind:'button',name:'手札入口',text:'打开手札',assetId:'',action:'preferences',fit:'contain',desktop:{anchor:'top-left',x:5,y:5,width:24,height:16},mobile:{anchor:'top-left',x:10,y:8,width:40,height:20},appearance:{normal:{fontSize:20,color:'#123456',radius:8},hover:{fontSize:24,background:'#7155b6'}},motion:{entrance:defaultWebLayoutMotionCue('entrance','fade')}},{id:'layout_2',kind:'text',name:'剧情提示',text:'下一站见',assetId:'',action:'preferences',fit:'contain',desktop:{anchor:'bottom-right',x:-5,y:-5,width:30,height:12},mobile:null,appearance:{normal:{fontSize:30,color:'#abcdef'}}},{id:'layout_3',kind:'image',name:'手札装饰',text:'手札装饰',assetId:'',action:'preferences',fit:'contain',desktop:{anchor:'middle-center',x:0,y:0,width:20,height:20},mobile:null,locked:true}];
export const batchPage={...defaultWebPageLayout('title'),enabled:true,components:batchRows};
const ids=batchRows.map(row=>row.id);
it('applies relative state edits from independent effective values without accumulating previews or rewriting other fields',()=>{
 const plan={...emptyLayoutBatchPlan('desktop'),style:{fontSize:{mode:'offset' as const,value:2}}};
 const before=JSON.stringify(batchPage),a=applyLayoutBatch(batchPage,'title',ids,plan),b=applyLayoutBatch(batchPage,'title',ids,plan);
 expect(a.page).toEqual(b.page);expect(a.page.components[0]!.appearance!.normal!.fontSize).toBe(22);expect(a.page.components[1]!.appearance!.normal!.fontSize).toBe(32);expect(a.page.components[2]).toBe(batchRows[2]);expect(a.skipped.some(row=>row.includes('此类型不支持'))).toBe(true);expect(JSON.stringify(batchPage)).toBe(before);expect(a.page.components[0]!.appearance!.hover).toEqual(batchRows[0]!.appearance!.hover);expect(a.page.components[0]!.motion).toEqual(batchRows[0]!.motion);
 const hover=applyLayoutBatch(batchPage,'title',ids,{...plan,state:'hover'});expect(hover.page.components[0]!.appearance!.hover!.fontSize).toBe(26);expect(hover.page.components[1]).toBe(batchRows[1]);expect(hover.skipped.filter(row=>row.includes('只有按钮'))).toHaveLength(2);
 const all=applyLayoutBatch(batchPage,'title',[ids[0]!],{...plan,state:'all'});expect(all.page.components[0]!.appearance!.normal!.fontSize).toBe(22);expect(all.page.components[0]!.appearance!.hover!.fontSize).toBe(26);expect(all.page.components[0]!.appearance!.pressed!.fontSize).toBe(22);
});
it('separates both device origins, preserves anchors and locks, clamps documented limits and restores phone inheritance',()=>{
 const plan={...emptyLayoutBatchPlan('desktop'),device:'both' as const,box:{x:{mode:'offset' as const,value:4},width:{mode:'offset' as const,value:10}}};
 const result=applyLayoutBatch(batchPage,'title',ids,plan),a=result.page.components[0]!;expect(a.desktop).toMatchObject({x:9,width:34});expect(a.mobile).toMatchObject({x:14,width:50});expect(result.page.components[1]!.mobile).toMatchObject({x:-1,width:40});expect(result.page.components[2]).toBe(batchRows[2]);expect(result.skipped).toContain('手札装饰 · desktop：位置已锁定');
 const clamped=applyLayoutBatch(batchPage,'title',[ids[0]!],{...emptyLayoutBatchPlan('desktop'),box:{width:{mode:'offset',value:100}}});expect(clamped.page.components[0]!.desktop.width).toBe(100);expect(clamped.clamped).toHaveLength(1);
 const inherited=applyLayoutBatch(result.page,'title',ids,{...emptyLayoutBatchPlan('mobile'),inheritMobile:true});expect(inherited.page.components[0]!.mobile).toBeNull();expect(inherited.page.components[0]!.desktop).toEqual(a.desktop);expect(()=>applyLayoutBatch(batchPage,'title',ids,{...plan,inheritMobile:true})).toThrow('恢复手机跟随');
});
it('protects existing state fields and explicit field exceptions and only clears selected inherited styles',()=>{
 const plan={...emptyLayoutBatchPlan('desktop'),state:'all' as const,protectExisting:true,protectedKeys:['style.radius'],style:{fontSize:{mode:'set' as const,value:40},radius:{mode:'set' as const,value:20},background:{mode:'set' as const,value:'#112233'}}};
 const result=applyLayoutBatch(batchPage,'title',ids,plan),a=result.page.components[0]!;expect(a.appearance!.normal!.fontSize).toBe(20);expect(a.appearance!.hover!.fontSize).toBe(24);expect(a.appearance!.pressed!.fontSize).toBe(40);expect(a.appearance!.normal!.radius).toBe(8);expect(a.appearance!.hover!.background).toBe('#7155b6');expect(result.skipped.some(row=>row.includes('已保护'))).toBe(true);
 const clear=applyLayoutBatch(batchPage,'title',[ids[0]!],{...emptyLayoutBatchPlan('desktop'),style:{fontSize:{mode:'inherit'}}});expect(clear.page.components[0]!.appearance!.normal!.fontSize).toBeUndefined();expect(clear.page.components[0]!.appearance!.normal!.color).toBe('#123456');expect(clear.page.components[1]).toBe(batchRows[1]);
});
it('takes only requested template fields and state, keeps source templates, and applies explicit refinements last',()=>{
 const template:WebLayoutComponentTemplate={id:'component_1',name:'暮色按钮',surface:'title',component:{...batchRows[0]!,appearance:{normal:{fontSize:40,color:'#eeeeff',background:'#121233',radius:20},hover:{fontSize:44,color:'#ffccaa'}}}},snapshot=JSON.stringify(template);
 const plan={...emptyLayoutBatchPlan('desktop'),state:'hover' as const,templateId:template.id,templateFields:['fontSize','color','radius'] as const,templateReplace:true,protectedKeys:['style.color'],style:{fontSize:{mode:'offset' as const,value:2}}};
 const result=applyLayoutBatch(batchPage,'title',ids,plan,[template]);expect(result.page.components[0]!.appearance!.hover).toEqual({fontSize:46,background:'#7155b6'});expect(result.page.components[0]!.appearance!.normal).toEqual(batchRows[0]!.appearance!.normal);expect(result.page.components[1]).toBe(batchRows[1]);expect(JSON.stringify(template)).toBe(snapshot);expect(result.page.components[0]!.text).toBe(batchRows[0]!.text);expect(result.page.components[0]!.action).toBe(batchRows[0]!.action);
});
it('rejects malformed candidates and missing template references without changing the base',()=>{
 expect(()=>applyLayoutBatch(batchPage,'title',ids,{...emptyLayoutBatchPlan('desktop'),style:{fontSize:{mode:'set',value:NaN}}})).toThrow('整数');expect(()=>applyLayoutBatch(batchPage,'title',ids,{...emptyLayoutBatchPlan('desktop'),style:{color:{mode:'set',value:'#12'}}})).toThrow('候选参数');expect(()=>applyLayoutBatch(batchPage,'title',ids,{...emptyLayoutBatchPlan('desktop'),templateId:'missing'})).toThrow('已不存在');
});
it('takes motion only from a same-kind preset and preserves existing motion when protection is enabled',()=>{
 const button=batchRows[0]!,motion={entrance:defaultWebLayoutMotionCue('entrance','rise')};
 const template:WebLayoutComponentTemplate={id:'component_1',name:'上浮',surface:'title',component:{...button,motion}};
 const plan={...emptyLayoutBatchPlan('desktop'),templateByKind:{button:template.id},templateFields:[],templateMotion:true};
 const result=applyLayoutBatch(batchPage,'title',ids,plan,[template]);
 expect(result.changes.map(row=>[row.id,row.fields[0]?.path])).toEqual([[button.id,'motion']]);
 expect(result.page.components[0]).toEqual({...button,motion});
 expect(result.page.components[1]).toBe(batchRows[1]);
 expect(applyLayoutBatch(batchPage,'title',ids,{...plan,protectExisting:true},[template]).page).toBe(batchPage);
 expect(applyLayoutBatch(batchPage,'title',ids,{...plan,templateOverrides:{[button.id]:{skipMotion:true}}},[template]).page).toBe(batchPage);
 expect(()=>applyLayoutBatch(batchPage,'title',ids,{...plan,templateByKind:{text:template.id}},[template])).toThrow('当前类型');
});
it('builds all shared surface previews and targets only the requested custom page, preserving story, lists and other pages through reopen',()=>{
 const base=createProjectTemplate('共同编辑作品','batch-author'),custom={...createWebCustomPage('page_1','线索册'),layout:{...defaultWebPageLayout('menu'),enabled:true,components:batchRows},lists:[createWebCustomPageList('layout_list_1')]},other=createWebCustomPage('page_2','角色册','info'),appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),title:batchPage,pages:[custom,other]}}},project=applyWebPlayerAppearance(base,appearance),next=applyLayoutBatch(batchPage,'title',[ids[0]!],{...emptyLayoutBatchPlan('desktop'),style:{radius:{mode:'set',value:18}}}).page;
 for(const surface of ['title','reading','save'] as const){const target={...next,components:next.components.map(row=>({...row,action:webLayoutActions(surface)[0]!}))},p=layoutBatchPreviewProject(project,target,surface);expect(readWebPlayerAppearance(p)!.skin!.layout![surface]).toEqual(target);expect(readWebPlayerAppearance(p)!.skin!.layout!.pages).toEqual([custom,other]);}
 const saved=loadProject(saveProject(layoutBatchPreviewProject(project,next,'menu','page_1'))),layout=readWebPlayerAppearance(saved)!.skin!.layout!;expect(layout.pages![0]!.layout.components[0]!.appearance!.normal!.radius).toBe(18);expect(layout.pages![0]!.lists).toEqual(custom.lists);expect(layout.pages![1]).toEqual(other);expect(layout.title).toEqual(batchPage);expect(saved.scripts).toEqual(project.scripts);expect(saved.variables).toEqual(project.variables);expect(readWebPlayerAppearance(project)).toEqual(appearance);expect(()=>layoutBatchPreviewProject(project,next,'menu','gone')).toThrow('不存在');
 for(const row of next.components)expect(isWebLayoutComponent(row,'title')).toBe(true);
});
