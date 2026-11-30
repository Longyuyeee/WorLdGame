import {
  applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,exportProjectBinaryZip,importProjectBinaryZip,
  WEB_BUTTON_TAKE_PROFILE_LIMIT,WEB_PLAYER_SKIN_MAX_ASSETS,WEB_LAYOUT_VISUAL_STATES,WEB_READING_TOOLBAR_STATES,webButtonLookReferences,type CanonicalProject,type WebButtonLookPreset,type WebButtonTakeProfile,type WebPlayerAppearance,
  type WebPlayerSkin,type WebSaveButtonScope,
} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {applyButtonLookFields,withButtonLookLibrary,type ButtonLookTarget} from "./button-look-authoring";
import {applySkinImportPlan,prepareSkinCandidate,readSkinBundleFiles,skinBundleFiles,SKIN_BUNDLE_MAX_BYTES,type SkinAssetChoice,type SkinBundle} from "./player-skin-bundle";
import { applyButtonLookBatch, emptyButtonTargetTake, matchingButtonStateTakes, type ContextButtonTarget } from "./button-look-batch";
import { appendButtonTakeProfiles, buttonTakeProfileScope, withButtonTakeProfiles } from "./button-look-take-profiles";

const descriptorName="button-look.json";
const packageAppearance=(preset:WebButtonLookPreset,profiles:readonly WebButtonTakeProfile[] = [])=>({
  ...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),libraryOnly:"native" as const,
    buttonLooks:{presets:[preset],...(profiles.length ? {takeProfiles:profiles} : {})}},
});
const portableRows=(profile:WebButtonTakeProfile)=>profile.rows.map((row,index)=>({...row,key:`slot:${index+1}`}));

export async function exportButtonLookPackage(project:CanonicalProject,preset:WebButtonLookPreset,reader:AssetLibraryReader|null,signal:AbortSignal,profiles:readonly WebButtonTakeProfile[] = []){
  const attached=profiles.filter(profile=>profile.source===preset.id).map(profile=>({...profile,rows:portableRows(profile)}));
  const {"skin.json":descriptor,...resources}=await skinBundleFiles(project,packageAppearance(preset,attached),preset.name,reader,"",false,signal);
  return exportProjectBinaryZip({...resources,[descriptorName]:descriptor!});
}

export async function readButtonLookPackage(bytes:Uint8Array,signal:AbortSignal){
  if(bytes.byteLength>SKIN_BUNDLE_MAX_BYTES)throw Error("按钮模板包超过大小限制。");
  signal.throwIfAborted();
  const {[descriptorName]:descriptor,...resources}=importProjectBinaryZip(bytes,{
    maxEntries:WEB_PLAYER_SKIN_MAX_ASSETS+1,maxEntryBytes:32*1024*1024,maxTotalBytes:SKIN_BUNDLE_MAX_BYTES,
  });
  if(!descriptor||resources["skin.json"])throw Error("请选择导出的 .worldbutton.zip 按钮模板包。");
  const bundle=await readSkinBundleFiles({...resources,"skin.json":descriptor},signal);
  const looks=bundle.appearance.skin.buttonLooks;
  const preset=looks?.presets?.[0];
  if(!preset||looks.presets?.length!==1||Object.keys(looks).some(key=>key!=="presets"&&key!=="takeProfiles"))throw Error("模板包应包含一个独立按钮模板。");
  const profiles=looks.takeProfiles??[];
  if(profiles.some(profile=>profile.source!==preset.id))throw Error("模板包中有取用设置指向其他样式来源。");
  const {fonts,images}=webButtonLookReferences(looks);
  const allowed=new Set([...fonts,...images]);
  if(bundle.assets.some(row=>!allowed.has(row.assetId)))throw Error("模板包内含此按钮未引用的素材。");
  return {bundle,preset,profiles};
}

export async function prepareButtonLookPackage({bundle,project,appearance,standalone,preset,choices,target,scope,contextTarget,profiles=[],reader,signal}:{
  bundle:SkinBundle;project:CanonicalProject;appearance:WebPlayerAppearance&{skin:WebPlayerSkin};standalone:WebPlayerSkin["libraryOnly"];
  preset:WebButtonLookPreset;choices:Readonly<Record<string,SkinAssetChoice>>;target:ButtonLookTarget;scope?:WebSaveButtonScope|undefined;
  contextTarget?: ContextButtonTarget | undefined;
  profiles?: readonly WebButtonTakeProfile[];
  reader:AssetLibraryReader|null;signal:AbortSignal;
}){
  const staged=await prepareSkinCandidate({...bundle,publicCredits:""},project,packageAppearance(preset),choices,reader,signal);
  const incoming=staged.appearance.skin?.buttonLooks?.presets?.[0];
  if(!incoming)throw Error("按钮模板未能生成。");
  const library=[...(appearance.skin.buttonLooks?.presets??[]),incoming];
  const originalSkin=standalone?{...appearance.skin,libraryOnly:standalone}:appearance.skin;
  let skin=withButtonLookLibrary(originalSkin,library);
  const prior=skin.buttonLooks?.takeProfiles??[];
  if(prior.length+profiles.length>WEB_BUTTON_TAKE_PROFILE_LIMIT)throw Error("取用设置库空间不足，可仅导入模板。");
  if(profiles.length)skin=withButtonTakeProfiles(skin,appendButtonTakeProfiles(prior,profiles.map(profile=>({
    ...profile,id:crypto.randomUUID(),source:incoming.id,sourceScope:buttonTakeProfileScope(incoming.id,profile.sourceScope),rows:portableRows(profile),
  }))));
  const plan={...staged,contentKind:"button-look" as const,appearance:{...appearance,skin}};
  const candidate=contextTarget ? applyButtonLookBatch(skin,incoming.look,[{
    ...emptyButtonTargetTake(contextTarget),
    states: matchingButtonStateTakes(incoming.look,WEB_LAYOUT_VISUAL_STATES),
    feedback: new Set(Object.keys(incoming.look.feedback??{})),
  }]).skin : WEB_READING_TOOLBAR_STATES.reduce((next,state)=>{
    const appearance=incoming.look.appearance?.[state];
    const feedback=state==="normal"?incoming.look.feedback:undefined;
    return appearance||feedback?applyButtonLookFields(next,target,state,{...(appearance?{appearance:{[state]:appearance}}:{}),...(feedback?{feedback}:{})},scope):next;
  },skin);
  return {
    plan:{...plan,previewProject:applySkinImportPlan(staged.previewProject,plan)},
    compare:applyWebPlayerAppearance(staged.previewProject,{...appearance,skin:candidate}),incoming,
  };
}
