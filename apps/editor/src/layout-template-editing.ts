import {applyWebPlayerAppearance,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,isWebLayoutComponentTemplates,readWebPlayerAppearance,WEB_LAYOUT_TEMPLATE_LIMIT,type CanonicalProject,type WebLayoutComponentGroup,type WebLayoutComponentTemplate,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import {layoutBatchPreviewProject} from './layout-batch-plan';
import {sameLayoutLibraryValue} from './layout-group-editing';

/** Temporary single-member views share the group workbench without creating a persistent group record. */
export function templateEditorSources(library:readonly WebLayoutComponentTemplate[]):readonly WebLayoutComponentGroup[]{return library.map((row,index)=>({id:'component_group_template_'+(index+1),name:row.name,surface:row.surface,components:[structuredClone(row.component)]}));}
export function templateEditorSource(library:readonly WebLayoutComponentTemplate[],id:string):WebLayoutComponentGroup{const index=library.findIndex(row=>row.id===id);if(index<0)throw Error('当前组件模板已不存在，请重新选择。');return templateEditorSources(library)[index]!;}
export function saveEditedLayoutTemplate(library:readonly WebLayoutComponentTemplate[],source:WebLayoutComponentTemplate,draft:WebLayoutComponentGroup,copy:boolean){
 const current=library.find(row=>row.id===source.id);if(!current||!sameLayoutLibraryValue(current,source))throw Error('当前组件模板已变化，请重新打开编辑；本次草稿未覆盖库记录。');
 if(draft.components.length!==1||draft.surface!==source.surface||draft.components[0]!.kind!==source.component.kind||draft.components[0]!.id!==source.component.id)throw Error('模板编辑需要保留组件身份、类型和来源页面。');
 let index=1;while(library.some(row=>row.id==='component_'+index))index++;
 if(copy&&library.length>=WEB_LAYOUT_TEMPLATE_LIMIT)throw Error('组件模板库已满，请更新现有模板或移除不用的模板。');
 const template:WebLayoutComponentTemplate={id:copy?'component_'+index:source.id,name:draft.name.trim(),surface:source.surface,component:structuredClone(draft.components[0]!)},rows=copy?[...library,template]:library.map(row=>row.id===source.id?template:row);
 if(!isWebLayoutComponentTemplates(rows))throw Error('模板名称重复或组件参数无效，请修改后保存。');return {template,library:rows};
}
/** Default layout and a reading sample are preview-only, including for a library-only native skin. */
export function layoutLibraryPreviewProject(project:CanonicalProject,page:WebPageLayout,surface:WebLayoutSurface,customPageId?:string):CanonicalProject{
 const appearance=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE,{libraryOnly:_only,componentTemplates:_templates,componentGroups:_groups,...skin}=appearance.skin??defaultWebPlayerSkin(appearance.theme,appearance.accent),base=appearance.skin?.layout&&!appearance.skin.libraryOnly&&!_templates&&!_groups?project:applyWebPlayerAppearance(project,{...appearance,skin:{...skin,layout:skin.layout??defaultWebPlayerLayout()}});
 let next=layoutBatchPreviewProject(base,page,surface,customPageId);
 if(surface==='reading'&&!Object.values(next.scripts).some(script=>script.statements.some(row=>row.kind==='dialogue'||row.kind==='narration'))){const id=next.manifest.entrySceneId,script=next.scripts[id];if(script)next={...next,scripts:{...next.scripts,[id]:{...script,statements:[{id:'template_preview_line',kind:'narration',textId:'template_preview_words',text:'在这里查看模板的外观与操作。此句只用于预览。'},{id:'template_preview_end',kind:'end',endingName:'模板预览完成'}]}}};}
 return next;
}
