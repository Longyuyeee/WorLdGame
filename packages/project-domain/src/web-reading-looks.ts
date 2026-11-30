import type {WebPlayerSkin} from './web-player-skin';
import {isWebReadingObject,type WebReadingObjectTarget} from './web-player-reading-objects';
import type {WebLayoutComponentAppearance} from './web-layout-component-appearance';
export const WEB_READING_LOOK_TARGETS=['text','dialogue','name','indicator'] as const;
export type WebReadingLookTarget=typeof WEB_READING_LOOK_TARGETS[number];
export type WebReadingLooks={readonly [K in WebReadingLookTarget]?:WebLayoutComponentAppearance|null};
export const WEB_READING_LOOK_LABELS:Record<WebReadingLookTarget,string>={text:'正文字体与外观',dialogue:'对白窗体外观',name:'姓名字体与外观',indicator:'继续提示外观'};
export function isWebReadingLooks(value:unknown):value is WebReadingLooks {
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length>0&&Object.entries(value).every(([target,appearance])=>WEB_READING_LOOK_TARGETS.includes(target as WebReadingLookTarget)&&(appearance===null||isWebReadingObject({appearance},target as WebReadingObjectTarget)));
}
export function applyWebReadingLooks(skin:WebPlayerSkin,looks:WebReadingLooks):WebPlayerSkin {
 if(!isWebReadingLooks(looks))throw Error('阅读字体与窗体外观无效。');
 const objects={...skin.readingObjects};
 for(const target of WEB_READING_LOOK_TARGETS)if(Object.hasOwn(looks,target)){
  const {appearance:_old,...rest}=objects[target]??{},appearance=looks[target];
  objects[target]={...rest,...(appearance?{appearance:structuredClone(appearance)}:{})};
 }
 const {libraryOnly:_library,...active}=skin;return {...active,readingObjects:objects};
}
export function captureWebReadingLooks(skin:WebPlayerSkin,targets:readonly WebReadingLookTarget[]):WebReadingLooks {
 if(new Set(targets).size!==targets.length||targets.some(t=>!WEB_READING_LOOK_TARGETS.includes(t)))throw Error('阅读外观保存范围无效。');
 return Object.fromEntries(targets.map(target=>[target,structuredClone(skin.readingObjects?.[target]?.appearance??null)]));
}
export function webReadingLookFontReferences(looks:WebReadingLooks|undefined):readonly string[]{return [...new Set(Object.values(looks??{}).flatMap(appearance=>{const font=appearance?.normal?.font;return font?.startsWith('asset:')?[font.slice(6)]:[];}))];}
export function remapWebReadingLooks(looks:WebReadingLooks,replacement:(id:string)=>string):WebReadingLooks {
 return Object.fromEntries(Object.entries(looks).map(([target,appearance])=>{const font=appearance?.normal?.font;if(!font?.startsWith('asset:'))return [target,appearance];const mapped=replacement(font.slice(6));return [target,{...appearance,normal:{...appearance!.normal,font:mapped?`asset:${mapped}`:'sans'}}];}));
}
