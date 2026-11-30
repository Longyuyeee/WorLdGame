import type {CharacterStageGeometry} from './use-character-stage-geometry';
import {characterPosePivot} from './character-pose-editing';
import {placementStageDelta} from './character-placement';
import type {CharacterPhasePointBinding} from './motion-editing-view';
type Point={x:number;y:number};
export function phasePointStagePivot(g:CharacterStageGeometry,b:CharacterPhasePointBinding){return characterPosePivot(g,{x:0,y:0,rotation:0,scale:1,...(b.pivotX===undefined?{}:{pivotX:b.pivotX,pivotY:b.pivotY!})});}
export function editPhasePointOnStage(g:CharacterStageGeometry,b:CharacterPhasePointBinding,start:Point,to:Point,snap:boolean){
 let value=b.value;if(b.axis==='opacity')value+=(start.y-to.y)/1.2;else{const center=phasePointStagePivot(g,b),a=placementStageDelta(g,{x:start.x-center.x,y:start.y-center.y}),c=placementStageDelta(g,{x:to.x-center.x,y:to.y-center.y});if(!a||!c||Math.hypot(a.x,a.y)<1e-6)return b.value;if(b.axis==='scale')value*=Math.hypot(c.x,c.y)/Math.hypot(a.x,a.y);else value+=((Math.atan2(c.y,c.x)-Math.atan2(a.y,a.x))*180/Math.PI+540)%360-180;}
 if(snap)value=Math.round(value/b.step)*b.step;return Number(Math.max(b.min,Math.min(b.max,value)).toFixed(6));
}
export function phasePointStageArt(g:CharacterStageGeometry,b:CharacterPhasePointBinding,value:number){
 if(!g.pose||b.axis==='opacity')return g.pose;const center=phasePointStagePivot(g,b),angle=(b.axis==='rotation'?value-b.value:0)*Math.PI/180,ratio=b.axis==='scale'?value/b.value:1,c=Math.cos(angle)*ratio,s=Math.sin(angle)*ratio;
 const vector=(p:Point)=>{const d=placementStageDelta(g,p);return d?{x:g.path.xx*(d.x*c-d.y*s)+g.path.yx*(d.x*s+d.y*c),y:g.path.xy*(d.x*c-d.y*s)+g.path.yy*(d.x*s+d.y*c)}:p;},origin=vector({x:g.pose.originX-center.x,y:g.pose.originY-center.y}),x=vector({x:g.pose.xx,y:g.pose.xy}),y=vector({x:g.pose.yx,y:g.pose.yy});return {originX:center.x+origin.x,originY:center.y+origin.y,xx:x.x,xy:x.y,yx:y.x,yy:y.y};
}
