import {createRef} from "react";
import {act,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {transformCharacterStageGeometry,useCharacterStageGeometry} from "./use-character-stage-geometry";
afterEach(()=>vi.unstubAllGlobals());
it("measures native paused art separately from fixed placement, includes the camera and refreshes on a sampling event",async()=>{
 vi.stubGlobal('DOMMatrixReadOnly',class{a:number;b:number;c:number;d:number;e:number;f:number;constructor(value?:string|number[]){const a=Array.isArray(value)?value:value?value.slice(value.indexOf('(')+1,-1).split(',').map(Number):[1,0,0,1,0,0];[this.a,this.b,this.c,this.d,this.e,this.f]=a as [number,number,number,number,number,number];}});
 const iframe=document.createElement('iframe');document.body.append(iframe);const doc=iframe.contentDocument!;doc.body.innerHTML='<div class="player-stage-world"><div class="player-character-portrait-layer"><img data-stage-slot="a" data-stage-rest=\'{"scale":0.5,"rotation":90,"anchorX":0.5,"anchorY":1}\' style="left:25%;top:80%;width:200px;height:400px;transform-origin:100px 400px;transform:matrix(0,1,-1,0,10,20);--story-react-edit-progress:0.5"></div></div>';
 const world=doc.querySelector<HTMLElement>('.player-stage-world')!,layer=world.firstElementChild!,actor=layer.firstElementChild!;let left=60;
 for(const el of [world,layer,actor])Object.defineProperties(el,{clientWidth:{value:el===actor?200:960},clientHeight:{value:el===actor?400:620},offsetLeft:{value:el===actor?240:0},offsetTop:{value:el===actor?100:0}});
 world.getBoundingClientRect=()=>({left:0,top:0,width:960,height:620} as DOMRect);actor.getBoundingClientRect=()=>({left,top:90,width:400,height:200} as DOMRect);
 const frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>();frame.current=iframe;host.current=document.createElement('div');
 function Host(){const g=useCharacterStageGeometry(frame,host,1,1,'a',undefined,'1:100');return <pre data-testid="geometry">{JSON.stringify(g)}</pre>;}
 const view=render(<Host/>);try{await waitFor(()=>expect(screen.getByTestId('geometry')).toHaveTextContent('"progress":0.5'));const value=()=>JSON.parse(screen.getByTestId('geometry').textContent!);const g=value();expect(g.art.originX).toBeCloseTo(440);expect(g.art.originY).toBeCloseTo(50);expect(g.pose).toMatchObject({originX:460,originY:90,xx:0,xy:2,yx:-4,yy:0});expect(g.rest.placement).toMatchObject({scale:.5,rotation:90});
  const zoomed=transformCharacterStageGeometry(g,{zoom:2,offsetX:10,offsetY:-20});expect(zoomed.pose).toMatchObject({originX:930,originY:160,xy:4});
  left=80;act(()=>iframe.contentWindow!.dispatchEvent(new Event('world-character-sampled')));await waitFor(()=>expect(value().pose.originX).toBe(480));expect(value().art.originX).toBeCloseTo(440);
  left=100;act(()=>iframe.contentWindow!.dispatchEvent(new Event("transitionend")));await waitFor(()=>expect(value().pose.originX).toBe(500));
 }finally{view.unmount();iframe.remove();}
});
