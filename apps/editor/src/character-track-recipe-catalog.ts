import {type StoryMotionClip,type StoryMotionTracks,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';

export interface CharacterTrackInspiration {
  readonly id:string;readonly name:string;readonly category:'回应'|'情绪'|'活力';readonly color:string;readonly description:string;readonly clip:StoryMotionClip;
}
type Rows=readonly (readonly [number,number,StoryMotionTrackPoint['easing']?])[];
const points=(rows:Rows)=>rows.map(([at,value,easing])=>({at,value,easing:easing ?? 'ease-in-out' as const}));
const build=(id:string,name:string,category:CharacterTrackInspiration['category'],color:string,description:string,duration:number,rows:Readonly<Record<StoryPoseAxis,Rows>>,kind:StoryMotionClip['kind']='nod'):CharacterTrackInspiration=>({id,name,category,color,description,clip:{kind,duration,strength:1,easing:'ease-in-out',repeat:1,shape:{x:0,y:0,rotation:0,scale:1,tracks:Object.fromEntries(Object.entries(rows).map(([a,p])=>[a,points(p)])) as unknown as StoryMotionTracks}}});
/** All illustrations and runtime effects are derived from these editable four-track sources. */
export const CHARACTER_TRACK_INSPIRATIONS:readonly CharacterTrackInspiration[]=[
  build('soft-answer','侧身轻声回应','回应','#5a9c92','先侧身，再轻轻点头；适合安静的对白。',1100,{x:[[0,0],[22,-8],[52,16],[78,5],[100,0]],y:[[0,0],[35,-3],[62,6],[100,0]],rotation:[[0,0],[27,-4],[57,6],[82,1],[100,0]],scale:[[0,1],[30,.985],[58,1.025],[100,1]]}),
  build('serious-nod','郑重蓄力点头','回应','#677fc1','短暂收住，再明确回应，最后缓缓回稳。',1250,{x:[[0,0],[28,-4],[60,4],[100,0]],y:[[0,0],[25,-5],[40,-5,'ease-in'],[62,15,'ease-out'],[82,2],[100,0]],rotation:[[0,0],[25,-4],[40,-4],[62,10],[82,1],[100,0]],scale:[[0,1],[30,.97],[45,.97],[64,1.045],[100,1]]}),
  build('double-call','两次探身呼唤','回应','#9a73be','两次错峰探身，第二次更坚定。',1500,{x:[[0,0],[18,16],[35,3],[57,25],[79,4],[100,0]],y:[[0,0],[23,-4],[40,1],[63,-7],[100,0]],rotation:[[0,0],[20,5],[38,-1],[60,8],[83,1],[100,0]],scale:[[0,1],[24,1.025],[40,1],[64,1.05],[100,1]]}),
  build('surprised','惊讶后慢慢回稳','情绪','#cd9066','先后缩再回弹，留一小段惊讶的停顿。',1350,{x:[[0,0],[14,-13],[27,-20],[44,-20],[72,5],[100,0]],y:[[0,0],[19,-14],[38,-14],[62,2],[100,0]],rotation:[[0,0],[16,-7],[33,-9],[46,-9],[76,2],[100,0]],scale:[[0,1],[20,.93],[43,.93],[70,1.025],[100,1]]},'pulse'),
  build('shy-retreat','害羞躲开又探回','情绪','#c8759d','轻轻退后、低头，犹豫后回到原位。',1600,{x:[[0,0],[26,-25],[48,-25],[72,-9],[100,0]],y:[[0,0],[35,8],[55,8],[100,0]],rotation:[[0,0],[30,-8],[52,-8],[77,3],[100,0]],scale:[[0,1],[28,.955],[55,.955],[82,1.01],[100,1]]}),
  build('hesitant-no','犹豫着轻轻摇头','情绪','#81949c','逐渐减弱的左右摇动，可单独借旋转。',1450,{x:[[0,0],[17,-8],[35,9],[53,-6],[72,4],[100,0]],y:[[0,0],[32,2],[64,3],[100,0]],rotation:[[0,0],[15,-7],[33,8],[52,-5],[71,3],[86,-1],[100,0]],scale:[[0,1],[30,.99],[68,1.01],[100,1]]},'shake'),
  build('happy-hop','开心蓄力弹跳','活力','#d3a345','先压低，再跳起，带一点旋转和落地回弹。',950,{x:[[0,0],[28,-3],[48,10],[70,3],[100,0]],y:[[0,0],[22,9,'ease-in'],[47,-34,'ease-out'],[70,6],[86,-3],[100,0]],rotation:[[0,0],[20,-3],[43,9],[66,-4],[100,0]],scale:[[0,1],[22,.94],[45,1.075],[70,.98],[88,1.015],[100,1]]},'pulse'),
  build('playful-shoulder','俏皮抖肩招呼','活力','#7d9c64','先向一侧摆肩，再反向回应，轻快收尾。',1050,{x:[[0,0],[18,-16],[41,22],[66,-8],[83,4],[100,0]],y:[[0,0],[24,-6],[49,-10],[75,2],[100,0]],rotation:[[0,0],[16,-9],[38,11],[61,-5],[80,2],[100,0]],scale:[[0,1],[25,1.02],[48,1.055],[76,.99],[100,1]]},'shake')
];
export function characterTrackInspirationClip(id:string,unit:'px'|'stage'|'character'='px'):StoryMotionClip {
  const recipe=CHARACTER_TRACK_INSPIRATIONS.find(p=>p.id===id);if(!recipe)throw Error('动作灵感已不存在，请重新选择。');
  const source=structuredClone(recipe.clip),factor=unit==='px'?1:unit==='stage'?.1:.5;
  return {...source,shape:{...source.shape!,unit,tracks:{...source.shape!.tracks!,x:source.shape!.tracks!.x.map(p=>({...p,value:Number((p.value*factor).toFixed(2))})),y:source.shape!.tracks!.y.map(p=>({...p,value:Number((p.value*factor).toFixed(2))}))}}};
}
