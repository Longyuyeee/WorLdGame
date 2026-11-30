import {expect,it} from 'vitest';
import {defaultWebLayoutContainerSettings,isWebLayoutContainers,isWebLayoutBox,pruneWebLayoutContainers,captureWebLayoutContainers,webLayoutContainerAncestors,webLayoutContainerLeafIds,type WebLayoutContainer} from './index';
const components=[{id:'layout_1'},{id:'layout_2'}],slot=(id:string)=>({id,width:null,height:null,align:'inherit' as const});
const node=(n:number,ids:readonly string[]=[]):WebLayoutContainer=>({id:'container_'+n,name:'区块'+n,enabled:true,members:ids.map(slot),desktop:defaultWebLayoutContainerSettings(),mobile:null});
it('accepts deliberately empty frames and six levels, rejects missing edges, multiple parents and cycles',()=>{
 const chain=Array.from({length:6},(_,i)=>node(i+1,i===5?['layout_1']:['container_'+(i+2)]));
 expect(isWebLayoutContainers(chain,components,isWebLayoutBox)).toBe(true);
 for(const rows of [[node(1,['container_1'])],[node(1,['container_2']),node(2,['container_1'])],[node(1,['container_3']),node(2,['container_3']),node(3)],[node(1,['container_7'])],[...chain.slice(0,5),node(6,['container_7']),node(7)]])expect(isWebLayoutContainers(rows,components,isWebLayoutBox)).toBe(false);
 expect(isWebLayoutContainers([node(1)],[],isWebLayoutBox)).toBe(true);
});
it('prunes stale branches recursively while retaining intentional empty siblings and correct ancestry',()=>{
 const page={components,containers:[node(1,['container_2','container_3']),node(2,['layout_1']),node(3),node(4,['layout_2'])]};
 expect(webLayoutContainerAncestors(page,'layout_1').map(c=>c.id)).toEqual(['container_1','container_2']);
 expect(webLayoutContainerLeafIds(page,'container_1')).toEqual(['layout_1']);
 const pruned=pruneWebLayoutContainers({...page,components:[]});
 expect(pruned.containers?.map(c=>c.id)).toEqual(['container_1','container_3']);
 expect(pruned.containers?.[0]?.members.map(m=>m.id)).toEqual(['container_3']);
});
it('captures selected leaves with ancestor shells and empty descendants, excluding unselected branches and unrelated empty roots',()=>{
 const page={components,containers:[node(1,['container_2','container_3','container_4']),node(2,['layout_1']),node(3),node(4,['layout_2']),node(5)]};
 const captured=captureWebLayoutContainers(page,['layout_1']);
 expect(captured.map(c=>c.id)).toEqual(['container_1','container_2','container_3']);
 expect(captured[0]?.members.map(m=>m.id)).toEqual(['container_2','container_3']);
 expect(isWebLayoutContainers(captured,[components[0]!],isWebLayoutBox)).toBe(true);
});
