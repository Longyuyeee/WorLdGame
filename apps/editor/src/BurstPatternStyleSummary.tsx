import type {StageEffectSettings,StageParticleBurst} from '@world-studio/story-core';
import {burstGroupSummary} from './particle-burst-effective';
export function BurstPatternStyleSummary({row,base,index}:{row:StageParticleBurst;base:StageEffectSettings;index:number}){
 return <details className='burst-fragment-parameter-comparison'><summary>查看外观与运动 · 第{index+1}次</summary>{([['color','颜色'],['size','大小'],['opacity','透明度'],['speed','速度'],['life','寿命']] as const).map(([group,label])=><small key={group}>{label}：{burstGroupSummary(row,base,group)}</small>)}</details>;
}
