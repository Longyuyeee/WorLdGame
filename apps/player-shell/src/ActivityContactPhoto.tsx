import { activityPortraitStyle, type ActivityPortraitCrop } from "@world-studio/project-domain";
import { useState } from "react";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export function ActivityContactPhoto({photo,name,zoom=1,crop,className}:{
  photo:PlayerMediaAssetSourceV1 | undefined; name:string; zoom?:number | undefined; crop?:ActivityPortraitCrop | undefined; className:string;
}) {
  const [failed,setFailed]=useState(false);
  const [loaded,setLoaded]=useState<string>();
  const call=className==="call-photo";
  return <span className={className} aria-hidden="true">{photo && !failed ?
    <>
      {call && loaded!==photo.url && <span className="call-initial">{name.slice(0,1)}</span>}
      <NativeAtlasImage src={photo.url} atlas={photo.atlas} loading={call ? "eager":"lazy"} decoding="async" alt="" hideResourceError
        onLoad={call ? ()=>setLoaded(photo.url) : undefined}
        onResourceState={state=>{if(call && state==="ready")setLoaded(photo.url);}}
        onError={()=>setFailed(true)} onResourceFailure={()=>setFailed(true)} style={activityPortraitStyle(zoom,crop)}/>
    </> :
    name.slice(0,1)}</span>;
}
