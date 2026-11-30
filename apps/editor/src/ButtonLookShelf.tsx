import type {WebButtonLooks} from "@world-studio/project-domain";
import "./styles/button-look-reuse.css";

export function ButtonLookShelf({looks,disabled,onOpen,onBatch,onTransfer}:{
  looks:WebButtonLooks|undefined;disabled:boolean;
  onOpen:(id:string,trigger:HTMLButtonElement)=>void;
  onBatch:(trigger:HTMLButtonElement)=>void;
  onTransfer?:(trigger:HTMLButtonElement)=>void;
}){
  const favorites=(looks?.favoritePresetIds??[]).flatMap(id=>{
    const preset=looks?.presets?.find(row=>row.id===id);
    return preset?[preset]:[];
  });
  return <details className="button-look-shelf">
    <summary>常用按钮模板{favorites.length>0&&` · ${favorites.length}`}</summary>
    <div className="reading-toolbar-actions">
      {favorites.map(row=><button key={row.id} type="button" disabled={disabled} onClick={event=>onOpen(row.id,event.currentTarget)}>{row.name}</button>)}
      <button type="button" disabled={disabled} onClick={event=>onBatch(event.currentTarget)}>批量取用按钮样式</button>
      {onTransfer&&<button type="button" disabled={disabled} onClick={event=>onTransfer(event.currentTarget)}>跨作品模板包</button>}
    </div>
    {!favorites.length&&<small>收藏的模板会显示在这里。</small>}
  </details>;
}
