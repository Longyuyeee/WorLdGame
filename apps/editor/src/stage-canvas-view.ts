export interface StageCanvasView {readonly zoom:number;readonly centerX:number;readonly centerY:number}
export interface StageCanvasTransform {readonly zoom:number;readonly offsetX:number;readonly offsetY:number}
export const FIT_STAGE_CANVAS:StageCanvasView={zoom:1,centerX:.5,centerY:.5};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const rounded=(v:number)=>Number(v.toFixed(6));
export function stageCanvasTransform(view:StageCanvasView,width:number,height:number,content={width,height}):StageCanvasTransform {
  return {zoom:view.zoom,offsetX:width/2-content.width*view.centerX*view.zoom,offsetY:height/2-content.height*view.centerY*view.zoom};
}
export function zoomStageCanvas(view:StageCanvasView,zoom:number,width:number,height:number,at={x:width/2,y:height/2},content={width,height}):StageCanvasView {
  if(![zoom,width,height,content.width,content.height,at.x,at.y].every(Number.isFinite) || Math.min(width,height,content.width,content.height)<=0)return view;
  const next=rounded(clamp(zoom,.5,8));
  return {zoom:next,centerX:rounded(clamp(view.centerX+(at.x-width/2)/content.width*(1/view.zoom-1/next),0,1)),centerY:rounded(clamp(view.centerY+(at.y-height/2)/content.height*(1/view.zoom-1/next),0,1))};
}
export function panStageCanvas(view:StageCanvasView,dx:number,dy:number,width:number,height:number):StageCanvasView {
  if(width<=0 || height<=0)return view;
  return {...view,centerX:rounded(clamp(view.centerX-dx/(width*view.zoom),0,1)),centerY:rounded(clamp(view.centerY-dy/(height*view.zoom),0,1))};
}
export function focusStageCanvas(view:StageCanvasView,point:{x:number;y:number},width:number,height:number,content={width,height}):StageCanvasView {
  return panStageCanvas(view,width/2-point.x,height/2-point.y,content.width,content.height);
}
