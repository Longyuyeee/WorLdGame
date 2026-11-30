import {useState} from 'react';
import {act,fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebLayoutVariableActions,createCustomConversation,createWebCustomListItem,defaultConversationMotion,defaultConversationStyle} from '@world-studio/project-domain';
import {PlayerConversation} from '../../player-shell/src/PlayerConversation';

function fixture(){
 const d=defaultConversationMotion(),c={...createCustomConversation('progress'),motion:{...d,arrival:{...d.arrival,typingMs:100,typingText:'{name}在整理地图',typingDots:false},reply:{...d.reply,delayMs:250},feedback:{...d.feedback,effect:'press' as const,durationMs:200},exit:{...d.exit,effect:'slide' as const,durationMs:300,retainHistory:false}}},item={...createWebCustomListItem('layout_item_1'),button:{...createWebCustomListItem('layout_item_1').button,text:'向导'},conversation:c},variables=[{id:'progress',type:'string',name:'进度',scope:'story',defaultValue:''}],calls=vi.fn();let values:Record<string,string|number|boolean>={progress:''};
 function Host({reduced=false,saved=false}:{reduced?:boolean;saved?:boolean}){const[state,setState]=useState<Record<string,string|number|boolean>>({progress:saved?'v1:1':''});values=state;return <PlayerConversation context={{categoryName:'',listName:'旅伴',item}} style={defaultConversationStyle()} variables={variables} media={[]} components={{disabled:false,variableValues:state,reducedMotion:reduced,onVariableAction:(component,_trigger,_source,done)=>{calls();const result=applyWebLayoutVariableActions(component.interaction!,variables,state);if(result.ok)setState({...result.values});done?.();}}}/>;}
 return {Host,c,calls,values:()=>values};
}

it('waits for the first reply, plays click then exit, sends once and restores the authored history policy',()=>{
 vi.useFakeTimers();try{const f=fixture(),root=render(<f.Host/>),text=f.c.nodes[0]!.messages[0]!.text;
 expect(screen.getByRole('status')).toHaveTextContent('向导在整理地图');expect(document.querySelector('.player-conversation-typing span')).toBeNull();act(()=>vi.advanceTimersByTime(349));expect(screen.queryByRole('button',{name:'好啊，一起出发吧。'})).toBeNull();act(()=>vi.advanceTimersByTime(1));
 const reply=screen.getByRole('button',{name:'好啊，一起出发吧。'});fireEvent.click(reply);fireEvent.click(reply);expect(reply).toHaveStyle({animation:'chat-feedback-press 200ms ease-in-out both'});expect(f.calls).not.toHaveBeenCalled();expect(reply).toBeDisabled();act(()=>vi.advanceTimersByTime(200));expect(document.querySelector('.player-conversation-bubble')).toHaveStyle({animation:'chat-exit-slide 300ms ease-in-out both'});act(()=>vi.advanceTimersByTime(299));expect(f.calls).not.toHaveBeenCalled();act(()=>vi.advanceTimersByTime(1));expect(f.calls).toHaveBeenCalledTimes(1);expect(f.values().progress).toBe('v1:1');expect(screen.queryByText(text)).toBeNull();act(()=>vi.advanceTimersByTime(100));expect(screen.getByText('那我在站台等你。路上见！')).toBeInTheDocument();root.unmount();
 const restored=render(<f.Host saved/>);expect(screen.queryByText(text)).toBeNull();expect(screen.getByText('那我在站台等你。路上见！')).toBeInTheDocument();restored.unmount();expect(vi.getTimerCount()).toBe(0);
 }finally{vi.useRealTimers();}
});

it('skips a pending response once, cancels on unmount and runs immediately with reduced motion',()=>{
 vi.useFakeTimers();try{const f=fixture(),root=render(<f.Host/>);act(()=>vi.advanceTimersByTime(350));fireEvent.click(screen.getByRole('button',{name:'好啊，一起出发吧。'}));fireEvent.click(screen.getByRole('button',{name:'立即完成回复'}));act(()=>vi.advanceTimersByTime(1000));expect(f.calls).toHaveBeenCalledTimes(1);root.unmount();
 const cancelled=fixture(),cancelRoot=render(<cancelled.Host/>);act(()=>vi.advanceTimersByTime(350));fireEvent.click(screen.getByRole('button',{name:'好啊，一起出发吧。'}));cancelRoot.unmount();act(()=>vi.advanceTimersByTime(1000));expect(cancelled.calls).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
 const reduced=fixture(),reducedRoot=render(<reduced.Host reduced/>);fireEvent.click(screen.getByRole('button',{name:'好啊，一起出发吧。'}));expect(reduced.calls).toHaveBeenCalledTimes(1);expect(reduced.values().progress).toBe('v1:1');expect(screen.queryByRole('button',{name:'立即完成回复'})).toBeNull();reducedRoot.unmount();
 }finally{vi.useRealTimers();}
});
