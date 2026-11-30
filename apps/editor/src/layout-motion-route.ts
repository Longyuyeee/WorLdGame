import { isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_SEGMENT_EASINGS,type WebLayoutMotionSegmentEasing,WEB_LAYOUT_MOTION_NODE_LIMIT,webLayoutMotionCurveSegments,type WebLayoutMotionCustom,type WebLayoutMotionCurveNode } from "@world-studio/project-domain";
import { setLayoutMotionCurve } from "./layout-motion-curve";
import { layoutMotionStraightCurve } from "./layout-motion-curve-edit";
import type { LayoutMotionStageGeometry,LayoutMotionStagePoint } from "./layout-motion-stage";
const round=(n:number)=>Math.round(n*1000)/1000,point=(p:LayoutMotionStagePoint)=>({x:round(p.x),y:round(p.y)}),difference=(a:LayoutMotionStagePoint,b:LayoutMotionStagePoint)=>point({x:a.x-b.x,y:a.y-b.y}),mid=(a:LayoutMotionStagePoint,b:LayoutMotionStagePoint)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const valid=(custom:WebLayoutMotionCustom)=>{if(!isWebLayoutMotionCustom(custom))throw Error("节点或控制柄超出范围，整次调整未应用；可缩小幅度或检查节点进度。");return custom;};
export function layoutMotionRouteSegment(custom:WebLayoutMotionCustom,index:number):WebLayoutMotionCustom {
 const s=webLayoutMotionCurveSegments(custom)[index];if(!s)throw Error("请选择仍存在的路径区段。");
 return {...custom,curve:{outgoing:{...s.outgoing},incoming:{...s.incoming},...(custom.curve?.easings?{easings:[s.easing]}:{})},tracks:{...custom.tracks,x:{from:s.from.x,to:s.to.x},y:{from:s.from.y,to:s.to.y}}};
}
/** Only this segment's two tangents are written; endpoint tracks and node positions/timing stay. */
export function editLayoutMotionRouteSegment(custom:WebLayoutMotionCustom,index:number,edit:(segment:WebLayoutMotionCustom)=>WebLayoutMotionCustom):WebLayoutMotionCustom {
 const segment=layoutMotionRouteSegment(custom,index);
 if(!custom.curve?.via?.length){const edited=edit(custom);if(custom.curve?.easings && !edited.curve)return valid(setLayoutMotionCurve(edited,{...layoutMotionStraightCurve(edited),easings:custom.curve.easings}));return valid(edited);}
 const edited=edit(segment),shape=edited.curve ?? layoutMotionStraightCurve(segment);
 const via=custom.curve.via.map(n=>structuredClone(n)),curve={...custom.curve,via};
 if(index===0)curve.outgoing=shape.outgoing;else via[index-1]={...via[index-1]!,outgoing:shape.outgoing};
 if(index===via.length)curve.incoming=shape.incoming;else via[index]={...via[index]!,incoming:shape.incoming};
 return valid(setLayoutMotionCurve(custom,curve));
}
/** De Casteljau subdivision preserves the authored cubic before editable precision rounding. */
export function insertLayoutMotionRouteNode(custom:WebLayoutMotionCustom,index:number):WebLayoutMotionCustom {
 const nodes=custom.curve?.via ?? [];if(nodes.length>=WEB_LAYOUT_MOTION_NODE_LIMIT)throw Error(`最多添加${WEB_LAYOUT_MOTION_NODE_LIMIT}个中间节点。`);
 const s=webLayoutMotionCurveSegments(custom)[index];if(!s)throw Error("请选择仍存在的路径区段。");if((s.end-s.start)*100<.2-1e-9)throw Error("本段进度区间太短，请先扩大区间再插入节点。");
 const p0=s.from,p1={x:p0.x+s.outgoing.x,y:p0.y+s.outgoing.y},p3=s.to,p2={x:p3.x+s.incoming.x,y:p3.y+s.incoming.y},a=mid(p0,p1),b=mid(p1,p2),c=mid(p2,p3),d=mid(a,b),e=mid(b,c),m=mid(d,e),via=nodes.map(n=>structuredClone(n));
 const base=custom.curve ?? layoutMotionStraightCurve(custom),curve={...base,via,...(base.easings?{easings:[...base.easings.slice(0,index),s.easing,s.easing,...base.easings.slice(index+1)]}:{})};
 if(index===0)curve.outgoing=difference(a,p0);else via[index-1]={...via[index-1]!,outgoing:difference(a,p0)};
 if(index===nodes.length)curve.incoming=difference(c,p3);else via[index]={...via[index]!,incoming:difference(c,p3)};
 via.splice(index,0,{...point(m),at:round((s.start+s.end)*50),incoming:difference(d,m),outgoing:difference(e,m)});
 return valid(setLayoutMotionCurve(custom,curve));
}
export function setLayoutMotionRouteNode(custom:WebLayoutMotionCustom,index:number,patch:Partial<Pick<WebLayoutMotionCurveNode,"x"|"y"|"at"|"hold">>):WebLayoutMotionCustom {
 const nodes=custom.curve?.via;if(!custom.curve || !nodes?.[index])throw Error("请选择仍存在的中间节点。");
 if(Object.values(patch).some(v=>!Number.isFinite(v)))throw Error("请输入有效的节点参数。");
 const at=patch.at ?? nodes[index]!.at,hold=patch.hold ?? nodes[index]!.hold ?? 0;
 if(hold<0 || at+hold>(nodes[index+1]?.at ?? 100)-.1+1e-9 || at<(nodes[index-1]?.at ?? 0)+(nodes[index-1]?.hold ?? 0)+.1-1e-9)throw Error("停留后须为下一段留出至少0.1%进度，且节点不能进入前一个节点的停留区间；本次未应用。");
 const via=nodes.map((n,i)=>i===index?{...n,...Object.fromEntries(Object.entries(patch).map(([k,v])=>[k,n[k as "x"|"y"|"at"|"hold"] === v?v:round(v!)]))}:n);
 return valid(setLayoutMotionCurve(custom,{...custom.curve,via}));
}
export function removeLayoutMotionRouteNode(custom:WebLayoutMotionCustom,index:number):WebLayoutMotionCustom {
 if(!custom.curve?.via?.[index])throw Error("请选择仍存在的中间节点。");
 const via=custom.curve.via.filter((_,i)=>i!==index),{via:_via,...curve}=custom.curve;
 return valid(setLayoutMotionCurve(custom,{...curve,...(curve.easings?{easings:curve.easings.filter((_,i)=>i!==index+1)}:{}),...(via.length?{via}:{})}));
}
export function dragLayoutMotionRouteNode(custom:WebLayoutMotionCustom,index:number,g:LayoutMotionStageGeometry,start:LayoutMotionStagePoint,end:LayoutMotionStagePoint,options:{axis:"both"|"x"|"y";snap:boolean;free:boolean;shift:boolean}){
 const node=custom.curve?.via?.[index];if(!node || g.width<=0 || g.height<=0)return custom;
 let dx=options.axis === "y"?0:end.x-start.x,dy=options.axis === "x"?0:end.y-start.y;if(options.shift){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0;}
 const bound=(n:number)=>Math.max(-200,Math.min(200,n));let x=bound(node.x+dx/g.width*100),y=bound(node.y+dy/g.height*100);if(options.snap && !options.free){if(dx!==0)x=Math.round(x);if(dy!==0)y=Math.round(y);}
 return setLayoutMotionRouteNode(custom,index,{x,y});
}

/** Timing belongs to a chosen leg; geometry and all other legs remain untouched. */
export function setLayoutMotionRouteEasing(custom:WebLayoutMotionCustom,index:number,easing:WebLayoutMotionSegmentEasing):WebLayoutMotionCustom {
 layoutMotionRouteSegment(custom,index);
 if(!Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,easing))throw Error("请选择有效的区段缓动。");
 const curve=custom.curve ?? layoutMotionStraightCurve(custom),easings=webLayoutMotionCurveSegments(custom).map((s,i)=>i===index?easing:s.easing);
 return valid(setLayoutMotionCurve(custom,{...curve,easings}));
}
