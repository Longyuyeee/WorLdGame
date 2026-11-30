import type {StageParticleBurst} from '@world-studio/story-core';
import {burstLayoutItems,type BurstLayoutOrigin} from './particle-burst-layout';
import type {ParticleBurstStageBase} from './particle-burst-stage';
export interface BurstSelectionMatrix {a:number;b:number;c:number;d:number;e:number;f:number}
export type BurstSelectionOperation='replace'|'add'|'toggle'|'subtract';
export interface BurstSelectionOptions {operation:BurstSelectionOperation;rule:'touch'|'inside';includeDisabled:boolean}
export const DEFAULT_BURST_SELECTION:BurstSelectionOptions={operation:'replace',rule:'touch',includeDisabled:true};
export interface BurstSelectionShape {stage:number;points:BurstLayoutOrigin[];center:BurstLayoutOrigin;enabled:boolean}
export const selectionPoint=(m:BurstSelectionMatrix,x:number,y:number)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f});
export const selectionRect=(a:BurstLayoutOrigin,b:BurstLayoutOrigin)=>({left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)});
type Rect=ReturnType<typeof selectionRect>;
const cross=(a:BurstLayoutOrigin,b:BurstLayoutOrigin,p:BurstLayoutOrigin)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const inRect=(p:BurstLayoutOrigin,r:Rect)=>p.x>=r.left-1e-7&&p.x<=r.right+1e-7&&p.y>=r.top-1e-7&&p.y<=r.bottom+1e-7;
function inPolygon(p:BurstLayoutOrigin,polygon:readonly BurstLayoutOrigin[]){const signs=polygon.map((a,i)=>cross(a,polygon[(i+1)%polygon.length]!,p));return signs.every(n=>n>=-1e-7)||signs.every(n=>n<=1e-7);}
function segmentsMeet(a:BurstLayoutOrigin,b:BurstLayoutOrigin,c:BurstLayoutOrigin,d:BurstLayoutOrigin){
 if(Math.max(a.x,b.x)<Math.min(c.x,d.x)-1e-7||Math.max(c.x,d.x)<Math.min(a.x,b.x)-1e-7||Math.max(a.y,b.y)<Math.min(c.y,d.y)-1e-7||Math.max(c.y,d.y)<Math.min(a.y,b.y)-1e-7)return false;
 return cross(a,b,c)*cross(a,b,d)<=1e-7&&cross(c,d,a)*cross(c,d,b)<=1e-7;
}
export function burstSelectionShapes(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,matrix:BurstSelectionMatrix,includeDisabled=true):BurstSelectionShape[]{
 if(!Object.values(matrix).every(Number.isFinite)||Math.abs(matrix.a*matrix.d-matrix.b*matrix.c)<1e-8)return [];
 return burstLayoutItems(rows,base,rows.map((_,i)=>i)).filter(i=>includeDisabled||i.row.enabled).map(i=>({stage:i.stage,enabled:i.row.enabled,center:selectionPoint(matrix,i.x*10,i.y*5.625),points:[[i.left,i.top],[i.right,i.top],[i.right,i.bottom],[i.left,i.bottom]].map(([x,y])=>selectionPoint(matrix,x!*10,y!*5.625))}));
}
/** Hit the actual transformed rectangle, not its screen bounding box. Last timeline row is painted last. */
export function burstSelectionHits(shapes:readonly BurstSelectionShape[],at:BurstLayoutOrigin){return shapes.filter(s=>inPolygon(at,s.points)).map(s=>s.stage).reverse();}
export function burstMarqueeHits(shapes:readonly BurstSelectionShape[],from:BurstLayoutOrigin,to:BurstLayoutOrigin,rule:BurstSelectionOptions['rule']){
 const rect=selectionRect(from,to),corners=[{x:rect.left,y:rect.top},{x:rect.right,y:rect.top},{x:rect.right,y:rect.bottom},{x:rect.left,y:rect.bottom}];
 return shapes.filter(s=>rule==='inside'?s.points.every(p=>inRect(p,rect)):s.points.some(p=>inRect(p,rect))||corners.some(p=>inPolygon(p,s.points))||s.points.some((a,i)=>corners.some((c,j)=>segmentsMeet(a,s.points[(i+1)%4]!,c,corners[(j+1)%4]!)))).map(s=>s.stage);
}
export function burstSelectionOperation(options:BurstSelectionOptions,modifiers:{shiftKey?:boolean;ctrlKey?:boolean;metaKey?:boolean;altKey?:boolean}):BurstSelectionOperation{return modifiers.altKey?'subtract':modifiers.ctrlKey||modifiers.metaKey?'toggle':modifiers.shiftKey?'add':options.operation;}
export function combineBurstSelection(current:readonly number[],hits:readonly number[],operation:BurstSelectionOperation){const before=new Set(current),found=new Set(hits);return [...(operation==='replace'?found:operation==='add'?new Set([...before,...found]):operation==='subtract'?new Set([...before].filter(i=>!found.has(i))):new Set([...before].filter(i=>!found.has(i)).concat([...found].filter(i=>!before.has(i)))))].sort((a,b)=>a-b);}
