import {readWebPlayerAppearance,type CanonicalProject,type ConversationStylePreset,type CustomConversation,type CustomItemOrigin,type WebCustomListItem} from '@world-studio/project-domain';
import {ConversationStyleSettings} from './ConversationStyleSettings';
import {conversationPageFor} from './custom-conversation-edit';
import type {AssetLibraryReader} from './asset-library-card';

export function ContactConversationAppearanceSettings({project,item,origin,styles,onStyles,onChange,reader}:{project:CanonicalProject;item:WebCustomListItem;origin:CustomItemOrigin;styles:readonly ConversationStylePreset[];onStyles:(values:readonly ConversationStylePreset[])=>void;onChange:(conversation:CustomConversation)=>void;reader:AssetLibraryReader|null}) {
 const c=item.conversation,page=conversationPageFor(readWebPlayerAppearance(project)?.skin?.layout?.pages??[],item),shared=page?.detailBindings?.conversation;
 if(!c||!shared||!page)return <p>先连接共用会话页，再为此人编辑独立聊天样式。</p>;
 return <section aria-label='此人的独立聊天样式'><p>同一个会话页也能让不同联系人使用不同的气泡、称呼和手机样式。页面位置与组件排版仍由共用会话页控制。</p><label><input type='checkbox' aria-label='此人使用独立聊天样式' checked={!!c.appearance} onChange={e=>{if(e.target.checked)onChange({...c,appearance:structuredClone({style:shared.style,...(shared.mobileStyle?{mobileStyle:shared.mobileStyle}:{})})});else{const {appearance:_,...rest}=c;onChange(rest);}}}/>此人使用独立聊天样式</label>{c.appearance?<ConversationStyleSettings contactStyle project={project} pageId={page.id} origin={origin} reader={reader} value={c.appearance} onChange={appearance=>onChange({...c,appearance})} library={styles} onLibrary={onStyles}/>:<small>正在沿用共用会话页。开启时从当前共用样式复制，之后可独立编辑、保存和借用。</small>}</section>;
}
