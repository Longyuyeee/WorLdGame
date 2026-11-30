import {useRef,useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {ConversationBranchCanvas} from './ConversationBranchCanvas';
import {conversationDirectFixture} from './conversation-direct.fixture';
import type {CustomConversation} from '@world-studio/project-domain';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
function setup(initialSelection=['chat_1']){
 class Pointer extends MouseEvent{pointerId:number;constructor(type:string,options:PointerEventInit={}){super(type,options);this.pointerId=options.pointerId??1;}}vi.stubGlobal('PointerEvent',Pointer);
 const f=conversationDirectFixture(),change=vi.fn(),notice=vi.fn();let current=f.conversation as CustomConversation;
 function Host(){const[c,setC]=useState<CustomConversation>(f.conversation),[ids,setIds]=useState<readonly string[]>(initialSelection),[selected,setSelected]=useState('chat_1'),viewport=useRef<HTMLDivElement>(null);current=c;return <ConversationBranchCanvas conversation={c} viewport={viewport} zoom={.5} onZoom={vi.fn()} selected={selected} replyId='' selection={ids} onSelection={setIds} onSelect={setSelected} onBatch={vi.fn()} onChange={c=>{change(c);setC(c);}} onNotice={notice} routeNodes={[]} query='' valid/>;}
 render(<Host/>);const region=screen.getByRole('region',{name:'可滚动会话分支图'}),rect={left:100,top:200,width:900,height:600,right:1000,bottom:800,x:100,y:200,toJSON:()=>({})};vi.spyOn(region,'getBoundingClientRect').mockReturnValue(rect);region.scrollLeft=80;region.scrollTop=40;
 const coords=(x:number,y:number)=>({clientX:100+x*.5-80,clientY:200+y*.5-40,pointerId:1,button:0});return {region,coords,change,notice,current:()=>current};
}
it('drags connections in scaled and scrolled coordinates, rejects cycles and cancels cleanly',()=>{
 const t=setup(),port=screen.getByRole('button',{name:'拖线改接：约定出发 · 我想先在附近逛逛。'});fireEvent.pointerDown(port,t.coords(290,250));expect(screen.getByRole('status')).toHaveTextContent('连接中');fireEvent.pointerMove(t.region,t.coords(450,100));fireEvent.pointerUp(t.region,t.coords(450,100));expect(t.current().nodes[0]!.replies[1]!.nextNodeId).toBe('chat_2');expect(t.change).toHaveBeenCalledTimes(1);
 fireEvent.pointerDown(port,t.coords(290,250));fireEvent.pointerMove(t.region,t.coords(200,180));fireEvent.pointerUp(t.region,t.coords(200,180));expect(t.change).toHaveBeenCalledTimes(1);expect(t.notice).toHaveBeenLastCalledWith(expect.stringMatching(/循环/));fireEvent.click(port);fireEvent.keyDown(t.region,{key:'Escape'});expect(screen.queryByRole('status')).toBeNull();expect(t.change).toHaveBeenCalledTimes(1);
});
it('moves a selected group once, retains relative positions and discards a cancelled drag',()=>{
 const t=setup(['chat_1','chat_2']),handle=screen.getByRole('button',{name:'移动段落：同行约定'});fireEvent.pointerDown(handle,t.coords(400,100));fireEvent.pointerMove(t.region,t.coords(500,160));expect(t.change).not.toHaveBeenCalled();fireEvent.pointerUp(t.region,t.coords(500,160));expect(t.change).toHaveBeenCalledTimes(1);expect(t.current().nodes[0]!.graphPosition).toEqual({x:136,y:96});expect(t.current().nodes[1]!.graphPosition).toEqual({x:462,y:96});
 fireEvent.pointerDown(handle,t.coords(500,160));fireEvent.pointerMove(t.region,t.coords(600,180));fireEvent.pointerCancel(t.region);expect(t.change).toHaveBeenCalledTimes(1);
});
it('marquee selects intersecting nodes and supports accessible click-to-connect without mutating selection alone',()=>{
 const t=setup([]);fireEvent.click(screen.getByRole('button',{name:'▧ 框选'}));fireEvent.pointerDown(t.region,t.coords(170,85));fireEvent.pointerMove(t.region,t.coords(650,240));fireEvent.pointerUp(t.region,t.coords(650,240));expect(screen.getByRole('checkbox',{name:'多选段落：约定出发'})).toBeChecked();expect(screen.getByRole('checkbox',{name:'多选段落：同行约定'})).toBeChecked();expect(screen.getByRole('checkbox',{name:'多选段落：稍后再会'})).not.toBeChecked();expect(t.change).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'拖线改接：约定出发 · 好啊，一起出发吧。'}));fireEvent.click(screen.getByRole('button',{name:'选择段落：稍后再会'}));expect(t.current().nodes[0]!.replies[0]!.nextNodeId).toBe('chat_3');expect(t.change).toHaveBeenCalledTimes(1);
});
