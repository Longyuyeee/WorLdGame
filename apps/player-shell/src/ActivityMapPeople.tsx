import type { ActivityPortraitCrop } from "@world-studio/project-domain";
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ActivityContactPhoto } from "./ActivityContactPhoto";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./activity-map-people.css";

type Person = {
  id:string; name:string; task:string; place:string;
  photo:PlayerMediaAssetSourceV1|undefined; zoom:number|undefined; crop:ActivityPortraitCrop|undefined;
};
type Box = Pick<DOMRect,"top"|"left"|"right"|"bottom">;

// Keep the whole building clickable. A separate control beside its sign inspects the job.
// When space is scarce the mission book remains available even if a badge cannot fit.
export function ActivityMapPeople({field,places,people,inspect}:{
  places:readonly {optionId:string}[]; field:HTMLDivElement; people:readonly Person[];
  inspect:(id:string,trigger:HTMLButtonElement)=>void;
}) {
  const controls=useRef(new Map<string,HTMLButtonElement>());
  const ids=JSON.stringify([places.map(p=>p.optionId),people.map(p=>p.id)]);
  useLayoutEffect(()=>{
    const pins=Array.from(field.querySelectorAll<HTMLButtonElement>("button[data-map-place]"));
    function placeBadges(){
      const area=field.getBoundingClientRect();
      if(!area.width || !area.height || !field.isConnected) return;
      const occupied:Box[]=[];
      const labels=new Map<string,DOMRect>();
      for(const pin of pins){
        const rect=pin.querySelector("span")?.getBoundingClientRect();
        if(!rect || !rect.width)continue;
        labels.set(pin.dataset.mapPlace!,rect);
        occupied.push(rect);
      }
      for(const [id,button] of controls.current){
        const anchor=labels.get(id);
        const {width:w,height:h}=button.getBoundingClientRect();
        let found=false;
        if(anchor && w && h){
          const pad=4, x=(anchor.left+anchor.right-w)/2, y=(anchor.top+anchor.bottom-h)/2;
          const slots=[[x,anchor.top-h-pad],[x,anchor.bottom+pad],[anchor.left-w-pad,y],[anchor.right+pad,y]] as const;
          for(const [start,top] of slots){
            const left=Math.max(area.left+pad,Math.min(start,area.right-w-pad));
            const right=left+w, bottom=top+h;
            if(top<area.top+pad || bottom>area.bottom-pad || right>area.right-pad ||
              occupied.some(r=>r.right>left-2 && r.left<right+2 && r.bottom>top-2 && r.top<bottom+2))continue;
            occupied.push({left,top,right,bottom});
            button.style.left=(100*(left-area.left)/area.width)+"%";
            button.style.top=(100*(top-area.top)/area.height)+"%";
            found=true;
            break;
          }
        }
        button.toggleAttribute("data-placed",found);
      }
    }
    placeBadges();
    const observer=new ResizeObserver(placeBadges);
    observer.observe(field);
    for(const pin of pins)observer.observe(pin.querySelector("span") ?? pin);
    controls.current.forEach(button=>observer.observe(button));
    return ()=>observer.disconnect();
  },[field,ids]);
  return createPortal(people.map(({id,name,task,place,photo,zoom,crop})=>
    <button key={id} type="button" className="activity-on-duty" data-duty-place={id}
      ref={el=>{if(el)controls.current.set(id,el);else controls.current.delete(id);}}
      aria-haspopup="dialog" aria-label={name+" · "+place+" · 查看"+task} title={task}
      onKeyDown={e=>{
        if(e.key==="Enter" || e.key===" "){e.stopPropagation();if(e.repeat)e.preventDefault();}
      }}
      onClick={e=>{e.stopPropagation();inspect(id,e.currentTarget);}}>
      <ActivityContactPhoto key={photo?.assetId ?? name} className="duty-photo" photo={photo} name={name} zoom={zoom} crop={crop}/>
      <b>{name}</b><span aria-hidden="true">›</span>
    </button>
  ),field);
}
