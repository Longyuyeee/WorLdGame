import {useRef} from "react";
import {act,fireEvent,render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {CharacterPlaybackControls,useCharacterPlaybackControls} from "./CharacterPlaybackControls";
it('reports only current native status to the timeline and seeks repeatedly without replacing the frame',()=>{
 const notify=vi.fn();function Host({request=0,seek=250}:{request?:number;seek?:number}){const frame=useRef<HTMLIFrameElement>(null),token=useRef('token'),id=useRef('project');const transport=useCharacterPlaybackControls({key:`timeline:${request}`,label:'共同时间',seek,onStatus:notify},0,frame,token,id);return <><iframe ref={frame} title='timeline-native'/><CharacterPlaybackControls label='共同时间' transport={transport}/></>;}
 const view=render(<Host/>),frame=screen.getByTitle('timeline-native') as HTMLIFrameElement,post=vi.spyOn(frame.contentWindow!,'postMessage');
 const receive=(data:unknown)=>act(()=>{window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,data:{token:'token',projectId:'project',...data as object}}));});
 receive({kind:'world-character-playback-ready'});let command=post.mock.calls.at(-1)![0].value;expect(command).toMatchObject({time:250,playing:false});
 receive({kind:'world-character-playback-status',value:{serial:command.serial-1,time:400,duration:1000,ready:true,playing:true}});expect(notify).not.toHaveBeenCalled();
 receive({kind:'world-character-playback-status',value:{serial:command.serial,time:250,duration:1000,ready:true,playing:false}});expect(notify).toHaveBeenCalledOnce();
 fireEvent.click(screen.getByRole('button',{name:'播放人物动效'}));view.rerender(<Host request={1}/>);command=post.mock.calls.at(-1)![0].value;expect(command).toMatchObject({time:250,playing:false});expect(screen.getByTitle('timeline-native')).toBe(frame);
});
it("keeps scrubbing live, ignores stale native frames, changes speed temporarily and resets when selecting another segment",()=>{
 function Host({selection="one"}:{selection?:string}){const frame=useRef<HTMLIFrameElement>(null),token=useRef("token"),id=useRef("preview");const transport=useCharacterPlaybackControls({key:selection,label:selection},0,frame,token,id);return <><iframe ref={frame} title="native"/><CharacterPlaybackControls label={selection} transport={transport} landmarks={[{time:300.5,label:"第二次正向峰值"}]}/></>;}
 const view=render(<Host/>),frame=screen.getByTitle("native") as HTMLIFrameElement,post=vi.spyOn(frame.contentWindow!,"postMessage");
 const receive=(data:unknown,token="token",source:Window|null=frame.contentWindow)=>act(()=>{window.dispatchEvent(new MessageEvent("message",{source,data:{token,projectId:"preview",...data as object}}));});
 receive({kind:"world-character-playback-ready"});const command=()=>post.mock.calls.at(-1)![0].value;
 receive({kind:"world-character-playback-status",value:{serial:command().serial,time:400,duration:1200,playing:true,ready:true}});
 const range=screen.getByLabelText("人物动效预览时间（毫秒）");expect(range).toHaveValue("400");fireEvent.change(range,{target:{value:"650"}});expect(range).toBeEnabled();expect(command()).toMatchObject({time:650,playing:false});
 receive({kind:"world-character-playback-status",value:{serial:command().serial-1,time:1000,duration:1200,playing:true,ready:true}});expect(range).toHaveValue("650");
 fireEvent.change(screen.getByLabelText("人物动效试看速度"),{target:{value:"0.5"}});expect(command()).toMatchObject({time:650,playing:false,rate:0.5});expect(screen.getByTitle("native")).toBe(frame);
 fireEvent.change(screen.getByLabelText("定位人物动作姿态"),{target:{value:"300.5"}});expect(command()).toMatchObject({time:300.5,playing:false});
 view.rerender(<Host selection="two"/>);expect(command()).toMatchObject({time:0,playing:true,rate:0.5});
 receive({kind:"world-character-playback-status",value:{serial:command().serial,time:500,duration:1200,playing:true,ready:true}},"old");expect(range).toHaveValue("0");
});
