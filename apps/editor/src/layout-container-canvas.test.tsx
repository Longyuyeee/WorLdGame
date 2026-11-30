import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {LayoutCanvasEditor,type LayoutEditorBinding} from './PlayerLayoutCanvas';
import {containerFixture} from './layout-container.fixture';
import {wrapLayoutContainer} from './layout-container-editing';
function setup(){const f=containerFixture(),change=vi.fn(),host=document.createElement('div');document.body.appendChild(host);const page={...f.page,containers:[{...f.container,desktop:{...f.container.desktop,box:{...f.container.desktop.box,width:80}}}]};const binding:LayoutEditorBinding={page,surface:'menu',customPageId:'page_1',selection:f.container.id,device:'desktop',containersOnly:true,componentsOnly:true,onSelect:vi.fn(),onDevice:vi.fn(),onChange:change};render(<LayoutCanvasEditor binding={binding} geometry={{area:f.areas.desktop,left:0,top:0}} scale={1} host={host}/>);return {...f,change,host};}
it('moves a container with the real pointer geometry and commits a single history entry with unchanged child boxes',()=>{const f=setup(),move=screen.getByRole('button',{name:'移动布局组件：资料区块'});fireEvent.pointerDown(move,{pointerId:1,button:0,isPrimary:true,clientX:100,clientY:50});fireEvent.pointerMove(move,{pointerId:1,clientX:150,clientY:50});expect(f.change).not.toHaveBeenCalled();fireEvent.pointerUp(move,{pointerId:1,clientX:150,clientY:50});expect(f.change).toHaveBeenCalledOnce();expect(f.change.mock.calls[0]![0].containers[0].desktop.box.x).toBe(5);expect(f.change.mock.calls[0]![0].components).toEqual(f.rows);f.host.remove();});
it('supports keyboard sizing from the rendered fitted height and converts a resized container to fixed height',()=>{const f=setup(),move=screen.getByRole('button',{name:'移动布局组件：资料区块'});fireEvent.keyDown(move,{key:'ArrowDown',altKey:true});expect(f.change).toHaveBeenCalledOnce();expect(f.change.mock.calls[0]![0].containers[0].desktop.heightMode).toBe('fixed');expect(f.change.mock.calls[0]![0].containers[0].desktop.box.height).toBe(32);expect(f.change.mock.calls[0]![0].components).toEqual(f.rows);f.host.remove();});

it('aligns nested selection frames after ancestor scrolling and protects child positioning from direct keyboard edits',()=>{
 const f=containerFixture(),wrapped=wrapLayoutContainer(f.page,f.container.id),host=document.createElement('div'),change=vi.fn();document.body.appendChild(host);
 const binding:LayoutEditorBinding={page:wrapped.page,surface:'menu',customPageId:'page_1',selection:f.container.id,device:'desktop',containersOnly:true,componentsOnly:true,onSelect:vi.fn(),onDevice:vi.fn(),onChange:change};
 render(<LayoutCanvasEditor binding={binding} geometry={{area:f.areas.desktop,left:0,top:0,containerScroll:{[wrapped.id]:{left:0,top:40}}}} scale={1} host={host}/>);
 const move=screen.getByRole('button',{name:'移动布局组件：资料区块'});expect(move.parentElement!.style.top).toBe('-24px');expect(screen.queryByRole('button',{name:'调整布局尺寸：资料区块'})).toBeNull();
 fireEvent.keyDown(move,{key:'ArrowDown'});expect(change).not.toHaveBeenCalled();expect(screen.getByRole('status')).toHaveTextContent('由容器自动排版');host.remove();
});

it('uses measured content rectangles for selection and prevents ineffective direct resizing of content height',()=>{
 const f=containerFixture(),host=document.createElement('div'),change=vi.fn();document.body.appendChild(host);
 const component={...f.rows[0]!,sizing:{desktop:{heightMode:'content' as const,minWidth:null,maxWidth:null,minHeight:null,maxHeight:null},mobile:null}},page={...f.page,components:[component],containers:[]},binding:LayoutEditorBinding={page,surface:'menu',customPageId:'page_1',selection:component.id,device:'desktop',componentsOnly:true,onSelect:vi.fn(),onDevice:vi.fn(),onChange:change};
 render(<LayoutCanvasEditor binding={binding} geometry={{area:f.areas.desktop,left:0,top:0,renderedComponents:{[component.id]:{left:70,top:80,width:250,height:130}}}} scale={1} host={host}/>);
 const move=screen.getByRole('button',{name:'移动布局组件：标题'});expect(move.parentElement!.style.height).toBe('130px');expect(screen.queryByRole('button',{name:'调整布局尺寸：标题'})).toBeNull();fireEvent.keyDown(move,{key:'ArrowDown',altKey:true});expect(change).not.toHaveBeenCalled();expect(screen.getByRole('status')).toHaveTextContent('按内容撑高');host.remove();
});
it('protects an automatically sized root container from ineffective fixed-width resize gestures',()=>{
 const f=containerFixture(),host=document.createElement('div'),change=vi.fn();document.body.appendChild(host);const page={...f.page,containers:[{...f.container,desktop:{...f.container.desktop,widthMode:'fill' as const}}]},binding:LayoutEditorBinding={page,surface:'menu',customPageId:'page_1',selection:f.container.id,device:'desktop',containersOnly:true,componentsOnly:true,onSelect:vi.fn(),onDevice:vi.fn(),onChange:change};
 render(<LayoutCanvasEditor binding={binding} geometry={{area:f.areas.desktop,left:0,top:0}} scale={1} host={host}/>);expect(screen.queryByRole('button',{name:'调整布局尺寸：资料区块'})).toBeNull();fireEvent.keyDown(screen.getByRole('button',{name:'移动布局组件：资料区块'}),{key:'ArrowRight',altKey:true});expect(change).not.toHaveBeenCalled();expect(screen.getByRole('status')).toHaveTextContent('自动分配宽度');host.remove();
});
