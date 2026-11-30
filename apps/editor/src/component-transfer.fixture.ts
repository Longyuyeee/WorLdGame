import {applyWebPlayerAppearance,readWebPlayerAppearance,type WebLayoutComponent} from '@world-studio/project-domain';
import {layoutGroupBundleFixture} from './layout-group-bundle.fixture';
import {componentBundleAsGroup,exportComponentBundle,readComponentBundle} from './layout-component-bundle';
import {emptyLayoutGroupPlan} from './layout-component-groups';
import type {LayoutGroupImportOptions} from './layout-group-bundle';
export async function componentTransferFixture(){
 const f=await layoutGroupBundleFixture(),source={...f.group.components[1]!,appearance:{...f.group.components[1]!.appearance,normal:{...f.group.components[1]!.appearance!.normal,font:'asset:font' as const}}},bytes=await exportComponentBundle(f.source,source,'title','手札入口组件',f.reader,'入口组件署名'),bundle=await readComponentBundle(bytes),group=componentBundleAsGroup(bundle).group;
 const {interaction:_interaction,navigation:_navigation,...base}=source,targetRow:WebLayoutComponent={...base,id:'layout_target',name:'自己的入口',text:'继续我的故事',action:'resume',navigation:{kind:'back'},desktop:{...source.desktop,x:12},mobile:{...source.desktop,width:72},appearance:{normal:{color:'#224466',fontSize:16}}},appearance=readWebPlayerAppearance(f.target)!,pages=appearance.skin!.layout!.pages!,target=applyWebPlayerAppearance(f.target,{...appearance,skin:{...appearance.skin!,layout:{...appearance.skin!.layout!,pages:pages.map(page=>page.id==='page_1'?{...page,layout:{...page.layout,enabled:true,components:[targetRow]}}:page)}}});
 const page=readWebPlayerAppearance(target)!.skin!.layout!.pages![0]!.layout,options:LayoutGroupImportOptions={name:bundle.template.name,sameName:'copy',purpose:'library',surface:'menu',customPageId:'page_1',variables:{flag:'target_flag'},actions:{[source.id]:'resume'},navigation:{[source.id]:'page:page_2'},placement:{...emptyLayoutGroupPlan(group,page),mapping:{[source.id]:targetRow.id}}};
 return {...f,source,bytes,bundle,group,target,targetRow,options,page};
}
