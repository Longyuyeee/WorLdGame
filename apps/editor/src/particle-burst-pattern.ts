import {stageParticleBurstLook,stageParticleBurstGeometry,stageParticleSettings,type StageEffectSettings,type StageParticleBurst} from '@world-studio/story-core';
import {burstPatternStyleError,varyBurstPatternStyle,type BurstPatternStyleOptions} from './particle-burst-pattern-style';

export interface BurstPatternOptions extends BurstPatternStyleOptions {
 rounds:number;seam:number;tempo:number;count:number;offsetX:number;offsetY:number;turn:number;order?:'forward'|'reverse'|'pingPong';
}
export const DEFAULT_BURST_PATTERN:BurstPatternOptions={rounds:1,seam:400,tempo:1,count:1,offsetX:0,offsetY:0,turn:0};
export interface BurstPatternItem {row:StageParticleBurst;source:number;round:number}
export function buildBurstPattern(source:readonly StageParticleBurst[],selection:readonly number[],base:StageEffectSettings,options:BurstPatternOptions,timing:{enabled:boolean;spacing:'source'|'even';scale:number;interval:number},variation:{count:boolean;layout:boolean;appearance?:boolean;motion?:boolean}) : {items:readonly BurstPatternItem[];error:string} {
 const fail=(error:string)=>({items:[],error}),{rounds,seam,tempo,count,offsetX,offsetY,turn}=options;
 const order=options.order??'forward';if(!['forward','reverse','pingPong'].includes(order))return fail('请选择正序、反向或正反交替。');
 if(!Number.isInteger(rounds)||rounds<1||rounds>8)return fail('重复次数须为1–8轮整数。');
 if(!selection.length||selection.some(i=>!Number.isInteger(i)||!source[i])||new Set(selection).size!==selection.length)return fail('请至少选择一次有效的来源爆发。');
 if(selection.length*rounds>8)return fail(`${selection.length}次来源 × ${rounds}轮 = ${selection.length*rounds}次，超过8次上限；请减少来源或轮数。`);
 if(rounds>1){
  if(timing.enabled&&(!Number.isInteger(seam)||seam<1||seam>30000))return fail('轮次间隔须为1–30000ms整数。');
  if(timing.enabled&&(!Number.isFinite(tempo)||tempo<.1||tempo>3))return fail('逐轮用时须为10–300%。');
  if(variation.count&&(!Number.isFinite(count)||count<.1||count>3))return fail('逐轮数量须为10–300%。');
  if(variation.layout&&(![offsetX,offsetY,turn].every(Number.isFinite)||Math.abs(offsetX)>100||Math.abs(offsetY)>100||Math.abs(turn)>180))return fail('逐轮位移须为−100–100%，转向须为−180–180°。');
  const styleError=burstPatternStyleError(options,!!variation.appearance,!!variation.motion);if(styleError)return fail(styleError);
 }
 const ordered=selection.slice().sort((a,b)=>source[a]!.at-source[b]!.at),first=source[ordered[0]!]!.at,end=source[ordered.at(-1)!]!.at,items:BurstPatternItem[]=[],q=stageParticleSettings(base),precise=(n:number)=>Math.round(n*1e6)/1e6;
 let start=0;
 for(let round=0;round<rounds;round++){
  let last=-1;
  const reversed=order==='reverse'||order==='pingPong'&&round%2===1,sequence=reversed?ordered.slice().reverse():ordered;
  for(const [index,i] of sequence.entries()){
   const original=source[i]!,offset=timing.enabled?Math.round((timing.spacing==='even'?index*timing.interval:(reversed?end-original.at:original.at-first)*timing.scale)*(round?Math.pow(tempo,round):1)):0;
   if(timing.enabled&&(!Number.isFinite(offset)||offset<0||offset>30000||index>0&&offset<=last))return fail(`第${round+1}轮发射时刻重合或超出30000ms，请增大用时比例或减少轮数。`);
   let row:StageParticleBurst={...original,at:start+offset};
   if(variation.count&&round&&count!==1){const amount=Math.round(original.count*Math.pow(count,round));if(amount<1||amount>120)return fail(`第${round+1}轮来源第${i+1}次的数量为${amount}，须为1–120片；请调整数量比例。`);row={...row,count:amount};}
   if(variation.layout&&round&&(offsetX||offsetY||turn)){
    let look=stageParticleBurstLook(original,q);const geometry=stageParticleBurstGeometry(q,look);
    if(offsetX||offsetY){const x=offsetX?precise(geometry.offsetX+offsetX*round):geometry.offsetX,y=offsetY?precise(geometry.offsetY+offsetY*round):geometry.offsetY;if(Math.abs(x)>100||Math.abs(y)>100)return fail(`第${round+1}轮来源第${i+1}次的偏移超出−100–100%，整份草稿尚未应用。`);look={...look,offsetEnabled:true,offsetX:x,offsetY:y};}
    if(turn)look={...look,directionEnabled:true,direction:precise(((geometry.direction+turn*round+180)%360+360)%360-180)};
    row={...row,look};
   }
   const changedStyle=varyBurstPatternStyle(original,base,options,round,rounds,!!variation.appearance,!!variation.motion);
   if(changedStyle.error)return fail(`第${round+1}轮来源第${i+1}次${changedStyle.error}`);
   if(changedStyle.style!==original.style&&changedStyle.style)row={...row,style:changedStyle.style};
   if(timing.enabled&&row.at>30000)return fail(`第${round+1}轮结束时刻超出30000ms，请缩短间距或减少轮数。`);
   items.push({row,source:i,round});last=offset;
  }
  if(timing.enabled)start+=last+seam;
 }
 return {items,error:''};
}
