import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {defaultWebLayoutSizingRules,defaultWebLayoutContainerSettings,defaultWebPageLayout,type WebLayoutComponent,type WebLayoutContainer,type WebLayoutTextFlow} from '@world-studio/project-domain';
import {resolveLayoutContainers,type LayoutContentMeasure} from './layout-containers';
import {resolveCustomPageLayout} from './player-layout';
import {PlayerLayoutComponents} from './PlayerLayout';
import {PlayerExcerptContext,PlayerExcerptPanel,PlayerLayoutExcerpt,usePlayerExcerptViewer} from './PlayerLayoutExcerpt';
const containerFixture=()=>{
 const rows:WebLayoutComponent[]=['标题','正文','继续'].map((name,i)=>({id:'layout_'+(i+1),kind:i===2?'button':'text',name,text:name,assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-left',x:0,y:0,width:30,height:10},mobile:null})),container:WebLayoutContainer={id:'container_1',name:'资料区块',enabled:true,members:rows.map((row,i)=>({id:row.id,width:null,height:[40,60,50][i]!,align:'inherit'})),desktop:{...defaultWebLayoutContainerSettings(),box:{anchor:'top-left',x:0,y:0,width:100,height:80},paddingTop:10,paddingRight:10,paddingBottom:10,paddingLeft:10,gap:8},mobile:null};
 return {rows,container,page:{...defaultWebPageLayout('menu'),enabled:true,components:rows,containers:[container]},areas:{desktop:{left:0,top:0,width:1000,height:600}}};
};
afterEach(()=>vi.restoreAllMocks());
it('opens a covered custom-page excerpt from the touch footer and restores the original scroller and footer focus',async()=>{
 const previous=Object.getOwnPropertyDescriptor(document,'elementFromPoint');
 let narrow=true;
 vi.stubGlobal('matchMedia',()=>({matches:narrow}));
 Object.defineProperty(document,'elementFromPoint',{configurable:true,value:()=>document.querySelector('[data-layout-component="layout_2"] button')});
 try {
  render(<dialog open data-custom-page="page_1" aria-label="资料页">
   <div aria-label="档案滚动区" data-layout-container="container_1">
    <div data-layout-component="layout_1"><PlayerLayoutExcerpt text="记录全文" name="记录" disabled={false}/></div>
    <div data-layout-component="layout_2"><button type="button">关闭资料页</button></div>
   </div>
   <div data-custom-excerpt-recovery/>
  </dialog>);
  vi.spyOn(document.querySelector('.player-layout-excerpt-action')!,'getBoundingClientRect').mockReturnValue(new DOMRect(20,40,80,20));
  const footer=await screen.findByRole('button',{name:'展开全文（备用入口）：记录'});
  const outer=screen.getByLabelText('档案滚动区');
  outer.scrollTop=25;
  fireEvent.click(footer);
  expect(screen.getByRole('region',{name:'全文正文'})).toHaveFocus();
  outer.scrollTop=0;
  fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
  expect(outer.scrollTop).toBe(25);
  expect(footer).toHaveFocus();
  narrow=false;
  vi.stubGlobal('innerWidth',window.innerWidth+300);
  fireEvent(window,new Event('resize'));
  await waitFor(()=>expect(footer).not.toBeInTheDocument());
  expect(screen.getByRole('button',{name:'展开全文：记录'})).toHaveFocus();
  expect(outer.scrollTop).toBe(25);
 } finally {
  if(previous)Object.defineProperty(document,'elementFromPoint',previous);
  else Reflect.deleteProperty(document,'elementFromPoint');
  vi.unstubAllGlobals();
 }
});
it('subtracts measured scrollbar space before distributing widths and reports axes independently',()=>{
 const f=containerFixture(),page={...f.page,components:f.rows.map(c=>({...c,sizing:{desktop:{...defaultWebLayoutSizingRules(),widthMode:'fill' as const},mobile:null}})),containers:[{...f.container,desktop:{...f.container.desktop,heightMode:'fixed' as const,box:{...f.container.desktop.box,height:20},overflowAxes:{x:'clip' as const,y:'scroll' as const}}}]},measure:LayoutContentMeasure=Object.assign(()=>undefined,{gutter:()=>({width:17,height:0})}),r=resolveLayoutContainers(page,{left:0,top:0,width:400,height:600},false,'menu',measure)[0]!;
 expect(r.rect.width).toBe(400);expect(r.members.map(m=>m.rect.width)).toEqual([363,363,363]);expect(r.contentWidth).toBe(383);expect(r.overflowX).toBe(false);expect(r.overflowY).toBe(true);expect(r.contentHeight).toBe(186);
 const horizontal=resolveLayoutContainers({...page,containers:[{...page.containers[0]!,desktop:{...page.containers[0]!.desktop,direction:'row',wrap:false}}]}, {left:0,top:0,width:150,height:600},false,'menu')[0]!;
 expect(horizontal.overflowX).toBe(true);expect(horizontal.members[2]!.rect.width).toBeGreaterThanOrEqual(88);
});
it('renders independent overflow, keyboard scroll regions and clipped non-scroll containers',()=>{
 const f=containerFixture(),page={...f.page,containers:[{...f.container,members:f.container.members.map(m=>({...m,height:400})),desktop:{...f.container.desktop,overflowAxes:{x:'clip' as const,y:'scroll' as const}}}]},layout=resolveCustomPageLayout(page,f.areas.desktop,false)!,props={rows:layout.components,containers:layout.containers,media:[],disabled:false,onAction:vi.fn(),actionEnabled:()=>true,reducedMotion:true},view=render(<PlayerLayoutComponents {...props}/>),region=screen.getByRole('group',{name:'资料区块'});
 expect(region.style.overflowX).toBe('hidden');expect(region.style.overflowY).toBe('auto');expect(region).toHaveAttribute('tabindex','0');
 const clipped=resolveCustomPageLayout({...page,containers:[{...page.containers[0]!,desktop:{...page.containers[0]!.desktop,overflowAxes:{x:'clip',y:'clip'}}}]},f.areas.desktop,false)!;view.rerender(<PlayerLayoutComponents {...props} rows={clipped.components} containers={clipped.containers}/>);expect(region).not.toHaveAttribute('tabindex');expect(region.style.overflowY).toBe('hidden');
});
it('keeps live button identity/actions and full text when changing line rules, with an accessible text scroller',()=>{
 const f=containerFixture(),flow:WebLayoutTextFlow={wrap:'wrap',overflow:'ellipsis',maxLines:2},page={...f.page,components:f.rows.map(c=>({...c,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:flow},mobile:null}}))},layout=resolveCustomPageLayout(page,f.areas.desktop,false)!,onAction=vi.fn(),props={rows:layout.components,containers:layout.containers,media:[],disabled:false,onAction,actionEnabled:()=>true,reducedMotion:true},view=render(<PlayerLayoutComponents {...props}/>),button=screen.getByRole('button'),label=button.textContent!;
 expect(button).toHaveAttribute('title',label);expect(button.parentElement).toHaveAttribute('data-layout-text-lines','2');
 expect(button.firstElementChild).toHaveClass('player-layout-clamped-text');
 expect(screen.getByText('正文')).toHaveClass('player-layout-clamped-text');
 const next={...page,components:page.components.map(c=>({...c,sizing:{desktop:{...c.sizing!.desktop,textFlow:c.kind==='button'?{...flow,wrap:'nowrap' as const,maxLines:1}:{...flow,overflow:'scroll' as const}},mobile:null}}))},other=resolveCustomPageLayout(next,f.areas.desktop,false)!;
 view.rerender(<PlayerLayoutComponents {...props} rows={other.components} containers={other.containers}/>);expect(screen.getByRole('button')).toBe(button);fireEvent.click(button);expect(onAction).toHaveBeenCalledOnce();expect(button.textContent).toBe(label);expect(screen.getByLabelText('标题')).toHaveAttribute('tabindex','0');
 expect(button.firstElementChild).toBeNull();
});
it('feeds native scrollbar occupancy into the live row without leaving measuring nodes',async()=>{
 const f=containerFixture(),page={...f.page,components:f.rows.map(c=>({...c,sizing:{desktop:{...defaultWebLayoutSizingRules(),widthMode:'fill' as const},mobile:null}}))},layout=resolveCustomPageLayout(page,f.areas.desktop,false)!;
 vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockImplementation(function(this:HTMLElement){return this.hasAttribute('data-layout-container')?400:0;});vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockImplementation(function(this:HTMLElement){return this.hasAttribute('data-layout-container')?383:0;});vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockReturnValue(200);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(200);
 render(<PlayerLayoutComponents rows={layout.components} containers={layout.containers} media={[]} disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion/>);
 // Fixture canvas width is 1000: the measured 17px bar must reduce each stretched member.
 await waitFor(()=>expect(document.querySelector<HTMLElement>('[data-layout-component]')!.style.width).toBe('963px'));expect(document.querySelector('[data-layout-measuring]')).toBeNull();
});

it('reads and folds an excerpt inside a page dialog without losing either scroll position',()=>{
 const {page,areas}=containerFixture(), text='这里是仍可完整阅读的正文。'.repeat(30), onPageKey=vi.fn();
 const excerpt={...page.components[1]!,text,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2} satisfies WebLayoutTextFlow},mobile:null}};
 const layout=resolveCustomPageLayout({...page,components:[page.components[0]!,excerpt,page.components[2]!]},areas.desktop,false)!;
 render(<dialog open aria-label="资料页" onKeyDown={onPageKey}><PlayerLayoutComponents rows={layout.components} containers={layout.containers} media={[]} disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion/></dialog>);
 const trigger=screen.getByRole('button',{name:'展开全文：正文'}), outer=screen.getByRole('group',{name:'资料区块'});
 outer.scrollTop=57;
 fireEvent.click(trigger);
 const panel=screen.getByRole('dialog',{name:'正文 · 全文'}), content=screen.getByRole('region',{name:'全文正文'});
 expect(panel.parentElement).toBe(screen.getByRole('dialog',{name:'资料页'}));
 expect(content).toHaveFocus();
 expect(content).toHaveTextContent(text);
 const collapse=screen.getByRole('button',{name:'收起全文'});
 fireEvent.keyDown(content,{key:'Tab'});
 expect(collapse).toHaveFocus();
 fireEvent.keyDown(collapse,{key:'Tab',shiftKey:true});
 expect(content).toHaveFocus();
 content.scrollTop=91;
 outer.scrollTop=0;
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(trigger).toHaveFocus();
 expect(outer.scrollTop).toBe(57);
 fireEvent.click(trigger);
 const reopened=screen.getByRole('region',{name:'全文正文'});
 expect(reopened.scrollTop).toBe(91);
 fireEvent.keyDown(reopened,{key:'Escape'});
 expect(onPageKey).not.toHaveBeenCalled();
 expect(trigger).toHaveFocus();
 expect(screen.queryByRole('dialog',{name:'正文 · 全文'})).toBeNull();
});

it('restores the reading position and reveals a return button moved out of view by reflow',()=>{
 render(<dialog open aria-label="资料页"><div aria-label="资料滚动区" style={{overflowY:'auto'}}>
  <PlayerLayoutExcerpt text="仍可完整阅读的正文" name="记录" disabled={false}/>
 </div></dialog>);
 const scroll=screen.getByLabelText('资料滚动区'), trigger=screen.getByRole('button',{name:'展开全文：记录'});
 let position=80;
 const rect=(top:number,height:number)=>({top,bottom:top+height,left:0,right:100,width:100,height,x:0,y:top,toJSON:()=>({})});
 vi.spyOn(scroll,'clientHeight','get').mockReturnValue(100);
 vi.spyOn(scroll,'getBoundingClientRect').mockImplementation(()=>rect(0,100));
 vi.spyOn(trigger,'getBoundingClientRect').mockImplementation(()=>rect(position-scroll.scrollTop,40));
 scroll.scrollTop=41;
 fireEvent.click(trigger);
 position=210;
 scroll.scrollTop=0;
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(trigger).toHaveFocus();
 expect(scroll.scrollTop).toBe(210);
 expect(trigger.getBoundingClientRect().top).toBe(0);
});

it('keeps the excerpt bookmark and focus when the browser closes the dialog directly',()=>{
 render(<dialog open aria-label="资料页"><div aria-label="资料滚动区"><PlayerLayoutExcerpt text="这里是记录" name="记录" disabled={false}/></div></dialog>);
 const entry=screen.getByRole('button',{name:'展开全文：记录'}),outer=screen.getByLabelText('资料滚动区');
 outer.scrollTop=62;fireEvent.click(entry);
 const panel=screen.getByRole<HTMLDialogElement>('dialog',{name:'记录 · 全文'});
 screen.getByRole('region',{name:'全文正文'}).scrollTop=94;
 outer.scrollTop=0;
 panel.close();fireEvent(panel,new Event('close'));
 expect(entry).toHaveFocus();expect(outer.scrollTop).toBe(62);
 fireEvent.click(entry);
 expect(screen.getByRole('region',{name:'全文正文'}).scrollTop).toBe(94);
});

it('restores focus and scroll when the source container is rebuilt just after closing',async()=>{
 function Page({revision}:{revision:number}){
  const viewer=usePlayerExcerptViewer();
  return <dialog open aria-label="资料页"><PlayerExcerptContext.Provider value={viewer}>
   <div key={revision} role="group" aria-label="资料滚动区" data-layout-container="archive">
    <PlayerLayoutExcerpt layoutId="note" text="全文" name="记录" disabled={false}
     returnFocus={host=>host.querySelector<HTMLElement>('[data-layout-excerpt-trigger]')}/>
   </div>
   <PlayerExcerptPanel viewer={viewer}/>
  </PlayerExcerptContext.Provider></dialog>;
 }
 const view=render(<Page revision={0}/>);
 const trigger=screen.getByRole('button',{name:'展开全文：记录'});
 screen.getByRole('group',{name:'资料滚动区'}).scrollTop=76;
 fireEvent.click(trigger);
 fireEvent.keyDown(screen.getByRole('region',{name:'全文正文'}),{key:'Escape'});
 expect(trigger).toHaveFocus();
 view.rerender(<Page revision={1}/>);
 const replacement=screen.getByRole('button',{name:'展开全文：记录'});
 expect(replacement).not.toBe(trigger);
 await waitFor(()=>expect(replacement).toHaveFocus());
 expect(screen.getByRole('group',{name:'资料滚动区'}).scrollTop).toBe(76);
});

it('reveals the clipped part of the focused excerpt after nested containers reflow',()=>{
 render(<dialog open aria-label="资料页">
  <div aria-label="外层滚动区" style={{overflowY:'auto'}}>
   <div aria-label="内层裁切区" style={{overflowY:'hidden'}}>
    <PlayerLayoutExcerpt text="信件正文" name="记录" disabled={false}/>
   </div>
  </div>
 </dialog>);
 const outer=screen.getByLabelText('外层滚动区'), inner=screen.getByLabelText('内层裁切区');
 const trigger=screen.getByRole('button',{name:'展开全文：记录'});
 const rect=(top:number,height:number)=>({top,bottom:top+height,left:0,right:100,width:100,height,x:0,y:top,toJSON:()=>({})});
 let innerPosition=65;
 vi.spyOn(outer,'clientHeight','get').mockReturnValue(100);
 vi.spyOn(inner,'clientHeight','get').mockReturnValue(40);
 vi.spyOn(outer,'getBoundingClientRect').mockImplementation(()=>rect(0,100));
 vi.spyOn(inner,'getBoundingClientRect').mockImplementation(()=>rect(innerPosition-outer.scrollTop,40));
 vi.spyOn(trigger,'getBoundingClientRect').mockImplementation(()=>rect(innerPosition-70-outer.scrollTop,120));
 outer.scrollTop=25;
 fireEvent.click(trigger);
 innerPosition=160;
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(trigger).toHaveFocus();
 expect(outer.scrollTop).toBe(160);
 expect(inner.scrollTop).toBe(0);
});

it('keeps the original scroll and returns to the page header when the excerpt is fully clipped',()=>{
 render(<dialog open aria-label="资料页">
  <button data-custom-back>返回资料页</button>
  <div aria-label="资料滚动区" style={{overflowY:'auto'}}>
   <div aria-label="裁切区" style={{overflowY:'hidden'}}>
    <PlayerLayoutExcerpt text="可以继续阅读的正文" name="记录" disabled={false}/>
   </div>
  </div>
 </dialog>);
 const scroll=screen.getByLabelText('资料滚动区'), clip=screen.getByLabelText('裁切区');
 const trigger=screen.getByRole('button',{name:'展开全文：记录'});
 const rect=(top:number,height:number)=>({top,bottom:top+height,left:0,right:100,width:100,height,x:0,y:top,toJSON:()=>({})});
 let triggerOffset=10;
 vi.spyOn(clip,'clientHeight','get').mockReturnValue(40);
 vi.spyOn(clip,'getBoundingClientRect').mockImplementation(()=>rect(60-scroll.scrollTop,40));
 vi.spyOn(trigger,'getBoundingClientRect').mockImplementation(()=>rect(60+triggerOffset-scroll.scrollTop,20));
 scroll.scrollTop=25;
 fireEvent.click(trigger);
 triggerOffset=80;
 scroll.scrollTop=0;
 fireEvent.keyDown(screen.getByRole('region',{name:'全文正文'}),{key:'Escape'});
 expect(screen.getByRole('button',{name:'返回资料页'})).toHaveFocus();
 expect(scroll.scrollTop).toBe(25);
});

it('returns to the nearest scroll container when the excerpt no longer has an entry',()=>{
 function Excerpt({show}:{show:boolean}) {
  return <dialog open aria-label="资料页">
   <button data-custom-back>返回资料页</button>
   <div role="group" aria-label="信件区" data-layout-container="letters" tabIndex={0}>
    <PlayerLayoutExcerpt text="信件正文" name="信件" available={show} disabled={false}/>
   </div>
  </dialog>;
 }
 const view=render(<Excerpt show/>), container=screen.getByRole('group',{name:'信件区'});
 container.scrollTop=53;
 container.scrollLeft=18;
 fireEvent.click(screen.getByRole('button',{name:'展开全文：信件'}));
 view.rerender(<Excerpt show={false}/>);
 container.scrollTop=0;
 container.scrollLeft=0;
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(container).toHaveFocus();
 expect(container.scrollTop).toBe(53);
 expect(container.scrollLeft).toBe(18);
});

it('keeps the same full text when reparenting a component and restores a rebuilt scroll container',()=>{
 const {page,areas,container}=containerFixture();
 const excerpt={...page.components[1]!,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'scroll',maxLines:2} satisfies WebLayoutTextFlow},mobile:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2} satisfies WebLayoutTextFlow}}};
 const draw=(compact:boolean)=>{
  const layout=resolveCustomPageLayout({...page,components:[page.components[0]!,excerpt,page.components[2]!],
   containers:[{...container,desktop:{...container.desktop,active:false},mobile:container.desktop}]},areas.desktop,compact)!;
  return <dialog open aria-label="资料页"><PlayerLayoutComponents rows={layout.components} containers={layout.containers} media={[]} disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion/></dialog>;
 };
 const view=render(draw(true));
 const outer=screen.getByRole('group',{name:'资料区块'});
 outer.scrollTop=36;
 fireEvent.click(screen.getByRole('button',{name:'展开全文：正文'}));
 const body=screen.getByRole('region',{name:'全文正文'});
 body.scrollTop=48;
 view.rerender(draw(false));
 expect(screen.getByRole('region',{name:'全文正文'})).toBe(body);
 expect(body.scrollTop).toBe(48);
 expect(outer.isConnected).toBe(false);
 expect(screen.queryByRole('button',{name:'展开全文：正文'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(screen.getByLabelText('正文')).toHaveFocus();
 view.rerender(draw(true));
 const scroller=screen.getByRole('group',{name:'资料区块'});
 scroller.scrollTop=36;
 fireEvent.click(screen.getByRole('button',{name:'展开全文：正文'}));
 expect(screen.getByRole('region',{name:'全文正文'}).scrollTop).toBe(48);
 view.rerender(draw(false));
 view.rerender(draw(true));
 const rebuilt=screen.getByRole('group',{name:'资料区块'});
 expect(rebuilt).not.toBe(scroller);
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(screen.getByRole('button',{name:'展开全文：正文'})).toHaveFocus();
 expect(rebuilt.scrollTop).toBe(36);
});

it('retains a full-text scroll position through a viewport that temporarily fits all the text',()=>{
 const {page,areas}=containerFixture();
 const excerpt={...page.components[1]!,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2} satisfies WebLayoutTextFlow},mobile:null}};
 const layout=resolveCustomPageLayout({...page,components:[page.components[0]!,excerpt,page.components[2]!]},areas.desktop,false)!;
 render(<PlayerLayoutComponents rows={layout.components} containers={layout.containers} media={[]} disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion/>);
 let bodyHeight=80;
 vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockImplementation(()=>bodyHeight);
 vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockReturnValue(200);
 const trigger=screen.getByRole('button',{name:'展开全文：正文'});
 fireEvent.click(trigger);
 const body=screen.getByRole('region',{name:'全文正文'});
 fireEvent.scroll(body,{target:{scrollTop:60}});
 bodyHeight=200;
 fireEvent(window,new Event('resize'));
 expect(body.scrollTop).toBe(0);
 fireEvent.scroll(body);
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(trigger).toHaveFocus();
 bodyHeight=80;
 fireEvent.click(trigger);
 expect(screen.getByRole('region',{name:'全文正文'}).scrollTop).toBe(60);
});

it('restores the full-text reading position when delayed content grows inside the same scroll box',()=>{
 const observed=new Map<Element,()=>void>();
 vi.stubGlobal('ResizeObserver',class{
  constructor(private readonly notify:()=>void){}
  observe(element:Element){observed.set(element,this.notify);}
  disconnect(){observed.clear();}
 });
 try{
  render(<dialog open aria-label="资料页"><PlayerLayoutExcerpt text="带有延迟内容的全文" name="手记" disabled={false}/></dialog>);
  const trigger=screen.getByRole('button',{name:'展开全文：手记'});
  fireEvent.click(trigger);
  const body=screen.getByRole('region',{name:'全文正文'}), content=body.firstElementChild!;
  let contentHeight=300;
  vi.spyOn(body,'clientHeight','get').mockReturnValue(100);
  vi.spyOn(body,'scrollHeight','get').mockImplementation(()=>contentHeight);
  observed.get(content)!();
  fireEvent.scroll(body,{target:{scrollTop:70}});
  contentHeight=120;
  fireEvent.scroll(body,{target:{scrollTop:20}});
  observed.get(content)!();
  contentHeight=300;
  observed.get(content)!();
  expect(body.scrollTop).toBe(70);
  fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
  expect(trigger).toHaveFocus();
 }finally{vi.unstubAllGlobals();}
});

it('returns to the same rich block across reflow and reopening the full text',()=>{
 const rect=(top:number,height:number)=>({top,bottom:top+height,left:0,right:100,width:100,height,x:0,y:top,toJSON:()=>({})});
 let introHeight=100, letterHeight=120, width=320;
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockImplementation(()=>width);
 vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(100);
 vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockImplementation(()=>introHeight+letterHeight+150);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
  const scroller=this.closest<HTMLElement>('.player-layout-excerpt-fulltext');
  if(this.dataset.richBlock==='intro')return rect(-(scroller?.scrollTop ?? 0),introHeight);
  if(this.dataset.richBlock==='letter')return rect(introHeight-(scroller?.scrollTop ?? 0),letterHeight);
  return rect(0,100);
 });
 render(<PlayerLayoutExcerpt text="图文记录" name="记录" disabled={false} fullContent={<><p data-rich-block="intro">前言</p><p data-rich-block="letter">来信</p></>}/>);
 const trigger=screen.getByRole('button',{name:'展开全文：记录'});
 fireEvent.click(trigger);
 const body=screen.getByRole('region',{name:'全文正文'});
 fireEvent.scroll(body,{target:{scrollTop:130}});
 // Keep the total height constant so the width change alone triggers reflow.
 width=400;introHeight=140;letterHeight=80;
 fireEvent(window,new Event('resize'));
 expect(body.scrollTop).toBe(160);
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(trigger).toHaveFocus();
 width=320;introHeight=100;letterHeight=120;
 fireEvent.click(trigger);
 const reopened=screen.getByRole('region',{name:'全文正文'});
 expect(reopened).toHaveFocus();
 expect(reopened.scrollTop).toBe(130);
});

it('restores a gallery bookmark when delayed content changes strip extent without changing the body width',()=>{
 render(<PlayerLayoutExcerpt text="图文记录" name="记录" disabled={false} fullContent={<section data-rich-block="gallery"><div aria-label="图片条带" data-gallery-layout="strip"><img alt="照片"/></div></section>}/>);
 fireEvent.click(screen.getByRole('button',{name:'展开全文：记录'}));
 const strip=screen.getByLabelText('图片条带'),photo=screen.getByRole('img',{name:'照片'});
 let extent=180,offset=0;
 vi.spyOn(strip,'clientWidth','get').mockReturnValue(100);
 vi.spyOn(strip,'scrollWidth','get').mockImplementation(()=>extent);
 Object.defineProperty(strip,'scrollLeft',{get:()=>offset,set:value=>{offset=Math.min(value,extent-100);}});
 fireEvent.load(photo);
 strip.scrollLeft=65;fireEvent.scroll(strip);
 extent=100;strip.scrollLeft=0;fireEvent.scroll(strip);fireEvent.load(photo);
 expect(strip.scrollLeft).toBe(0);
 extent=180;fireEvent.load(photo);
 expect(strip.scrollLeft).toBe(65);
 strip.scrollLeft=41;fireEvent.load(photo);
 expect(strip.scrollLeft).toBe(41);
});

it('keeps each gallery on the same photo after a width change and reopening',()=>{
 let width=100;
 const rect=(left:number,width:number)=>({left,right:left+width,width,top:0,bottom:80,height:80,x:left,y:0,toJSON:()=>({})});
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockImplementation(()=>width);
 vi.spyOn(HTMLElement.prototype,'scrollWidth','get').mockImplementation(()=>width*3+20);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
  const index=this.dataset.galleryPhoto;
  return rect(index===undefined?0:Number(index)*(width+10)-(this.parentElement?.scrollLeft ?? 0),width);
 });
 render(<PlayerLayoutExcerpt text="两组照片" name="记录" disabled={false} fullContent={['甲','乙'].map(label=><section key={label} data-rich-block={label}><div aria-label={label} data-gallery-layout="strip">{[0,1,2].map(index=><figure key={index} data-gallery-photo={index}>{index}</figure>)}</div></section>)}/>);
 const trigger=screen.getByRole('button',{name:'展开全文：记录'});
 fireEvent.click(trigger);
 const first=screen.getByLabelText('甲'),second=screen.getByLabelText('乙');
 fireEvent.scroll(first,{target:{scrollLeft:125}});fireEvent.scroll(second,{target:{scrollLeft:220}});
 width=160;fireEvent(window,new Event('resize'));
 expect(first.scrollLeft).toBe(194);expect(second.scrollLeft).toBe(340);
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));expect(trigger).toHaveFocus();
 width=120;fireEvent.click(trigger);
 expect(screen.getByLabelText('甲').scrollLeft).toBe(148);expect(screen.getByLabelText('乙').scrollLeft).toBe(260);
});

it('updates rich excerpt layout in place while keeping its reading position and original content identity',()=>{
 const {page,areas}=containerFixture();
 const excerpt={...page.components[1]!,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2} satisfies WebLayoutTextFlow},mobile:null}};
 const layout=resolveCustomPageLayout({...page,components:[excerpt]},areas.desktop,false)!;
 const draw=(mode:string,key='letter')=><dialog open aria-label="资料页"><button data-custom-back>返回资料页</button><PlayerLayoutComponents rows={layout.components} media={[]}
  disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion
  renderTextContent={()=> <p>来信摘录</p>} renderFullText={()=>({key,content:<p>{mode}</p>})}/></dialog>;
 const view=render(draw('手机图片组'));
 fireEvent.click(screen.getByRole('button',{name:'展开全文：正文'}));
 const body=screen.getByRole('region',{name:'全文正文'});
 body.scrollTop=52;
 view.rerender(draw('宽屏图片组'));
 expect(body).toHaveTextContent('宽屏图片组');
 expect(body).toHaveFocus();
 expect(body.scrollTop).toBe(52);
 view.rerender(draw('另一封信','other_letter'));
 expect(body).toHaveTextContent('手机图片组');
 expect(body).not.toHaveTextContent('另一封信');
 fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
 expect(screen.getByRole('button',{name:'返回资料页'})).toHaveFocus();
});

it('returns to an available player action when the current view hides the excerpt completely',()=>{
 const {page,areas}=containerFixture();
 const excerpt={...page.components[1]!,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2} satisfies WebLayoutTextFlow},mobile:null}};
 const layout=resolveCustomPageLayout({...page,components:[page.components[0]!,excerpt,page.components[2]!]},areas.desktop,false)!;
 const draw=(visible:boolean)=><main className="player-shell" tabIndex={-1}>
  <button data-player-excerpt-return disabled>暂时不可用</button><button data-player-excerpt-return>打开阅读菜单</button>
  <PlayerLayoutComponents rows={visible?layout.components:[]} containers={visible?layout.containers:[]} media={[]} disabled={false} onAction={vi.fn()} actionEnabled={()=>true} reducedMotion/>
 </main>;
 const view=render(draw(true));
 fireEvent.click(screen.getByRole('button',{name:'展开全文：正文'}));
 view.rerender(draw(false));
 expect(screen.getByRole('region',{name:'全文正文'})).toBeVisible();
 fireEvent.keyDown(screen.getByRole('region',{name:'全文正文'}),{key:'Escape'});
 expect(screen.getByRole('button',{name:'打开阅读菜单'})).toHaveFocus();
});
