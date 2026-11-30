import {useEffect,useRef,useState,type RefObject} from 'react';
import {conversationObjectKey,type ConversationObjectRef} from '@world-studio/project-domain';
import type {ConversationPreviewMapping} from './conversation-motion-batch';

export interface ConversationObjectPicking {readonly mapping:readonly ConversationPreviewMapping[];readonly selected:readonly ConversationObjectRef[];readonly onToggle:(ref:ConversationObjectRef)=>void;readonly onExit:()=>void;}
interface PickBox {key:string;ref:ConversationObjectRef;label:string;left:number;top:number;width:number;height:number;}
export function ConversationObjectCanvas({frame,host,revision,scale,picking}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;picking:ConversationObjectPicking}) {
 const root=useRef<HTMLDivElement>(null),[boxes,setBoxes]=useState<readonly PickBox[]>([]),latest=useRef(picking);latest.current=picking;
 const mappingKey=JSON.stringify(picking.mapping);
 useEffect(()=>{
  let doc:Document|null;try{doc=frame.current?.contentDocument??null;}catch{doc=null;}if(!doc||!host.current)return;let alive=true,raf=0;
  const measure=()=>{raf=0;if(!alive||!frame.current||!host.current)return;const hostRect=host.current.getBoundingClientRect(),frameRect=frame.current.getBoundingClientRect(),viewportWidth=doc!.documentElement.clientWidth||frame.current.contentWindow?.innerWidth||960,viewportHeight=doc!.documentElement.clientHeight||frame.current.contentWindow?.innerHeight||740,next:PickBox[]=[];
   for(const wrapper of [...doc!.querySelectorAll<HTMLElement>('[data-chat-node][data-chat-kind][data-chat-object]')].slice(0,500)){
    const kind=wrapper.dataset.chatKind;if(kind!=='message'&&kind!=='reply')continue;const ref:ConversationObjectRef={nodeId:wrapper.dataset.chatNode!,kind,id:wrapper.dataset.chatObject!},match=latest.current.mapping.find(row=>conversationObjectKey(row.displayed)===conversationObjectKey(ref));if(!match)continue;
    const visual=wrapper.querySelector<HTMLElement>('.player-conversation-bubble')??wrapper,rect=visual.getBoundingClientRect(),clip=wrapper.closest('.player-conversation-log,.player-conversation-replies')?.getBoundingClientRect(),left=Math.max(0,rect.left,clip?.left??0),top=Math.max(0,rect.top,clip?.top??0),right=Math.min(viewportWidth,rect.right,clip?.right??viewportWidth),bottom=Math.min(viewportHeight,rect.bottom,clip?.bottom??viewportHeight);if(right-left<3||bottom-top<3)continue;
    next.push({key:`${conversationObjectKey(ref)}:${next.length}`,ref:match.authored,label:match.label,left:frameRect.left-hostRect.left+left*scale,top:frameRect.top-hostRect.top+top*scale,width:(right-left)*scale,height:(bottom-top)*scale});
   }
   setBoxes(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
  };
  const schedule=()=>{if(alive&&!raf)raf=requestAnimationFrame(measure);},resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(schedule),mutation=typeof MutationObserver==='undefined'?null:new MutationObserver(schedule);resize?.observe(doc.documentElement);resize?.observe(host.current);mutation?.observe(doc.body,{childList:true,subtree:true,characterData:true});doc.addEventListener('scroll',schedule,true);doc.addEventListener('load',schedule,true);doc.fonts?.ready.then(schedule);
  const wheel=(event:WheelEvent)=>{const log=doc!.querySelector<HTMLElement>('.player-conversation-log');if(!log)return;event.preventDefault();log.scrollTop+=event.deltaY/Math.max(.01,scale);log.scrollLeft+=event.deltaX/Math.max(.01,scale);schedule();};const overlay=root.current;overlay?.addEventListener('wheel',wheel,{passive:false});schedule();
  return()=>{alive=false;if(raf)cancelAnimationFrame(raf);resize?.disconnect();mutation?.disconnect();doc!.removeEventListener('scroll',schedule,true);doc!.removeEventListener('load',schedule,true);overlay?.removeEventListener('wheel',wheel);};
 },[revision,scale,mappingKey]);
 return <div ref={root} className='conversation-object-canvas' role='group' aria-label='从真实气泡选择演出对象' onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();picking.onExit();}}}>{boxes.map((box,i)=><button type='button' key={box.key} className='conversation-object-handle' data-selected={picking.selected.some(ref=>conversationObjectKey(ref)===conversationObjectKey(box.ref))} aria-pressed={picking.selected.some(ref=>conversationObjectKey(ref)===conversationObjectKey(box.ref))} aria-label={`选中预览对象：${box.label}`} title={box.label} style={{left:box.left,top:box.top,width:box.width,height:box.height}} onClick={()=>picking.onToggle(box.ref)}><span>{i+1}{picking.selected.some(ref=>conversationObjectKey(ref)===conversationObjectKey(box.ref))?' ✓':''}</span></button>)}</div>;
}
