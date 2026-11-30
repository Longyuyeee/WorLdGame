import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerLayout,defaultWebPlayerScreens,defaultWebPlayerSkin,readWebPlayerAppearance,type WebPlayerScreens} from '@world-studio/project-domain';
import {WebPlayerHost} from './player-host';
import {NativeObjectStructure} from './NativeObjectStructure';
import {PlayerSaveCard} from './PlayerSaveCard';
import {nativeObject} from './native-object';
function fixture(){const base=createProjectTemplate('四态','018f08d8-71a1-7bc2-a627-2f4a843ee720'),scene=base.scenes[0]!,layout=defaultWebPlayerLayout(),skin={...defaultWebPlayerSkin(),layout:{...layout,save:{...layout.title,enabled:true}},screens:{...defaultWebPlayerScreens(),objects:{save:{'slot_manual-1_action':{part:'button' as const,label:'按钮一',content:{mode:'custom' as const,text:'记下此刻',states:{confirm:{text:'确认覆盖旅程'},load:{text:'继续旅程'},busy:{mode:'native' as const}}}}}}}};return applyWebPlayerAppearance({...base,scripts:{[scene.id]:{...base.scripts[scene.id]!,statements:[{id:'line',kind:'narration',textId:'words',text:'月台来信'},{id:'end',kind:'end',endingName:'完'}]}}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin});}
it('switches the actual native save/overwrite/load labels while preserving the original save and read confirmation flows',async()=>{
 const {container}=render(<WebPlayerHost project={fixture()} activityOverride='active' editorPreview={{autoStart:true,initialPanel:'save'}}/>),card=await screen.findByRole('region',{name:'手动存档 1'}),button=within(card).getByRole('button',{name:'记下此刻'});await waitFor(()=>expect(button).toBeEnabled());fireEvent.click(button);await waitFor(()=>expect(card.querySelector('strong')).not.toHaveTextContent('空槽位'));fireEvent.click(button);expect(await within(card).findByRole('button',{name:'确认覆盖旅程'})).toBe(button);expect(button).toHaveAttribute('data-native-content-state','confirm');fireEvent.click(button);await waitFor(()=>expect(button).toHaveTextContent('记下此刻'));fireEvent.click(screen.getByRole('button',{name:'读取进度'}));expect(await within(card).findByRole('button',{name:'继续旅程'})).toBe(button);expect(button).toHaveAttribute('data-native-content-state','load');fireEvent.click(button);expect(await screen.findByRole('region',{name:'确认读取存档'})).toBeVisible();expect(container.querySelector('.player-shell')).toHaveAttribute('data-player-muted','true');
});
it('previews a semantic state without executing that object, and leaves other native actions available',async()=>{
 const project=fixture();render(<WebPlayerHost project={project} activityOverride='active' editorPreview={{autoStart:true,initialPanel:'save',nativeContentPreview:{id:'slot_manual-1_action',state:'confirm'}}}/>);const card=await screen.findByRole('region',{name:'手动存档 1'}),button=within(card).getByRole('button',{name:'确认覆盖旅程'});await waitFor(()=>expect(button).toBeEnabled());expect(button).toHaveAttribute('data-native-content-state','save');fireEvent.click(button);fireEvent.keyDown(button,{key:'Enter'});expect(card.querySelector('strong')).toHaveTextContent('空槽位');const other=screen.getByRole('region',{name:'手动存档 2'});fireEvent.click(within(other).getByRole('button',{name:'保存'}));await waitFor(()=>expect(other.querySelector('strong')).not.toHaveTextContent('空槽位'));
});
it('uses busy-specific content and disables the underlying operation while busy',()=>{
 const action=vi.fn(),screens:WebPlayerScreens={...defaultWebPlayerScreens(),objects:{save:{'slot_manual-1_action':{part:'button',label:'动作',content:{text:'普通',mode:'custom',states:{busy:{text:'正在收录'}}}}}}};render(<NativeObjectStructure screens={screens}><PlayerSaveCard slotId='manual-1' slot={undefined} preview={null} intent='save' busy disabled={false} canSave overwrite={false} onSave={action} onRead={vi.fn()}/></NativeObjectStructure>);
 // PlayerSaveCard supplies the explicit save surface to its own content boundary.
 const button=screen.getByRole('button',{name:'正在收录'});expect(button).toBeDisabled();fireEvent.click(button);expect(action).not.toHaveBeenCalled();
});
it('previews the original state label when a page has no authored screen settings',async()=>{
 const project=fixture(),appearance=readWebPlayerAppearance(project)!;
 const {screens:_screens,...skin}=appearance.skin!;
 render(<WebPlayerHost project={applyWebPlayerAppearance(project,{...appearance,skin})} activityOverride='active' editorPreview={{autoStart:true,initialPanel:'save',nativeContentPreview:{id:'slot_manual-1_action',state:'confirm'}}}/>);
 const card=await screen.findByRole('region',{name:'手动存档 1'});
 expect(within(card).getByRole('button',{name:'确认覆盖'})).toHaveAttribute('data-native-content-preview','confirm');
 expect(within(screen.getByRole('region',{name:'手动存档 2'})).getByRole('button',{name:'保存'})).toBeVisible();
});
it('updates bound native text from runtime values, preserves node identity and restores native fallback on a type mismatch',()=>{
 const screens:WebPlayerScreens={...defaultWebPlayerScreens(),objects:{save:{label:{part:'text',label:'数值',content:{mode:'variable',textBinding:{type:'number',variableId:'score',prefix:'好感 ',suffix:'',format:'decimal',digits:0,grouping:true}}}}}};const view=(score:number|string)=><NativeObjectStructure screens={screens} values={{score}}><section data-native-surface='save'><strong {...nativeObject('label','text','数值')}>原生标题</strong></section></NativeObjectStructure>;const host=render(view(1200)),label=screen.getByText('好感 1,200').closest('strong');host.rerender(view(2500));expect(screen.getByText('好感 2,500').closest('strong')).toBe(label);host.rerender(view('失效'));expect(label).toHaveTextContent('原生标题');
});
