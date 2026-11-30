import {STORY_POSE_AXES,type StoryMotionClip,type StoryPoseAxis} from '@world-studio/story-language';
import {poseRound} from './character-track-pose';
import {composeCharacterPoseSequence,validateCharacterPoseSequence,type CharacterPoseSequence} from './character-pose-sequence';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';

const starts=[
 {id:'hesitate',name:'犹豫后回应',color:'#9a79c4',description:'后退、短暂停顿，再探身回应。',steps:[['迟疑',-10,5,-6,.98,12,9],['思考',-4,2,-2,1,13,10],['回应',16,-4,6,1.025,14,8]]},
 {id:'relief',name:'惊讶后安心',color:'#d69c63',description:'突然收身，逐步放松回稳。',steps:[['吃惊',-8,-16,-5,.94,8,7],['放松',4,-2,4,1.035,15,10],['安心',0,1,0,1,16,10]]},
 {id:'bright',name:'轻快点头',color:'#469e94',description:'两次有节奏的回应，可改成重强调。',steps:[['点头',4,10,7,1.02,12,8],['抬头',6,-5,-3,1.01,16,10]]},
 {id:'shy',name:'害羞探回',color:'#c67a9e',description:'侧身躲开，停一会儿，再试着探回。',steps:[['躲开',-18,6,-9,.97,12,10],['停顿',-10,3,-5,.985,10,12],['探回',8,-2,5,1.02,15,8]]},
] as const;
export function characterPoseSequenceStarts(clip:StoryMotionClip,axes:readonly StoryPoseAxis[]=STORY_POSE_AXES,amount=100,mirror=false){
 if(!Number.isFinite(amount) || amount<0 || amount>200)throw Error('动作起点幅度需在0%–200%之间。');
 const unit=clip.shape?.unit ?? 'px',factor=unit==='px'?1:unit==='stage'?.1:.5,chosen=STORY_POSE_AXES.filter(a=>axes.includes(a));
 return starts.map(s=>{const recipe:CharacterPoseSequence={name:s.name,unit,sourceDuration:clip.duration,axes:chosen,start:5,leave:12,leaveEasing:'ease-in-out',steps:s.steps.map(([name,x,y,rotation,scale,transition,hold],i)=>({name,pose:{x:poseRound(x*factor*amount/100*(mirror?-1:1),'x'),y:poseRound(y*factor*amount/100,'y'),rotation:poseRound(rotation*amount/100*(mirror?-1:1),'rotation'),scale:poseRound(1+(scale-1)*amount/100,'scale')},transition,hold,easing:i===0?'ease-out':'ease-in-out'}))};return {...s,recipe};});
}
export function characterPoseSequenceStartVisual(clip:StoryMotionClip,recipe:CharacterPoseSequence):StoryMotionClip {
 if(!validateCharacterPoseSequence(recipe))return clip;
 const blank=withCharacterPoseTracks({...clip,repeat:1},Object.fromEntries(STORY_POSE_AXES.map(axis=>[axis,[{at:0,value:axis==='scale'?1:0,easing:'linear'},{at:100,value:axis==='scale'?1:0,easing:'linear'}]])) as unknown as ReturnType<typeof characterPoseTracks>);
 return composeCharacterPoseSequence(blank,recipe).clip;
}
