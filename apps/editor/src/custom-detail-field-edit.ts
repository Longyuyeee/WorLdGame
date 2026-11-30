import {createWebCustomDetailPage,nextWebLayoutComponentId,type CustomListField,type WebCustomPage} from '@world-studio/project-domain';
export function addCustomDetailField(page:WebCustomPage,field:CustomListField):WebCustomPage {
 const bindings=page.detailBindings,extra=bindings?.fields??[],id=nextWebLayoutComponentId(page.layout.components);if(!bindings||!id||extra.length>=8||extra.some(b=>b.fieldId===field.id))throw Error('此字段已绑定，或详情组件／字段数量已达上限。');
 const base=createWebCustomDetailPage('page_preview','字段预览',[field]).layout.components.at(-1)!,i=extra.length,component={...base,id,desktop:{...base.desktop,x:5+i%2*31,y:-38+Math.floor(i/2)*9},mobile:{...base.mobile!,anchor:i%2?'bottom-right' as const:'bottom-left' as const,x:i%2?-5:5,y:-38+Math.floor(i/2)*9}};
 const components=page.layout.components.map(c=>{if(c.id!==bindings.body||c.desktop.anchor!=='top-left'||c.desktop.x!==5||c.desktop.y!==33||c.desktop.width!==60||c.desktop.height!==55)return c;return {...c,desktop:{...c.desktop,height:18},...(c.mobile?.anchor==='top-center'&&c.mobile.y===33&&c.mobile.height===55?{mobile:{...c.mobile,height:18}}:{})};});
 return {...page,layout:{...page.layout,components:[...components,component]},detailBindings:{...bindings,fields:[...extra,{fieldId:field.id,componentId:id,showLabel:true,emptyText:'未填写'}]}};
}
