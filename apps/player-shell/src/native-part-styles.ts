import {nativeLayoutDeclarations,nativeTextWrapDeclarations} from './native-layout-styles';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import {resolveWebSaveButtonLook,WEB_SAVE_BUTTON_SAMPLES,type WebButtonLooks,type WebLayoutComponentAppearance} from '@world-studio/project-domain';
import {webNativePartLayout,webNativeObjectAppearance,isWebNativeObjectId,WEB_NATIVE_PART_LABELS,WEB_NATIVE_REGION_SURFACES,isWebLayoutComponentAppearance,type WebNativePart,type WebLayoutComponentStyle,type WebLayoutVisualState,type WebPlayerScreens} from '@world-studio/project-domain';

const targets:Record<WebNativePart,string>={
 button:'[data-panel-region="primary"] button:not(.player-layout-component)',
 return:'[data-panel-region="secondary"] button:not(.player-layout-component)',
 card:'[data-panel-region="primary"] :is(.player-save-card,.player-history-record,.player-additional-content__item,.player-additional-content__replay>li,.player-additional-content__music>li,.player-additional-content__endings>li,fieldset)',
 text:'[data-panel-region] :is(h2,h3,p,legend)',
 input:'[data-panel-region="primary"] :is(input:not([type="checkbox"]):not([type="range"]),select,textarea)'
};
const states:Record<WebLayoutVisualState,string>={normal:'',selected:':is([aria-pressed="true"],[aria-selected="true"],[aria-current="page"],[data-selected="true"],.is-selected)',hover:':is(:hover,:focus-visible)',pressed:':active',disabled:':is(:disabled,[aria-disabled="true"],:disabled *)'};
const properties={color:'color',background:'background',borderColor:'border-color',fontSize:'font-size',fontWeight:'font-weight',align:'text-align',radius:'border-radius',padding:'padding',borderWidth:'border-width',opacity:'opacity',font:'font-family'} as const;
function declarations(style:WebLayoutComponentStyle,keepBackgroundImage=false):string {
 return Object.entries(style).flatMap(([key,value])=>{
  const property=keepBackgroundImage&&key==="background"?"background-color":properties[key as keyof typeof properties];if(!property)return [];
  const css=key==='font'?value==='inherit'?'var(--skin-font-ui)':`var(--layout-font-${String(value).replace('asset:','')},var(--skin-font-ui))`:typeof value==='number'?key==='opacity'?String(value/100):value+'px':String(value);
  return [`${property}:${css}!important`,...(key==='borderWidth'?['border-style:solid!important']:[])];
 }).join(';');
}
function nativeImages(style:WebLayoutComponentStyle,media:readonly PlayerMediaAssetSourceV1[]):string {
 if(!['imageAssetId','imageFit','frame'].some(k=>Object.hasOwn(style,k)))return '';
 const source=media.find(m=>m.assetId===style.imageAssetId&&['image/png','image/jpeg','image/webp'].includes(m.mimeType)),image=source?`url(${JSON.stringify(source.url)})`:'none',frame=style.frame;
 if(source&&frame?.enabled)return `background-image:none!important;border-style:solid!important;border-image-source:${image}!important;border-image-slice:${frame.top} ${frame.right} ${frame.bottom} ${frame.left} fill!important;border-image-width:${frame.top}px ${frame.right}px ${frame.bottom}px ${frame.left}px!important;border-image-repeat:stretch!important`;
 return `border-image-source:none!important;background-image:${image}!important;background-size:${style.imageFit==='cover'?'cover':style.imageFit==='contain'?'contain':'100% 100%'}!important;background-position:center!important;background-repeat:no-repeat!important`;
}

export function playerButtonLookStyles(looks:WebButtonLooks,media:readonly PlayerMediaAssetSourceV1[]):string {
 const rules:string[]=[];
 const variants:{target:"titleStart"|"saveAction";appearance:WebLayoutComponentAppearance|undefined;match:string}[]=[
  {target:"titleStart",appearance:looks.titleStart?.appearance,match:""},
 ];
 if(looks.saveScopes){
   for(const {kind,action} of WEB_SAVE_BUTTON_SAMPLES){
    variants.push({target:"saveAction",appearance:resolveWebSaveButtonLook(looks,{kind,action}).appearance,
      match:`[data-save-look-kind="${kind}"][data-save-look-action="${action}"]`});
   }
 }else variants.push({target:"saveAction",appearance:looks.saveAction?.appearance,match:""});
 for(const {target,appearance,match} of variants){
  if(!appearance)continue;
  const root='.player-shell:not([data-settings-high-contrast="true"])';
  const button=target==="saveAction"?'.player-save-card[data-save-slot] button[data-native-object][data-native-part][type=button]':'button[data-title-start]';
  const selector=`${button}[data-button-look="${target}"]${match}`;
  for(const state of ["normal","hover","pressed","disabled"] as const){
   const style=appearance[state];
   if(!style)continue;
   const visual={...appearance.normal,...style};
   const css=[declarations(style,true),nativeImages(visual,media)].filter(Boolean).join(';');
   if(!css)continue;
   const removeBuiltInGradient=target==="titleStart"&&style.background!==undefined&&visual.imageAssetId===undefined;
   const withoutGradient=(suffix:string,match:string)=>removeBuiltInGradient
     ? `${root}:not([data-player-theme])${suffix} ${selector}${match}{background-image:none!important}`:"";
   if(state==="normal"){rules.push(`${root} ${selector}{${css}}`,withoutGradient("",""));continue;}
   const live=state==="hover"?":is(:hover,:focus-visible):not(:disabled)":state==="pressed"?":active:not(:disabled)":":disabled";
   const preview=declarations(visual,true);
   rules.push(`${root}:not([data-button-look-preview^="${target}:"]) ${selector}${live}{${css}}`);
   rules.push(`${root}[data-button-look-preview="${target}:${state}"] ${selector}{${preview};${nativeImages(visual,media)}}`);
   rules.push(withoutGradient(`:not([data-button-look-preview^="${target}:"])`,live),withoutGradient(`[data-button-look-preview="${target}:${state}"]`,""));
  }
 }
 return rules.join("\n");
}
/** Validated author fields only. Unset properties never reset the native control. */
export function nativePartStyles(screens:WebPlayerScreens|undefined,media:readonly PlayerMediaAssetSourceV1[]=[]):string {
 const rules:string[]=[];
 for(const surface of WEB_NATIVE_REGION_SURFACES){
 const entries=[...(Object.keys(WEB_NATIVE_PART_LABELS) as WebNativePart[]).map(part=>({part,id:'',row:screens?.parts?.[surface]?.[part]})),...Object.entries(screens?.objects?.[surface]??{}).filter(([id])=>isWebNativeObjectId(id)).map(([id,row])=>({part:row.part,id,row:{common:webNativeObjectAppearance(screens!,surface,id),mobile:webNativeObjectAppearance(screens!,surface,id,true)}}))];
 for(const {part,id,row} of entries){if(!row)continue;
  const root='.player-shell',panel=`[data-native-surface="${surface}"]:is([data-panel-layout],[data-native-object-layout])`,target=`${root} ${panel} ${id?`[data-native-object][data-native-object][data-native-object][data-native-object="${id}"]`:targets[part]}`;
  const rule=(selector:string,style:WebLayoutComponentStyle|undefined,effective:WebLayoutComponentStyle=style??{})=>{
   if(!style||!isWebLayoutComponentAppearance({normal:style},part!=='text'))return '';
   const body=[declarations(style),nativeImages(effective,media)].filter(Boolean).join(';');if(!body)return '';
   const text=Object.keys(style).filter(k=>['color','fontSize','fontWeight','font','align'].includes(k)).map(k=>`${properties[k as keyof typeof properties]}:inherit!important`).join(';');
   const nativeText=id?Object.keys(style).filter(k=>['color','fontSize','fontWeight','font','align'].includes(k)).map(k=>`${selector} :is(h2,h3,p,strong,span,small,time,label,legend)[data-native-object]:not([data-native-own-text~="${k}"]):not(button *,input *,select *){${properties[k as keyof typeof properties]}:inherit!important}`).join(''):'';
   return `${selector}{${body}}${text?`${selector} :is(p,strong,span,small,time,label,legend):not(button *,input *,select *)${id?':not([data-native-object])':''}{${text}}`:''}${nativeText}`;
  };
  for(const state of Object.keys(states) as WebLayoutVisualState[]){
   rules.push(rule(target+states[state],row.common?.[state],{...row.common?.normal,...row.common?.[state]}));
   const mobile=rule(target+states[state],row.mobile?.[state],{...row.common?.normal,...row.mobile?.normal,...row.common?.[state],...row.mobile?.[state]});if(mobile)rules.push(`@media(max-width:800px),(max-height:480px){${mobile}}`);
  }
  const dimensions=(mobile:boolean)=>{
   const layout=webNativePartLayout(screens!,surface,part,id||undefined,mobile),css=nativeLayoutDeclarations(layout);if(!css)return '';
   // Geometry stays independent of hover/pressed padding shorthands.
   const geometry=target+':is(*,[data-native-part]):is(*,[data-native-part])';
   let result=`${geometry}{${css};box-sizing:border-box!important;max-width:100%!important}`;
   const local=id?`[data-native-object][data-native-object][data-native-object="${id}"]`:`:where(${targets[part]})`;
   if(layout.textWrap)result+=`${root} ${panel} ${local} :where(p,strong,span,small,time,label,legend){${nativeTextWrapDeclarations(layout.textWrap)}}`;
   if(layout.alignItems){const parent=id?`[data-native-object][data-native-object][data-native-object][data-native-object][data-native-object="${id}"]`:`:where(${targets[part]})`;result+=`${root} ${panel} ${parent}>:where(*){align-self:auto!important}`;}
   return result;
  };
  rules.push(dimensions(false));const mobileDimensions=dimensions(true);if(mobileDimensions)rules.push(`@media(max-width:800px),(max-height:480px){${mobileDimensions}}`);
  // State previews are visual only and never invoke the native actions.
  for(const state of Object.keys(states).filter(s=>s!=='normal') as WebLayoutVisualState[]){
   const selected=target.replace(root,`${root}[data-native-preview="${id?'object:'+id:part}:${state}"]`),common={...row.common?.normal,...row.common?.[state]},mobile={...row.common?.normal,...row.mobile?.normal,...row.common?.[state],...row.mobile?.[state]};
   rules.push(rule(selected,common),`${selected}{pointer-events:none!important}`);
   rules.push(`@media(max-width:800px),(max-height:480px){${rule(selected,mobile)}}`);
  }
  rules.push(`${target.replace(root,root+'[data-settings-high-contrast="true"]')}{color:#fff!important;background:#000!important;border-color:#fff!important;opacity:1!important;background-image:none!important;border-image-source:none!important}`);
 }}
 return rules.join('\n');
}

export function nativePartPreviewBlocks(target:EventTarget|null,preview:{componentId:string;state:string}|undefined):boolean {
 if(!preview||preview.state==='normal'||!preview.componentId.startsWith('native_')||!(target instanceof Element))return false;
 if(preview.componentId.startsWith('native_object:')){const id=preview.componentId.slice(14);return isWebNativeObjectId(id)&&!!target.closest(`[data-native-object="${id}"]`);}
 const part=preview.componentId.slice(7) as WebNativePart;
 return !!targets[part]&&!!target.closest(targets[part]);
}
