import {PlayerRichGallery} from './PlayerRichGallery';
import {useState,type CSSProperties} from 'react';
import type {CustomRichContent,CustomRichTextBlock,CustomRichRun,CustomRichImageBlock} from '@world-studio/project-domain';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import './player-rich-content.css';

export function RichContentRuns({runs}:{runs:readonly CustomRichRun[]}) {return <>{runs.map((run,i)=><span key={i} style={{fontWeight:run.bold?'bold':undefined,fontStyle:run.italic?'italic':undefined,textDecoration:run.underline?'underline':undefined,color:run.color||undefined}}>{run.text}</span>)}</>;}
function TextBlock({block}:{block:CustomRichTextBlock}) {
 const style:CSSProperties={textAlign:block.align,fontSize:block.fontSize||undefined,lineHeight:block.lineHeight,marginBottom:block.gap};
 if(block.kind==='list'){
  const lines:CustomRichRun[][]=[[]];for(const run of block.runs)run.text.split('\n').forEach((text,i)=>{if(i)lines.push([]);lines.at(-1)!.push({...run,text});});
  return <ul data-rich-block={block.id} style={style}>{lines.map((runs,i)=><li key={i}><RichContentRuns runs={runs}/></li>)}</ul>;
 }
 const words=<RichContentRuns runs={block.runs}/>;
 return block.kind==='heading'?<h3 data-rich-block={block.id} style={style}>{words}</h3>:block.kind==='quote'?<blockquote data-rich-block={block.id} style={style}>{words}</blockquote>:<div className='custom-rich-paragraph' data-rich-block={block.id} style={style}>{words}</div>;
}
function RichImage({block,source,compact}:{block:CustomRichImageBlock;source:PlayerMediaAssetSourceV1|undefined;compact:boolean}) {
 const [failed,setFailed]=useState('');
 return <figure data-rich-block={block.id} style={{width:`${block.width}%`,marginBottom:block.gap}}>{source&&source.url!==failed?<img src={source.url} alt={block.alt||block.caption||'资料配图'} loading='lazy' onError={()=>setFailed(source.url)} style={{height:compact?block.mobileHeight??Math.min(block.height,280):block.height,objectFit:block.fit,borderRadius:block.radius}}/>:<div className='custom-rich-image-empty' role='img' aria-label={block.alt||'配图暂不可用'}>▧ {block.assetId?'配图暂不可用':'待选择配图'}</div>}{block.caption&&<figcaption>{block.caption}</figcaption>}</figure>;
}
export function PlayerRichContent({content,media,compact=false,embedded=false}:{content:CustomRichContent;media:readonly PlayerMediaAssetSourceV1[];compact?:boolean;embedded?:boolean}) {
 return <div className='player-rich-content' role={embedded?undefined:'region'} aria-label={embedded?undefined:'详情正文'} tabIndex={embedded?undefined:0} data-rich-embedded={embedded||undefined} data-rich-content='true'>{content.blocks.map(block=>{
  if(block.kind==='gallery')return <PlayerRichGallery key={block.id} block={block} media={media} compact={compact}/>;
  if(block.kind!=='image')return <TextBlock key={block.id} block={block}/>;
  const source=media.find(m=>m.assetId===block.assetId);
  return <RichImage key={block.id} block={block} source={source} compact={compact}/>;
 })}</div>;
}
