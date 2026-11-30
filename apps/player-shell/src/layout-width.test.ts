import {expect,it,vi} from 'vitest';
import {defaultWebLayoutContainerSettings,defaultWebLayoutSizingRules,defaultWebPageLayout,type WebLayoutComponent,type WebLayoutContainer,type WebLayoutSizingRules} from '@world-studio/project-domain';
import {distributeFillWidths} from './layout-width';
import {resolveLayoutContainers,type LayoutContentMeasure} from './layout-containers';
import {layoutComponentRect} from './player-layout';
const rules=(patch:Partial<Pick<WebLayoutSizingRules,'widthMode'|'grow'|'heightMode'|'minWidth'|'maxWidth'>>):WebLayoutSizingRules=>({...defaultWebLayoutSizingRules(),...patch});
const text=(id:string,r:WebLayoutSizingRules):WebLayoutComponent=>({id,kind:'text',text:id,assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-center',x:0,y:0,width:30,height:10},mobile:null,sizing:{desktop:r,mobile:null}});
const rows=[text('layout_1',rules({})),text('layout_2',rules({widthMode:'fill',grow:2,heightMode:'content'})),{...text('layout_3',rules({widthMode:'fill'})),kind:'button' as const}];
const container:WebLayoutContainer={id:'container_1',name:'工具栏',enabled:true,members:rows.map((row,i)=>({id:row.id,width:i===0?100:null,height:[40,100,44][i]!,align:'inherit'})),desktop:{...defaultWebLayoutContainerSettings(),box:{anchor:'top-left',x:0,y:0,width:100,height:80},direction:'row',paddingLeft:10,paddingRight:10,paddingTop:10,paddingBottom:10,gap:10,align:'start',wrap:true},mobile:null};
const page={...defaultWebPageLayout('menu'),enabled:true,components:rows,containers:[container]},area={left:0,top:0,width:1000,height:600};
it('distributes bounded weighted space, including simultaneous minima/maxima, shortage and unused capped space',()=>{
 const item=(grow:number,min=24,max:number|null=null)=>({width:0,fill:true,grow,min,max});
 expect(distributeFillWidths([item(2),item(1)],600)).toEqual([400,200]);
 expect(distributeFillWidths([item(1,600),item(1,24,200)],900)).toEqual([700,200]);
 expect(distributeFillWidths([item(1,24,100),item(2)],600)).toEqual([100,500]);
 expect(distributeFillWidths([item(1,24),item(1,88)],100)).toEqual([24,88]);
 expect(distributeFillWidths([item(1,24,100),item(1,24,200)],1000)).toEqual([100,200]);
});
it('allocates remaining row width before measuring text and wraps by usable minima',()=>{
 const measure=vi.fn((_c:WebLayoutComponent,w:number)=>w<300?200:50),r=resolveLayoutContainers(page,area,false,'menu',measure)[0]!;
 expect(r.members[0]!.rect.width).toBe(100);expect(r.members[1]!.rect.width).toBeCloseTo(573.333333);expect(r.members[2]!.rect.width).toBeCloseTo(286.666667);expect(measure).toHaveBeenCalledWith(rows[1],573.333333);expect(r.rect.height).toBe(70);
 const narrow=resolveLayoutContainers(page,{...area,width:220},false,'menu',measure)[0]!;expect(narrow.members[2]!.rect.top).toBeGreaterThan(narrow.members[0]!.rect.top);expect(narrow.members[2]!.rect.width).toBe(200);expect(narrow.members[2]!.rect.width).toBeGreaterThanOrEqual(88);
 expect(container.members[1]!.height).toBe(100);
});
it('redistributes a capped fill member and reports deliberate overflow when wrapping is disabled',()=>{
 const capped={...page,components:rows.map((row,i)=>i===1?{...row,sizing:{desktop:rules({widthMode:'fill',grow:2,maxWidth:300}),mobile:null}}:row)},r=resolveLayoutContainers(capped,area,false,'menu')[0]!;expect(r.members.map(m=>m.rect.width)).toEqual([100,300,560]);
 const overflow=resolveLayoutContainers({...page,containers:[{...container,desktop:{...container.desktop,wrap:false}}]},{...area,width:200},false,'menu')[0]!;expect(overflow.overflow).toBe(true);expect(overflow.members[2]!.rect.width).toBe(88);
});
it('hugs visible content, respects the parent width and preserves an authored fill basis without a sizing cycle',()=>{
 const source=[text('layout_1',rules({widthMode:'content'})),text('layout_2',rules({widthMode:'content'}))],c={...container,members:source.map(c=>({id:c.id,width:500,height:40,align:'inherit' as const})),desktop:{...container.desktop,widthMode:'content' as const,box:{...container.desktop.box,anchor:'top-center' as const}}},measure:LayoutContentMeasure=Object.assign(()=>40,{width:(row:WebLayoutComponent)=>row.id==='layout_1'?120:100});
 const r=resolveLayoutContainers({...page,components:source,containers:[c]},area,false,'menu',measure)[0]!;expect(r.rect).toMatchObject({left:375,width:250});expect(r.members.map(m=>m.rect.width)).toEqual([120,100]);
 const hidden=resolveLayoutContainers({...page,components:[source[0]!,{...source[1]!,hidden:true}],containers:[c]},area,false,'menu',measure)[0]!;expect(hidden.rect.width).toBe(140);
 const basis={...container,members:container.members.slice(0,2),desktop:{...container.desktop,widthMode:'content' as const}},withFill=resolveLayoutContainers({...page,containers:[basis]},area,false,'menu')[0]!;expect(withFill.rect.width).toBe(430);expect(withFill.members[1]!.rect.width).toBe(300);
});
it('reflows nested fill containers at their final weighted width',()=>{
 const source=rows.slice(0,2).map(c=>({...c,sizing:{desktop:rules({widthMode:'fill',heightMode:'content'}),mobile:null}})),children=source.map((row,i)=>({...container,id:'container_'+(i+2),name:'子区'+i,members:[{id:row.id,width:null,height:null,align:'inherit' as const}],desktop:{...container.desktop,direction:'column' as const,widthMode:'fill' as const,grow:i+1}})),outer={...container,members:children.map(c=>({id:c.id,width:null,height:null,align:'inherit' as const}))},measure=vi.fn(()=>90),r=resolveLayoutContainers({...page,components:source,containers:[outer,...children]},area,false,'menu',measure)[0]!;
 expect(r.children[0]!.rect.width).toBeCloseTo(323.333333);expect(r.children[1]!.rect.width).toBeCloseTo(646.666667);expect(r.children[0]!.members[0]!.rect.width).toBeCloseTo(303.333333);expect(measure).toHaveBeenCalledWith(source[0],303.333333);expect(r.rect.height).toBe(130);
});
it('applies free-component fill/content modes per device while retaining its original box and anchor',()=>{
 const component={...rows[0]!,sizing:{desktop:rules({widthMode:'content'}),mobile:rules({widthMode:'fill',maxWidth:180})}},before=structuredClone(component),measure:LayoutContentMeasure=Object.assign(()=>40,{width:()=>120});
 expect(layoutComponentRect(component,area,false,'menu',measure)).toMatchObject({left:440,width:120});expect(layoutComponentRect(component,{...area,width:340},true,'menu',measure).width).toBe(180);expect(component).toEqual(before);
});
