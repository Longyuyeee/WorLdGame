import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerScreens,defaultWebPlayerSkin,isWebPlayerScreens,loadProject,readWebPlayerAppearance,saveProject,type WebPlayerScreens} from './index';
it('round-trips object and named-style order/visibility with sparse device fields, rejects invalid values and transient structure metadata',()=>{
 const screens:WebPlayerScreens={...defaultWebPlayerScreens(),objects:{save:{one:{part:'card',label:'卡片',layout:{order:-2,visibility:'hidden',paddingTop:18},mobileLayout:{visibility:'visible',order:3}}}},objectStyles:[{id:'native_saved',name:'独立显示',part:'text',layout:{order:2,visibility:'hidden'},mobileLayout:{visibility:'visible'}}]};
 expect(isWebPlayerScreens(screens)).toBe(true);const base=createProjectTemplate('内容顺序','018f08d8-71a1-7bc2-a627-2f4a843ee718'),project=applyWebPlayerAppearance(base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),screens}});expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!.screens).toEqual(screens);
 for(const patch of [{order:257},{order:-257},{order:.5},{visibility:'collapse'},{visibility:'hidden;position:fixed'},{orderGroup:'temporary'}])expect(isWebPlayerScreens({...screens,objects:{save:{one:{part:'card',label:'卡片',layout:patch}}}})).toBe(false);
});
