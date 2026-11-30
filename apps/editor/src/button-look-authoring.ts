import {
  resolveWebReadingToolbarButton,resolveWebSaveButtonLook,webSaveButtonLocalLook,withWebSaveButtonLook,
  WEB_SAVE_BUTTON_DEFAULT_SCOPE,WEB_READING_TOOLBAR_STATES,
  type WebButtonLook,type WebButtonLookPreset,type WebLayoutComponentAppearance,type WebPlayerSkin,
  type WebLayoutVisualState,type WebReadingToolbarState,type WebSaveButtonScope,
} from "@world-studio/project-domain";

export const BUTTON_LOOK_TARGETS={titleStart:"标题开始按钮",menu:"阅读菜单按钮",artwork:"欣赏画面按钮",saveAction:"存读档槽位按钮"} as const;
export type ButtonLookTarget=keyof typeof BUTTON_LOOK_TARGETS;
export const BUTTON_LOOK_FIELDS={color:"文字颜色",background:"底色",borderColor:"边框颜色",font:"字体",fontSize:"字号",fontWeight:"字重",align:"文字对齐",radius:"圆角",
  padding:"内边距",borderWidth:"边框宽度",opacity:"不透明度",imageAssetId:"底图",imageFit:"图片适配",frame:"九宫格"} as const;
export const BUTTON_FEEDBACK_LABELS={hover:"悬停反馈",click:"点击反馈"} as const;
export const BUTTON_FEEDBACK_PHASES=["hover","click"] as const;
const states=WEB_READING_TOOLBAR_STATES;

function localLook(skin:WebPlayerSkin,target:ButtonLookTarget,scope:WebSaveButtonScope):WebButtonLook {
  return target==="menu"||target==="artwork" ? skin.readingToolbar?.buttons?.[target]??{}
    : target==="saveAction"?webSaveButtonLocalLook(skin.buttonLooks,scope)??{}:skin.buttonLooks?.titleStart??{};
}

export function buttonLookSource(skin:WebPlayerSkin,target:ButtonLookTarget,scope=WEB_SAVE_BUTTON_DEFAULT_SCOPE):WebButtonLook {
  if(target==="menu"||target==="artwork")return resolveWebReadingToolbarButton(skin.readingToolbar?.buttons,target);
  const local=target==="saveAction"?resolveWebSaveButtonLook(skin.buttonLooks,scope):localLook(skin,target,scope);
  const defaults:WebLayoutComponentAppearance|undefined=target==="titleStart"?{normal:{radius:skin.title.actionRadius??skin.title.buttonRadius}}
    : skin.layout?.save?.enabled ? skin.screens?.parts?.save?.button?.common : undefined;
  return {...local,appearance:Object.fromEntries(states.flatMap(state=>{
    const common=defaults?.[state], own=local.appearance?.[state];
    return common||own?[[state,{...common,...own}]]:[];
  }))};
}

export function applyButtonLookFields(skin:WebPlayerSkin,target:ButtonLookTarget,state:WebReadingToolbarState,look:WebButtonLook,scope=WEB_SAVE_BUTTON_DEFAULT_SCOPE):WebPlayerSkin {
  const old=localLook(skin,target,scope);
  const style=look.appearance?.[state];
  const sameValues=(patch:Record<string,unknown>|undefined,base:Record<string,unknown>|undefined)=>Object.entries(patch??{}).every(([key,value])=>
    JSON.stringify(value)===JSON.stringify(base?.[key]));
  if(sameValues(style,old.appearance?.[state])&&sameValues(look.feedback,old.feedback))return skin;
  const next={...old,...(style?{appearance:{...old.appearance,[state]:{...old.appearance?.[state],...style}}}:{}),
    ...(look.feedback?{feedback:{...old.feedback,...look.feedback}}:{})};
  if(target==="menu"||target==="artwork")return {...skin,readingToolbar:{...skin.readingToolbar,buttons:{...skin.readingToolbar?.buttons,[target]:next}}};
  if(target==="saveAction")return {...skin,buttonLooks:withWebSaveButtonLook(skin.buttonLooks,scope,next)};
  return {...skin,buttonLooks:{...skin.buttonLooks,[target]:next}};
}

export function withButtonLookLibrary(skin:WebPlayerSkin,presets:readonly WebButtonLookPreset[],favoriteIds=skin.buttonLooks?.favoritePresetIds??[]):WebPlayerSkin {
  const {buttonLooks,...rest}=skin;
  const {presets:_previous,favoritePresetIds:_favorites,...looks}=buttonLooks??{};
  const favoritePresetIds=favoriteIds.filter(id=>presets.some(row=>row.id===id));
  return presets.length ? {...rest,buttonLooks:{...looks,presets,...(favoritePresetIds.length?{favoritePresetIds}:{})}}
    : Object.keys(looks).length ? {...rest,buttonLooks:looks} : rest;
}

export function buttonLookStateFields(look:WebButtonLook|undefined,state:WebLayoutVisualState){
  return {...look?.appearance?.normal,...look?.appearance?.[state]};
}

export function selectButtonLookFields(look:WebButtonLook|undefined,from:WebLayoutVisualState,to:WebLayoutVisualState,fields:ReadonlySet<string>):WebButtonLook {
  const style=Object.fromEntries(Object.entries(buttonLookStateFields(look,from)).filter(([key])=>fields.has(key)));
  const feedback=Object.fromEntries(BUTTON_FEEDBACK_PHASES.flatMap(phase=>{
    const cue=look?.feedback?.[phase];return fields.has(phase)&&cue?[[phase,cue]]:[];
  }));
  return {...(Object.keys(style).length?{appearance:{[to]:style}}:{}),...(Object.keys(feedback).length?{feedback}:{})};
}
