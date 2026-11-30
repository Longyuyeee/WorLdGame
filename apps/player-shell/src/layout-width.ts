import {webLayoutConstrainSize,webLayoutSizingRules,webLayoutWidthMode,type WebLayoutComponent,type WebLayoutContainer,type WebLayoutSurface} from '@world-studio/project-domain';
import {layoutBoxRect,layoutComponentVisible,layoutMinimum,type LayoutRect} from './player-layout';
import type {LayoutContentMeasure} from './layout-containers';

export interface FillWidthItem {readonly width:number;readonly fill:boolean;readonly grow:number;readonly min:number;readonly max:number|null;}
/** Weighted remaining-space allocation with both lower and upper bounds. */
export function distributeFillWidths(items:readonly FillWidthItem[],available:number):readonly number[]{
 const widths=items.map(item=>item.width),indices=items.flatMap((item,index)=>item.fill?[index]:[]);if(!indices.length)return widths;
 const remaining=available-items.reduce((sum,item)=>sum+(item.fill?0:item.width),0),minimum=indices.reduce((sum,index)=>sum+items[index]!.min,0),maximum=indices.reduce((sum,index)=>sum+(items[index]!.max??Infinity),0);
 const at=(index:number,factor:number)=>Math.max(items[index]!.min,Math.min(items[index]!.max??Infinity,factor*items[index]!.grow));
 if(remaining<=minimum){for(const index of indices)widths[index]=items[index]!.min;return widths;}if(remaining>=maximum){for(const index of indices)widths[index]=items[index]!.max!;return widths;}
 let low=0,high=remaining/Math.min(...indices.map(index=>items[index]!.grow));
 for(let pass=0;pass<60;pass++){const factor=(low+high)/2,sum=indices.reduce((total,index)=>total+at(index,factor),0);if(sum<remaining)low=factor;else high=factor;}
 for(const index of indices)widths[index]=Math.round(at(index,high)*1e6)/1e6;return widths;
}

/** A content-sized parent's fill descendants use their saved box/slot widths as a finite sizing basis. */
export function preferredContainerWidth(container:WebLayoutContainer,source:readonly WebLayoutComponent[],surface:WebLayoutSurface,area:LayoutRect,compact:boolean,visible:(component:WebLayoutComponent)=>boolean,definitions:readonly WebLayoutContainer[],measure:LayoutContentMeasure|undefined,path:readonly string[]=[]):number {
 if(path.includes(container.id)||path.length>=6)throw Error('容器层级不能循环，且最多6层。');
 const settings=compact?container.mobile??container.desktop:container.desktop,inner=Math.max(24,area.width-settings.paddingLeft-settings.paddingRight),childArea={left:0,top:0,width:inner,height:area.height},widths:number[]=[];
 for(const authored of container.members){const member=compact&&authored.mobile?{...authored,...authored.mobile}:authored,component=source.find(c=>c.id===member.id),child=definitions.find(c=>c.id===member.id);
  if(child){const rules=compact?child.mobile??child.desktop:child.desktop;if(!child.enabled||!rules.active)continue;const width=webLayoutWidthMode(rules)==='content'?preferredContainerWidth(child,source,surface,childArea,compact,visible,definitions,measure,[...path,container.id]):member.width??layoutBoxRect(rules.box,childArea,24,24).width;widths.push(webLayoutConstrainSize(Math.min(inner,width),rules.limits?.minWidth,rules.limits?.maxWidth));}
  else if(component&&layoutComponentVisible(component,compact)&&visible(component)){const rules=webLayoutSizingRules(component,compact),min=layoutMinimum(surface,component.id,component.kind)[0],box=compact?component.mobile??component.desktop:component.desktop,natural=layoutBoxRect(box,area,min,24).width,width=webLayoutWidthMode(rules)==='content'?measure?.width?.(component)??natural:member.width??natural;widths.push(webLayoutConstrainSize(Math.min(inner,width),rules.minWidth,rules.maxWidth,min));}
 }
 let content=0;
 if(settings.direction==='row')content=widths.reduce((sum,width)=>sum+width,0)+Math.max(0,widths.length-1)*settings.gap;
 else if(settings.direction==='column')content=Math.max(0,...widths);
 else {const columns=Math.max(1,Math.min(settings.columns,widths.length));content=Array.from({length:columns},(_,column)=>Math.max(0,...widths.filter((_,index)=>index%columns===column))).reduce((sum,width)=>sum+width,0)+(columns-1)*settings.gap;}
 return Math.max(24,content+settings.paddingLeft+settings.paddingRight);
}
