import {expect,it,vi} from 'vitest';
import {defaultWebLayoutSizeLimits,defaultWebLayoutSizingRules,defaultWebLayoutContainerSettings,defaultWebPageLayout,type WebLayoutComponent,type WebLayoutContainer} from '@world-studio/project-domain';
import {resolveLayoutContainers} from './layout-containers';
import {layoutComponentRect} from './player-layout';
const rules={...defaultWebLayoutSizingRules(),heightMode:'content' as const},component:WebLayoutComponent={id:'layout_1',kind:'text',text:'较长文字',assetId:'',action:'resume',fit:'contain',desktop:{anchor:'bottom-center',x:0,y:0,width:80,height:10},mobile:null,sizing:{desktop:rules,mobile:{...rules,maxHeight:100}}},other={...component,id:'layout_2',sizing:undefined};
const settings={...defaultWebLayoutContainerSettings(),box:{anchor:'top-left' as const,x:0,y:0,width:100,height:80},paddingTop:10,paddingRight:10,paddingBottom:10,paddingLeft:10,gap:8},inner:WebLayoutContainer={id:'container_1',name:'正文区',enabled:true,members:[{id:component.id,width:null,height:50,align:'inherit'},{id:other.id,width:null,height:40,align:'inherit'}],desktop:settings,mobile:null},outer:WebLayoutContainer={...inner,id:'container_2',name:'外层',members:[{id:inner.id,width:null,height:null,align:'inherit'}]};
const cleanOther:WebLayoutComponent=(()=>{const {sizing:_,...rest}=other;return rest;})(),page={...defaultWebPageLayout('menu'),enabled:true,components:[component,cleanOther],containers:[inner,outer]},area={left:0,top:0,width:500,height:600};
it('measures at the final allocated width and reflows siblings and ancestors, without overwriting fixed fallback heights',()=>{
 const measure=vi.fn(()=>180),tree=resolveLayoutContainers(page,area,false,'menu',measure)[0]!;
 expect(measure).toHaveBeenCalledWith(component,460);expect(tree.children[0]!.members[0]!.rect.height).toBe(180);expect(tree.children[0]!.members[1]!.rect.top).toBe(208);expect(tree.rect.height).toBe(268);expect(inner.members[0]!.height).toBe(50);
 const smaller=resolveLayoutContainers(page,area,false,'menu',()=>30)[0]!;expect(smaller.rect.height).toBe(118);
});
it('uses final grid width before measuring, respects component max width and phone-only height caps',()=>{
 const text={...component,sizing:{desktop:{...rules,maxWidth:180},mobile:{...rules,maxHeight:100}}},grid={...inner,desktop:{...settings,direction:'grid' as const,columns:2,autoColumns:false}},p={...page,components:[text,cleanOther],containers:[grid]},measure=vi.fn(()=>240);
 const desktop=resolveLayoutContainers(p,area,false,'menu',measure)[0]!;expect(measure).toHaveBeenCalledWith(text,180);expect(desktop.members[0]!.rect.width).toBe(180);expect(desktop.members[0]!.rect.height).toBe(240);
 const phone=resolveLayoutContainers(p,{...area,width:340},true,'menu',measure)[0]!;expect(phone.members[0]!.rect.height).toBe(100);expect(text.sizing.desktop.heightMode).toBe('content');
});
it('bounds nested containers after parent allocation and reports capped overflow',()=>{
 const child={...inner,desktop:{...settings,limits:{...defaultWebLayoutSizeLimits(),maxWidth:280,minHeight:100,maxHeight:160}}},p={...page,containers:[child,outer]},tree=resolveLayoutContainers(p,area,false,'menu',()=>300)[0]!,nested=tree.children[0]!;
 expect(nested.rect.width).toBe(280);expect(nested.rect.height).toBe(160);expect(nested.overflow).toBe(true);expect(tree.rect.height).toBe(180);
});
it('keeps free text inside the canvas and preserves bottom anchoring when content grows or shrinks',()=>{
 const big=layoutComponentRect(component,area,false,'menu',()=>200),small=layoutComponentRect(component,area,false,'menu',()=>30);
 expect(big).toMatchObject({height:200,top:400});expect(small).toMatchObject({height:30,top:570});expect(layoutComponentRect(component,area,true,'menu',()=>200).height).toBe(100);
});
