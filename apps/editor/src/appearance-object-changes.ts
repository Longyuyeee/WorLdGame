import {
  WEB_LAYOUT_SURFACE_LABELS,WEB_READING_OBJECT_LABELS,
  type WebLayoutComponent,type WebLayoutSurface,type WebNativeRegionSurface,type WebPageLayout,type WebPlayerSkin,type WebReadingObjectTarget,
} from '@world-studio/project-domain';
import {componentLabel,layoutComponentFieldLabel} from './layout-component-authoring';
import {nativeScreenObjectChanges} from './native-object-batch';
import {readingEffectChanges} from './reading-effect-selection';

type FeedbackTarget =
  | {kind:'native';surface:WebNativeRegionSurface;id:string}
  | {kind:'component';surface:WebLayoutSurface;id:string;customPageId?:string}
  | {kind:'reading';id:WebReadingObjectTarget};
export type AppearanceObjectChange=FeedbackTarget & {label:string;pageLabel:string;fields:readonly string[]};

const changedKeys=(before:Record<string,unknown>,after:Record<string,unknown>)=>
  [...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));

function componentFields(before:WebLayoutComponent,after:WebLayoutComponent){
  return changedKeys(before,after).flatMap(key=>{
    if(key==='appearance'||key==='motion'){
      const fields=readingEffectChanges({[key]:before[key]},{[key]:after[key]}).map(row=>row.label.replace(/^局部外观/u,'外观与状态'));
      if(fields.length)return fields;
    }
    return [layoutComponentFieldLabel(key)];
  });
}

function pageChanges(before:WebPageLayout|undefined,after:WebPageLayout|undefined,surface:WebLayoutSurface,pageLabel:string,customPageId?:string):AppearanceObjectChange[]{
  if(!before||!after||before.components===after.components)return [];
  const previous=new Map(before.components.map(row=>[row.id,row]));
  return after.components.flatMap(row=>{
    const original=previous.get(row.id);
    if(!original||original===row)return [];
    const fields=componentFields(original,row);
    return fields.length?[{kind:'component',surface,id:row.id,pageLabel,label:componentLabel(row),fields,...(customPageId?{customPageId}:{})}]:[];
  });
}

export function appearanceObjectChanges(before:WebPlayerSkin,after:WebPlayerSkin):readonly AppearanceObjectChange[]{
  const changes:AppearanceObjectChange[]=nativeScreenObjectChanges(before.screens,after.screens).map(row=>({
    kind:'native',surface:row.surface,id:row.id,label:row.label,pageLabel:WEB_LAYOUT_SURFACE_LABELS[row.surface],fields:row.fields.map(field=>field.label),
  }));
  if(before.layout!==after.layout){
    for(const [surface,label] of Object.entries(WEB_LAYOUT_SURFACE_LABELS) as [WebLayoutSurface,string][]){
      changes.push(...pageChanges(before.layout?.[surface],after.layout?.[surface],surface,label));
    }
    const previous=new Map(before.layout?.pages?.map(page=>[page.id,page]));
    for(const page of after.layout?.pages??[]){
      changes.push(...pageChanges(previous.get(page.id)?.layout,page.layout,'menu',page.name,page.id));
    }
  }
  if(before.readingObjects!==after.readingObjects){
    for(const [id,label] of Object.entries(WEB_READING_OBJECT_LABELS) as [WebReadingObjectTarget,string][]){
      const original=before.readingObjects?.[id]??{},next=after.readingObjects?.[id]??{};
      if(original===next)continue;
      const keys=changedKeys(original,next);
      if(!keys.length)continue;
      const detailed=readingEffectChanges(original,next).map(row=>row.label);
      changes.push({kind:'reading',id,label,pageLabel:'阅读与选项',fields:detailed.length?detailed:['局部阅读参数']});
    }
  }
  return changes;
}
