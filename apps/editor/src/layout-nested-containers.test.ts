import {expect,it} from 'vitest';
import {isWebLayoutContainers,isWebLayoutBox,webLayoutContainerOwner} from '@world-studio/project-domain';
import {containerFixture} from './layout-container.fixture';
import {createLayoutContainer,moveContainerItem,wrapLayoutContainer,removeLayoutContainer} from './layout-container-editing';
import {applyLayoutComponentGroup,captureLayoutComponentGroup,emptyLayoutGroupPlan} from './layout-component-groups';
import {exportLayoutGroupBundle,readLayoutGroupBundle} from './layout-group-bundle';
it('wraps and reparents a subtree atomically, retains device slot overrides, and dissolves exactly one layer',()=>{
 const f=containerFixture(),wrapped=wrapLayoutContainer(f.page,f.container.id),empty=createLayoutContainer(wrapped.page,[],new Set(),true),member={...empty.page.containers![1]!.members[0]!,width:280,mobile:{width:160,height:120,align:'center' as const}},page={...empty.page,containers:empty.page.containers!.map(c=>c.id===wrapped.id?{...c,members:[member]}:c)};
 const moved=moveContainerItem(page,f.container.id,empty.id);
 expect(webLayoutContainerOwner(moved,f.container.id,false)?.members[0]).toEqual(member);
 expect(moved.containers!.find(c=>c.id===wrapped.id)!.members).toEqual([]);
 expect(moved.components).toBe(f.rows);
 expect(()=>moveContainerItem(moved,empty.id,f.container.id)).toThrow('子容器');
 expect(webLayoutContainerOwner(moved,f.container.id,false)?.id).toBe(empty.id);
 const dissolved=removeLayoutContainer(moved,f.container.id);
 expect(dissolved.containers!.find(c=>c.id===empty.id)!.members).toEqual(f.container.members);
 expect(dissolved.components).toBe(f.rows);
});
it('moves individual leaves between containers and root without rewriting backup boxes or deleting empty frames',()=>{
 const f=containerFixture(),made=createLayoutContainer(f.page,[],new Set(),true),moved=moveContainerItem(made.page,f.ids[0]!,made.id),root=moveContainerItem(moved,f.ids[0]!,null);
 expect(webLayoutContainerOwner(root,f.ids[0]!,false)).toBeUndefined();
 expect(root.containers!.find(c=>c.id===made.id)!.members).toEqual([]);
 expect(root.components).toEqual(f.rows);
 expect(root.containers![0]!.members.map(m=>m.id)).toEqual(f.ids.slice(1));
});
it('roundtrips and inserts a nested complete group with new identities and independent phone slots',async()=>{
 const f=containerFixture(),wrapped=wrapLayoutContainer(f.page,f.container.id),empty=createLayoutContainer(wrapped.page,[],new Set(),true),nested=moveContainerItem(empty.page,empty.id,wrapped.id),page={...nested,containers:nested.containers!.map(c=>c.id===wrapped.id?{...c,members:c.members.map(m=>({...m,mobile:{width:280,height:null,align:'center' as const}}))}:c)},group=captureLayoutComponentGroup(page,'menu',f.ids,'component_group_1','嵌套资料');
 const read=await readLayoutGroupBundle(await exportLayoutGroupBundle(f.project,group,null,'',false));expect(read.group).toEqual(group);
 const result=applyLayoutComponentGroup(page,'menu',read.group,{...emptyLayoutGroupPlan(group,page),mode:'insert'},f.project),incoming=result.page.containers!.slice(3);
 expect(incoming).toHaveLength(3);expect(incoming.every(c=>!page.containers!.some(old=>old.id===c.id))).toBe(true);
 expect(incoming[1]!.members.map(m=>m.id)).toEqual([incoming[0]!.id,incoming[2]!.id]);
 expect(incoming[1]!.members[0]!.mobile?.width).toBe(280);
 expect(incoming[0]!.members.map(m=>m.id)).toEqual(result.ids);
 expect(isWebLayoutContainers(result.page.containers,result.page.components,isWebLayoutBox)).toBe(true);
 expect(page.containers![1]!.members[0]!.id).toBe(f.container.id);
});
