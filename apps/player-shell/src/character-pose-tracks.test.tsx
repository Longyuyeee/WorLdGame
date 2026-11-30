import {act,render} from '@testing-library/react';
import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {storyMotionParameters,type StoryMotion,type StoryMotionTracks} from '@world-studio/story-core';
import {characterReactionKeyframes,characterReactionSequenceName} from './character-reaction-sequence';
import {storyMotionStyle} from './story-motion-style';
import {characterMotionRender} from './character-motion-space';
import {PlayerShell} from './PlayerShell';
const p=(at:number,value:number)=>[{at:0,value:0,easing:'linear' as const},{at,value,easing:'ease-in' as const},{at:100,value:0,easing:'linear' as const}];
const tracks:StoryMotionTracks={x:p(20,20),y:p(40,-8),rotation:p(60,12),scale:p(80,.1).map(p=>({...p,value:p.value+1}))};
const source:StoryMotion={kind:'nod',duration:1000,repeat:2,strength:1,easing:'linear',shape:{x:0,y:3,rotation:2,scale:1,tracks}};
it('emits independent CSS timelines without one axis easing masking another axis',()=>{
 const motion=characterMotionRender(source)!,name=characterReactionSequenceName(motion)!,css=characterReactionKeyframes(motion)!;
 expect(storyMotionStyle(motion).animationName).toBe([name,...['x','y','rotation','scale'].map(a=>`${name}-${a}`)].join(', '));expect(storyMotionStyle(motion).animationDuration).toBe(Array(5).fill('2000ms').join(', '));
 const axis=(a:string)=>css.split(`@keyframes ${name}-${a}{`)[1]!.split('@keyframes')[0]!;
 expect(axis('x')).toContain('10%{--story-react-x:20px;animation-timing-function:ease-in;');expect(axis('y')).toContain('20%{--story-react-y:-8px;');expect(axis('rotation')).toContain('30%{--story-react-rotate:12deg;');expect(axis('scale')).toContain('40%{--story-react-scale:1.1;');expect(axis('x')).toContain('60%{--story-react-x:20px;');
 expect(css.split(`@keyframes ${name}-x{`)[0]).not.toContain('--story-react-rotate:');
});
it('keeps paths in other reactions, units, waits and neutral final values in a mixed sequence',()=>{
 const motion:StoryMotion={kind:'none',duration:700,repeat:1,strength:1,easing:'linear',composition:{reaction:{...source,repeat:1},reactionTail:[{delay:200,clip:{kind:'nod',duration:800,strength:1,easing:'ease-out',repeat:1,shape:{x:6,y:3,rotation:-4,scale:1.02,unit:'stage',path:{control1X:2,control1Y:-2,control2X:4,control2Y:2}}}}],sequence:'together',idleDelay:0,reactionDelay:100}};
 const css=characterReactionKeyframes(motion)!;expect(css).toContain('--story-react-path-1:1;');expect(css).toContain('--story-react-free-x:20px;');expect(css).toContain('100%{--story-react-rotate:0deg;');expect(storyMotionStyle(motion).animationDelay).toBe(Array(5).fill('100ms').join(', '));expect(storyMotionStyle(motion)).toHaveProperty('--story-react-x');
});
it('mounts the authored directives in the actual muted Player with all five registered animations',async()=>{
 const p=createProjectTemplate('独立轨道','018f08d8-71a1-7bc2-a627-2f4a843ee150'),sceneId=p.manifest.entrySceneId,raw=Object.entries(storyMotionParameters(source)).map(([k,v])=>`${k}=${v}`).join(' ');
 const project={...p,assets:{...p.assets,assets:[{assetId:'actor',kind:'character'}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:'show',kind:'direction',command:'show',summary:`action=show asset=actor slot=main x=25 y=80 scale=0.9 ${raw}`},{id:'line',kind:'narration',textId:'words',text:'轨道独立播放'},{id:'end',kind:'end',endingName:'完成'}]}}};
 const view=render(<PlayerShell project={project} mediaAssets={[{assetId:'actor',displayName:'人物',mimeType:'image/png',url:'data:image/png;base64,AA=='}]} editorPreview={{autoStart:true}}/>);await act(async()=>{});
 const actor=view.container.querySelector('[data-stage-slot="main"]') as HTMLElement;expect(actor.style.animationName.split(', ')).toHaveLength(5);expect(actor.style.transform).toBe('translate(-50%, -100%) scale(0.9) rotate(0deg)');expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');expect(view.container.querySelector('style[data-character-reaction-sequence]')?.textContent).toContain('--story-react-rotate:12deg;');
});
