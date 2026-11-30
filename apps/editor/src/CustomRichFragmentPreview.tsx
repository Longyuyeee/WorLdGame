import {useEffect,useRef,useState} from 'react';
import {customRichImageReferences,webPlayerCoverAssets,type CanonicalProject,type CustomRichContent,type JsonObject} from '@world-studio/project-domain';
import {PlayerRichContent} from '@world-studio/player-shell/rich-content';
import type {PlayerMediaAssetSourceV1} from '@world-studio/player-shell';
import type {BlobDigest} from '@world-studio/project-persistence';
import type {AssetLibraryReader} from './asset-library-card';
import {browserBlobDigest} from './browser-blob-digest';

export function CustomRichFragmentPreview({project,content,reader,compact,onCompact,onClose,onApply,canApply,title='图文片段试看',readOnly=false}:{title?:string;readOnly?:boolean;canApply:boolean;onCompact:(compact:boolean)=>void;onClose:()=>void;onApply:()=>void;project:CanonicalProject;content:CustomRichContent;reader:AssetLibraryReader|null|undefined;compact:boolean}) {
 const dialog=useRef<HTMLDialogElement>(null);useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close();},[]);
 const {media,notice}=useCustomRichMedia(project,content,reader);
 return <dialog ref={dialog} className='custom-rich-fragment-dialog' aria-label={readOnly?title:'图文片段完整候选'} onCancel={e=>{e.preventDefault();onClose();}}><header><div><h4>{title}</h4><small>{readOnly?'静音图文预览 · 当前外观草稿':'静音正文候选 · 尚未写入草稿'} · {content.blocks.length}个内容块</small></div><button type='button' onClick={onClose}>{readOnly?'关闭图片组预览':'关闭图文片段试看'}</button></header><div className='custom-rich-actions'><label>查看设备<select aria-label='图文候选预览设备' value={compact?'mobile':'desktop'} onChange={e=>onCompact(e.target.value==='mobile')}><option value='desktop'>桌面</option><option value='mobile'>手机</option></select></label>{!readOnly&&<button type='button' disabled={!canApply} onClick={onApply}>采用当前图文候选</button>}{!readOnly&&!canApply&&<small>先关闭试看，将配图对应结果加入工程库后采用。</small>}</div>{notice&&<small role='status'>{notice}</small>}<div className='custom-rich-fragment-preview'><div className='custom-rich-fragment-page' data-device={compact?'mobile':'desktop'}><PlayerRichContent content={content} media={media} compact={compact}/></div></div></dialog>;
}

export function useCustomRichMedia(project:CanonicalProject,content:CustomRichContent,reader:AssetLibraryReader|null|undefined) {
 const [media,setMedia]=useState<readonly PlayerMediaAssetSourceV1[]>([]),[notice,setNotice]=useState('');
 const refs=[...new Set(customRichImageReferences(content))],assets=webPlayerCoverAssets(project).filter(a=>refs.includes(String(a.assetId??a.id))),key=JSON.stringify(assets.map(a=>[a.assetId??a.id,a.source]));
 useEffect(()=>{let active=true;const urls:string[]=[];setMedia([]);setNotice('');
  void(async()=>{const result=await Promise.allSettled(assets.map(async asset=>{const source=asset.source as JsonObject|undefined,assetId=String(asset.assetId??asset.id);if(!reader||!source||typeof source.digest!=='string'||typeof source.mimeType!=='string')throw Error('配图暂用占位；可在应用后到真实详情核对素材。');const bytes=await reader.read(source.digest as BlobDigest);if(!active)return null;if(!bytes||bytes.length!==source.byteLength||await browserBlobDigest(bytes)!==source.digest)throw Error('配图读取失败，请重新对应或到素材面板核对。');if(!active)return null;const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:source.mimeType}));urls.push(url);return {assetId,displayName:String(asset.displayName??assetId),mimeType:source.mimeType,url};}));if(active){setMedia(result.flatMap(row=>row.status==='fulfilled'&&row.value?[row.value]:[]));const failed=result.find(row=>row.status==='rejected');if(failed?.status==='rejected')setNotice(String(failed.reason?.message??'部分配图读取失败，请核对素材。'));}})().catch(error=>{if(active)setNotice((error as Error).message);});
  return()=>{active=false;urls.forEach(url=>URL.revokeObjectURL(url));};
 },[key,reader]);
 return {media,notice};
}
