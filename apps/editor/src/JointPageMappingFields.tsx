import {useState} from 'react';
import type {WebPlayerSkin} from '@world-studio/project-domain';
import {jointPageReferences,newJointPage,type JointPageDrafts,type JointPageDraft,copyJointPageGraph} from './joint-performance-placement';
import type {JointPerformanceFile,JointFileMapping} from './joint-performance-file';
export function JointPageMappingFields({file,skin,mapping,drafts,onChange}:{file:JointPerformanceFile;skin:WebPlayerSkin;mapping:JointFileMapping;drafts:JointPageDrafts;onChange:(mapping:JointFileMapping,drafts:JointPageDrafts)=>void}){
 const [error,setError]=useState('');
 const references=jointPageReferences(file,mapping),pages=skin.layout?.pages??[];
 return references.length?<section aria-label='组合关联页面配置'><h4>对应或复制关联页面</h4><p>{file.pages?.length?'文件含实际页面正文、布局和页间跳转。可以独立复制整组，也可对应已有页面并保留目标内容。':'旧版文件没有来源页面正文，可以对应已有页面或新建可编辑起点。'}新增页面随整份候选采用。</p>{!!file.pages?.length&&<button type='button' onClick={()=>{try{const next=copyJointPageGraph(file,skin,mapping,drafts);onChange(next.mapping,next.drafts);setError('');}catch(e){setError((e as Error).message);}}}>独立复制整组关联页面</button>}{references.map(id=>{
 const draft=drafts[id],source=file.pages?.find(p=>p.id===id),isNew=!!draft&&mapping.pages[id]===draft.id,copy=!!mapping.pageCopies?.[id],patch=(p:Partial<JointPageDraft>)=>onChange(mapping,{...drafts,[id]:{...draft!,...p}});
 return <fieldset key={id}><legend>来源页面 · {source?.name??id}</legend><label>打开哪个页面<select aria-label={`完整组合页面：${id}`} value={isNew?copy?'$source':'$new':mapping.pages[id]??''} onChange={e=>{try{setError('');
  const copies={...mapping.pageCopies};
  if(['$new','$source'].includes(e.target.value)){const fresh=draft??newJointPage(skin,drafts),copy=e.target.value==='$source';if(copy)copies[id]=true;else delete copies[id];onChange({...mapping,pages:{...mapping.pages,[id]:fresh.id},pageCopies:copies},{...drafts,[id]:{...fresh,start:copy?'source':fresh.start==='source'?'info':fresh.start,name:copy&&source&&!draft?source.name:fresh.name}});}
  else{delete copies[id];onChange({...mapping,pages:{...mapping.pages,[id]:e.target.value},pageCopies:copies},drafts);}
 }catch(e){setError((e as Error).message);} }}><option value=''>选择目标页面</option>{source&&<option value='$source' disabled={pages.length+Object.keys(drafts).length>=16&&!draft}>＋ 独立复制来源页面正文</option>}<option value='$new' disabled={pages.length+Object.keys(drafts).length>=16&&!draft}>＋ 新建页面并对应</option>{pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{isNew&&<><label>新页面名称<input aria-label={`组合新页面名称：${id}`} value={draft.name} maxLength={60} onChange={e=>patch({name:e.target.value})}/></label>{copy?<small>复制来源的正文、组件、列表与双端布局；跳转、素材、变量使用当前对应。原页面保留。</small>:<label>可编辑起点<select aria-label={`组合新页面起点：${id}`} value={draft.start} onChange={e=>patch({start:e.target.value as JointPageDraft['start']})}><option value='blank'>空白画布</option><option value='info'>信息卡片</option><option value='phone'>手机主页</option><option value='hub'>资料索引</option></select></label>}</>}</fieldset>;
 })}{error&&<p role='alert'>{error}</p>}</section>:null;
}
