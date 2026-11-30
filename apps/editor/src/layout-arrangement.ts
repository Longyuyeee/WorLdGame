import {webLayoutContainerOwner,webLayoutSizingRules,webLayoutWidthMode} from '@world-studio/project-domain';
import {isWebLayoutComponent,type WebLayoutBox,type WebLayoutComponent,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import {layoutBoxFromRect,layoutBoxRect,layoutMinimum,resolvePlayerLayout,type LayoutRect} from '@world-studio/player-shell/layout';
import {layoutSelectionBounds} from './layout-multi-edit';
import {sameLayoutLibraryValue} from './layout-group-editing';

export {WEB_LAYOUT_ARRANGEMENT_KINDS as ARRANGEMENT_KINDS} from '@world-studio/project-domain';
import {WEB_LAYOUT_ARRANGEMENT_KINDS as ARRANGEMENT_KINDS,type WebLayoutArrangementStep as ArrangementStep,type WebLayoutArrangementKind as ArrangementKind,type WebLayoutArrangementDevice as ArrangementDevice} from '@world-studio/project-domain';
export type {WebLayoutArrangementStep as ArrangementStep,WebLayoutArrangementKind as ArrangementKind,WebLayoutArrangementDevice as ArrangementDevice} from '@world-studio/project-domain';
export type ArrangementAreas=Partial<Record<ArrangementDevice,LayoutRect>>;
export function newArrangementStep(kind:ArrangementKind,id:string,ids:readonly string[],device:ArrangementDevice):ArrangementStep{return {id,name:ARRANGEMENT_KINDS[kind],enabled:true,ids:[...new Set(ids)],device,kind,reference:'selection',keyId:'',align:'left',axis:'vertical',order:'visual',unit:'percent',gap:3,rowGap:3,columns:2,cross:kind==='grid'?'start':'keep',dx:0,dy:0,scale:100,size:true,pivot:'middle-center',width:null,height:null,boundary:'stop'};}
type Geometry={row:WebLayoutComponent;box:WebLayoutBox;rect:LayoutRect};
const deviceLabel=(device:ArrangementDevice)=>device==='desktop'?'桌面':'手机';
const boxFor=(row:WebLayoutComponent,device:ArrangementDevice)=>device==='mobile'?row.mobile??row.desktop:row.desktop;
function integer(value:number,min:number,max:number,label:string){if(!Number.isFinite(value)||!Number.isInteger(value)||value<min||value>max)throw Error(`${label}需要填写${min}—${max}的整数。`);return value;}
function bounds(rows:readonly Geometry[]){const value=layoutSelectionBounds(rows.map(row=>row.rect));if(!value)throw Error('本步没有可移动对象，请检查选区和位置锁定。');return value;}
function ordered(rows:readonly Geometry[],step:ArrangementStep,page:WebPageLayout){const list=[...rows];if(step.order==='selection')return list.sort((a,b)=>step.ids.indexOf(a.row.id)-step.ids.indexOf(b.row.id));if(step.order==='layers')return list.sort((a,b)=>page.components.indexOf(a.row)-page.components.indexOf(b.row));const axis=step.axis==='horizontal'?'left':'top';return list.sort((a,b)=>a.rect[axis]-b.rect[axis]||a.rect[axis==='left'?'top':'left']-b.rect[axis==='left'?'top':'left']||step.ids.indexOf(a.row.id)-step.ids.indexOf(b.row.id));}
function distances(step:ArrangementStep,area:LayoutRect){integer(step.gap,0,step.unit==='percent'?50:2000,'对象间距');integer(step.rowGap,0,step.unit==='percent'?50:2000,'行间距');return {x:step.unit==='percent'?area.width*step.gap/100:step.gap,y:step.unit==='percent'?area.height*step.gap/100:step.gap,row:step.unit==='percent'?area.height*step.rowGap/100:step.rowGap};}
function placeRects(rows:readonly Geometry[],step:ArrangementStep,page:WebPageLayout,area:LayoutRect):{rows:Geometry[];rects:LayoutRect[];resize:boolean}{
 const all=[...rows],selection=bounds(rows),target=step.reference==='stage'?area:step.reference==='key'?(()=>{const row=page.components.find(row=>row.id===step.keyId);if(!row)throw Error('请选择有效的基准对象。');return layoutBoxRect(boxFor(row,step.device),area,...layoutMinimum('menu',row.id,row.kind));})():selection;
 if(step.kind==='align'){
  if(step.reference==='selection'&&rows.length<2)throw Error('按选区对齐至少需要2个未锁定对象。');
  return {rows:all,resize:false,rects:all.map(({rect})=>({...rect,left:step.align==='left'?target.left:step.align==='center'?target.left+(target.width-rect.width)/2:step.align==='right'?target.left+target.width-rect.width:rect.left,top:step.align==='top'?target.top:step.align==='middle'?target.top+(target.height-rect.height)/2:step.align==='bottom'?target.top+target.height-rect.height:rect.top}))};
 }
 if(step.kind==='move'){
  integer(step.dx,-10000,10000,'横向移动');integer(step.dy,-10000,10000,'纵向移动');const x=step.unit==='percent'?area.width*step.dx/100:step.dx,y=step.unit==='percent'?area.height*step.dy/100:step.dy;return {rows:all,resize:false,rects:all.map(({rect})=>({...rect,left:rect.left+x,top:rect.top+y}))};
 }
 if(step.kind==='size'){
  if(step.width===null&&step.height===null)throw Error('请至少设置统一宽度或高度。');if(step.width!==null)integer(step.width,12,100,'统一宽度');if(step.height!==null)integer(step.height,8,90,'统一高度');
  return {rows:all,resize:true,rects:all.map(({row,box,rect})=>{const sized=layoutBoxRect({...box,...(step.width!==null?{width:step.width}:{}),...(step.height!==null?{height:step.height}:{})},area,...layoutMinimum('menu',row.id,row.kind)),[vertical,horizontal]=box.anchor.split('-'),x=horizontal==='left'?0:horizontal==='right'?1:.5,y=vertical==='top'?0:vertical==='bottom'?1:.5;return {...sized,left:rect.left+(rect.width-sized.width)*x,top:rect.top+(rect.height-sized.height)*y};})};
 }
 if(step.kind==='scale'){
  const ratio=integer(step.scale,10,300,'整体缩放')/100,[vertical,horizontal]=step.pivot.split('-'),pivot={x:target.left+target.width*(horizontal==='left'?0:horizontal==='right'?1:.5),y:target.top+target.height*(vertical==='top'?0:vertical==='bottom'?1:.5)};
  return {rows:all,resize:step.size,rects:all.map(({rect})=>{const width=step.size?rect.width*ratio:rect.width,height=step.size?rect.height*ratio:rect.height;return {...rect,width,height,left:pivot.x+(rect.left+rect.width/2-pivot.x)*ratio-width/2,top:pivot.y+(rect.top+rect.height/2-pivot.y)*ratio-height/2};})};
 }
 const list=ordered(rows,step,page),horizontal=step.axis==='horizontal',start=horizontal?'left':'top',size=horizontal?'width':'height',cross=horizontal?'top':'left',crossSize=horizontal?'height':'width';
 if(step.kind==='distribute'){
  if(list.length<3)throw Error('等距分布至少需要3个未锁定对象。');const first=list[0]!.rect[start],last=list.at(-1)!.rect,extent=last[start]+last[size]-first,gap=(extent-list.reduce((sum,row)=>sum+row.rect[size],0))/(list.length-1);if(gap<-.01)throw Error('首尾之间空间不足，请先调整尺寸、拉开首尾或改用固定间距排列。');let cursor=first;
  return {rows:list,resize:false,rects:list.map(({rect})=>{const next={...rect,[start]:cursor};cursor+=rect[size]+Math.max(0,gap);return next;})};
 }
 const gap=distances(step,area),origin=step.reference==='stage'?area:selection;
 if(step.kind==='stack'){
  let cursor=origin[start];return {rows:list,resize:false,rects:list.map(({rect})=>{const offset=step.cross==='keep'?rect[cross]:step.cross==='start'?origin[cross]:step.cross==='center'?origin[cross]+(origin[crossSize]-rect[crossSize])/2:origin[cross]+origin[crossSize]-rect[crossSize],next={...rect,[start]:cursor,[cross]:offset};cursor+=rect[size]+(horizontal?gap.x:gap.y);return next;})};
 }
 if(step.kind!=='grid')throw Error('请选择有效排版操作。');const columns=integer(step.columns,1,6,'网格列数'),cellWidth=Math.max(...list.map(row=>row.rect.width)),cellHeight=Math.max(...list.map(row=>row.rect.height));
 return {rows:list,resize:false,rects:list.map(({rect},index)=>{const column=index%columns,row=Math.floor(index/columns),offset=step.cross==='center'?.5:step.cross==='end'?1:0;return {...rect,left:origin.left+column*(cellWidth+gap.x)+(cellWidth-rect.width)*offset,top:origin.top+row*(cellHeight+gap.row)+(cellHeight-rect.height)*offset};})};
}
export interface ArrangementStepReport {id:string;name:string;device:ArrangementDevice;changed:number;notes:readonly string[];}
export interface ArrangementResult {page:WebPageLayout;steps:readonly ArrangementStepReport[];changes:readonly {id:string;label:string;device:ArrangementDevice;before:WebLayoutBox|null;after:WebLayoutBox|null}[];}
export function applyLayoutArrangement(base:WebPageLayout,surface:WebLayoutSurface,steps:readonly ArrangementStep[],areas:ArrangementAreas,customPage=false):ArrangementResult{
 if(steps.length>24||new Set(steps.map(step=>step.id)).size!==steps.length)throw Error('本次最多24个步骤，步骤身份不能重复。');let page=base;const reports:ArrangementStepReport[]=[];
 for(const step of steps){
  const prefix=`“${step.name||ARRANGEMENT_KINDS[step.kind]}” · ${deviceLabel(step.device)}`;try{
   if(!['desktop','mobile'].includes(step.device)||!Object.hasOwn(ARRANGEMENT_KINDS,step.kind))throw Error('步骤类型或设备无效。');if(!step.name.trim()||step.name.length>60)throw Error('步骤名称需要1—60个字。');
   if(!step.enabled){reports.push({id:step.id,name:step.name,device:step.device,changed:0,notes:['本步已停用']});continue;}
   if(!step.ids.length||new Set(step.ids).size!==step.ids.length||step.ids.some(id=>!page.components.some(row=>row.id===id)))throw Error('请选择本步有效且不重复的组件。');
   const owned=step.ids.map(id=>webLayoutContainerOwner(page,id,true,step.device)).find(Boolean);if(owned)throw Error('对象属于容器“'+owned.name+'”，请在容器工作台调整自动排列，或先移出容器。');
   const area=areas[step.device];if(!area||![area.left,area.top,area.width,area.height].every(Number.isFinite)||area.width<=0||area.height<=0)throw Error(`请切换到${deviceLabel(step.device)}试看，读取真实页面尺寸。`);
   const notes:string[]=[],rows=step.ids.flatMap(id=>{const row=page.components.find(row=>row.id===id)!;if(webLayoutWidthMode(webLayoutSizingRules(row,step.device==='mobile'))!=='box'){notes.push(`${row.name??row.text}：自动宽度，保留规则，请使用容器排列`);return [];}if(row.locked){notes.push(`${row.name??row.text}：位置锁定，已跳过`);return [];}const box=boxFor(row,step.device);return [{row,box,rect:layoutBoxRect(box,area,...layoutMinimum(surface,row.id,row.kind))}];});
   if(!rows.length){reports.push({id:step.id,name:step.name,device:step.device,changed:0,notes});continue;}
   const transformed=placeRects(rows,step,page,area),rects=transformed.rects.map(rect=>({...rect})),total=layoutSelectionBounds(rects)!;
   if(total.width>area.width+.01||total.height>area.height+.01)throw Error('整组尺寸超过画面，请减小尺寸、缩放比例、列数或间距。');
   const dx=Math.max(area.left-total.left,Math.min(0,area.left+area.width-total.left-total.width)),dy=Math.max(area.top-total.top,Math.min(0,area.top+area.height-total.top-total.height));
   if(Math.abs(dx)>.01||Math.abs(dy)>.01){if(step.boundary!=='shift')throw Error('本步会超出画面，请调整参数或选择整组移回画面。');for(const rect of rects){rect.left+=dx;rect.top+=dy;}notes.push('已将整组一起移回画面，成员相对位置保留');}
   const mapped=new Map<string,WebLayoutComponent>();
   transformed.rows.forEach(({row,box},index)=>{const rect=rects[index]!,minimum=layoutMinimum(surface,row.id,row.kind);if(transformed.resize&&(rect.width<Math.min(minimum[0],area.width)-.01||rect.height<Math.min(minimum[1],area.height)-.01))throw Error(`${row.name??row.text}不能小于实际最小尺寸，请增大比例或只缩放间距。`);
    if(transformed.resize&&(rect.width/area.width*100<11.5||rect.width/area.width*100>100.01||rect.height/area.height*100<7.5||rect.height/area.height*100>90.5))throw Error(`${row.name??row.text}超出可保存的组件尺寸范围。`);
    const inverse=layoutBoxFromRect(box,rect,area),nextBox={...inverse,...(!transformed.resize?{width:box.width,height:box.height}:{})},actual=layoutBoxRect(nextBox,area,...minimum);
    if(Math.abs(actual.left-rect.left)>area.width*.005+.05||Math.abs(actual.top-rect.top)>area.height*.005+.05||transformed.resize&&(Math.abs(actual.width-rect.width)>area.width*.005+.05||Math.abs(actual.height-rect.height)>area.height*.005+.05))throw Error(`${row.name??row.text}无法保持本次排版关系，请增大尺寸或调整参数。`);
    if(inverse.anchor!==box.anchor)notes.push(`${row.name??row.text}：调整锚点以表示新位置`);if(!sameLayoutLibraryValue(nextBox,box))mapped.set(row.id,{...row,[step.device]:nextBox});
   });
   const next={...page,components:page.components.map(row=>mapped.get(row.id)??row)};if(!next.components.every(row=>isWebLayoutComponent(row,surface)))throw Error('候选布局参数无效。');
   if(!customPage){const resolved=resolvePlayerLayout(next,surface,area,step.device==='mobile');if(resolved?.components.some(row=>mapped.has(row.component.id)&&row.component.kind==='button'&&row.inline))throw Error('按钮与原生内容区域或其他按钮重叠，请调整位置；自定义页可自由安排完整画面。');}
   if(step.device==='desktop'&&[...mapped.keys()].some(id=>page.components.find(row=>row.id===id)!.mobile===null))notes.push('仍跟随桌面的手机组件会随本步变化；可另加手机步骤建立独立布局');
   reports.push({id:step.id,name:step.name,device:step.device,changed:mapped.size,notes});page=mapped.size?next:page;
  }catch(error){throw Error(prefix+'：'+(error as Error).message);}
 }
 const changes:ArrangementResult['changes'][number][]=[];for(const row of page.components){const before=base.components.find(item=>item.id===row.id)!;for(const device of ['desktop','mobile'] as const)if(!sameLayoutLibraryValue(before[device],row[device]))changes.push({id:row.id,label:row.name??row.text,device,before:before[device],after:row[device]});}
 return {page:changes.length?page:base,steps:reports,changes};
}
