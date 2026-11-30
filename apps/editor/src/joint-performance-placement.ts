import {jointPageReferences,jointPagesToCopy,collectJointPages,jointPageRoots} from './joint-performance-pages';
export {jointPageReferences} from './joint-performance-pages';
import {remapJointPageVariables} from './joint-page-variables';
import {remapCustomCompositionPages} from '@world-studio/project-domain';
import {createWebCustomPage,nextWebCustomPageId,WEB_CUSTOM_PAGE_LIMIT,defaultWebPlayerLayout,type CanonicalProject,type WebPlayerSkin,type WebReadingLineScope,type WebCustomPageStart} from '@world-studio/project-domain';
import {resolveCompositionVariables,type CompositionVariableDrafts} from './custom-composition-variables';
import {jointImportDependencies,prepareJointPerformanceImport,type JointPerformanceFile,type JointFileMapping} from './joint-performance-file';

export interface JointPageDraft {readonly id:string;readonly name:string;readonly start:WebCustomPageStart|'source';}
export type JointPageDrafts=Readonly<Record<string,JointPageDraft>>;
export function newJointPage(skin:WebPlayerSkin,drafts:JointPageDrafts):JointPageDraft {
 const pages=skin.layout?.pages??[],reserved=[...pages,...Object.values(drafts).map(d=>createWebCustomPage(d.id,d.name,d.start==='source'?'blank':d.start))],id=nextWebCustomPageId(reserved);if(!id)throw Error(`最多${WEB_CUSTOM_PAGE_LIMIT}个自定义页面，请对应已有页面。`);
 let name='组合信息页',n=2;while(reserved.some(p=>p.name===name))name='组合信息页'+n++;
 return {id,name,start:'info'};
}
/** New variables and pages exist only in this candidate until the parent adopts the whole edit. */
export function prepareJointPerformancePlacement(file:JointPerformanceFile,mapping:JointFileMapping,project:CanonicalProject,skin:WebPlayerSkin,scope:WebReadingLineScope,variables:CompositionVariableDrafts={},pageDrafts:JointPageDrafts={}){
 const required=jointImportDependencies(file,mapping),resolved=resolveCompositionVariables(required.variables,project.variables.variables,mapping.variables,variables);
 if(resolved.created.some(v=>v.type==='number'&&!Number.isSafeInteger(v.defaultValue)))throw Error('新增数值变量的初始值必须是安全整数。');
 const sourcePages=jointPagesToCopy(file,mapping);
 const layout=skin.layout??defaultWebPlayerLayout(),pages=[...(layout.pages??[])],createdPages=[];
 for(const reference of jointPageReferences(file,mapping)){const draft=pageDrafts[reference];if(!draft||mapping.pages[reference]!==draft.id){if(mapping.pageCopies?.[reference])throw Error('请为复制的关联页面建立独立候选。');continue;}
  const name=draft.name.trim();if(!name||name.length>60||pages.some(p=>p.id===draft.id||p.name===name)||!['blank','info','phone','hub','source'].includes(draft.start))throw Error('新增关联页面的名称、起点或标识无效／重复，请重新配置。');
  let page;
  if(mapping.pageCopies?.[reference]){
   const source=sourcePages.find(p=>p.id===reference);if(!source||draft.start!=='source')throw Error('关联页面正文的复制配置已失效。');
   const mapAsset=(id:string)=>{const refs=required.resources.filter(r=>r.id===id),targets=refs.map(r=>mapping.assets[r.key]);if(!refs.length||targets.some(v=>!v)||new Set(targets).size!==1)throw Error('请先对应关联页面使用的素材。');return targets[0]!;};
   page={...remapJointPageVariables(remapCustomCompositionPages([source],mapAsset)[0]!,resolved.variables,mapping.variables,mapping.pages),id:draft.id,name};
  }else page=createWebCustomPage(draft.id,name,draft.start==='source'?'blank':draft.start);
  pages.push(page);createdPages.push(page);
 }
 const {libraryOnly:_libraryOnly,...active}=skin,candidateSkin=createdPages.length?{...active,layout:{...layout,pages}}:skin,candidateProject={...project,variables:{...project.variables,variables:resolved.variables}},plan=prepareJointPerformanceImport(file,mapping,candidateProject,candidateSkin,scope);
 return {...plan,project:candidateProject,variables:candidateProject.variables,createdVariables:resolved.created,createdPages,notices:[...resolved.created.map(v=>`采用时新建变量：${String(v.name)}`),...createdPages.map(p=>`采用时新建页面：${p.name}`),...plan.notices]};
}

/** Allocate the whole reachable graph up front so shared targets and cycles stay coherent. */
export function copyJointPageGraph(file:JointPerformanceFile,skin:WebPlayerSkin,mapping:JointFileMapping,drafts:JointPageDrafts){
 const pages=collectJointPages(file.pages??[],jointPageRoots(file,mapping)),nextDrafts={...drafts},targets={...mapping.pages},pageCopies={...mapping.pageCopies};
 for(const page of pages){const prior=nextDrafts[page.id],fresh=prior??newJointPage(skin,nextDrafts),names=new Set([...(skin.layout?.pages??[]).map(p=>p.name),...Object.entries(nextDrafts).filter(([id])=>id!==page.id).map(([,d])=>d.name)]);let name=page.name,n=2;while(names.has(name))name=page.name.slice(0,48)+' · 副本'+n++;
  nextDrafts[page.id]={...fresh,name,start:'source'};targets[page.id]=fresh.id;pageCopies[page.id]=true;
 }
 return {mapping:{...mapping,pages:targets,pageCopies},drafts:nextDrafts};
}
