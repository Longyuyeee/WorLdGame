import { CHOICE_STATE_REUSE_FIELDS, applyChoiceStateFields } from "./choice-state-reuse";
import { applyWebReadingTextMotionFields, isWebReadingObject, webReadingObjectHasNativeMotion, webReadingObjectHasReadingTiming, webReadingObjectHasChoiceTiming, WEB_READING_REVEAL_ORIGINS, isWebReadingEmphasisStyle, type WebReadingEmphasisRule, type WebReadingEmphasisStyle, type WebReadingObject, type WebReadingObjectTarget } from "@world-studio/project-domain";

export const READING_EFFECT_FIELDS={stroke:"文字描边",shadow:"文字阴影",textEntrance:"正文整段入场",revealEffect:"逐字出现方式",revealInterval:"逐字间隔",revealDuration:"单字动效时长",rhythm:"标点与换行停顿",revealGroup:"文字出现分组",revealOrder:"文字出现顺序",revealGroupInterval:"文字组间隔",revealPhrases:"短语分组与局部表现",revealX:"单字入场横向位移",revealY:"单字入场纵向位移",revealScale:"单字入场缩放",revealRotate:"单字入场旋转",revealBlur:"单字入场模糊",revealOpacity:"单字入场起始不透明度",revealOrigin:"单字旋转与缩放中心",revealEasing:"单字入场缓动",motionEffect:"连续动效类型",motionAmplitude:"连续动效幅度",motionPeriod:"连续动效周期",motionStagger:"相邻字错开",motionStart:"连续动效开始时机",motionDelay:"连续动效延迟",motionRepeat:"连续动效播放次数",emphasis:"重点词匹配规则",entrance:"入场效果",duration:"入场时长",distance:"入场距离",stagger:"选项序列入场",feedback:"选项交互与退场",choiceButtonStateMotion:"按钮各状态独立动作",nativeMotion:"对象进入、强调与退出",nativeEntrance:"对象进入阶段",nativeEmphasis:"对象强调阶段",nativeExit:"对象退出阶段",nativeTiming:"阅读触发时机",nativeChoiceTiming:"分支状态联动规则",...CHOICE_STATE_REUSE_FIELDS,choiceOptionStates:"具体选项的局部状态覆盖"} as const;
export type ReadingEffectField=keyof typeof READING_EFFECT_FIELDS;
export const TEXT_EFFECT_FIELDS:readonly ReadingEffectField[]=["stroke","shadow","textEntrance","revealEffect","revealInterval","revealDuration","rhythm","revealGroup","revealOrder","revealGroupInterval","revealPhrases","revealX","revealY","revealScale","revealRotate","revealBlur","revealOpacity","revealOrigin","revealEasing","motionEffect","motionAmplitude","motionPeriod","motionStagger","motionStart","motionDelay","motionRepeat","emphasis"];
export const WORD_EFFECT_FIELDS={bold:"加粗",underline:"下划线",color:"文字颜色",background:"标记底色",motionEffect:"连续动效类型",motionAmplitude:"连续动效幅度",motionPeriod:"连续动效周期",motionStagger:"相邻字错开",motionStart:"连续动效开始时机",motionDelay:"连续动效延迟",motionRepeat:"连续动效播放次数"} as const;
export type WordEffectField=keyof typeof WORD_EFFECT_FIELDS;
export type ReadingObjectPreview=(object:WebReadingObject|undefined,label?:string)=>void;
const revealFields={revealEffect:"effect",revealInterval:"interval",revealDuration:"duration",rhythm:"rhythm",revealGroup:"group",revealOrder:"order",revealGroupInterval:"groupInterval",revealPhrases:"phrases",revealX:"x",revealY:"y",revealScale:"scale",revealRotate:"rotate",revealBlur:"blur",revealOpacity:"arrivalOpacity",revealOrigin:"arrivalOrigin",revealEasing:"easing"} as const;
const motionFields={motionEffect:"effect",motionAmplitude:"amplitude",motionPeriod:"period",motionStagger:"stagger",motionStart:"start",motionDelay:"delay",motionRepeat:"repeat"} as const;
const clone=<T,>(value:T):T=>structuredClone(value);

export function readingMotionFields(target:WebReadingObjectTarget):readonly ReadingEffectField[] {
  return target === "text"?TEXT_EFFECT_FIELDS.filter(p=>p !== "stroke" && p !== "shadow"):["entrance","duration","distance",...(webReadingObjectHasNativeMotion(target)?["nativeEntrance","nativeEmphasis","nativeExit"] as const:[]),...(webReadingObjectHasReadingTiming(target)?["nativeTiming"] as const:[]),...(webReadingObjectHasChoiceTiming(target)?["nativeChoiceTiming",...Object.keys(CHOICE_STATE_REUSE_FIELDS) as (keyof typeof CHOICE_STATE_REUSE_FIELDS)[]] as const:[]),...(target === "choiceNumber"?["stagger","choiceOptionStates"] as const:[]),...(target === "choice"?["stagger","feedback","choiceButtonStateMotion"] as const:[])];
}
function motionSelection(target:WebReadingObject["textMotion"],source:WebReadingObject["textMotion"],fields:ReadonlySet<string>,keep:boolean):WebReadingObject["textMotion"] {
  const chosen=Object.entries(motionFields).filter(([key])=>fields.has(key)).map(([,key])=>key);
  return applyWebReadingTextMotionFields(target,source,chosen,keep);
}
/** Missing selected optional fields explicitly restore inheritance, unless keep is requested. */
export function applyReadingEffectFields(current:WebReadingObject,source:WebReadingObject,fields:readonly ReadingEffectField[],target:WebReadingObjectTarget="text",keep=false):WebReadingObject {
  const allowed=target === "text"?TEXT_EFFECT_FIELDS:[...(target === "dialogue"?[]:["stroke","shadow"] as const),...readingMotionFields(target),...(webReadingObjectHasNativeMotion(target)?["nativeMotion"] as const:[])],chosen=new Set<string>(fields);
  if(!fields.length || fields.some(p=>!allowed.includes(p)))throw Error("请为当前对象选择至少一项适用参数。");
  if(!isWebReadingObject(source,target))throw Error("来源参数无效，当前草稿保持。");
  const next:Record<string,unknown>=clone(current),typography={...current.typography};
  for(const key of ["stroke","shadow"] as const)if(chosen.has(key)){if(source.typography?.[key])Object.assign(typography,{[key]:clone(source.typography[key])});else if(!keep)delete typography[key];}
  if(chosen.has("stroke") || chosen.has("shadow")){if(Object.keys(typography).length)next.typography=typography;else delete next.typography;}
  const revealChosen=Object.entries(revealFields).filter(([key])=>chosen.has(key));
  if(revealChosen.length){
    const resetKeys = ["effect", "interval", "duration", "rhythm", ...Object.keys(current.reveal ?? {})];
    const covered = new Set(revealChosen.map(([, key]) => key));
    if(!source.reveal && !keep && resetKeys.every(key=>covered.has(key as typeof revealFields[keyof typeof revealFields])))delete next.reveal;
    else if(source.reveal){
      const reveal:Record<string,unknown>={...(current.reveal ?? {effect:"typewriter",interval:40,duration:220})};
      for(const [,key] of revealChosen){if(source.reveal[key] !== undefined)reveal[key]=clone(source.reveal[key]);else if(!keep)delete reveal[key];}next.reveal=reveal;
    }else if(!keep && revealChosen.some(([,key])=>["effect","interval","duration"].includes(key)))throw Error("来源未设置逐字呈现；可取用全部已设置的逐字呈现参数恢复继承，或只叠加已设置参数。");
    else if(!keep && current.reveal){const reveal:Record<string,unknown>={...current.reveal};for(const [,key] of revealChosen)delete reveal[key];next.reveal=reveal;}
  }
  if(Object.keys(motionFields).some(p=>chosen.has(p))){const motion=motionSelection(current.textMotion,source.textMotion,chosen,keep);if(motion)next.textMotion=motion;else delete next.textMotion;}
  for(const key of ["emphasis","textEntrance","entrance","duration","distance","stagger","feedback","choiceOptionStates","choiceButtonStateMotion"] as const)if(chosen.has(key)){if(source[key] !== undefined)next[key]=clone(source[key]);else if(!keep)delete next[key];}
  if(chosen.has("nativeMotion")){if(source.motion !== undefined)next.motion=clone(source.motion);else if(!keep)delete next.motion;}
  const nativePhases={nativeEntrance:"entrance",nativeEmphasis:"emphasis",nativeExit:"exit"} as const;
  if(Object.keys(nativePhases).some(key=>chosen.has(key))){
    let motion=current.motion===undefined?undefined:clone(current.motion);
    for(const key of Object.keys(nativePhases) as (keyof typeof nativePhases)[])if(chosen.has(key)){
      const phase=nativePhases[key];
      if(source.motion?.[phase])motion={...motion,[phase]:clone(source.motion[phase])};
      else if(!keep && motion)delete (motion as Record<string,unknown>)[phase];
    }
    if(motion !== undefined)next.motion=motion;else if(source.motion !== undefined)next.motion={};
  }
  if(chosen.has("nativeTiming")){if(source.motionTiming)next.motionTiming=clone(source.motionTiming);else if(!keep)delete next.motionTiming;}
  if(chosen.has("nativeChoiceTiming")){if(source.choiceMotionTiming)next.choiceMotionTiming=clone(source.choiceMotionTiming);else if(!keep)delete next.choiceMotionTiming;}
  const withStates=applyChoiceStateFields(next as WebReadingObject,source,chosen,keep);
  if(!isWebReadingObject(withStates,target))throw Error("组合后的参数无效，请先修正当前对象或调整取用范围。");
  return withStates;
}
export function applyWordEffectFields(current:WebReadingEmphasisRule,source:WebReadingEmphasisStyle,fields:readonly WordEffectField[],keep=false):WebReadingEmphasisRule {
  if(!fields.length || fields.some(key=>!Object.hasOwn(WORD_EFFECT_FIELDS,key)))throw Error("请至少勾选一项重点词参数。");
  if(!isWebReadingEmphasisStyle(source))throw Error("重点词来源参数无效。");
  const next={...clone(current)},chosen=new Set(fields);
  for(const key of ["bold","underline","color","background"] as const)if(chosen.has(key)){if(source[key] !== undefined)Object.assign(next,{[key]:source[key]});else if(!keep && (key === "color" || key === "background"))delete next[key];}
  const motion=motionSelection(current.motion,source.motion,chosen,keep);if(motion)next.motion=motion;else delete next.motion;
  if(!isWebReadingEmphasisStyle({bold:next.bold,underline:next.underline,...(next.color?{color:next.color}:{}),...(next.background?{background:next.background}:{}),...(next.motion?{motion:next.motion}:{})}))throw Error("重点词组合无效，请修正后再取用。");
  return next;
}

const labels:Record<string,string>={appearance:"局部外观",normal:"默认",hover:"悬停",pressed:"按下",selected:"选中",disabled:"禁用",font:"字体",fontSize:"字号",fontWeight:"字重",align:"对齐",color:"颜色",background:"底色",borderColor:"边框色",borderWidth:"边框宽度",radius:"圆角",padding:"内边距",opacity:"不透明度",arrivalOpacity:"起始不透明度",arrivalOrigin:"旋转与缩放中心",imageAssetId:"图片",imageFit:"图片适应",typography:"文字装饰",stroke:"描边",shadow:"阴影",width:"宽度",x:"横向",y:"纵向",blur:"模糊",group:"出现分组",phrases:"短语分组",parts:"文字组",value:"局部表现",groupInterval:"组间隔 ms",reveal:"逐字呈现",effect:"效果",interval:"间隔 ms",duration:"时长 ms",scale:"缩放 %",rotate:"旋转 °",rhythm:"标点停顿",comma:"逗号 ms",sentence:"句末 ms",newline:"换行 ms",textMotion:"连续文字",textEntrance:"正文整段入场",period:"周期 ms",amplitude:"幅度 px",stagger:"错开",emphasis:"重点词",phrase:"词语",enabled:"启用",match:"匹配范围",bold:"加粗",underline:"下划线",motion:"动效",motionTiming:"阅读触发",choiceMotionTiming:"分支状态联动",choiceStateMotion:"各状态效果",choiceOptionStates:"具体选项覆盖",choiceOptionLooks:"具体选项外观",format:"格式",size:"尺寸",gap:"间距",side:"位置",display:"显示方式",sceneId:"场景",choiceId:"分支",optionId:"选项",states:"各状态",priority:"优先级",cue:"视觉阶段",focus:"焦点",current:"高亮",idle:"空闲",when:"开始时机",replay:"重播范围",stop:"不再满足时",entrance:"入场方式",distance:"入场距离 px",delay:"延迟 ms",order:"顺序",feedback:"交互与退场",exit:"退场",click:"点击",preset:"预设",strength:"强度",easing:"缓动",repeats:"次数",repeat:"播放次数",start:"开始时机",mode:"组合方式",trigger:"触发",stopOn:"停止条件",retrigger:"再次触发",effects:"效果项",name:"名称",finish:"结束方式",content:"提示内容",indicator:"继续提示",number:"编号",prompt:"提问"};
const values:Record<string,string>={"line-start":"本句开始时","after-glyph":"每字出现后","after-line":"全文显示后",character:"逐字",word:"按词",sentence:"按句",center:"从中间展开",edges:"从两端汇入",together:"同时出现",instant:"立即显示",typewriter:"打字机",custom:"自定单字入场",fade:"柔和淡入",rise:"向上浮现",scale:"轻盈放大",none:"静止",wave:"波浪文字",float:"轻轻浮动",shake:"轻颤强调",glow:"柔光呼吸",forward:"顺序",reverse:"逆序",all:"全部匹配",first:"首次匹配",parallel:"同时播放",sequence:"依次播放"};
function flat(value:unknown,prefix="",result:Record<string,string>={}):Record<string,string>{
  if(value && typeof value === "object"){for(const [key,v] of Object.entries(value)){if(key !== "id")flat(v,prefix?`${prefix}.${key}`:key,result);}}
  else if(prefix.startsWith("choiceMotionTiming.") && value !== undefined){const timingLabels:Record<string,Record<string,string>>={when:{appear:"分支出现后",engaged:"悬停或键盘焦点",hover:"鼠标悬停时",focus:"键盘焦点时",current:"当前高亮项"},replay:{once:"本次分支出现一次",each:"每次重新满足或切换对应项"},stop:{unmatch:"不满足立即停止",keep:"继续播放"},retrigger:{restart:"从头重播",ignore:"忽略本次"}};result[prefix]=timingLabels[prefix.split(".")[1]!]![String(value)] ?? String(value);}
  else if(prefix.startsWith("motionTiming.") && value !== undefined){const timingLabels:Record<string,Record<string,string>>={when:{appear:"对象出现后","text-ready":"全文显示后","page-read":"本段已读到底后",auto:"自动阅读开启时"},replay:{once:"本次出现一次",line:"每句满足一次",each:"每次重新满足"},stop:{unmatch:"不满足立即停止",keep:"继续播放"},retrigger:{restart:"从头重播",ignore:"忽略本次"}};result[prefix]=timingLabels[prefix.split(".")[1]!]![String(value)] ?? String(value);}
  else if(prefix.endsWith(".arrivalOpacity") && typeof value === "number") result[prefix]=`${value}%`;
  else if(prefix.endsWith(".arrivalOrigin") && typeof value === "string") result[prefix]=WEB_READING_REVEAL_ORIGINS[value as keyof typeof WEB_READING_REVEAL_ORIGINS] ?? value;
  else if(value !== undefined)result[prefix]=typeof value === "boolean"?(value?"开启":"关闭"):typeof value === "number"&&!Number.isFinite(value)?"待修正":values[String(value)] ?? String(value);
  return result;
}
export const readingEffectFieldLabel=(path:readonly string[])=>path.map(key=>/^\d+$/u.test(key)?`第${Number(key)+1}项`:labels[key] ?? key).join(" · ");
export function readingEffectChanges(current:unknown,next:unknown){const a=flat(current),b=flat(next);return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k] !== b[k]).map(key=>({label:readingEffectFieldLabel(key.split(".")),before:a[key] ?? "继承／未设置",after:b[key] ?? "继承／未设置"}));}
