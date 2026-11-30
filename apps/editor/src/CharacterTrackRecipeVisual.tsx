import {sampleStoryMotionTracks,type StoryMotionClip} from '@world-studio/story-language';
import {characterPoseTracks} from './character-pose-tracks';
export function CharacterTrackRecipeVisual({clip,color='#8971b0',at=50,sequence=false}:{clip:StoryMotionClip;color?:string;at?:number;sequence?:boolean}) {
  const tracks=characterPoseTracks(clip),unit=clip.shape?.unit ?? 'px',factor=unit==='px'?.3:unit==='stage'?3:.6;
  const figure=(time:number,offset:number,opacity=1)=>{const p=sampleStoryMotionTracks(tracks,time);return <g key={`${time}:${offset}`} opacity={opacity} transform={`translate(${offset+p.x*factor} ${96+p.y*factor}) rotate(${p.rotation}) scale(${p.scale})`}><path d='M-17-32Q0-44 17-32L13 0H-13Z' fill={color}/><circle cy='-49' r='11' fill={color}/><path d='M-5-49H5M-4-42Q0-39 4-42' fill='none' stroke='white' strokeWidth='1.3' strokeLinecap='round'/><path d='M-14-27L-22-12M14-27L22-12' stroke={color} strokeWidth='5' strokeLinecap='round'/></g>;};
  return <svg className='character-track-recipe-visual' viewBox='0 0 240 116' aria-hidden='true'><path d='M16 98H224' stroke={color} opacity='.2'/>{sequence?<>{figure(22,44,.4)}{figure(52,120)}{figure(80,196,.6)}</>:<>{figure(0,120,.15)}{figure(at,120)}</>}<path d='M12 110H228' stroke={color} opacity='.18'/><circle cx={12+at*2.16} cy='110' r='2.5' fill={color}/></svg>;
}
