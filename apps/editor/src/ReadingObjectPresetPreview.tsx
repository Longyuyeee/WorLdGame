import type { WebReadingObject,WebReadingObjectTarget } from "@world-studio/project-domain";
import { ReadingReuseComparison } from "./ReadingReuseComparison";
import { readingEffectChanges,type ReadingObjectPreview } from "./reading-effect-selection";
export function ReadingObjectPresetPreview({current,source,target,name,build,onPreview,onApply,onClose,scopeNote="使用上方勾选的外观、动效与内容范围。改变勾选后对照会同步更新。"}:{current:WebReadingObject;source:WebReadingObject;target:WebReadingObjectTarget;name:string;build:()=>WebReadingObject;onPreview?:ReadingObjectPreview|undefined;onApply:(next:WebReadingObject)=>void;onClose:()=>void;scopeNote?:string}){
 let result:WebReadingObject|undefined,error="";try{result=build();}catch(e){error=(e as Error).message;}
 return <section className="reading-object-preset-preview" aria-label={`阅读样式取用：${name}`} key={target}><h5>{name} · 取用设置</h5><small>{scopeNote}</small><ReadingReuseComparison current={current} source={source} result={result} error={error} label={name} onPreview={onPreview}/><div className="reading-reuse-preview-actions"><button type="button" disabled={!result || !readingEffectChanges(current,result).length} onClick={()=>result && onApply(result)}>按所选参数套入外观草稿</button><button type="button" onClick={onClose}>收起取用对照</button></div></section>;
}
