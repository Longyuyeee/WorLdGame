import {readStoryMotion,storyMotionParameters,storyMotionShape,type StoryMotion,type StoryMotionClip} from '@world-studio/story-core';
import {performanceFieldPoliciesFixture,keepPerformanceFieldRecipe} from './performance-field-policies.fixture';
import {characterPoseTrackTemplate} from './character-pose-tracks';
import type {PerformancePartRecipe} from './performance-part-reuse';
import type {PerformancePhaseDetails} from './performance-phase-details';
export function performancePhaseDetailsFixture(){
 const f=performanceFieldPoliciesFixture(),a=readStoryMotion('show','show',f.source.parameters)!,b=readStoryMotion('show','show',f.target.parameters)!;
 const shape=(clip:StoryMotionClip,source:boolean)=>({...storyMotionShape(clip),x:source?18:5,y:source?-12:-4,path:{control1X:4,control1Y:-5,control2X:9,control2Y:-3,time:source?4:2,hold:source?3:1,via:[{x:source?8:2,y:-6,control1X:1,control1Y:-2,control2X:3,control2Y:-5,time:source?3:1,hold:source?2:0,tangent:'corner' as const}]},tracks:characterPoseTrackTemplate(source?'greet':'settle'),timing:{rotation:{start:source?25:0,end:source?90:65,easing:'ease-in' as const},scale:{start:source?5:10,end:source?70:95,easing:'ease-out' as const}}});
 const reactionShape=(m:StoryMotionClip,s:boolean)=>{const {timing:_timing,...rest}=shape(m,s);return rest;};
 const idleShape=(m:StoryMotionClip,s:boolean)=>{const {tracks:_tracks,...rest}=shape(m,s);return rest;};
 const sourceMotion:StoryMotion={...a,shape:idleShape(a,true),composition:{...a.composition!,reaction:{...a.composition!.reaction!,shape:reactionShape(a.composition!.reaction!,true)}}},targetMotion:StoryMotion={...b,shape:idleShape(b,false),composition:{...b.composition!,reaction:{...b.composition!.reaction!,shape:reactionShape(b.composition!.reaction!,false)}}},source={...f.source,parameters:{...f.source.parameters,...storyMotionParameters(sourceMotion)}},target={...f.target,parameters:{...f.target.parameters,...storyMotionParameters(targetMotion)}},later={...target,id:'later',at:5000},arrangement={...f.arrangement,cues:[source,target,later]};
 const recipe=(details:PerformancePhaseDetails,phase:'idle'|'reaction'='idle'):PerformancePartRecipe=>{const r=keepPerformanceFieldRecipe(source);return {...r,phases:{...r.phases,[phase]:{mode:'replace',content:'fields',details}}};};
 return {...f,source,target,later,arrangement,sourceMotion,targetMotion,recipe};
}
