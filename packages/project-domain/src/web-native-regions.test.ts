import {expect,it} from 'vitest';
import {defaultWebPlayerScreens,defaultWebPlayerSkin,isWebPlayerScreens,webNativeRegionStyle,webPlayerSkinFontReferences,remapWebPlayerSkinReferences,readWebPlayerAppearance,applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,createProjectTemplate,loadProject,saveProject} from './index';
it('validates native part styles, preserves per-page/device inheritance and remaps their fonts',()=>{
 const screens={...defaultWebPlayerScreens(),regions:{save:{primary:{font:'asset:reader_font' as const,fontSize:24,background:'#fff3df'},secondary:{radius:8},mobile:{primary:{fontSize:18}}},gallery:{primary:{color:'#334455'}}}};
 expect(isWebPlayerScreens(screens)).toBe(true);expect(webNativeRegionStyle(screens,'save','primary',true)).toMatchObject({fontSize:18,background:'#fff3df'});expect(webNativeRegionStyle(screens,'gallery','primary',false)).toEqual({color:'#334455'});
 const skin={...defaultWebPlayerSkin(),screens};expect(webPlayerSkinFontReferences(skin)).toContain('reader_font');expect(remapWebPlayerSkinReferences(skin,id=>'target_'+id).screens!.regions!.save!.primary!.font).toBe('asset:target_reader_font');expect(remapWebPlayerSkinReferences(skin,()=>'' ).screens!.regions!.save!.primary!.font).toBe('inherit');
 for(const regions of [{unknown:{primary:{radius:8}}},{save:{unknown:{radius:8}}},{save:{mobile:{primary:{fontSize:999}}}},{save:{primary:{imageAssetId:'image'}}},{save:{primary:{script:'x'}}}])expect(isWebPlayerScreens({...screens,regions})).toBe(false);
});
it('round-trips native page parts and rejects missing imported fonts without changing the source story',()=>{
 const project=createProjectTemplate('原生分区','018f08d8-71a1-7bc2-a627-2f4a843ee799'),skin={...defaultWebPlayerSkin(),screens:{...defaultWebPlayerScreens(),regions:{save:{primary:{background:'#fff3df',fontSize:24},mobile:{primary:{fontSize:18}}}}}},saved=loadProject(saveProject(applyWebPlayerAppearance(project,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin})));
 expect(readWebPlayerAppearance(saved)!.skin!.screens).toEqual(skin.screens);expect(saved.scripts).toEqual(project.scripts);
 expect(()=>applyWebPlayerAppearance(project,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,screens:{...skin.screens,regions:{save:{primary:{font:'asset:missing'}}}}}})).toThrow('字体');
});
