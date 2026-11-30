import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {defaultWebLayoutContainerSettings,defaultWebLayoutSizingRules,defaultWebLayoutTextBinding,defaultWebPageLayout,type WebLayoutComponent} from '@world-studio/project-domain';
import {PlayerLayoutComponents} from './PlayerLayout';
import {resolveCustomPageLayout} from './player-layout';
afterEach(()=>vi.restoreAllMocks());
const text:WebLayoutComponent={id:'layout_1',kind:'text',text:'短句',textBinding:defaultWebLayoutTextBinding('letter','string'),assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-left',x:0,y:0,width:60,height:10},mobile:null,sizing:{desktop:{...defaultWebLayoutSizingRules(),heightMode:'content'},mobile:null}},button:WebLayoutComponent=(()=>{const {textBinding:_,sizing:__,...rest}=text;return {...rest,id:'layout_2',kind:'button' as const,text:'继续'};})();
const page={...defaultWebPageLayout('menu'),enabled:true,components:[text,button],containers:[{id:'container_1',name:'信笺',enabled:true,members:[{id:text.id,width:null,height:40,align:'inherit' as const},{id:button.id,width:null,height:44,align:'inherit' as const}],desktop:{...defaultWebLayoutContainerSettings(),box:{anchor:'top-left' as const,x:0,y:0,width:100,height:80},paddingTop:10,paddingBottom:10,gap:8},mobile:null}]};
it('feeds actual content measurements into sibling/parent geometry on variable changes, retaining the live button and cleaning probes',async()=>{
 // jsdom has no font engine: stub the platform's intrinsic block height, not the layout resolver.
 vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockImplementation(function(this:HTMLElement){return this.hasAttribute('data-layout-measuring')?Math.max(24,(this.textContent?.length??0)*10):0;});
 const layout=resolveCustomPageLayout(page,{left:0,top:0,width:400,height:600},false)!,onAction=vi.fn(),props={rows:layout.components,containers:layout.containers,media:[],disabled:false,actionEnabled:()=>true,onAction,reducedMotion:true};
 const view=render(<PlayerLayoutComponents {...props} variableValues={{letter:'短句'}}/>),live=screen.getByRole('button',{name:'继续'});
 await waitFor(()=>expect(live.parentElement!.style.top).toBe('42px'));view.rerender(<PlayerLayoutComponents {...props} variableValues={{letter:'这一封更长的信'}}/>);
 await waitFor(()=>expect(live.parentElement!.style.top).toBe('88px'));expect(screen.getByRole('button',{name:'继续'})).toBe(live);fireEvent.click(live);expect(onAction).toHaveBeenCalledOnce();expect(document.querySelectorAll('[data-layout-measuring]')).toHaveLength(0);expect(screen.getByRole('group',{name:'信笺'}).style.height).toBe('142px');
 view.rerender(<PlayerLayoutComponents {...props} variableValues={{letter:'短句'}}/>);await waitFor(()=>expect(live.parentElement!.style.top).toBe('42px'));
 const capped={...text,sizing:{desktop:{...text.sizing!.desktop,maxHeight:40},mobile:null}},limited=resolveCustomPageLayout({...page,components:[capped,button]},{left:0,top:0,width:400,height:600},false)!;
 view.rerender(<PlayerLayoutComponents {...props} rows={limited.components} containers={limited.containers} variableValues={{letter:'这一封更长的信'}}/>);await waitFor(()=>expect(document.querySelector('[data-layout-component="layout_1"]')).toHaveAttribute('data-layout-content-clamped','true'));expect(screen.getByRole('button',{name:'继续'})).toBe(live);
});
