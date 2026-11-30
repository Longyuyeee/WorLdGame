import {expect,it} from 'vitest';
import type {WebNativeObjectDescriptor} from '@world-studio/project-domain';
import {layoutObjectEntries,layoutObjectNeighbors,nativeNavigationAncestors,nativeNavigationSelection} from './layout-object-navigation';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
import {containerFixture} from './layout-container.fixture';
const objects:readonly WebNativeObjectDescriptor[]=[{id:'card',part:'card',label:'月台存档'},{id:'title',part:'text',label:'场景标题',parentId:'card',orderGroup:'card_content',nativeText:'月台来信'},{id:'hidden',part:'text',label:'隐藏编号',parentId:'card',orderGroup:'card_content',hidden:true},{id:'action',part:'button',label:'保存',parentId:'card',orderGroup:'card_content'},{id:'nested',part:'text',label:'内部图标',parentId:'action'},{id:'other',part:'button',label:'读取模式'},{id:'missing',part:'text',label:'已保存但未显示'}];
it('searches nested container paths and steps through immediate members in authored order',()=>{
 const f=containerFixture();
 const child={...f.container,members:[f.container.members[1]!,f.container.members[0]!]};
 const parent={
  ...f.container,id:'container_outer',name:'外层手札',
  members:[{id:child.id,width:null,height:null,align:'inherit' as const}]
 };
 const entries=layoutObjectEntries({...f.page,containers:[child,parent]},'menu',[],new Set(),false,true);
 const title=entries.find(row=>row.id===f.ids[0])!;
 expect(title.path).toEqual(['外层手札','资料区块']);
 expect(title.search).toContain('外层手札');
 expect(layoutObjectNeighbors(entries,[],title.id).map(row=>row.id)).toEqual([f.ids[1],f.ids[0]]);
 expect(layoutObjectNeighbors(entries,[],f.ids[2]!).map(row=>row.id)).toEqual([f.ids[2]]);
});
it('builds searchable real paths and distinguishes hidden objects from saved objects missing from the current picture',()=>{
 const entries=layoutObjectEntries(readingLayoutDirectFixture().page,'save',objects,new Set(objects.filter(row=>row.id!=='missing').map(row=>row.id)),true);expect(entries.find(row=>row.id==='native_object:title')).toMatchObject({parentId:'native_object:card',path:['月台存档'],missing:false,hidden:false});expect(entries.find(row=>row.id==='native_object:title')!.search).toContain('月台来信');expect(entries.find(row=>row.id==='native_object:hidden')).toMatchObject({hidden:true,missing:false});expect(entries.find(row=>row.id==='native_object:missing')!.missing).toBe(true);expect(entries.find(row=>row.id==='layout_note')!.kind).toBe('component');expect(entries.some(row=>row.id==='native_button')).toBe(true);
 expect(layoutObjectEntries(readingLayoutDirectFixture().page,'menu',objects,new Set(),false,true).every(row=>row.kind==='component')).toBe(true);
});
it('keeps sibling steps in actual groups and expands a family through nested children without selecting unrelated roots',()=>{
 const entries=layoutObjectEntries(readingLayoutDirectFixture().page,'save',objects,new Set(),true);expect(layoutObjectNeighbors(entries,objects,'native_object:title').map(row=>row.id)).toEqual(['native_object:title','native_object:hidden','native_object:action']);expect(layoutObjectNeighbors(entries,objects,'native_object:other').map(row=>row.id)).toEqual(['native_object:other']);expect(nativeNavigationSelection(objects,'title','siblings')).toEqual(['title','hidden','action']);expect(nativeNavigationSelection(objects,'title','family')).toEqual(['card','title','hidden','action','nested']);expect(nativeNavigationSelection(objects,'action','family')).toEqual(['action','nested']);expect(layoutObjectNeighbors(entries,objects,'layout_note').map(row=>row.id)).toEqual(['layout_bookmark','layout_note']);
});
it('bounds malformed parent cycles and ignores missing ancestors without losing the authored object',()=>{
 const cycle:readonly WebNativeObjectDescriptor[]=[{id:'one',part:'text',label:'一',parentId:'two'},{id:'two',part:'text',label:'二',parentId:'one'},{id:'lost',part:'text',label:'失联',parentId:'absent'}];expect(nativeNavigationAncestors(cycle,'one').map(row=>row.id)).toEqual(['two']);expect(nativeNavigationSelection(cycle,'one','family')).toEqual(['one','two']);expect(nativeNavigationAncestors(cycle,'lost')).toEqual([]);expect(nativeNavigationSelection(cycle,'absent','siblings')).toEqual([]);
});
