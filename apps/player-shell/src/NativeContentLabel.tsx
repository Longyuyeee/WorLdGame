import {Children,isValidElement,useState,type ReactNode} from 'react';
import {resolveNativeContentText,type WebNativeContentValue,type WebLayoutVariableValues} from '@world-studio/project-domain';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import './native-content-label.css';

export function nativeOriginalText(children:ReactNode):string {
 return Children.toArray(children).map(node=>typeof node==='string'||typeof node==='number'?String(node):isValidElement<{children?:ReactNode;'aria-hidden'?:unknown}>(node)&&node.props['aria-hidden']!==true&&node.props['aria-hidden']!=='true'?nativeOriginalText(node.props.children):'').join('');
}
/** Never replace an input, nested native object, or an interactive subtree with a label. */
export function nativeLabelCanReplace(children:ReactNode):boolean {
 return Children.toArray(children).every(node=>!isValidElement<Record<string,unknown>>(node)||!node.props['data-native-object']&&!['input','select','textarea','button','a'].includes(String(node.type))&&nativeLabelCanReplace(node.props.children as ReactNode));
}
export function NativeContentLabel({original,content,media,values={}}:{original:ReactNode;content:WebNativeContentValue;media:readonly PlayerMediaAssetSourceV1[];values?:WebLayoutVariableValues}){
 const [failed,setFailed]=useState(''),source=media.find(row=>row.assetId===content.iconAssetId&&['image/png','image/jpeg','image/webp'].includes(row.mimeType)),url=source?.url??'',hasIcon=!!url&&failed!==url,resolved=resolveNativeContentText(content,nativeOriginalText(original),values),text=resolved.usesNative?original:resolved.text;
 const caption=<span className={'native-label__text'+(content.iconOnly&&hasIcon?' is-icon-only':'')}>{content.prefix}{text}{content.suffix}</span>,icon=hasIcon?<img key={url} className='native-label__icon' src={url} alt='' aria-hidden='true' draggable={false} width={content.iconSize??20} height={content.iconSize??20} style={{width:content.iconSize??20,height:content.iconSize??20}} onError={()=>setFailed(url)}/>:null;
 return <span className='native-label' data-native-content-label='' style={{columnGap:content.iconGap??6}}>{content.iconPlacement==='after'?<>{caption}{icon}</>:<>{icon}{caption}</>}</span>;
}
