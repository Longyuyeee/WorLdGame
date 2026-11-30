import { defaultWebPlayerSkin, isWebReadingObjectPresets, remapWebPlayerSkinReferences, webPlayerCoverAssets, webPlayerFontAssets, webPlayerSkinFontReferences, webPlayerSkinImageReferences, webPlayerSkinReferences, WEB_PLAYER_SKIN_MAX_ASSETS, type CanonicalProject, type WebReadingObjectPreset } from "@world-studio/project-domain";
import type { ChoiceCombinationTarget } from "./choice-option-combinations";
import { describePlayerSkinAssets, resolvePlayerSkinAssetReferences } from "./player-skin-preset";

export const CHOICE_COMBINATION_FILE_LIMIT = 256 * 1024;
const format = "world-choice-combination";
const combinationKeys = new Set(["appearance","typography","number","choiceButtonStateMotion"]);
const presetSkin = (presets: readonly WebReadingObjectPreset[]) => ({ ...defaultWebPlayerSkin(), readingObjectPresets: presets });
function readCombination(value: unknown) {
  const rows = [value];
  if (!isWebReadingObjectPresets(rows)) throw Error("选项组合格式或参数无效。");
  const preset = rows[0]!;
  if (!preset.choiceStages || Object.keys(preset.object).some(key=>!combinationKeys.has(key))) throw Error("请选择不带选项绑定的外观与演出组合。");
  if (!Object.keys(preset.object).length && !Object.keys(preset.choiceStages).length) throw Error("文件中没有可取用的组合参数。");
  return preset;
}

function readPair(value: unknown) {
  if (!Array.isArray(value) || value.length!==2 || !isWebReadingObjectPresets(value)) throw Error("请选择包含按钮与编号各一个组合的文件。");
  const presets=value.map(readCombination);
  if (new Set(presets.map(row=>row.target)).size!==2) throw Error("组合包须分别包含按钮与编号组合。");
  return presets;
}

export function exportChoiceCombination(project: CanonicalProject, source: WebReadingObjectPreset, companion?: WebReadingObjectPreset) {
  const preset = readCombination(source);
  const presets = companion ? readPair([preset,companion]) : [preset];
  const assets = describePlayerSkinAssets(project,webPlayerSkinReferences(presetSkin(presets)));
  const file = companion ? {format,schemaVersion:2,presets,assets} : {format,schemaVersion:1,preset,assets};
  const text=JSON.stringify(file,null,2);
  if(new TextEncoder().encode(text).length>CHOICE_COMBINATION_FILE_LIMIT)throw Error("选项组合超过 256 KB，无法导出。");
  return text;
}

type ChoiceAssetKind = "image" | "font";
type ChoiceAsset = { id:string; name:string };
export interface ChoiceCombinationInspection {
  presets: readonly WebReadingObjectPreset[];
  references: readonly { id:string; name:string; kind:ChoiceAssetKind; match?:ChoiceAsset | undefined }[];
  alternatives: Record<ChoiceAssetKind, readonly ChoiceAsset[]>;
}

export function inspectChoiceCombination(text: string, project: CanonicalProject, target: ChoiceCombinationTarget): ChoiceCombinationInspection {
  if(new TextEncoder().encode(text).length>CHOICE_COMBINATION_FILE_LIMIT)throw Error("选项组合文件最大 256 KB。");
  let file: {format?:unknown;schemaVersion?:unknown;preset?:unknown;presets?:unknown;assets?:unknown}|null;
  try { file=JSON.parse(text); } catch { throw Error("无法读取选项组合文件。"); }
  if(file?.format!==format || (file.schemaVersion!==1 && file.schemaVersion!==2) || !Array.isArray(file.assets) || file.assets.length>WEB_PLAYER_SKIN_MAX_ASSETS)throw Error("请选择导出的 .worldchoice.json 文件。");
  const sources=file.schemaVersion===2 ? readPair(file.presets) : [readCombination(file.preset)];
  if(!sources.some(row=>row.target===target))throw Error(target==="choice"?"请选择按钮组合，或切换到编号后导入。":"请选择编号组合，或切换到按钮后导入。");
  const skin=presetSkin(sources), fonts=new Set(webPlayerSkinFontReferences(skin)), images=new Set(webPlayerSkinImageReferences(skin));
  const {references}=resolvePlayerSkinAssetReferences(project,webPlayerSkinReferences(skin),file.assets);
  const labels=new Map(project.assets.assets.map(row=>[String(row.assetId??row.id),String(row.displayName??row.assetId??row.id)]));
  const toChoiceAsset=(id:string):ChoiceAsset=>({id,name:labels.get(id)??id});
  const alternatives={image:webPlayerCoverAssets(project).map(row=>toChoiceAsset(String(row.assetId??row.id))),font:webPlayerFontAssets(project).map(row=>toChoiceAsset(String(row.assetId??row.id)))};
  return {presets:sources,alternatives,references:references.map(({id,name,matchId})=>{
    if(fonts.has(id)&&images.has(id))throw Error(`「${name}」同时被用作图片和字体，请修正来源组合。`);
    return {id,name,kind:fonts.has(id)?"font":"image",match:matchId?toChoiceAsset(matchId):undefined};
  })};
}

export function importChoiceCombination(text: string, project: CanonicalProject, target: ChoiceCombinationTarget, library: readonly WebReadingObjectPreset[], overrides: ReadonlyMap<string,string> = new Map()) {
  const inspection=inspectChoiceCombination(text,project,target),replacements=new Map<string,string>(),missing:string[]=[];
  for(const reference of inspection.references){
    const override=overrides.get(reference.id);
    if(reference.match)replacements.set(reference.id,reference.match.id);
    else if(override && inspection.alternatives[reference.kind].some(row=>row.id===override))replacements.set(reference.id,override);
    else missing.push(reference.name);
  }
  if(missing.length)throw Error(`目标工程缺少组合素材：${missing.join("、")}。请对应这些素材。`);
  let merged=library;
  const remapped=remapWebPlayerSkinReferences(presetSkin(inspection.presets),id=>replacements.get(id)??id).readingObjectPresets!;
  const presets=remapped.map(row=>{
    const result=mergeChoiceCombination(row,merged);
    merged=result.library;
    return result.preset;
  });
  return {preset:presets.find(row=>row.target===target)!,presets,library:merged};
}

function mergeChoiceCombination(preset: WebReadingObjectPreset, library: readonly WebReadingObjectPreset[]) {
  const same=library.find(row=>row.target===preset.target && JSON.stringify([row.object,row.choiceStages,row.choiceEntranceOffset])===JSON.stringify([preset.object,preset.choiceStages,preset.choiceEntranceOffset]));
  if(same)return {preset:same,library};
  if(library.length>=16)throw Error("阅读样式库已满，请整理后再导入组合。");
  let name=preset.name;
  for(let n=1;library.some(row=>row.name===name);n++){
    const suffix=n===1?" · 导入":` · 导入 ${n}`;
    name=preset.name.slice(0,48-suffix.length)+suffix;
  }
  const next={...preset,id:`reading_${crypto.randomUUID().replaceAll("-","")}`,name};
  return {preset:next,library:[...library,next]};
}
