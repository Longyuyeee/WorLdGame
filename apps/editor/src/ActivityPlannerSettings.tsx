import {useState} from "react";
import {activityDate,validActivityDate,defaultPlannerPeriods, type ActivityPlanner, type PlannerActivity, type PlannerForecast, type PlannerRoutine} from "@world-studio/project-domain";

export function ActivityPlannerSettings({planner,places,images,numbers,calendarReady,startDate,opening,setOpening,change}:{
  planner:ActivityPlanner|undefined; places:readonly {id:string;label:string;hasCosts:boolean}[];
  images:readonly {id:string;name:string}[]; numbers:readonly {id:string;name:string}[]; calendarReady:boolean;
  startDate:string; opening:Readonly<Record<number,string>>; setOpening:(slot:number,id:string)=>void;
  change:(next:ActivityPlanner|undefined)=>void;
}){
  const [selected,setSelected]=useState("");
  const [openingDay,setOpeningDay]=useState(0);
  const place=places.find(p=>p.id===selected) ?? places[0];
  const activity=planner?.activities.find(a=>a.optionId===place?.id);
  const newEntry=():PlannerActivity=>({optionId:place!.id,name:place!.label,variable:"plan_"+crypto.randomUUID().replaceAll("-","")});
  const update=(row:PlannerActivity)=>{if(planner)change({...planner,activities:planner.activities.map(a=>a.optionId===row.optionId ? row : a)});};
  function setForecast(rows:readonly PlannerForecast[]) {
    if (!activity) return;
    const {forecast,...rest}=activity;
    update(rows.length ? {...rest,forecast:rows} : rest);
  }
  function changeForecast(variable:string, patch:Partial<Pick<PlannerForecast,"operation"|"label"|"amount">>) {
    setForecast((activity?.forecast ?? []).map(row=>row.variable===variable ? {...row,...patch} : row));
  }
  const routines=planner?.routines ?? [];
  function editRoutine(index:number, row?:PlannerRoutine) {
    if(!planner) return;
    const next=[...routines];
    if(row) next[index]=row;
    else next.splice(index,1);
    const {routines:previous,...rest}=planner;
    change(next.length ? {...rest,routines:next} : rest);
  }
  const opts=numbers.map(v=><option key={v.id} value={v.id}>{v.name}</option>);
  return <details className="activity-planner-settings"><summary>玩家周计划{planner?" · "+planner.title:""}</summary>
    <label><input type="checkbox" checked={!!planner} disabled={!planner && (!calendarReady||!place)} onChange={e=>{
      change(e.target.checked ? {title:"每周行程",periods:defaultPlannerPeriods,activities:[newEntry()]} : undefined);
    }}/>玩家可从地图日期安排本周和下周的活动</label>
    {!calendarReady && <small>在上方启用作品日历，并选择已过天数和当前小时。</small>}
    {planner && <><label>日程表名称<input maxLength={24} value={planner.title} onChange={e=>change({...planner,title:e.target.value})}/></label>
      <label>行程表外观<select value={planner.appearance ?? "sheet"} onChange={e=>{
        const {appearance,...rest}=planner;change(e.target.value==="fullWeek" ? {...rest,appearance:"fullWeek"} : rest);
      }}><option value="sheet">地图上的面板</option><option value="fullWeek">全屏周历</option></select></label>
      <label><input type="checkbox" checked={!!planner.compareActivities} onChange={e=>{
        const {compareActivities,...rest}=planner;
        change(e.target.checked ? {...rest,compareActivities:true} : rest);
      }}/>试排时并排比较原安排和候选活动</label>
      {planner.compareActivities && <small>玩家确认后才会更改安排，离开周历前可撤销上一次调整。下方「预计变化」决定对照表显示的数值。</small>}
      <label><input type="checkbox" checked={!!planner.playback} onChange={e=>{
        const {playback,...rest}=planner;change(e.target.checked ? {...rest,playback:{stats:[]}} : rest);
      }}/>允许玩家连续执行本周安排</label>
      {planner.playback && <fieldset><legend>活动结算</legend>
        <small>选择要在行程表显示变化的属性。数值由地点的剧情结算。</small>
        {planner.playback.stats.map((stat,i)=><div key={stat.variable}>
          <label>显示名称<input value={stat.label} onChange={e=>change({...planner,playback:{stats:planner.playback!.stats.map((s,j)=>j===i?{...s,label:e.target.value}:s)}})}/></label>
          <button type="button" onClick={()=>change({...planner,playback:{stats:planner.playback!.stats.filter((_,j)=>j!==i)}})}>移除{stat.label}</button>
        </div>)}
        {planner.playback.stats.length<4 && <label>添加结算属性<select aria-label="添加结算属性" value="" onChange={e=>{
          const v=numbers.find(v=>v.id===e.target.value);if(v)change({...planner,playback:{stats:[...planner.playback!.stats,{variable:v.id,label:v.name}]}});
        }}><option value="">选择数值变量</option>{numbers.filter(v=>!planner.playback!.stats.some(s=>s.variable===v.id)).map(v=><option value={v.id} key={v.id}>{v.name}</option>)}</select></label>}
      </fieldset>}
      <div className="planner-period-settings">{planner.periods.map((p,i)=><fieldset key={i}><legend>时段 {i+1}</legend>
        <label>名称<input aria-label={"时段 "+(i+1)+" 名称"} maxLength={8} value={p.name} onChange={e=>change({...planner,
          periods:planner.periods.map((v,j)=>j===i?{...v,name:e.target.value}:v)})}/></label>
        <label>起始小时<select aria-label={"时段 "+(i+1)+" 起始小时"} value={p.start} onChange={e=>change({...planner,
          periods:planner.periods.map((v,j)=>j===i?{...v,start:Number(e.target.value)}:v)})}>
          {Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,"0")}:00</option>)}</select></label>
      </fieldset>)}</div>
      <details><summary>玩家可套用的日程方案 · {routines.length} / 4</summary>
        <small>玩家可在周历中一次安排多天。默认只填空位，预约不会被覆盖。留空的时段保留原安排。</small>
        {routines.map((routine,r)=><fieldset key={r}><legend>方案 {r+1}</legend>
          <label>方案名称<input aria-label={"方案 "+(r+1)+" 名称"} maxLength={14} value={routine.name}
            onChange={e=>editRoutine(r,{...routine,name:e.target.value})}/></label>
          <div className="planner-period-settings">
            {planner.periods.map((period,i)=>{
              const available=planner.activities.filter(a=>!a.reservation && (!a.allowedPeriods || a.allowedPeriods.includes(i)));
              const selected=routine.slots[i];
              return <label key={i}>{period.name}<select aria-label={"方案 "+(r+1)+" "+period.name} value={selected}
                onChange={e=>editRoutine(r,{...routine,slots:routine.slots.map((id,j)=>j===i ? e.target.value : id)})}>
                <option value="">保留原安排</option>
                {selected && !available.some(a=>a.optionId===selected) && <option value={selected}>请重新选择</option>}
                {available.map(a=><option key={a.optionId} value={a.optionId}>{a.name}</option>)}
              </select></label>;
            })}
          </div>
          <button type="button" onClick={()=>editRoutine(r)}>移除方案 {r+1}</button>
        </fieldset>)}
        {routines.length<4 && <button type="button" onClick={()=>editRoutine(routines.length,{name:"新方案 "+(routines.length+1),slots:["","",""]})}>添加日程方案</button>}
      </details>
      {calendarReady && validActivityDate(startDate) && <details><summary>开局七天的安排</summary>
        <small>新游戏沿用这份安排，玩家可以在地图行程表里改。</small>
        <label>选择日期<select value={openingDay} onChange={e=>setOpeningDay(Number(e.target.value))}>
          {Array.from({length:7},(_,i)=><option key={i} value={i}>{activityDate(startDate,i,"zh-CN")}</option>)}
        </select></label>
        {planner.periods.map((period,i)=>{
          const slot=openingDay*3+i;
          const available=planner.activities.filter(a=>!a.reservation && (a.allowedPeriods?.includes(i) ?? true));
          return <label key={i}>{period.name}<select aria-label={"开局安排 · "+period.name}
            value={available.some(a=>a.optionId===opening[slot]) ? opening[slot] : ""} onChange={e=>setOpening(slot,e.target.value)}>
            <option value="">空闲</option>{available.map(a=><option key={a.optionId} value={a.optionId}>{a.name}</option>)}
          </select></label>;
        })}
      </details>}
      {place && <><label>配置地点<select aria-label="周计划配置地点" value={place.id} onChange={e=>setSelected(e.target.value)}>
        {places.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label><input type="checkbox" checked={!!activity} onChange={e=>change({...planner,
          activities:e.target.checked ? [...planner.activities,newEntry()] : planner.activities.filter(a=>a.optionId!==place.id)})}/>加入周计划</label>
        {activity && <><label>活动名称<input value={activity.name} maxLength={32} onChange={e=>update({...activity,name:e.target.value})}/></label>
          <label><input type="checkbox" checked={!!activity.accent} onChange={e=>{
            const {accent,...rest}=activity;
            update(e.target.checked ? {...rest,accent:"#358d82"} : rest);
          }}/>为此活动添加颜色标记</label>
          {activity.accent && <label>活动标记颜色<input type="color" value={activity.accent} onChange={e=>update({...activity,accent:e.target.value})}/></label>}
          <details key={activity.optionId}><summary>预计变化{activity.forecast?.length ? " · "+activity.forecast.length+" 项" : ""}</summary>
            <small>玩家试排时可比较这些数值。实际收益和消耗由地点剧情决定。</small>
            {(place.hasCosts || activity.includeCosts) && <>
              <label><input type="checkbox" checked={!!activity.includeCosts} onChange={e=>{
                const {includeCosts,...rest}=activity;
                update(e.target.checked ? {...rest,includeCosts:true} : rest);
              }}/>预计变化自动扣除该地点的办理消耗</label>
              {activity.includeCosts && <small>报酬填扣费前的金额。道具和费用从办理条件读取，设为指定值的属性直接使用最终值。</small>}
            </>}
            {(activity.forecast ?? []).map(row=><fieldset key={row.variable}><legend>{numbers.find(n=>n.id===row.variable)?.name ?? row.variable}</legend>
              <label>显示名称<input value={row.label} maxLength={32} onChange={e=>changeForecast(row.variable,{label:e.target.value})}/></label>
              <label>变化方式<select value={row.operation} onChange={e=>changeForecast(row.variable,{operation:e.target.value as PlannerForecast["operation"]})}>
                <option value="gain">增加</option><option value="spend">消耗</option><option value="set">恢复或设为指定值</option>
              </select></label>
              <label>数值来源<select value={typeof row.amount==="string" ? row.amount : ""} onChange={e=>changeForecast(row.variable,{amount:e.target.value || 0})}>
                <option value="">固定数值</option>{opts}</select></label>
              {typeof row.amount==="number" && <label>数值<input type="number" step="any" min={row.operation==="set" ? undefined : 0}
                value={Number.isFinite(row.amount)?row.amount:""} onChange={e=>changeForecast(row.variable,{amount:e.currentTarget.valueAsNumber})}/></label>}
              <button type="button" onClick={()=>setForecast(activity.forecast!.filter(r=>r.variable!==row.variable))}>移除{row.label}</button>
            </fieldset>)}
            {(activity.forecast?.length ?? 0)<4 && <label>添加预计变化<select value="" onChange={e=>{
              const v=numbers.find(n=>n.id===e.target.value);
              if(v)setForecast([...(activity.forecast ?? []),{variable:v.id,label:v.name,operation:"gain",amount:1}]);
            }}><option value="">选择属性或资源</option>{numbers.filter(v=>!activity.forecast?.some(r=>r.variable===v.id)).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
          </details>
          {planner.playback && !activity.reservation && <label><input type="checkbox" checked={!!activity.pauseBefore} onChange={e=>{
            const {pauseBefore,...rest}=activity;update(e.target.checked ? {...rest,pauseBefore:true} : rest);
          }}/>执行到此活动时暂停，由玩家确认前往</label>}
          {!activity.reservation && <fieldset><legend>可安排时段</legend>{planner.periods.map((period,i)=>{
            const allowed=activity.allowedPeriods ?? [0,1,2], checked=allowed.includes(i);
            return <label key={i}><input type="checkbox" checked={checked} disabled={checked && allowed.length===1}
              onChange={()=>{const next=checked?allowed.filter(p=>p!==i):[...allowed,i].sort();
                const {allowedPeriods,...rest}=activity;update(next.length===3?rest:{...rest,allowedPeriods:next});}}/>{period.name}</label>;
          })}</fieldset>}
          <label>活动配图<select value={activity.image ?? ""} onChange={e=>{const {image,...rest}=activity;update(e.target.value?{...rest,image:e.target.value}:rest);}}>
            <option value="">使用名称首字</option>{images.map(img=><option key={img.id} value={img.id}>{img.name}</option>)}</select></label>
          <label><input type="checkbox" checked={!!activity.reservation} onChange={e=>{const {reservation,...rest}=activity;
            update(e.target.checked?{...rest,reservation:{day:"",period:0}}:rest);}}/>由剧情预约占用时段</label>
          {activity.reservation && <fieldset><legend>预约生效条件</legend>
            <label>预约日期变量<select value={activity.reservation.day} onChange={e=>update({...activity,reservation:{...activity.reservation!,day:e.target.value}})}>
              <option value="">选择距作品起始日的天数</option>{opts}</select></label>
            <label>预约时段<select value={activity.reservation.period} onChange={e=>update({...activity,reservation:{...activity.reservation!,period:Number(e.target.value)}})}>
              {planner.periods.map((p,i)=><option value={i} key={i}>{p.name}</option>)}</select></label>
            <label>仅在变量等于指定值时生效<select value={activity.reservation.gate??""} onChange={e=>{
              const {gate,equals,...rest}=activity.reservation!;update({...activity,reservation:e.target.value?{...rest,gate:e.target.value,equals:equals??1}:rest});
            }}><option value="">仅按预约日期</option>{opts}</select></label>
            {activity.reservation.gate && <label>生效值<input type="number" value={activity.reservation.equals??1}
              onChange={e=>update({...activity,reservation:{...activity.reservation!,equals:e.currentTarget.valueAsNumber}})}/></label>}
            <small>预约当天优先显示该地点。取消预约后恢复玩家原先的安排。</small>
          </fieldset>}</>}
      </>}</>}
  </details>;
}
