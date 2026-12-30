import { stageQuestionMaterials, type SharedItem, type StageQuestionReference, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export function QuestionMaterials({references, items, options, values, media, onRead}: {
  onRead?: ((trigger:HTMLButtonElement, input:"keyboard"|"pointer")=>void) | undefined;
  references: readonly StageQuestionReference[];
  items: readonly SharedItem[];
  options: readonly {optionId:string}[];
  values: WebLayoutVariableValues;
  media: readonly PlayerMediaAssetSourceV1[];
}) {
  const rows = stageQuestionMaterials(references,items,options,values);
  if (!rows.length) return null;
  return <div className="question-materials" role="list" aria-label="随题资料">
    {rows.map(({item,text,quantity,required},i)=>{
      const picture = item.image && media.find(asset=>asset.assetId===item.image && asset.mimeType.startsWith("image/"));
      const readable = onRead && quantity>0;
      return <div key={i} role="listitem">
        {readable && <button type="button" className="question-read" data-question-item={item.id}
          aria-label={"查阅 · "+item.name} aria-haspopup="dialog"
          onClick={event=>onRead(event.currentTarget,event.detail===0 ? "keyboard" : "pointer")}/>}
        {picture && <NativeAtlasImage src={picture.url} atlas={picture.atlas} canvasSampling={picture.canvasSampling} alt=""/>}
        <div>
          <div className="question-material-title">
            <strong>{item.name}</strong>
            {readable && <span aria-hidden="true">查阅　›</span>}
            {required && <span data-short={quantity<required || undefined}>持有 {quantity} / 需要 {required}{quantity<required && " · 不足"}</span>}
          </div>
          {text && <div>{text}</div>}
        </div>
      </div>;
    })}
  </div>;
}
