import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance} from '@world-studio/project-domain';
import {PlayerShell} from '../../player-shell/src/PlayerShell';
import {storePlayerPreferences,DEFAULT_PLAYER_PREFERENCES} from '../../player-shell/src/player-preferences';
import {conversationSetFixture} from './conversation-set.fixture';
import {newReadingEvent} from './reading-event-edit';
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();});
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
function setup(affinity=25){
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(1000);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(600);const f=conversationSetFixture(),id=f.item.contact!.affinityVariableId,rule={...newReadingEvent([],{id:'readingensemble_topic',name:'日常话题的暖读',tracks:[],looks:{text:{normal:{fontSize:28}}}}),event:{kind:'reply' as const,...f.origin,entryId:f.lowId,nodeId:'chat_1',replyId:'reply_1'},when:{match:'all' as const,rules:[{variableId:id,operator:'gte' as const,value:30}]},stage:{name:'日常话题镜头',takeReading:true,readingAt:0,cues:[{id:'topic_camera',command:'camera' as const,at:0,parameters:{action:'move',zoom:'1.6',duration:'0ms'}}]}},project=applyWebPlayerAppearance({...f.project,variables:{...f.project.variables,variables:f.project.variables.variables.map(v=>v.id===id?{...v,defaultValue:affinity}:v)}},{...f.appearance,skin:{...f.appearance.skin,readingEvents:[rule]}});storePlayerPreferences(project.manifest.projectId,{...DEFAULT_PLAYER_PREFERENCES,muted:true});const view=render(<PlayerShell project={project}/>);click('开始故事');click('旅伴');click('🌿 林间向导');click('发消息');return {f,view};
}
it('uses the pinned real topic ID and post-reply values even when the reply makes another topic eligible',async()=>{
 const {view}=setup();expect(screen.getByText('日常开场')).toBeInTheDocument();click('继续这段聊天');await waitFor(()=>expect(screen.getByText('日常结束')).toBeInTheDocument());expect(view.container.querySelector<HTMLElement>('[aria-label="正式媒体舞台"]')!.style.transform).not.toContain('scale(1.6)');click('关闭页面');await waitFor(()=>expect(view.container.querySelector<HTMLElement>('[aria-label="正式媒体舞台"]')!.style.transform).toContain('scale(1.6)'));expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
},15000);
it('does not trigger the bound topic from an identically numbered reply in a different topic',async()=>{
 const {view}=setup(35);expect(screen.getByText('熟悉开场')).toBeInTheDocument();click('继续这段聊天');await waitFor(()=>expect(screen.getByText('熟悉结束')).toBeInTheDocument());click('关闭页面');expect(view.container.querySelector<HTMLElement>('[aria-label="正式媒体舞台"]')!.style.transform).not.toContain('scale(1.6)');expect(view.container.querySelector('main')).not.toHaveAttribute('data-conditional-stage-active');expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
},15000);
