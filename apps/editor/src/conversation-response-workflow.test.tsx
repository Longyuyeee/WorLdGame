import {selectListTask} from './custom-page-test-controls';
import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {loadProject,saveProject,readWebPlayerAppearance} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
import {conversationLibraryFixture} from './conversation-library.fixture';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>实际静音播放器另行验证</aside>}));
const click=(name:string|RegExp)=>fireEvent.click(screen.getByRole('button',{name})),change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name,{exact:true}),{target:{value}}),own=()=>fireEvent.click(screen.getByLabelText('独立设置当前演出阶段'));
it('edits all new stages, saves a reusable preset, adopts once and keeps the settings after reopening',()=>{
 const f=conversationLibraryFixture(false);let project=f.project;function Host(){const[p,setP]=useState(f.project);project=p;return <PlayerAppearanceSettings project={p} onChange={setP} onDirtyChange={vi.fn()}/>;}render(<Host/>);click('自定义页面');click('列表与数据 · 1');selectListTask('聊天与回复');click('消息与回复演出');click('打开会话演出工作台');own();change('对方输入等待 · ms','650');change('输入提示文字','{name}正在整理线索');fireEvent.click(screen.getByLabelText('显示输入提示圆点'));click(/^回复出现/);own();change('回复出现额外等待 · ms','450');click(/^气泡与选项退出/);own();change('气泡或选项退出效果','slide');change('退出时长 · ms','320');fireEvent.click(screen.getByLabelText('退出后保留消息历史'));click(/^回复点击反馈/);own();change('回复点击反馈效果','glow');change('点击反馈时长 · ms','240');change('点击反馈光晕颜色','#60a5fa');change('会话演出预设名称','线索反馈');click('保存演出到工程库');change('点击反馈光晕颜色','#34d399');click('用当前参数更新所选预设');click('重播当前演出');click('应用会话演出');click('撤销外观调整');expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeDisabled();click('重做外观调整');click('应用玩家外观');
 const skin=readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!,c=skin.layout!.pages![0]!.lists![0]!.items[0]!.conversation!;expect(c.motion!.arrival).toMatchObject({typingMs:650,typingText:'{name}正在整理线索',typingDots:false});expect(c.motion!.reply!.delayMs).toBe(450);expect(c.motion!.exit).toMatchObject({effect:'slide',durationMs:320,retainHistory:false});expect(c.motion!.feedback).toMatchObject({effect:'glow',durationMs:240,color:'#34d399'});expect(skin.conversationMotions![0]!.motion.feedback).toEqual(c.motion!.feedback);expect(c.unlock).toEqual(f.conversation.unlock);expect(c.nodes).toEqual(f.conversation.nodes);expect(project.variables).toEqual(f.project.variables);
},20000);
