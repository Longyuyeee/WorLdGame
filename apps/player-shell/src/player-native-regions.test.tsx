import {render,screen} from '@testing-library/react';
import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,defaultWebPlayerScreens,defaultWebPlayerLayout} from '@world-studio/project-domain';
import {WebPlayerHost} from './player-host';
import {playerScreenProps} from './player-screen-skin';
it('renders independently authored native areas in the actual save panel without replacing save/return controls',async()=>{
 const base=createProjectTemplate('分区实机','018f08d8-71a1-7bc2-a627-2f4a843ee798'),scene=base.scenes[0]!,layout=defaultWebPlayerLayout(),skin={...defaultWebPlayerSkin(),layout:{...layout,save:{...layout.title,enabled:true}},screens:{...defaultWebPlayerScreens(),regions:{save:{primary:{background:'#fff3df',fontSize:24},secondary:{background:'#ddd3ff'},mobile:{primary:{fontSize:18}}},gallery:{primary:{color:'#224466'}}}}},project=applyWebPlayerAppearance({...base,scripts:{[scene.id]:{...base.scripts[scene.id]!,statements:[{id:'line',kind:'narration',textId:'words',text:'月台的灯亮了。'},{id:'end',kind:'end',endingName:'完成'}]}}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin});
 const {container}=render(<WebPlayerHost project={project} activityOverride='active' editorPreview={{autoStart:true,initialPanel:'save'}}/>),panel=await screen.findByRole('dialog',{name:'存读档槽位'});
 expect(panel).toHaveAttribute('data-screen-primary','true');expect(panel).toHaveStyle({'--screen-primary-background':'#fff3df','--screen-mobile-primary-font-size':'18px','--screen-secondary-background':'#ddd3ff'});expect(container.querySelectorAll('[data-panel-region]')).toHaveLength(2);expect(screen.getByRole('button',{name:'关闭存读档'})).toBeEnabled();expect(screen.getByRole('region',{name:'手动存档 1'})).toBeVisible();
 expect(playerScreenProps(skin,'additional','gallery').style).toMatchObject({'--screen-primary-color':'#224466'});expect(playerScreenProps(skin,'additional','music')).not.toHaveProperty('data-screen-primary','true');
});
