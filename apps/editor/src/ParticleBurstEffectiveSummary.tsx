import {stageParticleBurstLifeSettings,type StageEffectSettings,type StageParticleBurst} from '@world-studio/story-core';
import {BURST_BATCH_GROUPS,burstGroupSummary,burstResolved} from './particle-burst-effective';
export function ParticleBurstEffectiveSummary({row,base,invalid=false}:{row:StageParticleBurst;base:StageEffectSettings|null;invalid?:boolean}){
 const settings=base?stageParticleBurstLifeSettings(base,row.life):null,resolved=base?burstResolved(row,base):null;
 return <details className='burst-effective-summary'><summary>◉ 本次生效设置{invalid?' · 显示已确认值':''}</summary>{base?<><small>显示参数来源与当前系数；实际外观还受整层大小、随机速度及生命曲线共同影响。</small>{settings?.particleColorLifeEnabled&&resolved?.style.colorEnabled&&resolved.style.colorMode==='replace'&&<p className='burst-effective-note'>固定替换色正在覆盖生命颜色；切换叠乘或关闭本次固定颜色后，可看到生命变色。</p>}{settings?.particleSpinLifeEnabled&&!resolved?.rotation.rotationEnabled&&<p className='burst-effective-note'>旋转已停用，生命自转曲线当前不生效。</p>}<dl>{BURST_BATCH_GROUPS.filter(([key])=>key!=='lifeCurves').map(([key,label])=><div key={key}><dt>{label}</dt><dd>{burstGroupSummary(row,base,key)}</dd></div>)}</dl></>:<p>整层参数尚未有效，请先修正后查看继承结果。</p>}</details>;
}
