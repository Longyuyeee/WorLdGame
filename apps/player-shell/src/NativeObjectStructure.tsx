import {Children,Fragment,cloneElement,createContext,isValidElement,useContext,useMemo,type ReactElement,type ReactNode} from 'react';
import {WEB_NATIVE_PART_LABELS,WEB_NATIVE_REGION_SURFACES,isWebNativeObjectId,webNativePartLayout,type WebNativePart,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';
import {useReadingMediaQuery} from './use-reading-surface';
import {WEB_NATIVE_CONTENT_STATES,resolveNativeContentText,resolveWebNativeContent,webNativeContentEditable,webNativePartContent,type WebNativeContentState,type WebLayoutVariableValues} from '@world-studio/project-domain';
import {NativeContentLabel,nativeLabelCanReplace,nativeOriginalText} from './NativeContentLabel';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import './native-object-structure.css';

export interface NativeContentPreview {id:string;state:WebNativeContentState;}
interface Scope {screens:WebPlayerScreens|undefined;mobile:boolean;media:readonly PlayerMediaAssetSourceV1[];activeSurfaces?:ReadonlySet<WebNativeRegionSurface>|undefined;values:WebLayoutVariableValues;preview?:NativeContentPreview|undefined;}
const noMedia:readonly PlayerMediaAssetSourceV1[]=[];
const noValues:WebLayoutVariableValues={};
const Context=createContext<Scope>({screens:undefined,mobile:false,media:noMedia,values:noValues});
type Props=Record<string,unknown>&{children?:ReactNode};
const nativeId=(node:ReactNode)=>isValidElement<Props>(node)&&isWebNativeObjectId(node.props['data-native-object'])?node.props['data-native-object']:undefined;

/** Flatten author fragments only; component boundaries and native event handlers stay owned by React. */
function flatChildren(children:ReactNode,prefix=''):ReactNode[]{
 return Children.toArray(children).flatMap((node,index)=>{
  if(!isValidElement<Props>(node))return [node];
  const key=prefix+String(node.key??index);
  if(node.type===Fragment)return flatChildren(node.props.children,key+'/');
  return [cloneElement(node,{key:nativeId(node)?'native:'+nativeId(node):key})];
 });
}
export function renderNativeObjectStructure(children:ReactNode,screens:WebPlayerScreens|undefined,mobile:boolean,surface?:WebNativeRegionSurface,activeSurfaces?:ReadonlySet<WebNativeRegionSurface>,media:readonly PlayerMediaAssetSourceV1[]=noMedia,values:WebLayoutVariableValues=noValues,preview?:NativeContentPreview):ReactNode {
 const visit=(node:ReactNode,current:WebNativeRegionSurface|undefined):ReactNode=>{
  if(Array.isArray(node))return visit(<Fragment>{node}</Fragment>,current);
  if(!isValidElement<Props>(node)||node.type===NativeContent)return node;
  const ownSurface=node.props['data-native-surface'],scope=typeof ownSurface==='string'&&WEB_NATIVE_REGION_SURFACES.includes(ownSurface as WebNativeRegionSurface)?ownSurface as WebNativeRegionSurface:current;
  // Render-function children (history pagination, etc.) are transformed at their owning boundary.
  if(typeof node.props.children==='function')return node;
  const active=scope&&(!activeSurfaces||activeSurfaces.has(scope));
  const items=flatChildren(node.props.children),slots=items.map((item,index)=>({item,index,id:nativeId(item)})).filter((row):row is {item:ReactElement<Props>;index:number;id:string}=>!!row.id&&!(node.type==='fieldset'&&isValidElement(row.item)&&row.item.type==='legend')),group=slots.length>1?slots.map(row=>row.id).sort()[0]:undefined;
  const ranked=active&&screens?slots.map((row,index)=>({...row,rank:webNativePartLayout(screens,scope!,(row.item.props['data-native-part']??'text') as WebNativePart,row.id,mobile).order??0,original:index})).sort((a,b)=>a.rank-b.rank||a.original-b.original):slots;
  const ordered=[...items];for(let index=0;index<slots.length;index++){const row=ranked[index]!;ordered[slots[index]!.index]=group?cloneElement(row.item,{'data-native-order-group':group,'data-native-default-order':slots.findIndex(slot=>slot.id===row.id)}):row.item;}
  const patch:Props={};const id=nativeId(node),part=node.props['data-native-part'];
  if(typeof node.type==='string'&&active&&screens&&id&&typeof part==='string'&&Object.hasOwn(WEB_NATIVE_PART_LABELS,part)){
   const layout=webNativePartLayout(screens,scope!,part as WebNativePart,id,mobile),hidden=layout.visibility==='hidden';
   const group=screens.parts?.[scope!]?.[part as WebNativePart],own=screens.objects?.[scope!]?.[id],appearance=[group?.common,own?.common,...(mobile?[group?.mobile,own?.mobile]:[])],textFields=['color','fontSize','fontWeight','font','align'].filter(field=>appearance.some(layer=>Object.values(layer??{}).some(style=>!!style&&typeof style==='object'&&!Array.isArray(style)&&(style as Record<string,unknown>)[field]!==undefined)));
   patch['data-native-own-text']=textFields.length?textFields.join(' '):undefined;
   patch['data-native-structure-hidden']=hidden?'true':undefined;
   if(hidden){patch.hidden=true;patch.inert=true;}
  }
  // Only parents owning native siblings are reordered. Unannotated children retain their slots.
  let mapped:ReactNode=ordered.map(child=>visit(child,scope));
  const selected=preview&&preview.id===id&&Object.hasOwn(WEB_NATIVE_CONTENT_STATES,preview.state);
  if(typeof node.type==='string'&&active&&(screens||selected)&&id&&typeof part==='string'&&webNativeContentEditable(part)&&nativeLabelCanReplace(node.props.children)){
   patch['data-native-original-text']=nativeOriginalText(node.props.children).slice(0,200);
   const state=selected?preview.state:node.props['data-native-content-state'];
   const content=screens?resolveWebNativeContent(webNativePartContent(screens,scope!,part as WebNativePart,id,mobile),Object.hasOwn(WEB_NATIVE_CONTENT_STATES,String(state))?state as WebNativeContentState:'base'):{};
   const source=selected?node.props['data-native-source-'+preview.state]:undefined;
   const original=typeof source==='string'?source:node.props.children;
   if(selected)patch['data-native-content-preview']=preview.state;
   if(Object.keys(content).length||selected){mapped=<NativeContentLabel original={original} content={content} media={media} values={values}/>;
    const resolved=resolveNativeContentText(content,nativeOriginalText(original),values);
    if(['button','return'].includes(part)&&!resolved.usesNative)patch['aria-label']=((content.prefix??'')+resolved.text+(content.suffix??'')).trim()||nativeOriginalText(original);
   }
  }
  return cloneElement(node,patch,...(node.props.children===undefined?[]:[mapped]));
 };
 return visit(children,surface);
}

export function NativeContent({children,surface}:{children:ReactNode;surface?:WebNativeRegionSurface}){
 const {screens,mobile,activeSurfaces,media,values,preview}=useContext(Context);
 return renderNativeObjectStructure(children,screens,mobile,surface,activeSurfaces,media,values,preview);
}
/** One responsive subscription for the player. Changing order never imperatively moves React-owned DOM. */
export function NativeObjectStructure({screens,children,activeSurfaces,media=noMedia,values=noValues,preview}:{screens:WebPlayerScreens|undefined;children:ReactNode;activeSurfaces?:readonly WebNativeRegionSurface[];media?:readonly PlayerMediaAssetSourceV1[];values?:WebLayoutVariableValues;preview?:NativeContentPreview|undefined}){
 const mobile = useReadingMediaQuery(screens ? '(max-width:800px), (max-height:480px)' : null);
 const surfacesKey=activeSurfaces?.join('|'),active=useMemo(()=>surfacesKey===undefined?undefined:new Set(surfacesKey.split('|') as WebNativeRegionSurface[]),[surfacesKey]),value=useMemo(()=>({screens,mobile,media,values,preview,activeSurfaces:active}),[screens,mobile,media,values,preview,active]);
 return <Context.Provider value={value}><NativeContent>{children}</NativeContent></Context.Provider>;
}
export function nativeContentPreviewBlocks(target:EventTarget|null,preview:NativeContentPreview|undefined):boolean {return !!preview&&isWebNativeObjectId(preview.id)&&target instanceof Element&&!!target.closest(`[data-native-object="${preview.id}"]`);}
