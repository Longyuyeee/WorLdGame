import {mergeWebNativeContent,replaceWebNativeContentScope,type WebNativeContent,type WebNativeContentScope} from '@world-studio/project-domain';
export const NATIVE_CONTENT_PRESETS=[{id:'native-mark',name:'原文加标记',description:'跟随游戏原文，在前面加一枚星形标记。'},{id:'save-states',name:'存读档四态',description:'保存、确认覆盖、读取分别用文案；处理中跟随原文。保留图标与其他参数。'},{id:'icon-entry',name:'图标入口',description:'有图标时只显示图标，并保留可阅读名称；没有图标仍显示文字。'}] as const;
export function applyNativeContentPreset(content:WebNativeContent|undefined,id:string,scope:WebNativeContentScope='base'):WebNativeContent|undefined{
 if(id==='save-states')return mergeWebNativeContent(content,{states:{save:{mode:'custom',text:'保存此刻'},confirm:{mode:'custom',text:'确认覆盖'},load:{mode:'custom',text:'继续旅程'},busy:{mode:'native'}}});
 const own=scope==='base'?content:content?.states?.[scope],patch=id==='native-mark'?{mode:'native' as const,prefix:'✦ ',suffix:''}:id==='icon-entry'?{iconOnly:true}:null;
 if(!patch)throw Error('请选择有效的内容起点。');
 const {states:_states,...base}=own??{};return replaceWebNativeContentScope(content,scope,{...base,...patch});
}
