import {useRef} from "react";
import {act,fireEvent,render} from "@testing-library/react";
import {readStoryMotion} from "@world-studio/story-core";
import {PlayerCharacterImage} from "./PlayerCharacterImage";
import type {PlayerStageCharacterV1} from "./player-presentation-adapter";
import {afterEach,expect,it,vi} from "vitest";
import {characterPlaybackTime,isCharacterPlaybackCommand,isCharacterPlaybackStatus,useCharacterPlaybackPreview,type CharacterPlaybackCommand} from "./character-playback-preview";
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
const initial:CharacterPlaybackCommand={serial:1,time:0,playing:true,rate:1,loop:false};
it("keeps exit sampling reversible while preserving the formal player's finished-exit behavior",()=>{
 const character:PlayerStageCharacterV1={assetId:"actor",displayName:"人物",url:"data:image/png;base64,AA==",slot:"main",x:50,y:80,scale:1,rotation:0,anchorX:.5,anchorY:1,z:10,transition:"none",durationMilliseconds:1,easing:"linear",motion:readStoryMotion("show","show",{motion:"none",motionReaction:"nod",motionExit:"fade-out",motionExitAfter:"after-reaction"})!},props={character,generation:0,onResourceState:vi.fn(),onResourceFailure:vi.fn()};
 const view=render(<PlayerCharacterImage {...props} previewControlled/>),image=()=>view.container.querySelector('[data-stage-slot="main"]')!;
 const finish=()=>{const event=new Event("animationend",{bubbles:true});Object.defineProperty(event,"animationName",{value:"story-combo-exit-fade-out"});fireEvent(image(),event);};
 finish();expect(image()).not.toHaveAttribute("data-story-exit-finished","true");
 view.rerender(<PlayerCharacterImage {...props}/>);finish();expect(image()).toHaveAttribute("data-story-exit-finished","true");
 view.rerender(<PlayerCharacterImage {...props} previewControlled/>);expect(image()).not.toHaveAttribute("data-story-exit-finished","true");
});
it("validates bounded preview messages and handles endpoint, rate and loop sampling",()=>{
 expect(isCharacterPlaybackCommand(initial)).toBe(true);
 for(const patch of [{time:NaN},{time:-1},{time:300001},{rate:0},{rate:"1"},{serial:0},{script:"x"}])expect(isCharacterPlaybackCommand({...initial,...patch})).toBe(false);
 expect(isCharacterPlaybackStatus({serial:1,time:1201,duration:1200,playing:false,ready:true})).toBe(false);
 expect(characterPlaybackTime(100,300,1000,true,0.5,false)).toEqual({time:250,playing:true});
 expect(characterPlaybackTime(900,200,1000,true,1,false)).toEqual({time:1000,playing:false});
 expect(characterPlaybackTime(900,200,1000,true,2,true)).toEqual({time:300,playing:true});
});
it("seeks the real tracks together, rejects forged and stale commands, freezes while the host is inactive and releases ownership",()=>{
 let now=0,id=0;const pending=new Map<number,FrameRequestCallback>();vi.spyOn(performance,"now").mockImplementation(()=>now);
 vi.stubGlobal("requestAnimationFrame",(fn:FrameRequestCallback)=>{pending.set(++id,fn);return id;});vi.stubGlobal("cancelAnimationFrame",(id:number)=>pending.delete(id));
 const run=(at:number)=>act(()=>{now=at;const calls=[...pending.values()];pending.clear();calls.forEach(fn=>fn(at));});
 const animation=(name:string,duration:number,delay:number,iterations:number)=>({animationName:name,currentTime:37,playState:"running",effect:{getTiming:()=>({duration,delay,iterations})},pause:vi.fn(function(this:{playState:string}){this.playState="paused";}),play:vi.fn()});
 const idle=animation("story-combo-idle-float",1000,200,Infinity),reaction=animation("story-combo-react-sequence-test",600,800,1),unrelated=animation("sprite-frames",100,0,Infinity);
 Object.defineProperty(HTMLElement.prototype,"getAnimations",{configurable:true,value:()=>[idle,reaction,unrelated]});const post=vi.spyOn(window.parent,"postMessage");
 function Host({paused=false,enabled=true}:{paused?:boolean;enabled?:boolean}){const ref=useRef<HTMLDivElement>(null);useCharacterPlaybackPreview(ref,enabled?initial:undefined,"token","project",paused);return <div ref={ref}><div data-portrait-layer="main"><img data-stage-slot="main"/></div></div>;}
 const view=render(<Host/>);run(0);run(500);expect(reaction.currentTime).toBe(500);expect(idle.currentTime).toBe(500);expect(unrelated.pause).not.toHaveBeenCalled();
 const send=(value:unknown,revision=1,token="token",source:Window|null=window.parent)=>act(()=>{window.dispatchEvent(new MessageEvent("message",{source,data:{kind:"world-character-playback-set",token,projectId:"project",revision,value}}));});
 send({...initial,serial:2,time:700,playing:false});run(600);expect(reaction.currentTime).toBe(700);expect(post.mock.calls.at(-1)?.[0].value).toMatchObject({duration:1400,time:700,playing:false,serial:2});
 send({...initial,serial:3,time:30},1);send({...initial,serial:3,time:30},2,"wrong");send({...initial,serial:3,time:30},2,"token",null);run(700);expect(reaction.currentTime).toBe(700);
 send({...initial,serial:3,time:700},2);run(800);view.rerender(<Host paused/>);run(5000);expect(reaction.currentTime).toBe(800);view.rerender(<Host/>);run(5100);expect(reaction.currentTime).toBe(900);
 view.unmount();expect(reaction.currentTime).toBe(37);expect(reaction.play).toHaveBeenCalledOnce();
 const formal=render(<Host enabled={false}/>);run(6000);expect(reaction.pause.mock.calls.length).toBeGreaterThan(0);const count=reaction.pause.mock.calls.length;run(6100);expect(reaction.pause).toHaveBeenCalledTimes(count);formal.unmount();delete (HTMLElement.prototype as {getAnimations?:unknown}).getAnimations;
});
