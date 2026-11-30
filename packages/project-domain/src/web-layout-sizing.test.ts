import {expect,it} from 'vitest';
import {defaultWebLayoutSizeLimits,defaultWebLayoutSizingRules,isWebLayoutSizing,isWebLayoutSizeLimits,isWebLayoutComponent,isWebLayoutContainers,isWebLayoutBox,defaultWebLayoutContainerSettings,defaultWebPageLayout,defaultWebPlayerLayout,defaultWebPlayerSkin,createProjectTemplate,applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,saveProject,loadProject,readWebPlayerAppearance,type WebLayoutComponent} from './index';
const component:WebLayoutComponent={id:'layout_1',kind:'text',text:'可以换行的文字',assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-left',x:0,y:0,width:40,height:20},mobile:null},rules={...defaultWebLayoutSizingRules(),heightMode:'content' as const,minHeight:40,maxHeight:300};
it('keeps old components valid and strictly validates content sizing, minima and per-device rules',()=>{
 expect(isWebLayoutComponent(component,'menu')).toBe(true);expect(isWebLayoutComponent({...component,sizing:{desktop:rules,mobile:null}},'menu')).toBe(true);
 for(const sizing of [{desktop:{...rules,minHeight:400},mobile:null},{desktop:{...rules,maxWidth:NaN},mobile:null},{desktop:{...rules,extra:1},mobile:null},{desktop:rules,mobile:{...rules,heightMode:'auto'}},{desktop:rules,mobile:null,extra:1}])expect(isWebLayoutSizing(sizing,'text')).toBe(false);
 expect(isWebLayoutSizing({desktop:rules,mobile:null},'image')).toBe(false);expect(isWebLayoutSizing({desktop:{...rules,maxHeight:24},mobile:null},'button')).toBe(false);
 expect(isWebLayoutSizeLimits({...defaultWebLayoutSizeLimits(),maxWidth:300})).toBe(true);
});
it('roundtrips component text sizing and nested container limits through a saved project',()=>{
 const container={id:'container_1',name:'内容区',enabled:true,members:[{id:component.id,width:null,height:60,align:'inherit' as const}],desktop:{...defaultWebLayoutContainerSettings(),limits:{...defaultWebLayoutSizeLimits(),maxWidth:640,minHeight:120}},mobile:null},page={...defaultWebPageLayout('menu'),enabled:true,components:[{...component,sizing:{desktop:rules,mobile:{...rules,maxHeight:180}}}],containers:[container]},skin={...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),menu:page}},project=applyWebPlayerAppearance(createProjectTemplate('撑高','sizing-author'),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin});
 expect(readWebPlayerAppearance(loadProject(saveProject(project)))?.skin).toEqual(skin);
 expect(isWebLayoutContainers([{...container,desktop:{...container.desktop,limits:{...container.desktop.limits,minWidth:900}}}],page.components,isWebLayoutBox)).toBe(false);
});
