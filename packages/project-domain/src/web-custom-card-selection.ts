import {type CustomCardCanvas,type CustomCardCanvasPart} from './web-custom-card-canvas';
export interface CustomCardBounds {readonly x:number;readonly y:number;readonly width:number;readonly height:number;}
export const CUSTOM_CARD_ALIGNMENTS={left:'左对齐',centerX:'水平居中',right:'右对齐',top:'顶对齐',centerY:'垂直居中',bottom:'底对齐'} as const;
export type CustomCardAlignment=keyof typeof CUSTOM_CARD_ALIGNMENTS;
export type CustomCardAlignmentReference='selection'|'card'|'active';
function selection(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[]){if(parts.some(p=>!canvas.order.includes(p)))throw Error('选择了未知部件。');return canvas.order.filter(p=>parts.includes(p));}
const round=(n:number)=>Math.round(n*10)/10;
export function customCardSelectionBounds(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[]):CustomCardBounds|undefined {
 const boxes=selection(canvas,parts).map(p=>canvas.boxes[p]!);if(!boxes.length)return undefined;const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));return {x,y,width:Math.max(...boxes.map(b=>b.x+b.width))-x,height:Math.max(...boxes.map(b=>b.y+b.height))-y};
}
export function moveCustomCardSelection(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[],dx:number,dy:number):CustomCardCanvas {
 if(![dx,dy].every(Number.isFinite))throw Error('移动量需要有效数值。');const ids=selection(canvas,parts),bounds=customCardSelectionBounds(canvas,ids);if(!bounds)return canvas;
 const x=round(Math.max(-bounds.x,Math.min(100-bounds.x-bounds.width,dx))),y=round(Math.max(-bounds.y,Math.min(100-bounds.y-bounds.height,dy)));return {...canvas,boxes:{...canvas.boxes,...Object.fromEntries(ids.map(p=>[p,{...canvas.boxes[p]!,x:round(canvas.boxes[p]!.x+x),y:round(canvas.boxes[p]!.y+y)}]))}};
}
export function resizeCustomCardSelection(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[],width:number,height:number):CustomCardCanvas {
 if(![width,height].every(Number.isFinite))throw Error('尺寸需要有效数值。');const ids=selection(canvas,parts),bounds=customCardSelectionBounds(canvas,ids);if(!bounds)return canvas;
 const minX=Math.max(...ids.map(p=>4/canvas.boxes[p]!.width)),minY=Math.max(...ids.map(p=>4/canvas.boxes[p]!.height)),sx=Math.max(bounds.width*minX,Math.min(100-bounds.x,width))/bounds.width,sy=Math.max(bounds.height*minY,Math.min(100-bounds.y,height))/bounds.height;
 return {...canvas,boxes:{...canvas.boxes,...Object.fromEntries(ids.map(p=>{const b=canvas.boxes[p]!,x=round(bounds.x+(b.x-bounds.x)*sx),y=round(bounds.y+(b.y-bounds.y)*sy);return [p,{...b,x,y,width:Math.min(round(b.width*sx),round(100-x)),height:Math.min(round(b.height*sy),round(100-y))}];}))}};
}
export function alignCustomCardSelection(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[],alignment:CustomCardAlignment,reference:CustomCardAlignmentReference='selection',active:CustomCardCanvasPart=parts[0]!):CustomCardCanvas {
 const ids=selection(canvas,parts),bounds=reference==='card'?{x:0,y:0,width:100,height:100}:reference==='active'?canvas.boxes[active]!:customCardSelectionBounds(canvas,ids);if(!bounds||!ids.length)return canvas;
 if(!Object.hasOwn(CUSTOM_CARD_ALIGNMENTS,alignment))throw Error('对齐方式无效。');
 return {...canvas,boxes:{...canvas.boxes,...Object.fromEntries(ids.map(p=>{const b=canvas.boxes[p]!,x=alignment==='left'?bounds.x:alignment==='centerX'?bounds.x+(bounds.width-b.width)/2:alignment==='right'?bounds.x+bounds.width-b.width:b.x,y=alignment==='top'?bounds.y:alignment==='centerY'?bounds.y+(bounds.height-b.height)/2:alignment==='bottom'?bounds.y+bounds.height-b.height:b.y;return [p,{...b,x:round(Math.max(0,Math.min(100-b.width,x))),y:round(Math.max(0,Math.min(100-b.height,y)))}];}))}};
}
export function distributeCustomCardSelection(canvas:CustomCardCanvas,parts:readonly CustomCardCanvasPart[],axis:'x'|'y'):CustomCardCanvas {
 const ids=selection(canvas,parts).sort((a,b)=>canvas.boxes[a]![axis]-canvas.boxes[b]![axis]);if(ids.length<3)throw Error('至少选择三个部件才能等间距排列。');const bounds=customCardSelectionBounds(canvas,ids)!,size=axis==='x'?'width':'height',gap=(bounds[size]-ids.reduce((n,p)=>n+canvas.boxes[p]![size],0))/(ids.length-1);if(gap<-.001)throw Error('选中部件的尺寸之和超过可用范围，请先缩小部件或拉开首尾。');
 let at=bounds[axis];const boxes={...canvas.boxes};for(const p of ids){boxes[p]={...boxes[p]!,[axis]:round(at)};at+=boxes[p]![size]+gap;}return {...canvas,boxes};
}
