import {applyNativeContentPreset} from './native-content-presets';
import {WEB_NATIVE_CONTENT_STATES,mergeWebNativeContent,nativeContentBase,replaceWebNativeContentScope,resolveWebNativeContent,type WebNativeContentScope,type WebLayoutTextBinding,WEB_NATIVE_CONTENT_LABELS,WEB_NATIVE_CONTENT_NUMBERS,isWebNativeContent,webNativeContentEditable,webNativePartContent,type WebNativeContentField,WEB_NATIVE_LAYOUT_CHOICES,WEB_NATIVE_LAYOUT_NUMBERS,webNativeLayoutNumber,isWebNativeObjectId,isWebPlayerScreens,webNativeObjectAppearance,webNativePartLayout,type WebNativeLayoutChoiceField,type WebNativeObjectAppearance,type WebNativeObjectDescriptor,type WebNativeObjectStyle,type WebNativeRegionSurface,type WebPlayerScreens,type WebLayoutComponentStyle,type WebLayoutVisualState} from '@world-studio/project-domain';
import {applyNativeObjectStyle,compatibleNativeStyle,nativeGroupMemberStyle,type NativeStyleOptions} from './native-object-styles';
import {WEB_NATIVE_REGION_SURFACES,webNativeStyleFieldValues} from '@world-studio/project-domain';
import type {NativeObjectPresetSource} from './native-object-reuse';

export const NATIVE_BATCH_LAYOUT_FIELDS=WEB_NATIVE_LAYOUT_NUMBERS;
export const NATIVE_BATCH_LAYOUT_CHOICES=WEB_NATIVE_LAYOUT_CHOICES;
export const NATIVE_BATCH_NUMBER_STYLES={fontSize:{label:'字号',min:10,max:96,fallback:16,unit:'px'},radius:{label:'圆角',min:0,max:48,fallback:0,unit:'px'},padding:{label:'内边距',min:0,max:40,fallback:0,unit:'px'},borderWidth:{label:'边框宽度',min:0,max:8,fallback:0,unit:'px'},opacity:{label:'不透明度',min:0,max:100,fallback:100,unit:'%'}} as const;
export const NATIVE_BATCH_TEXT_STYLES={color:'文字颜色',background:'背景颜色',borderColor:'边框颜色',font:'字体',fontWeight:'字重',align:'对齐'} as const;
export type NativeBatchNumberField=keyof typeof NATIVE_BATCH_NUMBER_STYLES;
export type NativeBatchStyleField=NativeBatchNumberField|keyof typeof NATIVE_BATCH_TEXT_STYLES;
export type NativeBatchLayoutField=keyof typeof NATIVE_BATCH_LAYOUT_FIELDS;
export interface NativeBatchField {mode:'keep'|'set'|'offset'|'inherit';value?:string|number|boolean|undefined;}
export interface NativeBatchPlan {
  device:'desktop'|'mobile'|'both';state:WebLayoutVisualState|'all';protect:boolean;
  layout:Partial<Record<NativeBatchLayoutField,NativeBatchField>>;layoutChoices:Partial<Record<WebNativeLayoutChoiceField,NativeBatchField>>;appearance:Partial<Record<NativeBatchStyleField,NativeBatchField>>;
  content:Partial<Record<WebNativeContentField,NativeBatchField>>;contentScope?:WebNativeContentScope;contentPreset?:string;contentBinding?:{mode:'keep'|'set'|'inherit';value?:WebLayoutTextBinding};styleContentScope?:'all'|WebNativeContentScope;
  styleId:string;styleContent:NativeStyleOptions['content'];styleReplace:boolean;
  groupMember?:Extract<NativeObjectPresetSource,{kind:'group'}>;
  styleExceptions?:Readonly<Record<string,{keepObject?:boolean;keepFields?:readonly string[]}>>;
}
export const emptyNativeBatchPlan=(device:'desktop'|'mobile'):NativeBatchPlan=>({device,state:'normal',protect:false,layout:{},layoutChoices:{},appearance:{},content:{},styleId:'',styleContent:'appearance',styleReplace:false});
export interface NativeBatchChange {id:string;label:string;fields:readonly {key:string;label:string;before:unknown;after:unknown}[];}
export interface NativeBatchResult {screens:WebPlayerScreens;changes:readonly NativeBatchChange[];skipped:readonly {id:string;label:string;reason:string}[];clamped:readonly string[];}

export function resolveNativeBatchSource(screens:WebPlayerScreens,plan:Pick<NativeBatchPlan,'styleId'|'groupMember'>){
  if(plan.groupMember){
    const ref=plan.groupMember,group=screens.objectGroups?.find(row=>row.id===ref.id);
    if(!group)throw Error('所选原生组合已不存在，请重新选择。');
    if(!ref.memberKey)return undefined;
    const member=group.members.find(row=>row.key===ref.memberKey);
    if(!member)throw Error('所选组合成员已不存在，请重新选择。');
    return {part:member.part,exact:!!member.recipe,style:nativeGroupMemberStyle(member)};
  }
  if(!plan.styleId)return undefined;
  const style=screens.objectStyles?.find(row=>row.id===plan.styleId);
  if(!style)throw Error('所选命名样式已不存在，请重新选择。');
  return {part:style.part,exact:!!style.recipe,style};
}

export function nativeObjectAncestors(objects:readonly WebNativeObjectDescriptor[],id:string):readonly WebNativeObjectDescriptor[]{
  const map=new Map(objects.map(row=>[row.id,row])),result:WebNativeObjectDescriptor[]=[],seen=new Set([id]);let parent=map.get(id)?.parentId;
  while(parent&&!seen.has(parent)&&result.length<32){seen.add(parent);const row=map.get(parent);if(!row)break;result.unshift(row);parent=row.parentId;}return result;
}
export function nativeObjectDescendants(objects:readonly WebNativeObjectDescriptor[],id:string):readonly string[]{
  if(!objects.some(row=>row.id===id))return [];const result:string[]=[],seen=new Set<string>(),pending=[id];
  while(pending.length){const current=pending.shift()!;if(seen.has(current))continue;seen.add(current);result.push(current);for(const row of objects)if(row.parentId===current&&!seen.has(row.id))pending.push(row.id);}return result;
}
const states=['normal','selected','hover','pressed','disabled'] as const;
function numeric(field:NativeBatchField,current:number,range:{label:string;min:number;max:number},clamped:string[],label:string):number{
  if(typeof field.value!=='number'||!Number.isFinite(field.value)||!Number.isInteger(field.value))throw new Error(`${range.label}需要整数。`);
  if(field.mode==='set'&&(field.value<range.min||field.value>range.max))throw new Error(`${range.label}需要在${range.min}—${range.max}之间。`);
  const raw=field.mode==='offset'?current+field.value:field.value,value=Math.min(range.max,Math.max(range.min,raw));if(value!==raw)clamped.push(`${label} · ${range.label}：${raw} → ${value}`);return value;
}
function writeObject(screens:WebPlayerScreens,surface:WebNativeRegionSurface,object:WebNativeObjectDescriptor,row:WebNativeObjectAppearance):WebPlayerScreens{
  const objects={...screens.objects},page={...objects[surface]};if(row.common||row.mobile||row.layout||row.mobileLayout||row.content||row.mobileContent)page[object.id]=row;else delete page[object.id];
  if(Object.keys(page).length)objects[surface]=page;else delete objects[surface];const {objects:_objects,...rest}=screens;return Object.keys(objects).length?{...rest,objects}:rest;
}
function restoreProtected(row:WebNativeObjectAppearance,original:WebNativeObjectAppearance|undefined,devices:readonly ('common'|'mobile')[],plan:NativeBatchPlan):WebNativeObjectAppearance{
  const next={...row};for(const device of devices){
    if(plan.styleContent==='appearance'||plan.styleContent==='all'){const appearance={...next[device]};for(const state of plan.state==='all'?states:[plan.state])if(original?.[device]?.[state])appearance[state]={...appearance[state],...original[device]![state]};if(Object.keys(appearance).length)next[device]=appearance;}
    if(plan.styleContent==='layout'||plan.styleContent==='all'){const key=device==='mobile'?'mobileLayout':'layout';if(original?.[key])next[key]={...next[key],...original[key]};}
    if(plan.styleContent==='content'||plan.styleContent==='all'){const key=device==='mobile'?'mobileContent':'content';if(original?.[key])next[key]=mergeWebNativeContent(next[key],original[key]);}
  }return next;
}
export function nativeObjectFieldLabel(key:string):string {
  const [area,scope='',field='']=key.split('.');
  const device=area?.startsWith('mobile')?'手机':'共用';
  if(area==='layout'||area==='mobileLayout')return `${device} · ${NATIVE_BATCH_LAYOUT_FIELDS[scope as NativeBatchLayoutField]?.label??NATIVE_BATCH_LAYOUT_CHOICES[scope as WebNativeLayoutChoiceField]?.label??scope}`;
  if(area==='content'||area==='mobileContent')return `${device}${scope==='base'?'':' · '+WEB_NATIVE_CONTENT_STATES[scope as keyof typeof WEB_NATIVE_CONTENT_STATES]} · ${field==='textBinding'?'变量文字':WEB_NATIVE_CONTENT_LABELS[field as WebNativeContentField]??field}`;
  const state={normal:'普通',hover:'悬停',selected:'选中',pressed:'按下',disabled:'禁用'}[scope as WebLayoutVisualState];
  const label=NATIVE_BATCH_TEXT_STYLES[field as keyof typeof NATIVE_BATCH_TEXT_STYLES]??NATIVE_BATCH_NUMBER_STYLES[field as NativeBatchNumberField]?.label
    ??({imageAssetId:'图片',imageFit:'图片适配',frame:'九宫格'} as Record<string,string>)[field]??field;
  return `${device} · ${state} · ${label}`;
}

export function nativeObjectDifferences(before:WebNativeObjectAppearance|undefined,after:WebNativeObjectAppearance|undefined):NativeBatchChange['fields']{
  const a=webNativeStyleFieldValues(before),b=webNativeStyleFieldValues(after);
  return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(key=>JSON.stringify(a[key])!==JSON.stringify(b[key]))
    .map(key=>({key,label:nativeObjectFieldLabel(key),before:a[key],after:b[key]}));
}

function keepNativeStyleFields(next:WebNativeObjectAppearance,original:WebNativeObjectAppearance|undefined,keys:readonly string[]):WebNativeObjectAppearance {
  const row={...next};
  const restore=<T extends Record<string,unknown>>(after:T|undefined,before:T|undefined,prefix:string):T|undefined=>{
    const fields={...after} as Record<string,unknown>;
    for(const key of keys){
      if(!key.startsWith(prefix))continue;
      const field=key.slice(prefix.length);
      if(before?.[field]===undefined)delete fields[field];
      else fields[field]=before[field];
    }
    return Object.keys(fields).length?fields as T:undefined;
  };
  for(const key of ['common','mobile'] as const){
    const appearance={...row[key]};
    for(const state of states){
      const fields=restore(appearance[state],original?.[key]?.[state],`${key}.${state}.`);
      if(fields)appearance[state]=fields;else delete appearance[state];
    }
    if(Object.keys(appearance).length)row[key]=appearance;else delete row[key];
  }
  for(const key of ['layout','mobileLayout'] as const){
    const layout=restore(row[key],original?.[key],key+'.');
    if(layout)row[key]=layout;else delete row[key];
  }
  for(const key of ['content','mobileContent'] as const){
    let content=row[key];
    for(const scope of ['base',...Object.keys(WEB_NATIVE_CONTENT_STATES)] as WebNativeContentScope[]){
      const current=scope==='base'?nativeContentBase(content):content?.states?.[scope];
      const previous=scope==='base'?nativeContentBase(original?.[key]):original?.[key]?.states?.[scope];
      content=replaceWebNativeContentScope(content,scope,restore(current,previous,`${key}.${scope}.`));
    }
    if(content)row[key]=content;else delete row[key];
  }
  return row;
}

export interface NativeScreenObjectChange extends NativeBatchChange {surface:WebNativeRegionSurface;}
export function nativeScreenObjectChanges(before:WebPlayerScreens|undefined,after:WebPlayerScreens|undefined):readonly NativeScreenObjectChange[]{
  if(before?.objects===after?.objects)return [];
  return WEB_NATIVE_REGION_SURFACES.flatMap(surface=>{
    const previous=before?.objects?.[surface]??{},next=after?.objects?.[surface]??{};
    if(previous===next)return [];
    return [...new Set([...Object.keys(previous),...Object.keys(next)])].flatMap(id=>{
      const from=previous[id],to=next[id];
      if(from===to || !from&&!to)return [];
      const fields=nativeObjectDifferences(from,to);
      return fields.length?[{surface,id,label:(to??from)!.label,fields}]:[];
    });
  });
}

/** Builds one atomic candidate. Every delta uses that object's own inherited values, after an optional preset. */
export function applyNativeObjectBatch(screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],ids:readonly string[],plan:NativeBatchPlan):NativeBatchResult{
  const selected=[...new Set(ids)];if(selected.length>256)throw new Error('一次最多选择256个原生对象。');
  const style:WebNativeObjectStyle|undefined=resolveNativeBatchSource(screens,plan)?.style;
  const devices=plan.device==='both'?['common','mobile'] as const:[plan.device==='mobile'?'mobile':'common'] as const;
  const skipped:{id:string;label:string;reason:string}[]=[],clamped:string[]=[],changes:NativeBatchChange[]=[];let candidate=screens;
  for(const id of selected){const object=objects.find(row=>row.id===id);if(!object||!isWebNativeObjectId(id)){skipped.push({id,label:object?.label??id,reason:'当前页面没有此对象'});continue;}
    const original=screens.objects?.[surface]?.[id];let row:WebNativeObjectAppearance={...original,part:object.part,label:object.label};
    const exception=plan.styleExceptions?.[id];
    if(style&&!exception?.keepObject){
      if(compatibleNativeStyle(style.part,object.part)){
        const noTextState=object.part==='text'&&plan.state!=='all'&&plan.state!=='normal'&&['appearance','all'].includes(plan.styleContent);
        if(noTextState)skipped.push({id,label:object.label,reason:'正文没有此按钮状态，未取用状态外观'});
        if(!noTextState||plan.styleContent==='all'){
          const options={contentScope:plan.styleContentScope??'all',content:noTextState?'layout' as const:plan.styleContent,devices:plan.device==='both'?'both' as const:'current' as const,device:plan.device==='mobile'?'mobile' as const:'desktop' as const,state:plan.state,replace:plan.styleReplace};
          let next=applyNativeObjectStyle(candidate,{surface,part:object.part,object},style,options);
          if(noTextState&&plan.styleContent==='all')next=applyNativeObjectStyle(next,{surface,part:object.part,object},style,{...options,content:'content'});
          row={...next.objects?.[surface]?.[id],part:object.part,label:object.label};if(plan.protect)row=restoreProtected(row,original,devices,plan);
          if(exception?.keepFields?.length)row=keepNativeStyleFields(row,original,exception.keepFields);
        }
      }else skipped.push({id,label:object.label,reason:'与来源类型不同，未取用预设；指定的通用参数仍可独立修改'});
    }
    // A row is present only in this temporary base; unmodified objects are never materialized.
    const base=writeObject(candidate,surface,object,row),effectiveBase={...base,objects:{...base.objects,[surface]:{...base.objects?.[surface],[id]:row}}};
    const next={...row};for(const device of devices){
      const contentKey=device==='mobile'?'mobileContent':'content',scope=plan.contentScope??'base';let contentWhole=next[contentKey];
      if(plan.contentPreset&&webNativeContentEditable(object.part)){
        if(plan.contentPreset==='save-states'&&!object.contentSources?.save)skipped.push({id,label:object.label,reason:'此对象没有存读档动作状态，未套用四态起点'});
        else{contentWhole=applyNativeContentPreset(contentWhole,plan.contentPreset,scope);if(plan.protect)contentWhole=mergeWebNativeContent(contentWhole,original?.[contentKey]);}
      }
      if(plan.contentPreset&&!webNativeContentEditable(object.part))skipped.push({id,label:object.label,reason:'此对象不支持文字内容起点，保持原生功能'});
      const content={...(scope==='base'?nativeContentBase(contentWhole):contentWhole?.states?.[scope])},owned=scope==='base'?nativeContentBase(original?.[contentKey]):original?.[contentKey]?.states?.[scope],effectiveContent=resolveWebNativeContent(mergeWebNativeContent(webNativePartContent(effectiveBase,surface,object.part,id,device==='mobile'),contentWhole),scope),supported=scope==='base'||Object.hasOwn(object.contentSources??{},scope);
      for(const [field,operation] of Object.entries(plan.content??{}) as [WebNativeContentField,NativeBatchField][]){
        if(!Object.hasOwn(WEB_NATIVE_CONTENT_LABELS,field))throw new Error('不支持的内容字段。');if(operation.mode==='keep'||operation.mode==='offset'&&operation.value===0)continue;
        if(!webNativeContentEditable(object.part)||!supported){skipped.push({id,label:object.label,reason:'此对象包含原生功能内容，请选择内部文字或按钮修改内容'});continue;}
        if(plan.protect&&owned?.[field]!==undefined){skipped.push({id,label:object.label,reason:`保留${WEB_NATIVE_CONTENT_LABELS[field]}的独立设置`});continue;}
        if(operation.mode==='inherit'){delete content[field];continue;}
        let value=operation.value;
        if(Object.hasOwn(WEB_NATIVE_CONTENT_NUMBERS,field)){const range=WEB_NATIVE_CONTENT_NUMBERS[field as keyof typeof WEB_NATIVE_CONTENT_NUMBERS],current=effectiveContent[field];value=numeric(operation,typeof current==='number'?current:range.fallback,range,clamped,object.label);}
        else if(operation.mode==='offset')throw new Error(`${WEB_NATIVE_CONTENT_LABELS[field]}不支持数值增减。`);
        if(!isWebNativeContent({[field]:value}))throw new Error(`请检查${WEB_NATIVE_CONTENT_LABELS[field]}的取值与长度。`);(content as Record<string,unknown>)[field]=value;
      }
      const binding=plan.contentBinding;
      if(binding&&binding.mode!=='keep'&&webNativeContentEditable(object.part)&&supported){
        if(plan.protect&&owned?.textBinding)skipped.push({id,label:object.label,reason:'保留已有变量文字绑定'});
        else if(binding.mode==='inherit')delete content.textBinding;
        else{if(!isWebNativeContent({textBinding:binding.value}))throw Error('请选择有效的变量文字绑定。');content.textBinding=structuredClone(binding.value!);}
      }
      contentWhole=replaceWebNativeContentScope(contentWhole,scope,Object.keys(content).length?content:undefined);
      if(contentWhole)next[contentKey]=contentWhole;else delete next[contentKey];
      const layoutKey=device==='mobile'?'mobileLayout':'layout',layout={...next[layoutKey]},inheritedLayout=webNativePartLayout(effectiveBase,surface,object.part,id,device==='mobile');
      for(const [field,operation] of Object.entries(plan.layout) as [NativeBatchLayoutField,NativeBatchField][]){if(!Object.hasOwn(NATIVE_BATCH_LAYOUT_FIELDS,field))throw new Error('不支持的排版字段。');if(operation.mode==='keep'||operation.mode==='offset'&&operation.value===0)continue;if(plan.protect&&original?.[layoutKey]?.[field]!==undefined){skipped.push({id,label:object.label,reason:`保留${device==='mobile'?'手机':'共用'}已独立设置的${NATIVE_BATCH_LAYOUT_FIELDS[field].label}`});continue;}if(operation.mode==='inherit')delete layout[field];else {if((field==='rowGap'||field==='columnGap')&&!['card','button','return'].includes(object.part)){skipped.push({id,label:object.label,reason:'当前类型没有内部行列排版，行列间隔保持'});continue;}const padding=webNativeObjectAppearance(effectiveBase,surface,id,device==='mobile').normal?.padding??0;layout[field]=numeric(operation,webNativeLayoutNumber(inheritedLayout,field,padding),NATIVE_BATCH_LAYOUT_FIELDS[field],clamped,object.label);}}
      for(const [field,operation] of Object.entries(plan.layoutChoices??{}) as [WebNativeLayoutChoiceField,NativeBatchField][]){if(!Object.hasOwn(NATIVE_BATCH_LAYOUT_CHOICES,field))throw new Error('不支持的排列字段。');if(operation.mode==='keep')continue;const meta=NATIVE_BATCH_LAYOUT_CHOICES[field];if(plan.protect&&original?.[layoutKey]?.[field]!==undefined){skipped.push({id,label:object.label,reason:`保留${meta.label}的独立设置`});continue;}if(operation.mode==='inherit'){delete layout[field];continue;}if(meta.container&&!['card','button','return'].includes(object.part)){skipped.push({id,label:object.label,reason:`当前类型不使用${meta.label}，此字段保持`});continue;}if(operation.mode!=='set'||typeof operation.value!=='string'||!Object.hasOwn(meta.values,operation.value))throw new Error(`请选择有效的${meta.label}。`);(layout as Record<string,unknown>)[field]=operation.value;}
      if(Object.keys(layout).length)next[layoutKey]=layout;else delete next[layoutKey];
      const appearance={...next[device]},effectiveAppearance=webNativeObjectAppearance(effectiveBase,surface,id,device==='mobile'),selectedStates=object.part==='text'?(plan.state==='normal'||plan.state==='all'?['normal'] as const:[]):plan.state==='all'?states:[plan.state];
      if(!selectedStates.length&&Object.values(plan.appearance).some(field=>field&&field.mode!=='keep'&&!(field.mode==='offset'&&field.value===0)))skipped.push({id,label:object.label,reason:'正文对象没有此按钮状态，外观保持；排版参数独立处理'});
      for(const state of selectedStates){const current={...appearance[state]};for(const [field,operation] of Object.entries(plan.appearance) as [NativeBatchStyleField,NativeBatchField][]){if(!Object.hasOwn(NATIVE_BATCH_NUMBER_STYLES,field)&&!Object.hasOwn(NATIVE_BATCH_TEXT_STYLES,field))throw new Error('不支持的外观字段。');if(operation.mode==='keep'||operation.mode==='offset'&&operation.value===0)continue;const label=(NATIVE_BATCH_TEXT_STYLES as Record<string,string>)[field]??(NATIVE_BATCH_NUMBER_STYLES as Record<string,{label:string}>)[field]?.label;if(plan.protect&&original?.[device]?.[state]?.[field]!==undefined){skipped.push({id,label:object.label,reason:`保留${device==='mobile'?'手机':'共用'}${label}的独立设置`});continue;}if(operation.mode==='inherit'){delete current[field];continue;}
        if(Object.hasOwn(NATIVE_BATCH_NUMBER_STYLES,field)){const range=NATIVE_BATCH_NUMBER_STYLES[field as NativeBatchNumberField];let value=effectiveAppearance[state]?.[field];if(value===undefined&&field==='fontSize'&&object.part==='text'){for(const parent of [...nativeObjectAncestors(objects,id)].reverse()){const parentBase={...effectiveBase,objects:{...effectiveBase.objects,[surface]:{...effectiveBase.objects?.[surface],[parent.id]:{...effectiveBase.objects?.[surface]?.[parent.id],part:parent.part,label:parent.label}}}},fontSize=webNativeObjectAppearance(parentBase,surface,parent.id,device==='mobile').normal?.fontSize;if(fontSize!==undefined){value=fontSize;break;}}}(current as Record<string,unknown>)[field]=numeric(operation,typeof value==='number'?value:range.fallback,range,clamped,object.label);}
        else {if(operation.mode==='offset')throw new Error(`${label}不支持数值增减。`);(current as Record<string,unknown>)[field]=operation.value;}
      }if(Object.keys(current).length)appearance[state]=current as WebLayoutComponentStyle;else delete appearance[state];}
      if(Object.keys(appearance).length)next[device]=appearance;else delete next[device];
    }
    const fields=nativeObjectDifferences(original,next);if(fields.length){candidate=writeObject(candidate,surface,object,next);changes.push({id,label:object.label,fields});}
  }
  if(!isWebPlayerScreens(candidate))throw new Error('请检查外观值和对象数量：颜色使用#RRGGBB，尺寸使用允许范围内的整数；当前页最多256个对象覆盖。');
  return {screens:candidate,changes,skipped,clamped};
}
