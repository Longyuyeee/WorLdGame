import {customCompositionComponents,type WebCustomPage} from '@world-studio/project-domain';
import type {JointPerformanceFile,JointFileMapping} from './joint-performance-file';

export function jointPageRoots(file:Pick<JointPerformanceFile,'components'>,mapping?:JointFileMapping):string[]{return [...new Set(file.components.flatMap(c=>(!mapping||mapping.components[c.id]==='$copy')&&c.navigation?.kind==='page'?[c.navigation.pageId]:[]))];}
/** Follow shared/cyclic page links once; never collect unrelated pages. */
export function collectJointPages(pages:readonly WebCustomPage[],roots:readonly string[]):readonly WebCustomPage[]{
 const found=new Map<string,WebCustomPage>(),queue=[...roots];
 while(queue.length){const id=queue.shift()!;if(found.has(id))continue;const page=pages.find(p=>p.id===id);if(!page||!page.layout.enabled)throw Error('关联页面缺失或未启用，请先修正来源入口。');found.set(id,page);for(const c of customCompositionComponents([page]))if(c.navigation?.kind==='page'&&!found.has(c.navigation.pageId))queue.push(c.navigation.pageId);}
 return [...found.values()];
}
/** An existing destination page ends that branch: its own content is preserved. */
export function jointPageReferences(file:JointPerformanceFile,mapping:JointFileMapping):readonly string[]{
 const found=new Set<string>(),queue=jointPageRoots(file,mapping);
 while(queue.length){const id=queue.shift()!;if(found.has(id))continue;found.add(id);if(!mapping.pageCopies?.[id])continue;const page=file.pages?.find(p=>p.id===id);if(!page)throw Error('组合没有此页面正文，请选择已有页面或新建起点。');for(const c of customCompositionComponents([page]))if(c.navigation?.kind==='page'&&!found.has(c.navigation.pageId))queue.push(c.navigation.pageId);}
 return [...found];
}
export function jointPagesToCopy(file:JointPerformanceFile,mapping:JointFileMapping):readonly WebCustomPage[]{const ids=jointPageReferences(file,mapping);return (file.pages??[]).filter(p=>ids.includes(p.id)&&mapping.pageCopies?.[p.id]);}
