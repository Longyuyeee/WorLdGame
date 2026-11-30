import {webLayoutContainerOwner} from '@world-studio/project-domain';
import {applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,isWebLayoutComponent,readWebPlayerAppearance,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentTemplate,type WebLayoutSurface,type WebLayoutVisualState,type WebPageLayout} from '@world-studio/project-domain';
import {patchLayoutComponentStyle,withLayoutComponentAppearance,type LayoutComponentStylePatch} from './layout-component-style';

export const LAYOUT_BATCH_NUMBERS={fontSize:{label:'字号',min:10,max:96,fallback:16},radius:{label:'圆角',min:0,max:48,fallback:0},padding:{label:'内边距',min:0,max:40,fallback:0},borderWidth:{label:'边框宽度',min:0,max:8,fallback:0},opacity:{label:'不透明度',min:0,max:100,fallback:100}} as const;
export const LAYOUT_BATCH_BOX={x:{label:'横向偏移',min:-50,max:50,fallback:0},y:{label:'纵向偏移',min:-50,max:50,fallback:0},width:{label:'宽度',min:12,max:100,fallback:24},height:{label:'高度',min:8,max:90,fallback:16}} as const;
export const LAYOUT_BATCH_TEXT={color:'文字颜色',background:'背景颜色',borderColor:'边框颜色',font:'字体',fontWeight:'字重',align:'文字对齐'} as const;
export type LayoutBatchStyleKey=keyof LayoutComponentStylePatch;
export const LAYOUT_BATCH_STYLE_LABELS:Readonly<Record<LayoutBatchStyleKey,string>>={
 ...LAYOUT_BATCH_TEXT,fontSize:LAYOUT_BATCH_NUMBERS.fontSize.label,radius:LAYOUT_BATCH_NUMBERS.radius.label,
 padding:LAYOUT_BATCH_NUMBERS.padding.label,borderWidth:LAYOUT_BATCH_NUMBERS.borderWidth.label,opacity:LAYOUT_BATCH_NUMBERS.opacity.label,
 imageAssetId:'按钮底图',imageFit:'底图缩放',frame:'九宫格',
};
export const LAYOUT_BATCH_STYLE_KEYS=[...Object.keys(LAYOUT_BATCH_NUMBERS),...Object.keys(LAYOUT_BATCH_TEXT),'imageAssetId','imageFit','frame'] as LayoutBatchStyleKey[];
export interface LayoutBatchTemplateOverride {
 excludedFields?:readonly LayoutBatchStyleKey[];
 skipMotion?:boolean;
}
export interface LayoutBatchField{mode:'keep'|'set'|'offset'|'inherit';value?:string|number|boolean|undefined;}
export interface LayoutBatchPlan{
 device:'desktop'|'mobile'|'both';state:WebLayoutVisualState|'all';
 box:Partial<Record<keyof typeof LAYOUT_BATCH_BOX,LayoutBatchField>>;
 style:Partial<Record<keyof LayoutComponentStylePatch,LayoutBatchField>>;
 display:Partial<Record<'hidden'|'locked'|'visibility'|'layer',LayoutBatchField>>;
 inheritMobile:boolean;protectExisting:boolean;protectedKeys:readonly string[];
 templateId:string;templateState:'matching'|'normal';templateReplace:boolean;templateFields:readonly (keyof LayoutComponentStylePatch)[];
 templateByKind?:Partial<Record<WebLayoutComponent['kind'],string>>;
 templateExcluded?:readonly string[];
 templateOverrides?:Readonly<Record<string,LayoutBatchTemplateOverride>>;
 templateMotion?:boolean;
}
export const emptyLayoutBatchPlan=(device:'desktop'|'mobile'):LayoutBatchPlan=>({device,state:'normal',box:{},style:{},display:{},inheritMobile:false,protectExisting:false,protectedKeys:[],templateId:'',templateState:'matching',templateReplace:false,templateFields:[...LAYOUT_BATCH_STYLE_KEYS]});
export interface LayoutBatchResult{page:WebPageLayout;changes:readonly {id:string;label:string;fields:readonly {path:string;before:unknown;after:unknown}[]}[];skipped:readonly string[];clamped:readonly string[];}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const textual=(key:string)=>['font','fontSize','fontWeight','align','color'].includes(key);
const supported=(row:WebLayoutComponent,key:string)=>!(row.kind==='image'&&textual(key))&&!(row.kind!=='button'&&['imageAssetId','imageFit','frame'].includes(key));
const own=(value:object|undefined,key:string)=>!!value&&Object.hasOwn(value,key);
function numberValue(operation:LayoutBatchField,current:number,range:{min:number;max:number},label:string,clamped:string[]){
 if(typeof operation.value!=='number'||!Number.isFinite(operation.value)||!Number.isInteger(operation.value))throw Error(`${label}需要填写整数。`);
 const raw=operation.mode==='offset'?current+operation.value:operation.value;
 const value=Math.min(range.max,Math.max(range.min,raw));if(value!==raw)clamped.push(`${label}：${raw} → ${value}`);return value;
}
export function applyLayoutBatch(base:WebPageLayout,surface:WebLayoutSurface,ids:readonly string[],plan:LayoutBatchPlan,templates:readonly WebLayoutComponentTemplate[]=[]):LayoutBatchResult{
 const sharedTemplate=plan.templateId?templates.find(row=>row.id===plan.templateId):undefined;
 if(plan.templateId&&!sharedTemplate)throw Error('所选模板已不存在，请重新选择。');
 const byKind=new Map<WebLayoutComponent['kind'],WebLayoutComponentTemplate>();
 for(const [kind,id] of Object.entries(plan.templateByKind??{})){
  if(!id)continue;
  const template=templates.find(row=>row.id===id);
  if(!template||template.component.kind!==kind)throw Error('请选择当前类型可用的预设。');
  byKind.set(template.component.kind,template);
 }
 if(plan.inheritMobile&&(plan.device==='desktop'||Object.values(plan.box).some(field=>field?.mode!=='keep')))throw Error('恢复手机跟随时，请保留位置与尺寸参数，或先取消恢复跟随。');
 const skipped:string[]=[],clamped:string[]=[],changes:LayoutBatchResult['changes'][number][]=[];
 const components=base.components.map(source=>{
  if(!ids.includes(source.id))return source;
  let next=source;const label=source.name??source.text;
  const template=plan.templateByKind
    ? plan.templateExcluded?.includes(source.id)?undefined:byKind.get(source.kind)
    : sharedTemplate;
  const override=plan.templateOverrides?.[source.id],excludedFields=override?.excludedFields;
  const templateFields=excludedFields
    ? plan.templateFields.filter(key=>!excludedFields.includes(key))
    : plan.templateFields;
  const protectedField=(key:string,scope:object|undefined,field:string)=>{
   if(plan.protectedKeys.includes(key)||plan.protectExisting&&own(scope,field)){skipped.push(`${label} · ${key}：已保护`);return true;}return false;
  };
  const devices=plan.device==='both'?['desktop','mobile'] as const:[plan.device];
  for(const device of devices){
   const active=Object.values(plan.box).some(field=>field?.mode!=='keep')||device==='mobile'&&plan.inheritMobile;
   if(!active)continue;if(webLayoutContainerOwner(base,source.id,true,device)){skipped.push(`${label} · ${device}：由容器自动排版，保留原自由布局`);continue;}if(source.locked){skipped.push(`${label} · ${device}：位置已锁定`);continue;}
   if(device==='mobile'&&plan.inheritMobile){if(Object.keys(LAYOUT_BATCH_BOX).some(key=>plan.protectedKeys.includes('box.'+key))){skipped.push(`${label} · mobile：手机布局含受保护字段，保留整组位置`);continue;}if(!protectedField('box.mobile',source.mobile?source:undefined,'mobile'))next={...next,mobile:null};continue;}
   const original=source[device],box={...(original??source.desktop)};
   for(const [key,operation] of Object.entries(plan.box) as [keyof typeof LAYOUT_BATCH_BOX,LayoutBatchField][]){
    if(operation.mode==='keep')continue;if(operation.mode==='inherit')throw Error('组件位置按整组手机布局恢复跟随。');
    if(protectedField('box.'+key,original??undefined,key))continue;
    box[key]=numberValue(operation,box[key],LAYOUT_BATCH_BOX[key],`${label} · ${device} ${LAYOUT_BATCH_BOX[key].label}`,clamped);
   }
   if(!equal(box,original??source.desktop)||device==='mobile'&&original===null&&Object.entries(plan.box).some(([key,field])=>field?.mode!=='keep'&&!plan.protectedKeys.includes('box.'+key)))next={...next,[device]:box};
  }
  const states:WebLayoutVisualState[]=plan.state==='all'?(source.kind==='button'?['normal','hover','pressed','selected','disabled']:['normal']):[plan.state];
  const allowed=states.filter(state=>{if(state==='normal'||source.kind==='button')return true;if(template||Object.values(plan.style).some(field=>field?.mode!=='keep'))skipped.push(`${label} · ${state}：只有按钮支持此状态`);return false;});
  const patchField=(patch:LayoutComponentStylePatch,state:WebLayoutVisualState,key:keyof LayoutComponentStylePatch,value:unknown)=>{if(!supported(source,key)){skipped.push(`${label} · ${key}：此类型不支持`);return;}if(protectedField('style.'+key,source.appearance?.[state],key))return;Object.assign(patch,{[key]:value});};
  // Stage all requested template states first. Relative refinements then read this
  // immutable effective appearance, so editing normal cannot compound hover deltas.
  let staged=source;
  if(template)for(const state of allowed){const patch:LayoutComponentStylePatch={},style=template.component.appearance?.[plan.templateState==='normal'?'normal':state];for(const key of templateFields){if(own(style,key))patchField(patch,state,key,style?.[key]);else if(plan.templateReplace)patchField(patch,state,key,undefined);}staged=withLayoutComponentAppearance(staged,patchLayoutComponentStyle(staged,state,patch));}
  next=withLayoutComponentAppearance(next,staged.appearance);
  if(plan.templateMotion&&!override?.skipMotion&&template?.component.motion&&Object.keys(template.component.motion).length){
   if(plan.protectExisting&&source.motion)skipped.push(`${label} · 动效：已保护`);
   else next={...next,motion:structuredClone(template.component.motion)};
  }
  for(const state of allowed){
   const patch:LayoutComponentStylePatch={};
   for(const [key,operation] of Object.entries(plan.style) as [keyof LayoutComponentStylePatch,LayoutBatchField][]){
    if(operation.mode==='keep')continue;
    if(!supported(source,key)||plan.protectedKeys.includes('style.'+key)||plan.protectExisting&&own(source.appearance?.[state],key)){patchField(patch,state,key,undefined);continue;}
    if(operation.mode==='inherit'){patchField(patch,state,key,undefined);continue;}
    if(Object.hasOwn(LAYOUT_BATCH_NUMBERS,key)){
     const range=LAYOUT_BATCH_NUMBERS[key as keyof typeof LAYOUT_BATCH_NUMBERS],current=staged.appearance?.[state]?.[key]??staged.appearance?.normal?.[key]??range.fallback;
     patchField(patch,state,key,numberValue(operation,typeof current==='number'?current:range.fallback,range,`${label} · ${state} ${range.label}`,clamped));
    }else{if(operation.mode==='offset')throw Error('只有数值字段支持增减。');patchField(patch,state,key,operation.value);}
   }
   next=withLayoutComponentAppearance(next,patchLayoutComponentStyle(next,state,patch));
  }
  for(const [key,operation] of Object.entries(plan.display) as [keyof LayoutBatchPlan['display'],LayoutBatchField][]){
   if(operation.mode==='keep')continue;
   if(key==='layer'&&source.kind==='button'){skipped.push(`${label} · layer：按钮不支持装饰图层`);continue;}
   if(protectedField('display.'+key,source,key))continue;
   next={...next};if(operation.mode==='inherit')delete (next as unknown as Record<string,unknown>)[key];else if(operation.mode==='set')Object.assign(next,{[key]:operation.value});else throw Error('显示与锁定不支持增减。');
  }
  const fields:{path:string;before:unknown;after:unknown}[]=[];
  for(const device of ['desktop','mobile'] as const)if(!equal(source[device],next[device]))fields.push({path:'box.'+device,before:source[device],after:next[device]});
  for(const state of ['normal','hover','pressed','selected','disabled'] as const)for(const key of LAYOUT_BATCH_STYLE_KEYS)if(!equal(source.appearance?.[state]?.[key],next.appearance?.[state]?.[key]))fields.push({path:`${state}.${key}`,before:source.appearance?.[state]?.[key],after:next.appearance?.[state]?.[key]});
  if(!equal(source.motion,next.motion))fields.push({path:'motion',before:source.motion,after:next.motion});
  for(const key of ['hidden','locked','visibility','layer'] as const)if(!equal(source[key],next[key]))fields.push({path:key,before:source[key],after:next[key]});
  if(!fields.length)return source;changes.push({id:source.id,label,fields});return next;
 });
 const page=changes.length?{...base,components}:base;
 if(!page.components.every(row=>isWebLayoutComponent(row,surface)))throw Error('候选参数不受支持，请检查颜色、字体及所选字段。');
 return {page,changes,skipped:[...new Set(skipped)],clamped};
}

/** Replace precisely the active page, retaining lists, bindings and all other pages. */
export function layoutBatchPreviewProject(project:CanonicalProject,page:WebPageLayout,surface:WebLayoutSurface,customPageId?:string):CanonicalProject{
 const appearance=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE;
 if(!appearance.skin?.layout)throw Error('当前外观尚未准备好，请返回页面后重试。');
 const {libraryOnly:_library,...skin}=appearance.skin,layout=skin.layout!;
 if(customPageId&&!layout.pages?.some(row=>row.id===customPageId))throw Error('当前自定义页面已不存在。');
 return applyWebPlayerAppearance(project,{...appearance,skin:{...skin,layout:customPageId?{...layout,pages:layout.pages!.map(row=>row.id===customPageId?{...row,layout:page}:row)}:{...layout,[surface]:page}}});
}
