import type {BurstPatternOptions} from './particle-burst-pattern';
export interface BurstPatternForm {rounds:string;seam:string;tempo:string;count:string;offsetX:string;offsetY:string;turn:string;order:'forward'|'reverse'|'pingPong';size:string;opacity:string;speed:string;lifetime:string;colorMode:'keep'|'multiply'|'replace';color:string}
export const burstPatternForm=(rounds=1):BurstPatternForm=>({rounds:String(rounds),seam:'400',tempo:'100',count:'100',offsetX:'0',offsetY:'0',turn:'0',order:'forward',size:'100',opacity:'100',speed:'100',lifetime:'100',colorMode:'keep',color:'#ffbf87'});
export function parseBurstPatternForm(form:BurstPatternForm):BurstPatternOptions {
 const n=(key:keyof BurstPatternForm)=>form[key].trim()?Number(form[key]):NaN;
 return {rounds:n('rounds'),seam:n('seam'),tempo:n('tempo')/100,count:n('count')/100,offsetX:n('offsetX'),offsetY:n('offsetY'),turn:n('turn'),order:form.order,size:n('size')/100,opacity:n('opacity')/100,speed:n('speed')/100,lifetime:n('lifetime')/100,colorMode:form.colorMode,color:form.color};
}
const STARTERS:{id:string;name:string;timing?:boolean;count?:boolean;layout?:boolean;appearance?:boolean;motion?:boolean;ordered?:boolean;settings:Partial<BurstPatternForm>}[]=[
 {id:'three',name:'等节奏三连',settings:{rounds:'3'}},
 {id:'quick',name:'渐快连发',timing:true,settings:{rounds:'2',seam:'300',tempo:'65'}},
 {id:'echo',name:'渐弱余韵',count:true,settings:{rounds:'2',seam:'500',tempo:'120',count:'60'}},
 {id:'relay',name:'横向接力',layout:true,settings:{rounds:'3',seam:'350',offsetX:'8',turn:'15'}},
 {id:'warm',name:'暖色余辉',appearance:true,settings:{rounds:'2',seam:'500',size:'110',opacity:'70',colorMode:'multiply',color:'#ffbf87'}},
 {id:'tail',name:'减速长尾',motion:true,settings:{rounds:'2',speed:'65',lifetime:'140'}},
 {id:'pingPong',name:'往返星雨',ordered:true,settings:{rounds:'2',order:'pingPong'}}
];
export function BurstPatternFields({form,onChange,timing=true,counts=true,layout=true,appearance=true,motion=true,sourceCount,capacity=8}:{form:BurstPatternForm;onChange:(f:BurstPatternForm)=>void;timing?:boolean;counts?:boolean;layout?:boolean;appearance?:boolean;motion?:boolean;sourceCount:number;capacity?:number}){
 const change=(key:keyof BurstPatternForm,value:string)=>onChange({...form,[key]:value}),rounds=Number(form.rounds),field=(key:keyof BurstPatternForm,label:string,min:number,max:number,step=1)=><label key={key}>{label}<input aria-label={label} type='number' min={min} max={max} step={step} value={form[key]} onChange={e=>change(key,e.target.value)}/></label>;
 return <fieldset className='burst-pattern-fields'><legend>重复与逐轮变化</legend>
  <label>从一个起点继续调整<select aria-label='重复编排起点' value='' onChange={e=>{const p=STARTERS.find(p=>p.id===e.target.value);if(p)onChange({...burstPatternForm(),...p.settings});}}><option value=''>选择重复起点</option>{STARTERS.filter(p=>(!p.timing||timing)&&(!p.count||counts)&&(!p.layout||layout)&&(!p.appearance||appearance)&&(!p.motion||motion)&&(!p.ordered||sourceCount>1)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  {field('rounds','片段重复次数',1,8)}
  {sourceCount>1&&<><label>每轮来源顺序<select aria-label='每轮来源顺序' value={form.order} onChange={e=>change('order',e.target.value)}><option value='forward'>正序</option><option value='reverse'>每轮反向</option><option value='pingPong'>正反交替</option></select></label><small>反向同时倒转内部时间间距；正反交替从正序开始。接缝两端仍各发射一次，运动方向由各批参数控制。</small></>}
  <small>{sourceCount}次来源 × {Number.isInteger(rounds)?rounds:'—'}轮 = {Number.isInteger(rounds)?sourceCount*rounds:'—'}次。{sourceCount?`本次最多容纳${capacity}次，最多${Math.floor(capacity/sourceCount)}轮。`:'请先选择来源。'}第一轮保留来源参数；后续轮次按下方规则变化。</small>
  {rounds>1&&<>
   {timing&&<><div className='effect-values'>{field('seam','轮次接缝间隔毫秒',1,30000)}{field('tempo','逐轮用时百分比',10,300,.1)}</div><small>接缝从上一轮末次发射到下一轮首发，不含粒子寿命。用时50%让每轮内部间距变为上一轮的一半；单次来源没有内部间距。</small></>}
   {counts&&<>{field('count','逐轮数量百分比',10,300,.1)}<small>按来源数量逐轮乘算后取整；50%时依次为原数量、1/2、1/4。超出1–120片会拦截，不自动裁切。</small></>}
   {layout&&<details className='burst-pattern-layout'><summary>逐轮空间变化</summary><div className='effect-values'>{field('offsetX','每轮横向偏移百分比',-100,100,.1)}{field('offsetY','每轮纵向偏移百分比',-100,100,.1)}{field('turn','每轮方向变化角度',-180,180,.1)}</div><small>后续每轮累计位移和转向；转向跨越±180°时环绕。发生变化的组转为本轮自定，继承起点使用目标整层；超出偏移范围整份拦截。</small></details>}
   {appearance&&<details className='burst-pattern-layout'><summary>逐轮外观</summary><div className='effect-values'>{field('size','逐轮大小百分比',10,300,.1)}{field('opacity','逐轮透明度百分比',0,300,.1)}</div><label>逐轮颜色方式<select aria-label='逐轮颜色方式' value={form.colorMode} onChange={e=>change('colorMode',e.target.value)}><option value='keep'>保留来源颜色</option><option value='multiply'>渐变染色 · 保留纹理与生命颜色</option><option value='replace'>渐变固定色 · 覆盖纹理与生命颜色</option></select></label>{form.colorMode!=='keep'&&<div className='effect-values'><label>末轮颜色<input type='color' aria-label='末轮颜色' value={/^#[0-9a-f]{6}$/iu.test(form.color)?form.color:'#ffbf87'} onChange={e=>change('color',e.target.value)}/></label><label>颜色代码<input aria-label='末轮颜色十六进制' value={form.color} maxLength={7} placeholder='#RRGGBB' spellCheck={false} onChange={e=>change('color',e.target.value)}/></label></div>}<small>颜色由各批有效颜色逐轮过渡到末轮色。大小、透明度按来源逐轮乘算；100%保持，透明度0%可让后续轮次隐去。大小范围10–300%，透明度范围0–100%，超出时整份拦截。</small></details>}
   {motion&&<details className='burst-pattern-layout'><summary>逐轮速度与寿命</summary><div className='effect-values'>{field('speed','逐轮速度百分比',0,300,.1)}{field('lifetime','逐轮寿命百分比',10,300,.1)}</div><small>按来源逐轮乘算，100%保留继承。继承寿命发生变化时，以目标整层寿命基准生成统一的本次寿命；该轮原有随机寿命差异会被统一。速度0%停止沿方向移动，风力与摆动仍生效。速度范围0–300%，寿命100–60000ms。</small></details>}
   {!timing&&<small>当前只复用所选参数，所有目标发射时刻保持；按轮展开后与目标逐一对应。</small>}
  </>}
 </fieldset>;
}
