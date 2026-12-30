import {useCallback, useLayoutEffect, useRef, type RefObject} from "react";

type Art=HTMLCanvasElement | HTMLImageElement;
// A full-screen board uses a centered cover image with a bottom-aligned cast.
// Keep just the artwork during a cut, never a second copy of the controls.
function drawScenery(ctx:CanvasRenderingContext2D, field:HTMLElement, background:Art){
  const {width,height}=ctx.canvas;
  function draw(art:Art,x:number,boxHeight:number,mirror:boolean,fit:"contain"|"cover"){
    const w=art instanceof HTMLImageElement ? art.naturalWidth : art.width;
    const h=art instanceof HTMLImageElement ? art.naturalHeight : art.height;
    if(!w || !h)return;
    const scale=(fit==="cover" ? Math.max : Math.min)(width/w,boxHeight/h);
    ctx.save();
    ctx.translate(x,fit==="cover" ? (height-h*scale)/2 : height-h*scale);
    if(mirror)ctx.scale(-1,1);
    ctx.drawImage(art,-w*scale/2,0,w*scale,h*scale);
    ctx.restore();
  }
  draw(background,width/2,height,false,"cover");
  const actor=field.querySelector<HTMLElement>(".activity-shift-actor");
  const portrait=actor?.querySelector<Art>("img,canvas");
  if(actor && portrait)draw(portrait,width*parseFloat(actor.style.left)/100,
    height*parseFloat(actor.style.height)/100,actor.style.transform.includes("scaleX(-1)"),"contain");
}

// A background left underneath a map or full-screen receipt can belong to a
// completely different scene. Hold the outgoing art until the stage is ready.
export function useMapDeparture(cover:RefObject<HTMLCanvasElement|null>, boardKey:string|undefined, question?:string) {
  // Capture in the board ref cleanup. Its child atlases release and zero their
  // canvases during unmount, before the parent's next layout effect runs.
  const captureId=useRef(0);
  const capture=useCallback((board:HTMLElement|null)=>{
    if(!board)return;
    return ()=>{
      const canvas=cover.current;
      const stage=canvas?.parentElement;
      const field=board.querySelector<HTMLElement>(".activity-map-field, :scope > .activity-picture");
      const art=field?.querySelector<Art>(":scope > :is(img,canvas)");
      if(!canvas || !stage?.clientHeight || !field || !art || !art.width || !art.height)return;
      const ctx=canvas.getContext("2d");
      if(!ctx)return;
      captureId.current++;
      canvas.width=stage.clientWidth;
      canvas.height=stage.clientHeight;
      ctx.fillStyle=getComputedStyle(board).backgroundColor;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      try {
        if(field.classList.contains("activity-picture"))drawScenery(ctx,field,art);
        else ctx.drawImage(art,0,field.offsetTop,canvas.width,field.offsetHeight);
      } catch {
        canvas.width=canvas.height=0;
      }
    };
  },[cover]);

  useLayoutEffect(()=>{
    const canvas=cover.current, stage=canvas?.parentElement;
    if(!canvas?.width || !stage)return;
    // The departing ref can already have painted the next cover by the time
    // React disposes this effect. Only release the capture owned by this cut.
    const id=captureId.current;
    const clear=()=>{
      if(captureId.current!==id)return;
      canvas.hidden=true;
      canvas.width=canvas.height=0;
    };
    // A destination board can override the script background. Do not reveal its
    // controls on top of the old stage while that separate image is decoding.
    const pending=()=>{
      if(boardKey){
        const field=stage.querySelector(".player-activity-board[data-scene-panel] > .activity-picture");
        if(!field)return false;
        return field.hasAttribute("data-await-scenery") || !!field.querySelector('[aria-busy="true"]') ||
          Array.from(field.querySelectorAll("img")).some(image=>!image.complete);
      }
      return !!question && (!!stage.querySelector(".player-background-stack[data-background-switch], .player-stage-world [data-native-atlas=loading]") ||
        Array.from(stage.querySelectorAll<HTMLImageElement>(".player-character-portrait-layer img,.player-background-layer[data-background-role=current] img")).some(img=>!img.complete));
    };
    if(!pending())return clear();
    canvas.hidden=false;
    const deadline=performance.now()+1200;
    let frame=requestAnimationFrame(check);
    function check(){
      if(!pending() || performance.now()>=deadline)clear();
      else frame=requestAnimationFrame(check);
    }
    return ()=>{cancelAnimationFrame(frame);clear();};
  },[cover,boardKey,question]);
  return capture;
}
