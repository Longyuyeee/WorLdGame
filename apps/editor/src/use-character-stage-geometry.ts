import { useLayoutEffect, useMemo, useState, type RefObject } from "react";
import type { CharacterStageArtGeometry, CharacterStagePathGeometry } from "./character-stage-path";
import type { PreviewCharacterGeometry } from "./preview-media-runtime";
import type { StageCanvasTransform } from "./stage-canvas-view";

export interface CharacterStageGeometry { readonly path:CharacterStagePathGeometry; readonly art:CharacterStageArtGeometry; readonly pose?:CharacterStageArtGeometry;readonly progress?:number;readonly rest:{width:number;height:number;originX:number;originY:number;placement?:PreviewCharacterGeometry} }
/** Read the resting Player, including its art anchor, rotation, scale and camera. */
export function transformCharacterStageGeometry(g:CharacterStageGeometry,view:StageCanvasTransform):CharacterStageGeometry {
  const project=<T extends CharacterStageArtGeometry>(value:T):T=>({...value,originX:value.originX*view.zoom+view.offsetX,originY:value.originY*view.zoom+view.offsetY,xx:value.xx*view.zoom,xy:value.xy*view.zoom,yx:value.yx*view.zoom,yy:value.yy*view.zoom});
  return {...g,path:project(g.path),art:project(g.art),...(g.pose?{pose:project(g.pose)}:{})};
}
export function useCharacterStageGeometry(frame:RefObject<HTMLIFrameElement|null>,host:RefObject<HTMLDivElement|null>,revision:number,scale:number,slot:string,viewport?:StageCanvasTransform,sample?:string) {
  const [geometry,setGeometry]=useState<CharacterStageGeometry|null>(null);
  useLayoutEffect(()=>{
    setGeometry(null);
    const document=frame.current?.contentDocument,view=document?.defaultView,parent=host.current;
    if(!document?.body || !view || !parent || !scale){setGeometry(null);return;}
    let scheduled=0,disposed=false,observedActor:HTMLElement|undefined,observedWorld:HTMLElement|undefined;
    const watch=(actor:HTMLElement,world:HTMLElement)=>{
      // Re-observing the same element resets the observer's delivery state in browsers.
      if(observedActor !== actor){if(observedActor)resize?.unobserve(observedActor);observedActor=actor;resize?.observe(actor);}
      if(observedWorld !== world){if(observedWorld)resize?.unobserve(observedWorld);observedWorld=world;resize?.observe(world);}
    };
    const measure=()=>{
      scheduled=0;
      const actor=Array.from(document.querySelectorAll<HTMLElement>("[data-stage-slot]")).find(item=>item.dataset.stageSlot === slot);
      const layer=actor?.closest<HTMLElement>(".player-character-portrait-layer"),world=actor?.closest<HTMLElement>(".player-stage-world");
      if(!actor || !layer || !world || !actor.clientWidth || !world.clientWidth){setGeometry(null);return;}
      const style=view.getComputedStyle(actor),worldStyle=view.getComputedStyle(world),rect=world.getBoundingClientRect();
      const matrix=new DOMMatrixReadOnly(worldStyle.transform === "none"?undefined:worldStyle.transform);let artMatrix=new DOMMatrixReadOnly(style.transform === "none"?undefined:style.transform);
      const width=world.clientWidth,height=world.clientHeight,left=rect.left+rect.width/2-matrix.a*width/2-matrix.c*height/2,top=rect.top+rect.height/2-matrix.b*width/2-matrix.d*height/2;
      const x=actor.offsetLeft+layer.offsetLeft,y=actor.offsetTop+layer.offsetTop,artWidth=Number.parseFloat(style.width),artHeight=Number.parseFloat(style.height);
      if(![artWidth,artHeight].every(n=>Number.isFinite(n) && n>0)){setGeometry(null);return;}
      const transformOrigin=style.transformOrigin.split(" "),ox=Number.parseFloat(transformOrigin[0]!) || 0,oy=Number.parseFloat(transformOrigin[1]!) || 0;
      let actorScale=Number(actor.style.transform.match(/scale\(([\d.]+)\)/u)?.[1] ?? 1),pose:CharacterStageArtGeometry|undefined,progress:number|undefined,placement:PreviewCharacterGeometry|undefined;
      if(sample!==undefined && actor.dataset.stageRest){
        try{const fixed=JSON.parse(actor.dataset.stageRest);if(![fixed.scale,fixed.rotation,fixed.anchorX,fixed.anchorY].every(Number.isFinite))return;
          // getBoundingClientRect supplies the animated translation; matrix columns retain the exact native rotation/scale.
          const angle=(Number.parseFloat(style.rotate) || 0)*Math.PI/180,values=style.scale.split(" ").map(Number.parseFloat),sx=Number.isFinite(values[0])?values[0]!:1,sy=Number.isFinite(values[1])?values[1]!:sx,c=Math.cos(angle),s=Math.sin(angle);
          const a=c*sx*artMatrix.a-s*sy*artMatrix.b,b=s*sx*artMatrix.a+c*sy*artMatrix.b,cc=c*sx*artMatrix.c-s*sy*artMatrix.d,d=s*sx*artMatrix.c+c*sy*artMatrix.d;
          const xx=(matrix.a*a+matrix.c*b)*artWidth/100*scale,xy=(matrix.b*a+matrix.d*b)*artWidth/100*scale,yx=(matrix.a*cc+matrix.c*d)*artHeight/100*scale,yy=(matrix.b*cc+matrix.d*d)*artHeight/100*scale,box=actor.getBoundingClientRect();
          pose={originX:box.left*scale-Math.min(0,xx*100,yx*100,(xx+yx)*100),originY:box.top*scale-Math.min(0,xy*100,yy*100,(xy+yy)*100),xx,xy,yx,yy};
          progress=Number.parseFloat(style.getPropertyValue("--story-react-edit-progress"));
          actorScale=fixed.scale;const r=fixed.rotation*Math.PI/180;artMatrix=new DOMMatrixReadOnly([Math.cos(r)*fixed.scale,Math.sin(r)*fixed.scale,-Math.sin(r)*fixed.scale,Math.cos(r)*fixed.scale,-fixed.anchorX*artWidth,-fixed.anchorY*artHeight]);
          placement={x:Number.parseFloat(actor.style.left),y:Number.parseFloat(actor.style.top),...fixed};
        }catch{setGeometry(null);return;}
      }
      const artX=x+ox+artMatrix.e-artMatrix.a*ox-artMatrix.c*oy,artY=y+oy+artMatrix.f-artMatrix.b*ox-artMatrix.d*oy;
      const next:CharacterStageGeometry={
        ...(pose?{pose,...(Number.isFinite(progress)?{progress:progress!}:{})}:{}),rest:{width:artWidth,height:artHeight,originX:ox/artWidth*100,originY:oy/artHeight*100,...(placement?{placement}:actor.style.left && actor.style.top && actor.style.transform.startsWith("translate(")?{placement:{x:Number.parseFloat(actor.style.left),y:Number.parseFloat(actor.style.top),scale:actorScale,rotation:Number(actor.style.transform.match(/rotate\(([-\d.]+)deg\)/u)?.[1] ?? 0),anchorX:-Number(actor.style.transform.match(/translate\(([-\d.]+)%/u)?.[1] ?? -50)/100,anchorY:-Number(actor.style.transform.match(/translate\([^)]+,\s*([-\d.]+)%/u)?.[1] ?? -100)/100}}:{})},
        path:{originX:(left+matrix.a*x+matrix.c*y)*scale,originY:(top+matrix.b*x+matrix.d*y)*scale,xx:matrix.a*scale,xy:matrix.b*scale,yx:matrix.c*scale,yy:matrix.d*scale,stageWidth:layer.clientWidth,stageHeight:layer.clientHeight,characterWidth:artWidth*actorScale,characterHeight:artHeight*actorScale},
        art:{originX:(left+matrix.a*artX+matrix.c*artY)*scale,originY:(top+matrix.b*artX+matrix.d*artY)*scale,xx:(matrix.a*artMatrix.a+matrix.c*artMatrix.b)*artWidth/100*scale,xy:(matrix.b*artMatrix.a+matrix.d*artMatrix.b)*artWidth/100*scale,yx:(matrix.a*artMatrix.c+matrix.c*artMatrix.d)*artHeight/100*scale,yy:(matrix.b*artMatrix.c+matrix.d*artMatrix.d)*artHeight/100*scale}
      };
      setGeometry(current=>JSON.stringify(current) === JSON.stringify(next)?current:next);watch(actor,world);
    };
    const schedule=()=>{if(!disposed && !scheduled)scheduled=requestAnimationFrame(measure);};
    // Keep each observer in the document whose layout it measures.
    const resize=typeof view.ResizeObserver === "undefined"?undefined:new view.ResizeObserver(schedule);
    const parentResize=typeof ResizeObserver === "undefined"?undefined:new ResizeObserver(schedule),mutation=new MutationObserver(schedule);
    mutation.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class","data-stage-slot"]});parentResize?.observe(parent);view.addEventListener("resize",schedule);view.addEventListener("world-character-sampled",schedule);view.addEventListener("transitionend",schedule,true);document.addEventListener("load",schedule,true);schedule();
    return()=>{disposed=true;cancelAnimationFrame(scheduled);resize?.disconnect();parentResize?.disconnect();mutation.disconnect();view.removeEventListener("resize",schedule);view.removeEventListener("world-character-sampled",schedule);view.removeEventListener("transitionend",schedule,true);document.removeEventListener("load",schedule,true);};
  },[frame,host,revision,scale,slot,sample]);
  return useMemo(()=>geometry && viewport?transformCharacterStageGeometry(geometry,viewport):geometry,[geometry,viewport?.zoom,viewport?.offsetX,viewport?.offsetY]);
}
