import type {JsonObject} from './types';
import type {CustomListCardStyle} from './web-custom-list-presentation';
import {isCustomListFieldId,type CustomListField,type CustomFieldsCardStyle} from './web-custom-list-fields';

export const CUSTOM_CARD_CANVAS_PARTS={image:'图片',title:'标题',description:'摘要',category:'分类',status:'状态',fields:'自定义字段组'} as const;
export type CustomCardBasePart=keyof typeof CUSTOM_CARD_CANVAS_PARTS;
export type CustomCardCanvasPart=CustomCardBasePart|`field_part_${string}`;
export const CUSTOM_CARD_FIELD_PART_LIMIT=8;
export interface CustomCardFieldLook extends JsonObject {readonly fontSize:number;readonly labelSize:number;readonly labelColor:string;readonly valueColor:string;readonly background:string;readonly borderColor:string;readonly radius:number;readonly padding:number;readonly gap:number;readonly lines:number;readonly weight:'normal'|'bold';readonly flow:'inline'|'stack';}
export interface CustomCardFieldPart extends JsonObject {readonly id:`field_part_${string}`;readonly fieldId:string;readonly fieldLabel:string;readonly fieldType:CustomListField['type'];readonly mode:'both'|'label'|'value';readonly emptyText:string;readonly hideWhenEmpty:boolean;readonly look:CustomCardFieldLook;}
export interface CustomCardPartBox extends JsonObject {readonly x:number;readonly y:number;readonly width:number;readonly height:number;readonly visible:boolean;readonly align:'left'|'center'|'right';readonly vertical:'start'|'center'|'end';}
export interface CustomCardCanvas extends JsonObject {readonly enabled:boolean;readonly order:readonly CustomCardCanvasPart[];readonly boxes:Readonly<Record<CustomCardCanvasPart,CustomCardPartBox>>;readonly fieldParts?:readonly CustomCardFieldPart[];}
const names=Object.keys(CUSTOM_CARD_CANVAS_PARTS) as CustomCardBasePart[];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:readonly string[])=>Object.keys(v).sort().join(',')===[...keys].sort().join(',');
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export const isCustomCardPartId=(v:unknown):v is CustomCardCanvasPart=>typeof v==='string'&&(Object.hasOwn(CUSTOM_CARD_CANVAS_PARTS,v)||/^field_part_[A-Za-z0-9_-]{1,36}$/u.test(v));
export function isCustomCardFieldLook(v:unknown):v is CustomCardFieldLook {return record(v)&&exact(v,['fontSize','labelSize','labelColor','valueColor','background','borderColor','radius','padding','gap','lines','weight','flow'])&&number(v.fontSize,10,48)&&number(v.labelSize,8,32)&&['labelColor','valueColor','background','borderColor'].every(k=>v[k]===''||typeof v[k]==='string'&&/^#[\da-f]{6}$/iu.test(v[k]))&&number(v.radius,0,40)&&number(v.padding,0,20)&&number(v.gap,0,16)&&number(v.lines,1,6)&&Number.isInteger(v.lines)&&['normal','bold'].includes(String(v.weight))&&['inline','stack'].includes(String(v.flow));}
export function isCustomCardFieldPart(v:unknown):v is CustomCardFieldPart {return record(v)&&exact(v,['id','fieldId','fieldLabel','fieldType','mode','emptyText','hideWhenEmpty','look'])&&typeof v.id==='string'&&/^field_part_[A-Za-z0-9_-]{1,36}$/u.test(v.id)&&isCustomListFieldId(v.fieldId)&&typeof v.fieldLabel==='string'&&!!v.fieldLabel.trim()&&v.fieldLabel.length<=60&&['text','number','boolean','choice'].includes(String(v.fieldType))&&['both','label','value'].includes(String(v.mode))&&typeof v.emptyText==='string'&&v.emptyText.length<=80&&typeof v.hideWhenEmpty==='boolean'&&isCustomCardFieldLook(v.look);}
export function customCardPartName(part:CustomCardCanvasPart,canvas:CustomCardCanvas,fields?:readonly CustomListField[]):string {if(Object.hasOwn(CUSTOM_CARD_CANVAS_PARTS,part))return CUSTOM_CARD_CANVAS_PARTS[part as CustomCardBasePart];const binding=canvas.fieldParts?.find(p=>p.id===part),field=fields?.find(f=>f.id===binding?.fieldId);return binding?`${field?.label??binding.fieldLabel}${binding.mode==='label'?' · 名称':binding.mode==='value'?' · 值':''}`:'缺失字段部件';}
export function isCustomCardCanvas(v:unknown):v is CustomCardCanvas {
 if(!record(v)||!exact(v,['enabled','order','boxes',...(Object.hasOwn(v,'fieldParts')?['fieldParts']:[])])||typeof v.enabled!=='boolean')return false;
 if(Object.hasOwn(v,'fieldParts')&&(!Array.isArray(v.fieldParts)||v.fieldParts.length>CUSTOM_CARD_FIELD_PART_LIMIT||!v.fieldParts.every(isCustomCardFieldPart)||new Set(v.fieldParts.map(p=>p.id)).size!==v.fieldParts.length||new Set(v.fieldParts.map(p=>p.fieldId+':'+p.mode)).size!==v.fieldParts.length))return false;
 const all=[...names,...((v.fieldParts??[]) as CustomCardFieldPart[]).map(p=>p.id)];
 if(!Array.isArray(v.order)||v.order.length!==all.length||new Set(v.order).size!==all.length||!v.order.every(p=>all.includes(p))||!record(v.boxes)||!exact(v.boxes,all))return false;
 return Object.values(v.boxes).every(b=>record(b)&&exact(b,['x','y','width','height','visible','align','vertical'])&&number(b.x,0,96)&&number(b.y,0,96)&&number(b.width,4,100)&&number(b.height,4,100)&&b.x+b.width<=100.001&&b.y+b.height<=100.001&&typeof b.visible==='boolean'&&['left','center','right'].includes(String(b.align))&&['start','center','end'].includes(String(b.vertical)));
}
export function defaultCustomCardFieldLook(style?:CustomFieldsCardStyle):CustomCardFieldLook {return {fontSize:style?.fontSize??14,labelSize:Math.min(style?.fontSize??11,14),labelColor:style?.labelColor??'',valueColor:style?.valueColor??'',background:style?.background??'#f3f0fa',borderColor:style?.borderColor??'#dfd7ed',radius:style?.radius??8,padding:4,gap:4,lines:style?.lines??2,weight:'normal',flow:'inline'};}
export function customCardFieldStartBox(index:number):CustomCardPartBox {return {x:index%2?52:0,y:20+Math.floor(index/2)*18,width:48,height:16,visible:true,align:'left',vertical:'start'};}
export function addCustomCardFieldPart(canvas:CustomCardCanvas,field:CustomListField,mode:CustomCardFieldPart['mode']='both',look=defaultCustomCardFieldLook()):{canvas:CustomCardCanvas;part:CustomCardFieldPart} {
 const rows=canvas.fieldParts??[];if(rows.length>=CUSTOM_CARD_FIELD_PART_LIMIT)throw Error('每套设备布局最多8个独立字段部件。');if(rows.some(p=>p.fieldId===field.id&&p.mode===mode))throw Error('这个字段已有相同显示方式的部件，可选择现有部件继续编辑。');let n=1;while(canvas.order.includes(`field_part_${n}`))n++;const part:CustomCardFieldPart={id:`field_part_${n}`,fieldId:field.id,fieldLabel:field.label,fieldType:field.type,mode,emptyText:'—',hideWhenEmpty:true,look};const next={...canvas,fieldParts:[...rows,part],order:[...canvas.order,part.id],boxes:{...canvas.boxes,[part.id]:customCardFieldStartBox(rows.length)}};if(!isCustomCardCanvas(next))throw Error('字段部件参数无效。');return {canvas:next,part};
}
export function removeCustomCardFieldPart(canvas:CustomCardCanvas,id:CustomCardCanvasPart):CustomCardCanvas {if(!canvas.fieldParts?.some(p=>p.id===id))return canvas;const fieldParts=canvas.fieldParts.filter(p=>p.id!==id),boxes=Object.fromEntries(Object.entries(canvas.boxes).filter(([key])=>key!==id)) as Record<CustomCardCanvasPart,CustomCardPartBox>;return {...canvas,fieldParts,order:canvas.order.filter(p=>p!==id),boxes};}
export function updateCustomCardFieldPart(canvas:CustomCardCanvas,part:CustomCardFieldPart):CustomCardCanvas {const next={...canvas,fieldParts:canvas.fieldParts?.map(p=>p.id===part.id?part:p)??[]};if(!isCustomCardCanvas(next))throw Error('请检查字段部件参数；同一字段和显示方式只能保留一个部件。');return next;}
export function resolveCustomCardFieldReferences(canvas:CustomCardCanvas,fields:readonly CustomListField[]):CustomCardCanvas {if(!canvas.fieldParts?.length)return canvas;const fieldParts=canvas.fieldParts.map(p=>{const same=fields.find(f=>f.id===p.fieldId&&f.type===p.fieldType),matches=fields.filter(f=>f.type===p.fieldType&&f.label.trim().toLocaleLowerCase()===p.fieldLabel.trim().toLocaleLowerCase()),field=same??(matches.length===1?matches[0]:undefined);if(!field)throw Error(`字段“${p.fieldLabel}”没有可对应的目标，请先建立同名同类型字段，或在片段复用中手动对应。`);return {...p,fieldId:field.id,fieldLabel:field.label,fieldType:field.type};});const next={...canvas,fieldParts};if(!isCustomCardCanvas(next))throw Error('多个来源字段不能合并到相同的目标字段和显示方式。');return next;}
export function createCustomCardCanvas(style:CustomListCardStyle):CustomCardCanvas {
 const box=(x:number,y:number,width:number,height:number,visible=true):CustomCardPartBox=>({x,y,width,height,visible,align:style.align,vertical:'start'});
 const boxes:Record<CustomCardCanvasPart,CustomCardPartBox>={image:box(0,0,30,84,style.layout!=='text'),category:box(34,0,66,12,style.order.includes('category')),title:box(34,15,66,18,style.order.includes('title')),description:box(34,36,66,22,style.order.includes('description')),fields:box(34,62,66,26),status:box(0,90,100,10,style.order.includes('status'))};
 if(style.layout==='image-right')for(const key of names)boxes[key]={...boxes[key]!,x:key==='image'?70:key==='status'?0:0};
 if(style.layout==='text'){boxes.category=box(0,0,100,12,style.order.includes('category'));boxes.title=box(0,15,100,18,style.order.includes('title'));boxes.description=box(0,36,100,22,style.order.includes('description'));boxes.fields=box(0,62,100,26);}
 if(style.layout==='image-top'){boxes.image=box(0,0,100,34);boxes.category=box(0,37,100,9,style.order.includes('category'));boxes.title=box(0,49,100,13,style.order.includes('title'));boxes.description=box(0,65,100,13,style.order.includes('description'));boxes.fields=box(0,81,76,19);boxes.status=box(79,81,21,19,style.order.includes('status'));}
 if(style.layout==='image-background')boxes.image=box(0,0,100,100);
 return {enabled:true,order:['image','category','title','description','fields','status'],boxes};
}
/** Bound geometry to the card; finite inputs are required before reaching this helper. */
export function updateCustomCardPartBox(canvas:CustomCardCanvas,part:CustomCardCanvasPart,patch:Partial<Pick<CustomCardPartBox,'x'|'y'|'width'|'height'|'visible'|'align'|'vertical'>>):CustomCardCanvas {
 const b={...canvas.boxes[part]!,...patch},round=(n:number)=>Math.round(n*10)/10;
 if(![b.x,b.y,b.width,b.height].every(Number.isFinite))throw Error('位置和尺寸需要有效数值。');
 b.width=round(Math.max(4,Math.min(100,b.width)));b.height=round(Math.max(4,Math.min(100,b.height)));
 b.x=round(Math.max(0,Math.min(100-b.width,b.x)));b.y=round(Math.max(0,Math.min(100-b.height,b.y)));
 return {...canvas,boxes:{...canvas.boxes,[part]:b}};
}
