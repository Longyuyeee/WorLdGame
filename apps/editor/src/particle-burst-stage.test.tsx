import {act,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {DEFAULT_STAGE_PARTICLE_BURST_LOOK} from "@world-studio/story-core";
import {ParticleBurstStageCanvas} from "./ParticleBurstStageCanvas";
import {burstStageGesture,burstStageKey,type ParticleBurstStageBinding} from "./particle-burst-stage";
const base={emitterX:50,emitterY:50,emitterWidth:20,emitterHeight:10,particleDirection:0};
it('preserves existing fractional precision and the untouched axis during keyboard adjustments',()=>{
 const value={...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetEnabled:true,offsetX:24.436085,offsetY:-1.763594,rangeEnabled:true,width:21.375,height:14.123456,directionEnabled:true,direction:35.123456};
 expect(burstStageKey(value,base,'offset','ArrowRight',true)).toMatchObject({offsetX:25.436085,offsetY:-1.763594});
 expect(burstStageKey(value,base,'offset','ArrowUp',false)).toMatchObject({offsetX:24.436085,offsetY:-1.863594});
 expect(burstStageKey(value,base,'range','ArrowRight',false)).toMatchObject({width:21.475,height:14.123456});
 expect(burstStageKey(value,base,'direction','ArrowRight',true).direction).toBe(50.123456);
 expect(burstStageKey({...value,offsetX:99.9},base,'offset','ArrowRight',true).offsetX).toBe(100);
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it("edits inherited layout in stage units with lock, range limits and direction snapping",()=>{
 const value={...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetX:30,width:90,direction:80};
 expect(burstStageGesture(value,base,'offset',{x:0,y:0},{x:100,y:28.125},true,true)).toMatchObject({offsetEnabled:true,offsetX:10,offsetY:0,width:90,direction:80});
 expect(burstStageGesture(value,base,'range',{x:0,y:0},{x:-300,y:2000},true,false)).toMatchObject({rangeEnabled:true,width:1,height:200});
 expect(burstStageGesture(value,base,'direction',{x:500,y:381.25},{x:600,y:281.25},true,false)).toMatchObject({directionEnabled:true,direction:90});
 expect(burstStageKey(value,base,'offset','ArrowLeft',false)).toMatchObject({offsetX:-.1,offsetY:0});expect(burstStageKey(value,base,'direction','ArrowRight',true).direction).toBe(15);
});
it("converts a rotated and zoomed native guide, previews continuously, commits once, cancels and supports keyboard undo-sized actions",()=>{
 vi.stubGlobal('PointerEvent',class extends MouseEvent {readonly pointerId:number;constructor(type:string,opts:PointerEventInit){super(type,opts);this.pointerId=opts.pointerId??1;Object.defineProperties(this,{clientX:{value:opts.clientX??0},clientY:{value:opts.clientY??0}});}});
 let id=0;const frames=new Map<number,FrameRequestCallback>();vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{frames.set(++id,fn);return id;});vi.stubGlobal('cancelAnimationFrame',(n:number)=>frames.delete(n));
 const preview=vi.fn(),commit=vi.fn(),binding:ParticleBurstStageBinding={stage:1,value:DEFAULT_STAGE_PARTICLE_BURST_LOOK,base,mode:'offset',onPreview:preview,onCommit:commit},frame={current:document.createElement('iframe')},host={current:document.createElement('div')};document.body.append(frame.current,host.current);Object.defineProperties(host.current,{clientWidth:{value:800},clientHeight:{value:600}});
 frame.current.contentDocument!.body.innerHTML='<svg class="player-particle-guide"><g data-particle-emitter-guide="true"></g></svg>';const group=frame.current.contentDocument!.querySelector('g')! as SVGGraphicsElement;group.getScreenCTM=()=>({a:Math.sqrt(3)/4,b:.25,c:-.25,d:Math.sqrt(3)/4,e:50,f:30} as DOMMatrix);
 const r=render(<ParticleBurstStageCanvas frame={frame} host={host} revision={1} scale={1} viewport={{zoom:2,offsetX:0,offsetY:0}} binding={binding}/>);act(()=>{const all=[...frames.values()];frames.clear();all.forEach(f=>f(0));});r.container.querySelector('svg')!.getBoundingClientRect=()=>({left:0,top:0,width:800,height:600} as DOMRect);const handle=screen.getByRole('button',{name:'舞台拖动本次爆发位置'});
 // Screen movement is a 10% stage-X shift after camera rotation; Y remains unchanged.
 fireEvent.pointerDown(handle,{button:0,pointerId:1,clientX:400,clientY:400});fireEvent.pointerMove(handle,{pointerId:1,clientX:400+Math.sqrt(3)*50,clientY:450});expect(preview.mock.calls.at(-1)![0]).toMatchObject({offsetEnabled:true,offsetX:10,offsetY:0});expect(commit).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(commit).toHaveBeenCalledExactlyOnceWith({...DEFAULT_STAGE_PARTICLE_BURST_LOOK,offsetEnabled:true,offsetX:10,offsetY:0});
 fireEvent.pointerDown(handle,{button:0,pointerId:2,clientX:400,clientY:400});fireEvent.pointerMove(handle,{pointerId:2,clientX:450,clientY:450});fireEvent.keyDown(handle,{key:'Escape'});fireEvent.pointerUp(handle,{pointerId:2});expect(commit).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith(null);
 fireEvent.pointerDown(handle,{button:0,pointerId:3,clientX:400,clientY:400});fireEvent.pointerMove(handle,{pointerId:3,clientX:450,clientY:450});fireEvent.lostPointerCapture(handle,{pointerId:3});expect(commit).toHaveBeenCalledTimes(1);fireEvent.keyDown(handle,{key:'ArrowRight',shiftKey:true});expect(commit.mock.calls.at(-1)![0]).toMatchObject({offsetX:1});r.unmount();expect(preview).toHaveBeenLastCalledWith(null);frame.current.remove();host.current.remove();
});
