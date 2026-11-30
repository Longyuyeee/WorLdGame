import { expect,it } from "vitest";
import { DEFAULT_WEB_READING_NUMBER, defaultWebLayoutMotionCue, type CanonicalProject, type WebReadingObjectPreset } from "@world-studio/project-domain";
import { exportChoiceCombination, importChoiceCombination, inspectChoiceCombination } from "./choice-combination-file";
import { choiceOptionProject } from "./choice-option-test-fixture";

it("matches combination assets by digest and imports just the named preset without duplicate entries",()=>{
  const project=choiceOptionProject();
  const withAsset=(id:string):CanonicalProject=>({...project,assets:{...project.assets,assets:[{assetId:id,displayName:"来信按钮",source:{digest:`sha256:${"a".repeat(64)}`}}]}});
  const source:WebReadingObjectPreset={id:"reading_portable",name:"来信",target:"choice",object:{appearance:{normal:{imageAssetId:"source_image"}}},choiceStages:{exit:null}};
  const text=exportChoiceCombination(withAsset("source_image"),source);
  const existing:WebReadingObjectPreset={...source,object:{}};
  const next=importChoiceCombination(text,withAsset("local_image"),"choice",[existing]);
  expect(next.preset).toMatchObject({name:"来信 · 导入",object:{appearance:{normal:{imageAssetId:"local_image"}}},choiceStages:{exit:null}});
  expect(next.library[0]).toBe(existing);
  expect(importChoiceCombination(text,withAsset("local_image"),"choice",next.library).library).toBe(next.library);
  const first=importChoiceCombination(text,withAsset("local_image"),"choice",[]);
  expect(importChoiceCombination(text,withAsset("local_image"),"choice",first.library).library).toBe(first.library);
  expect(()=>importChoiceCombination(text,project,"choice",[])).toThrow("来信按钮");
  expect(()=>importChoiceCombination(text,withAsset("local_image"),"choiceNumber",[])).toThrow("编号组合");
});

it("preserves recorded entrance timing and distinguishes combinations with different timing",()=>{
  const project=choiceOptionProject();
  const preset:WebReadingObjectPreset={id:"reading_timed",name:"来信入场",target:"choice",object:{},choiceStages:{entrance:defaultWebLayoutMotionCue("entrance","fade")},choiceEntranceOffset:240};
  const text=exportChoiceCombination(project,preset);
  const imported=importChoiceCombination(text,project,"choice",[{...preset,choiceEntranceOffset:0}]);
  expect(imported.preset.choiceEntranceOffset).toBe(240);
  expect(imported.library).toHaveLength(2);
  expect(importChoiceCombination(text,project,"choice",imported.library).library).toBe(imported.library);
  expect(()=>exportChoiceCombination(project,{...preset,choiceEntranceOffset:1201})).toThrow("参数无效");
});

it("imports a paired package atomically, preserving both types and deduplicating on reimport",()=>{
  const project=choiceOptionProject();
  const withAsset=(id:string):CanonicalProject=>({...project,assets:{...project.assets,assets:[{assetId:id,displayName:"共用按钮图片",source:{digest:`sha256:${"b".repeat(64)}`}}]}});
  const button:WebReadingObjectPreset={id:"reading_button",name:"来信按钮",target:"choice",object:{appearance:{normal:{imageAssetId:"origin"}}},choiceStages:{exit:null}};
  const number:WebReadingObjectPreset={id:"reading_number",name:"来信编号",target:"choiceNumber",object:{number:{...DEFAULT_WEB_READING_NUMBER,format:"letters"}},choiceStages:{entrance:defaultWebLayoutMotionCue("entrance","rise")},choiceEntranceOffset:120};
  const text=exportChoiceCombination(withAsset("origin"),button,number);
  expect(JSON.parse(text).schemaVersion).toBe(2);
  const target=withAsset("local"),first=importChoiceCombination(text,target,"choiceNumber",[]);
  expect(first.presets).toHaveLength(2);
  expect(first.presets[0]!.object.appearance?.normal?.imageAssetId).toBe("local");
  expect(first.preset).toMatchObject({target:"choiceNumber",choiceEntranceOffset:120});
  expect(importChoiceCombination(text,target,"choice",first.library).library).toBe(first.library);
  const nearFull=Array.from({length:15},(_,i)=>({...number,id:`reading_saved_${i}`,name:`已保存 ${i}`,choiceEntranceOffset:i}));
  expect(()=>importChoiceCombination(text,target,"choiceNumber",nearFull)).toThrow("样式库已满");
  expect(nearFull).toHaveLength(15);
  expect(()=>importChoiceCombination(text,project,"choiceNumber",[])).toThrow("共用按钮图片");
  expect(()=>exportChoiceCombination(withAsset("origin"),button,{...button,id:"reading_other"})).toThrow("按钮与编号");
});

it("lists digest matches and accepts only eligible replacements for missing references",()=>{
  const project=choiceOptionProject(),digest=(byte:string)=>`sha256:${byte.repeat(64)}`;
  const image=(assetId:string,displayName:string,hash:string)=>({assetId,displayName,source:{digest:hash,mimeType:"image/png",byteLength:100},assetIndexMetadata:{inspection:{status:"pass",width:40,height:30}}});
  const source={...project,assets:{...project.assets,assets:[image("old_paper","旧纸笺",digest("a")),image("old_border","旧边框",digest("b"))]}};
  const replacement=image("new_paper","备用纸笺",digest("c"));
  const font={assetId:"font",kind:"font",source:{digest:digest("d"),mimeType:"font/woff2",byteLength:200},assetIndexMetadata:{inspection:{status:"pass"}}};
  const target={...project,assets:{...project.assets,assets:[replacement,image("local_border","工程边框",digest("b")),font]}};
  const preset:WebReadingObjectPreset={id:"reading_paper",name:"纸笺",target:"choice",object:{appearance:{normal:{imageAssetId:"old_paper"},hover:{imageAssetId:"old_border"}}},choiceStages:{exit:null}};
  const text=exportChoiceCombination(source,preset),report=inspectChoiceCombination(text,target,"choice");
  expect(report.references).toEqual([
    {id:"old_paper",name:"旧纸笺",kind:"image",match:undefined},
    {id:"old_border",name:"旧边框",kind:"image",match:{id:"local_border",name:"工程边框"}},
  ]);
  expect(report.alternatives.image.map(row=>row.id)).toEqual(["new_paper","local_border"]);
  expect(()=>importChoiceCombination(text,target,"choice",[],new Map([["old_paper","font"]]))).toThrow("旧纸笺");
  const result=importChoiceCombination(text,target,"choice",[],new Map([["old_paper","new_paper"],["old_border","new_paper"]]));
  expect(result.preset.object.appearance).toEqual({normal:{imageAssetId:"new_paper"},hover:{imageAssetId:"local_border"}});
});
