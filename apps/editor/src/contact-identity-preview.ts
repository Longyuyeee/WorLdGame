import {applyWebPlayerAppearance,readWebPlayerAppearance,type CanonicalProject,type CustomItemOrigin,type WebCustomListItem} from '@world-studio/project-domain';

/** An explicit appearance-only candidate. Neither conditions nor the author's variables are rewritten. */
export function contactIdentityPreviewItem(item:WebCustomListItem,stateId:string):WebCustomListItem {
 const identity=item.contact?.identity;if(stateId==='$base')return identity?{...item,contact:{...item.contact!,identity:{...identity,states:[]}}}:item;
 const state=identity?.states.find(s=>s.id===stateId);if(!identity||!state)throw Error('状态外观已不存在，请重新选择。');
 const button={...item.button,...(state.nameOverride===null?{}:{text:state.nameOverride})};if(state.nameOverride!==null)delete button.textBinding;
 const result={...item,...(state.avatarFrame?{avatarFrame:state.avatarFrame}:{}),...((state.avatarFrameMobile??state.avatarFrame)?{avatarFrameMobile:state.avatarFrameMobile??state.avatarFrame}:{}),button,contact:{...item.contact!,identity:{...identity,states:[],...(state.nameOverride===null?{}:{nameSource:'item' as const}),...(state.avatarAssetId===null?{}:{avatarSource:'character' as const,avatarAssetId:state.avatarAssetId})}}};
 return result;
}
export function contactIdentityPreviewProject(project:CanonicalProject,origin:CustomItemOrigin,stateId:string) {
 const appearance=readWebPlayerAppearance(project);if(!appearance?.skin?.layout?.pages)return null;
 const pages=appearance.skin.layout.pages,list=pages.find(p=>p.id===origin.pageId)?.lists?.find(l=>l.id===origin.listId),item=list?.items.find(i=>i.button.id===origin.itemId);if(!item?.contact)return null;
 if(stateId!=='$base'&&!item.contact.identity?.states.some(s=>s.id===stateId))return null;
 const candidate=contactIdentityPreviewItem(item,stateId),label=stateId==='$base'?'基础外观':item.contact.identity!.states.find(s=>s.id===stateId)!.name;
 return {label,project:applyWebPlayerAppearance(project,{...appearance,skin:{...appearance.skin,layout:{...appearance.skin.layout,pages:pages.map(p=>p.id===origin.pageId?{...p,lists:p.lists!.map(l=>l.id===origin.listId?{...l,items:l.items.map(i=>i.button.id===origin.itemId?candidate:i)}:l)}:p)}}})};
}
