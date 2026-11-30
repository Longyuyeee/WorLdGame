import {useRef} from 'react';
import {render,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createWebCustomDetailPage} from '@world-studio/project-domain';
import {isCustomDetailMetrics} from './custom-detail-metrics';
import {useCustomDetailMetrics} from './use-custom-detail-metrics';
it('validates only bounded geometry reports and rejects malformed cross-frame values',()=>{
 const value={pageId:'page_2',componentId:'layout_2',device:'mobile',visible:true,width:330,height:150,contentWidth:330,contentHeight:900,lineHeight:28,overlapIds:['layout_1']};expect(isCustomDetailMetrics(value)).toBe(true);for(const bad of [{...value,height:-1},{...value,contentHeight:Infinity},{...value,device:'phone'},{...value,visible:'yes'},{...value,extra:1},{...value,overlapIds:['layout_1','layout_1']}])expect(isCustomDetailMetrics(bad)).toBe(false);
});
it('reports actual body scroll space and overlapping component identities without changing content',async()=>{
 const post=vi.spyOn(window,'postMessage').mockImplementation(()=>{}),page=createWebCustomDetailPage('page_2');function Host(){const root=useRef<HTMLDialogElement>(null);useCustomDetailMetrics(root,page,false,{token:'preview-token',projectId:'preview-project'},'item_1');return <dialog ref={root} open><div data-layout-component='layout_2'><p>原始正文</p></div><div data-layout-component='layout_1'/></dialog>;}const view=render(<Host/>),body=view.container.querySelector('p')!,wrappers=view.container.querySelectorAll<HTMLElement>('[data-layout-component]');Object.defineProperties(body,{clientWidth:{value:300},clientHeight:{value:120},scrollWidth:{value:300},scrollHeight:{value:800}});for(const el of wrappers){Object.defineProperties(el,{clientWidth:{value:300},clientHeight:{value:120}});vi.spyOn(el,'getBoundingClientRect').mockReturnValue({x:0,y:0,left:0,top:0,right:300,bottom:120,width:300,height:120,toJSON:()=>({})});}await waitFor(()=>expect(post).toHaveBeenCalledWith(expect.objectContaining({kind:'world-custom-detail-metrics',token:'preview-token',projectId:'preview-project',value:expect.objectContaining({width:300,height:120,contentHeight:800,overlapIds:['layout_1']})}),'*'));expect(body.textContent).toBe('原始正文');view.unmount();expect(post).toHaveBeenLastCalledWith(expect.objectContaining({value:expect.objectContaining({visible:false,height:0})}),'*');vi.restoreAllMocks();
});
