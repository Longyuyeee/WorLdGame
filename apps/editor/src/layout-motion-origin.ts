import { WEB_LAYOUT_MOTION_TRACKS,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { layoutMotionStagePose,setLayoutMotionStageValue,type LayoutMotionEndpoint,type LayoutMotionStageGeometry,type LayoutMotionStagePoint } from "./layout-motion-stage";
import type { LayoutMotionPose } from "./layout-motion-sampling";
export const layoutMotionOrigin=(custom:WebLayoutMotionCustom)=>custom.origin ?? {x:50,y:50};
export function layoutMotionOriginPoint(g:LayoutMotionStageGeometry,custom:WebLayoutMotionCustom,pose:LayoutMotionPose):LayoutMotionStagePoint {
 const origin=layoutMotionOrigin(custom),dx=(origin.x-50)/100*g.width,dy=(origin.y-50)/100*g.height,a=pose.rotate*Math.PI/180,s=pose.scale/100;
 return {x:g.center.x+s*(dx*Math.cos(a)-dy*Math.sin(a)),y:g.center.y+s*(dx*Math.sin(a)+dy*Math.cos(a))};
}
/** The origin belongs to the whole effect; optional compensation affects only the selected endpoint. */
export function setLayoutMotionOrigin(custom:WebLayoutMotionCustom,x:number,y:number,options?:{readonly endpoint:LayoutMotionEndpoint;readonly geometry:LayoutMotionStageGeometry;readonly keepPicture:boolean}):WebLayoutMotionCustom {
 if(![x,y].every(Number.isFinite))throw Error("请输入有效的动作中心。");
 const origin={x:Math.round(Math.max(0,Math.min(100,x))*1000)/1000,y:Math.round(Math.max(0,Math.min(100,y))*1000)/1000},old=layoutMotionOrigin(custom);
 if(origin.x === old.x && origin.y === old.y)return custom;
 let next:WebLayoutMotionCustom={...custom,origin};
 if(options?.keepPicture){const {geometry:g,endpoint}=options;if(g.width<=0 || g.height<=0 || ![g.width,g.height].every(Number.isFinite))throw Error("等待真实组件定位后，再保持画面调整中心。");
  const p=layoutMotionStagePose(custom,endpoint),a=p.rotate*Math.PI/180,s=p.scale/100,dx=(origin.x-old.x)/100*g.width,dy=(origin.y-old.y)/100*g.height;
  const values={x:p.x+(s*(dx*Math.cos(a)-dy*Math.sin(a))-dx)/g.width*100,y:p.y+(s*(dx*Math.sin(a)+dy*Math.cos(a))-dy)/g.height*100};
  for(const key of ["x","y"] as const){if(Math.abs(values[key]-p[key])<.0000001)continue;const d=WEB_LAYOUT_MOTION_TRACKS[key];if(values[key]<d.min || values[key]>d.max)throw Error("保持画面会使位移超出可编辑范围。请缩小中心调整幅度，或关闭“保持当前端点画面”。");next=setLayoutMotionStageValue(next,endpoint,key,values[key]);}
 }
 return next;
}
/** With an unchanged translation, the displayed pivot follows the untransformed box coordinate. */
export function dragLayoutMotionOrigin(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,g:LayoutMotionStageGeometry,start:LayoutMotionStagePoint,end:LayoutMotionStagePoint,options:{readonly snap:boolean;readonly free:boolean;readonly keepPicture:boolean}) {
 const old=layoutMotionOrigin(custom),p=layoutMotionStagePose(custom,endpoint),a=p.rotate*Math.PI/180,s=p.scale/100,dx=end.x-start.x,dy=end.y-start.y;
 let x=old.x+dx/g.width*100,y=old.y+dy/g.height*100;
 if(options.keepPicture){x=old.x+(dx*Math.cos(a)+dy*Math.sin(a))/s/g.width*100;y=old.y+(-dx*Math.sin(a)+dy*Math.cos(a))/s/g.height*100;}
 if(options.snap && !options.free){for(const key of ["x","y"] as const){const value=key === "x"?x:y,length=(key === "x"?g.width:g.height)*(options.keepPicture?s:1),nearest=[0,50,100].sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))[0]!;if(Math.abs(nearest-value)/100*length<=6){if(key === "x")x=nearest;else y=nearest;}}}
 return setLayoutMotionOrigin(custom,x,y,{endpoint,geometry:g,keepPicture:options.keepPicture});
}
