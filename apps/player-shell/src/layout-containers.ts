import {distributeFillWidths,preferredContainerWidth} from './layout-width';
import {webLayoutConstrainSize,webLayoutSizingRules,webLayoutWidthMode,type WebLayoutContainer,type WebLayoutContainerSettings,type WebLayoutContainerMember,type WebLayoutComponent,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import {layoutBoxRect,layoutMinimum,layoutComponentVisible,type LayoutRect} from './player-layout';
export type LayoutContentMeasure=((component:WebLayoutComponent,width:number)=>number|undefined)&{width?:(component:WebLayoutComponent)=>number|undefined;gutter?:(id:string)=>{width:number;height:number}|undefined};
export interface ResolvedLayoutContainer {
 definition:WebLayoutContainer;settings:WebLayoutContainerSettings;area:LayoutRect;surface:WebLayoutSurface;compact:boolean;source:readonly WebLayoutComponent[];
 definitions:readonly WebLayoutContainer[];children:readonly ResolvedLayoutContainer[];directMembers:readonly {component:WebLayoutComponent;rect:LayoutRect}[];
 rect:LayoutRect;contentWidth:number;contentHeight:number;columns:number;overflow:boolean;overflowX:boolean;overflowY:boolean;members:readonly {component:WebLayoutComponent;rect:LayoutRect}[];
}
/** Resolve nested rules and measured intrinsic text at the width actually allocated by the parent. */
export function resolveLayoutContainer(definition:WebLayoutContainer,source:readonly WebLayoutComponent[],surface:WebLayoutSurface,area:LayoutRect,compact:boolean,visible:(component:WebLayoutComponent)=>boolean=()=>true,definitions:readonly WebLayoutContainer[]=[],constraints?:{width?:number;height?:number},path:readonly string[]=[],measure?:LayoutContentMeasure):ResolvedLayoutContainer {
 if(path.includes(definition.id)||path.length>=6)throw Error('容器层级不能循环，且最多6层。');
 const s=compact?definition.mobile??definition.desktop:definition.desktop,requested=layoutBoxRect(s.box,area,24,24),limit=s.limits;
 const widthMode=webLayoutWidthMode(s),preferred=widthMode==='content'?preferredContainerWidth(definition,source,surface,area,compact,visible,definitions,measure,path):requested.width;
 const width=webLayoutConstrainSize(constraints?.width??(widthMode==='fill'?area.width:Math.min(area.width,preferred)),limit?.minWidth,limit?.maxWidth),frame={...requested,...(path.length?{left:0,top:0}:{}),width:path.length?width:Math.min(area.width,width),height:webLayoutConstrainSize(constraints?.height??requested.height,limit?.minHeight,limit?.maxHeight)};
 const gutter=measure?.gutter?.(definition.id)??{width:0,height:0},viewportWidth=Math.max(0,frame.width-gutter.width);
 const inner=Math.max(0,viewportWidth-s.paddingLeft-s.paddingRight),availableHeight=Math.max(24,(s.heightMode==='fit'&&constraints?.height===undefined?area.height:frame.height)-s.paddingTop-s.paddingBottom-gutter.height);
 const gridColumns=s.autoColumns?Math.max(1,Math.min(s.columns,Math.floor((inner+s.gap)/(s.minColumnWidth+s.gap)))):s.columns,gridWidth=Math.max(0,(inner-s.gap*(gridColumns-1))/gridColumns),childArea={left:0,top:0,width:Math.max(24,inner),height:availableHeight};
 type Item={component:WebLayoutComponent|undefined;child:WebLayoutContainer|undefined;node?:ResolvedLayoutContainer;member:WebLayoutContainerMember;align:string;width:number;height:number;mode:'box'|'fill'|'content';grow:number;minWidth:number;maxWidth:number|null};
 const items=definition.members.flatMap<Item>(authored=>{
  const member=compact&&authored.mobile?{...authored,...authored.mobile}:authored,align=member.align==='inherit'?s.align:member.align,component=source.find(c=>c.id===member.id),child=definitions.find(c=>c.id===member.id);
  const allocation=align==='stretch'&&s.direction!=='row'?(s.direction==='grid'?gridWidth:inner):undefined;
  if(child){
   const rules=compact?child.mobile??child.desktop:child.desktop;if(!child.enabled||!rules.active)return [];
   const mode=webLayoutWidthMode(rules),slot=s.direction==='grid'?gridWidth:inner,contentWidth=mode==='content'?Math.min(slot,preferredContainerWidth(child,source,surface,childArea,compact,visible,definitions,measure,[...path,definition.id])):undefined,forcedWidth=mode==='fill'?(s.direction==='row'?rules.limits?.minWidth??24:slot):contentWidth??member.width??allocation??(s.direction==='grid'?Math.min(layoutBoxRect(rules.box,childArea,24,24).width,gridWidth):undefined),node=resolveLayoutContainer(child,source,surface,childArea,compact,visible,definitions,{...(forcedWidth!==undefined?{width:forcedWidth}:{}),...(member.height!==null?{height:member.height}:{})},[...path,definition.id],measure);
   return [{component:undefined,child,node,member,align,width:node.rect.width,height:node.rect.height,mode,grow:rules.grow??1,minWidth:Math.max(24,rules.limits?.minWidth??24),maxWidth:rules.limits?.maxWidth??null}];
  }
  if(!component||!layoutComponentVisible(component,compact)||!visible(component))return [];
  const min=layoutMinimum(surface,component.id,component.kind),natural=layoutBoxRect(compact?component.mobile??component.desktop:component.desktop,area,...min),rules=webLayoutSizingRules(component,compact);
  const mode=webLayoutWidthMode(rules),slot=s.direction==='grid'?gridWidth:inner,proposedWidth=mode==='content'?Math.min(slot,measure?.width?.(component)??natural.width):mode==='fill'?(s.direction==='row'?rules.minWidth??min[0]:slot):member.width??allocation??Math.min(natural.width,slot),width=webLayoutConstrainSize(proposedWidth,rules.minWidth,rules.maxWidth,min[0]);
  const content=rules.heightMode==='content'?measure?.(component,width):undefined,height=webLayoutConstrainSize(content??member.height??natural.height,rules.minHeight,rules.maxHeight,min[1]);
  return [{component,child:undefined,member,align,width,height,mode,grow:rules.grow??1,minWidth:Math.max(min[0],rules.minWidth??min[0]),maxWidth:rules.maxWidth}];
 });
 const refit=(item:Item,width:number):Item=>{if(Math.abs(item.width-width)<.01)return item;if(item.child){const node=resolveLayoutContainer(item.child,source,surface,childArea,compact,visible,definitions,{width,...(item.member.height!==null?{height:item.member.height}:{})},[...path,definition.id],measure);return {...item,node,width:node.rect.width,height:node.rect.height};}const rules=webLayoutSizingRules(item.component!,compact),content=rules.heightMode==='content'?measure?.(item.component!,width):undefined;return {...item,width,height:webLayoutConstrainSize(content??item.height,rules.minHeight,rules.maxHeight,layoutMinimum(surface,item.component!.id,item.component!.kind)[1])};};
 const limitHeight=(item:Item,value:number)=>{const limits=item.component?webLayoutSizingRules(item.component,compact):(compact?item.child!.mobile??item.child!.desktop:item.child!.desktop).limits;return webLayoutConstrainSize(value,limits?.minHeight,limits?.maxHeight,item.component?layoutMinimum(surface,item.component.id,item.component.kind)[1]:24);};
 type Cell={item:Item;x:number;y:number;width:number;height:number};
 const cells:Cell[]=[],lines:{top:number;height:number;cells:Cell[]}[]=[],offset=(space:number,align:string)=>Math.max(0,space)*(align==='center'?.5:align==='end'?1:0);
 let columns=1,cursor=s.paddingTop;
 if(s.direction==='column')for(const item of items){const cell={item,x:s.paddingLeft+offset(inner-item.width,item.align),y:cursor,width:item.width,height:item.height};cells.push(cell);lines.push({top:cursor,height:item.height,cells:[cell]});cursor+=item.height+s.gap;}
 else if(s.direction==='grid'){
  columns=gridColumns;
  for(let i=0;i<items.length;i+=columns){const row=items.slice(i,i+columns),height=Math.max(...row.map(item=>item.height)),line:Cell[]=[];
   row.forEach((item,index)=>{const cell={item,x:s.paddingLeft+index*(gridWidth+s.gap)+offset(gridWidth-item.width,item.align),y:cursor,width:item.width,height:item.align==='stretch'&&item.member.height===null?limitHeight(item,height):item.height};cells.push(cell);line.push(cell);});lines.push({top:cursor,height,cells:line});cursor+=height+s.rowGap;
  }
 }else{
  const rows:Item[][]=[];let row:Item[]=[],width=0;for(const item of items){if(s.wrap&&row.length&&width+s.gap+item.width>inner+.01){rows.push(row);row=[];width=0;}row.push(item);width+=(row.length>1?s.gap:0)+item.width;}if(row.length)rows.push(row);
  for(const originals of rows){const allocated=distributeFillWidths(originals.map(item=>({width:item.width,fill:item.mode==='fill',grow:item.grow,min:item.minWidth,max:item.maxWidth})),inner-s.gap*(originals.length-1)),row=originals.map((item,index)=>refit(item,allocated[index]!));const height=Math.max(...row.map(item=>item.height)),used=row.reduce((n,item)=>n+item.width,0)+s.gap*(row.length-1),free=Math.max(0,inner-used),extra=s.justify==='between'&&row.length>1?free/(row.length-1):0,line:Cell[]=[];let x=s.paddingLeft+offset(free,s.justify);
   for(const item of row){const childHeight=item.align==='stretch'&&item.member.height===null?limitHeight(item,height):item.height,cell={item,x,y:cursor+offset(height-childHeight,item.align),width:item.width,height:childHeight};cells.push(cell);line.push(cell);x+=item.width+s.gap+extra;}lines.push({top:cursor,height,cells:line});cursor+=height+s.rowGap;
  }
 }
 const tail=lines.length?(s.direction==='column'?s.gap:s.rowGap):0,neededHeight=cursor-tail+s.paddingBottom,desired=constraints?.height??(s.heightMode==='fit'?Math.min(area.height,Math.max(24,neededHeight+gutter.height)):frame.height),limitedHeight=webLayoutConstrainSize(desired,limit?.minHeight,limit?.maxHeight),height=path.length?limitedHeight:Math.min(area.height,limitedHeight);
 if(s.direction!=='row'&&lines.length){const free=Math.max(0,height-neededHeight),extra=s.justify==='between'&&lines.length>1?free/(lines.length-1):0;lines.forEach((line,index)=>{const shift=offset(free,s.justify)+extra*index;for(const cell of line.cells)cell.y+=shift;});}
 const [vertical,horizontal]=s.box.anchor.split('-'),anchor=vertical==='top'?0:vertical==='bottom'?1:.5,rawLeft=area.left+(horizontal==='left'?0:horizontal==='right'?area.width-frame.width:(area.width-frame.width)/2)+area.width*s.box.x/100;
 const left=path.length?0:Math.max(area.left,Math.min(rawLeft,area.left+area.width-frame.width)),top=path.length?0:Math.max(area.top,Math.min(frame.top+(frame.height-height)*anchor,area.top+area.height-height)),rect={...frame,left,top,height},viewportHeight=Math.max(0,height-gutter.height),contentWidth=Math.max(viewportWidth,...cells.map(c=>c.x+c.width+s.paddingRight)),contentHeight=Math.max(viewportHeight,...cells.map(c=>c.y+c.height+s.paddingBottom)),overflowX=contentWidth>viewportWidth+.5,overflowY=contentHeight>viewportHeight+.5;
 const directMembers:{component:WebLayoutComponent;rect:LayoutRect}[]=[],children:ResolvedLayoutContainer[]=[];
 for(const cell of cells){if(cell.item.component)directMembers.push({component:cell.item.component,rect:{left:rect.left+cell.x,top:rect.top+cell.y,width:cell.width,height:cell.height}});else if(cell.item.child){const measured=cell.item.node!,node=Math.abs(measured.rect.width-cell.width)<.01&&Math.abs(measured.rect.height-cell.height)<.01?measured:resolveLayoutContainer(cell.item.child,source,surface,childArea,compact,visible,definitions,{width:cell.width,height:cell.height},[...path,definition.id],measure);children.push(translateLayoutContainer(node,rect.left+cell.x-node.rect.left,rect.top+cell.y-node.rect.top));}}
 return {definition,settings:s,area,surface,compact,source,definitions,children,directMembers,rect,contentWidth,contentHeight,columns,overflow:overflowX||overflowY,overflowX,overflowY,members:[...directMembers,...children.flatMap(c=>c.members)]};
}
function translateLayoutContainer(node:ResolvedLayoutContainer,x:number,y:number):ResolvedLayoutContainer{const shift=(r:LayoutRect)=>({...r,left:r.left+x,top:r.top+y}),directMembers=node.directMembers.map(m=>({...m,rect:shift(m.rect)})),children=node.children.map(c=>translateLayoutContainer(c,x,y));return {...node,rect:shift(node.rect),directMembers,children,members:[...directMembers,...children.flatMap(c=>c.members)]};}
export function flattenLayoutContainers(rows:readonly ResolvedLayoutContainer[]):readonly ResolvedLayoutContainer[]{return rows.flatMap(row=>[row,...flattenLayoutContainers(row.children)]);}
export function resolveLayoutContainers(page:WebPageLayout,area:LayoutRect,compact:boolean,surface:WebLayoutSurface,measure?:LayoutContentMeasure){
 const definitions=page.containers??[],active=(c:WebLayoutContainer)=>c.enabled&&(compact?c.mobile??c.desktop:c.desktop).active;
 return definitions.filter(c=>active(c)&&!definitions.some(parent=>active(parent)&&parent.members.some(m=>m.id===c.id))).map(c=>resolveLayoutContainer(c,page.components,surface,area,compact,()=>true,definitions,undefined,[],measure));
}
