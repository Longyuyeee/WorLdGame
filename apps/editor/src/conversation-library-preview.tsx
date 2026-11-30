import {useEffect,useRef,useState} from 'react';
import {contactKnown,webLayoutVariableValues,applyWebPlayerAppearance,readWebPlayerAppearance,type CanonicalProject,type CustomConversation,type CustomItemOrigin,type JsonObject,type WebCustomPageDetailBindings} from '@world-studio/project-domain';
import {conversationPageFor} from './custom-conversation-edit';
import {PlayerSkinPreview} from './player-skin-preview';
import type {AssetLibraryReader} from './asset-library-card';
import './styles/custom-list-compositions.css';
export function conversationCandidate(project:CanonicalProject,options:{origin?:CustomItemOrigin|undefined;pageId?:string|undefined;conversation?:CustomConversation|undefined;focusNodeId?:string|undefined;created?:readonly JsonObject[];binding?:WebCustomPageDetailBindings['conversation']|undefined}) {
 const appearance=readWebPlayerAppearance(project);if(!appearance?.skin?.layout?.pages)throw Error('先连接可编辑的会话页。');let pages=appearance.skin.layout.pages,origin=options.origin;
 if(!origin){const choices=pages.flatMap(p=>(p.lists??[]).flatMap(list=>list.items.filter(item=>item.conversation&&conversationPageFor(pages,item)?.id===options.pageId).map(item=>({item,origin:{pageId:p.id,listId:list.id,itemId:item.button.id}})))),values=webLayoutVariableValues(project.variables.variables);origin=(choices.find(row=>contactKnown(row.item,values))??choices[0])?.origin;}
 const source=pages.find(p=>p.id===origin?.pageId),list=source?.lists?.find(l=>l.id===origin?.listId),item=list?.items.find(i=>i.button.id===origin?.itemId),pageId=options.pageId??(item?conversationPageFor(pages,item)?.id:undefined);
 if(!origin||!item?.conversation||!pageId)throw Error('没有连接此页的会话，请从来源条目的“聊天与回复”进入设计。');
 const conversation=options.conversation??item.conversation,candidate={...conversation,startNodeId:options.focusNodeId??conversation.startNodeId};
 // A shared-page style candidate must show its proposed binding, even for a contact with a personal override.
 if(options.binding&&!options.conversation)delete candidate.appearance;
 pages=pages.map(p=>({...p,...(p.id===source!.id?{lists:p.lists!.map(l=>l===list?{...l,items:l.items.map(i=>i===item?((({conversationSet:_,...plain})=>({...plain,conversation:candidate}))(i)):i)}:l)}:{}),...(p.id===pageId&&options.binding?{detailBindings:{...p.detailBindings!,conversation:options.binding}}:{})}));
 const variables={...project.variables,variables:[...project.variables.variables,...(options.created??[])].map(v=>v.id===conversation.stateVariableId?{...v,defaultValue:''}:v)};
 return {project:applyWebPlayerAppearance({...project,variables},{...appearance,skin:{...appearance.skin,layout:{...appearance.skin.layout,pages}}}),origin,pageId};
}
export function ConversationLibraryPreview({candidate,reader,onClose,onApply,label,device:initialDevice='desktop',canApply=true}:{candidate:ReturnType<typeof conversationCandidate>;reader:AssetLibraryReader|null|undefined;onClose:()=>void;onApply:()=>void;label:string;device?:'desktop'|'mobile';canApply?:boolean}) {
 const dialog=useRef<HTMLDialogElement>(null),[device,setDevice]=useState(initialDevice);useEffect(()=>{dialog.current?.showModal();},[]);
 return <dialog ref={dialog} className='custom-composition-dialog' aria-label='会话复用候选' onCancel={e=>{e.preventDefault();onClose();}}><header><div><small>目标会话的真实静音画面</small><h2>{label}</h2><p>候选从受影响段落开始，试玩进度临时归零。采用时按取用设置执行；已有变量初始值保持。</p></div><button type='button' onClick={onClose}>取消会话候选</button></header><div className='custom-composition-body' style={{gridTemplateColumns:'minmax(0,1fr)'}}><section className='custom-composition-preview'><PlayerSkinPreview project={candidate.project} customPageId={candidate.pageId} customListItem={candidate.origin} reader={reader??null} surface='menu' fixedSurface fitHeight previewDevice={device} onPreviewDevice={setDevice} setSurface={()=>{}} previewLabel='会话取用候选'/></section></div><footer><small>可切换桌面与手机、选择回复，试玩状态不会写入工程。</small><button type='button' disabled={!canApply} onClick={onApply}>采用这份会话候选</button></footer></dialog>;
}
export function downloadConversationFile(text:string,label:string,suffix:string) {const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=label.replace(/[<>:"/\\|?*]/gu,'-')+suffix;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
