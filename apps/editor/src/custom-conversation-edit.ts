import {applyWebPlayerAppearance,createCustomConversation,createWebCustomPage,defaultConversationStyle,defaultWebPlayerLayout,nextWebCustomPageId,nextWebLayoutComponentId,type CanonicalProject,type CustomItemOrigin,type WebCustomListItem,type WebCustomPage,type WebLayoutComponent,type WebPlayerAppearance,type WebPlayerSkin} from '@world-studio/project-domain';
import {CONTACT_THEMES} from './custom-contacts-edit';

type Appearance=WebPlayerAppearance&{skin:WebPlayerSkin};
export function conversationPageFor(pages:readonly WebCustomPage[],item:WebCustomListItem) {
 const profile=item.button.navigation?.kind==='page'?pages.find(p=>p.id===item.button.navigation!.pageId):undefined,entry=profile?.layout.components.find(c=>c.id===profile.detailBindings?.conversationEntry);
 return entry?.navigation?.kind==='page'?pages.find(p=>p.id===entry.navigation!.pageId&&p.detailBindings?.conversation):undefined;
}
export function planConversationStart(project:CanonicalProject,value:Appearance,origin:CustomItemOrigin,options:{name:string;theme:keyof typeof CONTACT_THEMES}) {
 const layout=value.skin.layout??defaultWebPlayerLayout(),pages=layout.pages??[],source=pages.find(p=>p.id===origin.pageId),list=source?.lists?.find(l=>l.id===origin.listId),item=list?.items.find(i=>i.button.id===origin.itemId);
 if(!item||item.conversation)throw Error('请选择尚未添加会话的联系人或条目。');
 const profile=item.button.navigation?.kind==='page'?pages.find(p=>p.id===item.button.navigation!.pageId):undefined;
 if(!profile?.detailBindings)throw Error('先在“点击与已读”为此列表连接共用资料页，再添加会话。');
 const existing=conversationPageFor(pages,item),name=options.name.trim();
 if(!existing&&(!name||name.length>60||pages.some(p=>p.name===name)))throw Error('会话页名称需唯一，且不超过60字。');
 const pageId=existing?.id??nextWebCustomPageId(pages);if(!pageId)throw Error('已有16个页面，请先整理后再创建会话。');
 let n=1;while(project.variables.variables.some(v=>v.id===`variable_chat_${n}`))n++;
 const stateVariableId=`variable_chat_${n}`;let variableName=`${item.button.text} · 会话进度`,suffix=2;while(project.variables.variables.some(v=>v.name===variableName))variableName=`${item.button.text} · 会话进度${suffix++}`;
 const created={id:stateVariableId,name:variableName.slice(0,200),type:'string',scope:'story',defaultValue:''},variables={...project.variables,variables:[...project.variables.variables,created]};
 let conversation=createCustomConversation(stateVariableId);
 if(item.contact)conversation={...conversation,nodes:conversation.nodes.map((node,i)=>i?node:{...node,replies:node.replies.map((reply,j)=>j?reply:{...reply,effects:[{variableId:item.contact!.affinityVariableId,operation:'add',value:5}]})})};
 const theme=CONTACT_THEMES[options.theme],base=createWebCustomPage(pageId,name||existing!.name,'info'),title=base.layout.components[0]!,back=base.layout.components[2]!;
 const area:WebLayoutComponent={...title,id:'layout_chat_area',name:'聊天记录与回复区域',text:'从联系人资料进入后显示会话。',desktop:{anchor:'top-left',x:4,y:16,width:92,height:73},mobile:null,appearance:{normal:{background:theme.soft,padding:8,radius:16}}};
 const chat:WebCustomPage=existing??{...base,background:theme.soft,detailBindings:{title:title.id,body:'',image:'',category:'',conversation:{componentId:area.id,style:{...defaultConversationStyle(),playerBackground:theme.accent,replyColor:theme.ink,replyBackground:theme.soft}}},layout:{...base.layout,components:[{...title,name:'会话对象',desktop:{anchor:'top-left',x:4,y:1,width:92,height:12},appearance:{normal:{...title.appearance?.normal,fontSize:24,padding:4,color:theme.ink}}},area,{...back,desktop:{anchor:'bottom-center',x:0,y:0,width:92,height:8}}]}};
 const entryId=profile.detailBindings.conversationEntry??nextWebLayoutComponentId(profile.layout.components);if(!entryId)throw Error('资料页组件已满，请先留出一个会话入口位置。');
 const entry:WebLayoutComponent={id:entryId,kind:'button',name:'打开当前联系人的会话',text:'发消息',action:'resume',assetId:'',fit:'contain',navigation:{kind:'page',pageId},desktop:{anchor:'top-left',x:4,y:14,width:24,height:8},mobile:null,appearance:{normal:{background:theme.accent,color:'#ffffff',fontSize:14,padding:2,radius:8}}};
 const profileComponents=profile.layout.components.map(c=>c.id===profile.detailBindings!.category&&c.desktop.anchor==='top-left'&&c.desktop.x===4&&c.desktop.y===14?{...c,desktop:{...c.desktop,x:30,width:48},mobile:c.mobile?.anchor==='top-left'&&c.mobile.x===4&&c.mobile.y===14?{...c.mobile,x:30,width:48}:c.mobile}:c);
 const nextPages=pages.map(p=>{
  let next=p;
  if(p===source)next={...next,lists:p.lists!.map(l=>l===list?{...l,items:l.items.map(i=>i===item?{...i,conversation}:i)}:l)};
  if(p===profile)next={...next,detailBindings:{...p.detailBindings!,conversationEntry:entryId},layout:{...p.layout,components:profileComponents.some(c=>c.id===entryId)?profileComponents.map(c=>c.id===entryId?{...c,navigation:{kind:'page' as const,pageId}}:c):[...profileComponents,entry]}};
  return next;
 });
 const appearance:Appearance={...value,skin:{...value.skin,layout:{...layout,pages:existing?nextPages:[...nextPages,chat]}}};
 return {appearance,variables,created,pageId,origin,preview:applyWebPlayerAppearance({...project,variables},appearance),reusesPage:!!existing};
}
