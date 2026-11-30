import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CharacterPoseSequenceTimeline} from './CharacterPoseSequenceTimeline';
import type {CharacterPoseSequence} from './character-pose-sequence';
const value:CharacterPoseSequence={name:'测试',unit:'px',sourceDuration:1000,axes:['rotation'],start:10,leave:15,leaveEasing:'ease-in-out',steps:[{name:'探身',pose:{x:0,y:0,rotation:5,scale:1},transition:15,hold:10,easing:'ease-out'},{name:'回应',pose:{x:0,y:0,rotation:-3,scale:1},transition:18,hold:12,easing:'ease-in-out'}]};
beforeEach(()=>vi.stubGlobal('PointerEvent',class extends MouseEvent{pointerId:number;constructor(type:string,init:PointerEventInit={}){super(type,init);this.pointerId=init.pointerId ?? 1;}}));afterEach(()=>vi.unstubAllGlobals());
function host(){const changed=vi.fn(),focus=vi.fn(),error=vi.fn();function Host(){const [v,setV]=useState(value);return <CharacterPoseSequenceTimeline prefix='反应' value={v} sourceKey='source' selected={0} unit='ms' duration={1000} onFocus={focus} onChange={(v,h)=>{changed(v,h);setV(v);}} validate={()=>{}} onError={error}/>;}render(<Host/>);const svg=screen.getByLabelText('反应姿态接力时间条') as unknown as SVGSVGElement;Object.defineProperty(svg,'getScreenCTM',{value:()=>({inverse:()=>({})})});Object.defineProperty(svg,'createSVGPoint',{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});return {changed,focus,error};}
it('shows a provisional drag and commits once on release, while Escape and cancelled capture preserve the draft',()=>{
 const {changed}=host(),handle=screen.getByRole('slider',{name:'反应姿态1到达边界'});fireEvent.pointerDown(handle,{button:0,pointerId:1,clientX:235});fireEvent.pointerMove(handle,{pointerId:1,clientX:260});expect(changed).not.toHaveBeenCalled();expect(handle).toHaveAttribute('aria-valuenow','300');fireEvent.keyDown(handle,{key:'Escape'});fireEvent.pointerUp(handle,{pointerId:1});expect(changed).not.toHaveBeenCalled();
 fireEvent.pointerDown(handle,{button:0,pointerId:2,clientX:235});fireEvent.pointerMove(handle,{pointerId:2,clientX:260});fireEvent.pointerUp(handle,{pointerId:2});expect(changed).toHaveBeenCalledOnce();expect(changed.mock.calls[0]![0].steps[0].transition).toBe(20);
 fireEvent.pointerDown(handle,{button:0,pointerId:3,clientX:260});fireEvent.pointerMove(handle,{pointerId:3,clientX:270});fireEvent.pointerCancel(handle,{pointerId:3});expect(changed).toHaveBeenCalledOnce();
});
it('supports fixed following times, grid keyboard movement, Alt precision and rejects invalid release',()=>{
 const {changed,error}=host(),handle=screen.getByRole('slider',{name:'反应姿态1到达边界'});fireEvent.click(screen.getByLabelText('反应接力后续跟随'));fireEvent.click(screen.getByLabelText('反应接力时间吸附'));fireEvent.keyDown(handle,{key:'ArrowRight'});expect(changed.mock.calls.at(-1)![0].steps[0]).toMatchObject({transition:17.5,hold:7.5});fireEvent.keyDown(handle,{key:'ArrowRight',altKey:true});expect(changed.mock.calls.at(-1)![0].steps[0].transition).toBe(17.6);
 changed.mockClear();fireEvent.pointerDown(handle,{button:0,pointerId:4,clientX:248});fireEvent.pointerMove(handle,{pointerId:4,clientX:610});fireEvent.pointerUp(handle,{pointerId:4});expect(changed).not.toHaveBeenCalled();expect(error).toHaveBeenCalledOnce();
});
