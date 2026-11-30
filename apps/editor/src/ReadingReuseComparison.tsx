import type { WebReadingObject } from "@world-studio/project-domain";
import { readingEffectChanges, type ReadingObjectPreview } from "./reading-effect-selection";
export function ReadingReuseComparison({current,source,result,error="",label,onPreview}:{current:WebReadingObject;source:WebReadingObject;result:WebReadingObject|undefined;error?:string;label:string;onPreview?:ReadingObjectPreview|undefined}){
 const changes=result?readingEffectChanges(current,result):[];
 return <section className="reading-reuse-comparison" aria-label="取用前对照与试看">
   {onPreview && <><div className="reading-reuse-preview-actions"><button type="button" onClick={()=>onPreview(source,`来源 · ${label}`)}>静音试看来源</button><button type="button" disabled={!result} onClick={()=>result && onPreview(result,`取用结果 · ${label}`)}>静音试看取用结果</button></div><small>仅临时展示，不套入外观草稿；可在预览上方返回当前外观。</small></>}
   {error?<p role="alert">{error}</p>:<details><summary>取用前对照 · {changes.length}项更改</summary><div className="reading-reuse-changes">{changes.length?changes.map(c=><div key={c.label}><strong>{c.label}</strong><span><small>当前</small>{c.before}</span><span><small>取用后</small>{c.after}</span></div>):<p>所选参数与当前相同，无需重复套用。</p>}</div></details>}
 </section>;
}
