import type {WebLayoutVisualState,WebPlayerScreens} from '@world-studio/project-domain';
import {applyNativeObjectStyle,captureNativeObjectStyle,type NativeStyleTarget} from './native-object-styles';
export type NativeObjectTask='content'|'layout'|'style'|'reuse';

/** Transfer only authored effective fields in this task; never copy actions or runtime values. */
export function copyNativeTaskToDevice(screens:WebPlayerScreens,target:NativeStyleTarget,device:'desktop'|'mobile',task:'layout'|'style',state:WebLayoutVisualState):WebPlayerScreens{
 const style=captureNativeObjectStyle(screens,target,'native_device_copy','当前任务');
 const {common,mobile,layout,mobileLayout,...rest}=style;
 const appearance=device==='mobile'?mobile:common,geometry=device==='mobile'?mobileLayout:layout;
 // Use the resolved source as the common layer for either destination, avoiding a second phone merge.
 const fields={...rest,...(appearance?{common:appearance}:{}),...(geometry?{layout:geometry}:{})};
 return applyNativeObjectStyle(screens,target,fields,{content:task==='layout'?'layout':'appearance',devices:'current',device:device==='mobile'?'desktop':'mobile',state,replace:true});
}
export function resetNativeTask(screens:WebPlayerScreens,target:NativeStyleTarget,device:'desktop'|'mobile',task:'layout'|'style',state:WebLayoutVisualState):WebPlayerScreens{
 return applyNativeObjectStyle(screens,target,{id:'native_task_reset',name:'恢复继承',part:target.part},{content:task==='layout'?'layout':'appearance',devices:'current',device,state,replace:true});
}
