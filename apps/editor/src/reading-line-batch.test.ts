import {expect,it,vi} from "vitest";
import {applyWebPlayerAppearance,DEFAULT_WEB_READING_MOTION_TIMING,defaultWebPlayerSkin,exportProjectZip,importProjectZip,isWebPlayerSkin,loadProject,readWebPlayerAppearance,resolveWebReadingDeviceSkin,resolveWebReadingPerformanceSkin,saveProject,webReadingLineKey,webReadingLinePerformance} from "@world-studio/project-domain";
import {applyReadingLineBatch,copyReadingLinePerformances,readingBatchPreview,readingBatchSource,readingDraftBatchOperations,readingDraftBatchSelection,readingEditingSkin,removeCopiedReadingBindings,replaceReadingLineValues,restoreCopiedReadingBindings,type ReadingBatchLineException} from "./reading-line-batch";
import {readingDraftDeviceEdits,readingDeviceBatchEditKey} from "./reading-line-batch-devices";
import {batchScope,readingLineBatchFixture} from "./reading-line-batch-fixture";
vi.mock("virtual:world-player-export",()=>({default:{javascript:"",css:""}}));
const setup=()=>{const project=readingLineBatchFixture();return {project,skin:readingEditingSkin(project),source:batchScope(project),one:batchScope(project,"letter_1"),two:batchScope(project,"letter_3")};};
it("preselects only explicit draft differences, including clearing a field or restoring inheritance",()=>{
 const {skin,source}=setup();
 const draft=replaceReadingLineValues(skin,[{scope:source,value:{text:{reveal:null,textMotion:{effect:"wave",amplitude:2,period:600,stagger:30}}}}]);
 expect(readingDraftBatchOperations(skin,draft,source)).toEqual({"text:reveal":"clear","text:textMotion":"replace","name:effect":"inherit"});
 expect(readingDraftBatchOperations(skin,skin,source)).toEqual({});
});
it("plans only edited common, device and rule fields, retaining whole effects for a type change or explicit clear", () => {
  const {project,skin,source,one}=setup();
  const reveal={effect:"rise",interval:60,duration:400,rhythm:{comma:90,sentence:270,newline:460}} as const;
  const textMotion={effect:"wave",amplitude:2,period:1600,stagger:30} as const;
  const textEntrance={delay:40,duration:300,opacity:0,x:0,y:12,scale:100,rotate:0,blur:0,easing:"ease-out"} as const;
  const timing=DEFAULT_WEB_READING_MOTION_TIMING;
  const targetReveal={...reveal,effect:"fade",interval:44,duration:560,rhythm:{comma:70,sentence:430,newline:550}} as const;
  const targetTiming={...timing,when:"text-ready",context:"narration"} as const;
  const base=replaceReadingLineValues(skin,[
    {scope:source,value:{text:{reveal,textMotion,textEntrance},tracks:[{target:"dialogue",phases:{},timing:{...timing,context:"first"}}]}},
    {scope:one,value:{text:{reveal:targetReveal,textEntrance},tracks:[{target:"dialogue",phases:{},timing:targetTiming}]}},
  ]);
  const nextReveal={...reveal,interval:95};
  const nextMotion={...textMotion,effect:"glow",period:800} as const;
  const draft=replaceReadingLineValues(base,[{scope:source,value:{
    text:{reveal:nextReveal,textMotion:nextMotion,textEntrance:null},
    devices:{mobile:{"text:reveal":{...nextReveal,rhythm:{...reveal.rhythm,comma:300}}}},
    tracks:[{target:"dialogue",phases:{},timing:{...timing,replay:"line"}}],
  }}]);
  const selection=readingDraftBatchSelection(base,draft,source,"reader_a");
  expect(selection.textParameters).toEqual({reveal:["interval"]});
  expect(selection.deviceTextParameters).toEqual({"mobile:text:reveal":["comma"]});
  expect(selection.ruleOperations).toEqual({dialogue:{context:"clear",replay:"replace"}});
  expect(selection.operations).toMatchObject({"text:textEntrance":"clear","text:textMotion":"replace"});
  const result=applyReadingLineBatch(project,draft,readingBatchSource(project,draft,source,"current"),[one],
    selection.operations,selection.ruleOperations,new Map(),selection);
  const {context:_context,...keptTiming}=targetTiming;
  expect(webReadingLinePerformance(result.skin,one)?.value).toEqual({
    text:{reveal:{...targetReveal,interval:95},textMotion:nextMotion,textEntrance:null},
    devices:{mobile:{"text:reveal":{...targetReveal,interval:95,rhythm:{...targetReveal.rhythm,comma:300}}}},
    tracks:[{target:"dialogue",phases:{},timing:{...keptTiming,replay:"line"}}],
  });
});
it("uses the post-batch common value for device inheritance and skips an explicitly disabled device", () => {
  const {project,skin,one,two}=setup();
  const common={effect:"wave",amplitude:3,period:1800,stagger:70} as const;
  const device={effect:"glow",amplitude:9,period:780,stagger:20} as const;
  const base=replaceReadingLineValues(skin,[{scope:two,value:{devices:{mobile:{"text:textMotion":null}}}}]);
  const result=applyReadingLineBatch(project,base,{text:{textMotion:common}},[one,two],{"text:textMotion":"replace"},{},new Map(),{
    deviceEdits:[{device:"mobile",part:"text:textMotion",value:device}],
    deviceTextParameters:{"mobile:text:textMotion":["period"]},
  });
  expect(result.skippedDeviceTextParameterScopes).toEqual({desktop:[],mobile:[two]});
  expect(webReadingLinePerformance(result.skin,one)?.value).toEqual({
    text:{textMotion:common},devices:{mobile:{"text:textMotion":{...common,period:780}}},
  });
  expect(webReadingLinePerformance(result.skin,two)?.value).toEqual({
    text:{textMotion:common},devices:{mobile:{"text:textMotion":null}},
  });
});
it("preselects draft glyph appearance, preserves a mobile field across a shared edit, and reports incompatible lines", () => {
  const {project,skin,source,one,two}=setup();
  const reveal={effect:"custom",interval:65,duration:425,x:9,arrivalOpacity:15,arrivalOrigin:"left"} as const;
  const target={...reveal,interval:55,duration:550,x:-20,rhythm:{comma:100,sentence:260,newline:400}} as const;
  const fade={effect:"fade",interval:42,duration:250} as const;
  const before=replaceReadingLineValues(skin,[
    {scope:source,value:{text:{reveal}}},
    {scope:one,value:{text:{reveal:target}}},
    {scope:two,value:{text:{reveal:fade}}},
  ]);
  const shared={...reveal,interval:90,arrivalOrigin:"bottom"} as const;
  const mobile={...shared,arrivalOpacity:72,arrivalOrigin:"top"} as const;
  const draft=replaceReadingLineValues(before,[{scope:source,value:{text:{reveal:shared},devices:{mobile:{"text:reveal":mobile}}}}]);
  const selection=readingDraftBatchSelection(before,draft,source,"reader_a");
  expect(selection.textParameters).toEqual({reveal:["interval","arrivalOrigin"]});
  expect(selection.deviceTextParameters).toEqual({"mobile:text:reveal":["arrivalOpacity","arrivalOrigin"]});
  const exceptions=new Map([[webReadingLineKey(one),{preserve:false,operations:{},keepDeviceTextParameters:{"mobile:text:reveal":["arrivalOrigin"]}}]]);
  const value=readingBatchSource(project,draft,source,"current");
  const result=applyReadingLineBatch(project,draft,value,[one,two],selection.operations,{},exceptions,selection);
  const effective=resolveWebReadingPerformanceSkin(result.skin,one,"reader_a");
  expect(resolveWebReadingDeviceSkin(effective,"desktop").readingObjects?.text?.reveal).toEqual({...target,interval:90,arrivalOrigin:"bottom"});
  expect(resolveWebReadingDeviceSkin(effective,"mobile").readingObjects?.text?.reveal).toEqual({...target,interval:90,arrivalOpacity:72});
  expect(webReadingLinePerformance(result.skin,two)?.value).toEqual({text:{reveal:{...fade,interval:90}}});
  expect(result.skippedAppearanceScopes).toEqual({common:[two],desktop:[],mobile:[two]});
  const adopted=applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin:result.skin});
  const saved=readWebPlayerAppearance(loadProject(saveProject(adopted)))!.skin!;
  expect(webReadingLinePerformance(saved,one)?.value).toEqual(webReadingLinePerformance(result.skin,one)?.value);
});
it("preselects the changed device rule with the final shared rule as its baseline", () => {
  const {project,skin,source,one}=setup();
  const defaultRule=DEFAULT_WEB_READING_MOTION_TIMING;
  const prior={...defaultRule,until:"next-line"} as const;
  const common={...prior,replay:"line"} as const;
  const mobile={...common,when:"text-ready"} as const;
  const desktop={...prior,when:"auto"} as const;
  const before=replaceReadingLineValues(skin,[
    {scope:source,value:{tracks:[{target:"dialogue",phases:{},timing:prior}]}},
    {scope:one,value:{tracks:[{target:"dialogue",phases:{},timing:prior}],devices:{desktop:{"dialogue:timing":desktop}}}},
  ]);
  const after=replaceReadingLineValues(before,[{scope:source,value:{
    tracks:[{target:"dialogue",phases:{},timing:common}],devices:{mobile:{"dialogue:timing":mobile}},
  }}]);
  const selection=readingDraftBatchSelection(before,after,source,"reader_a");
  expect(selection.ruleOperations).toEqual({dialogue:{replay:"replace"}});
  expect(selection.deviceRuleOperations).toEqual({"mobile:dialogue:timing":{when:"replace"}});
  const result=applyReadingLineBatch(project,after,readingBatchSource(project,after,source,"current"),[one],
    selection.operations,selection.ruleOperations,new Map(),selection);
  expect(webReadingLinePerformance(result.skin,one)?.value).toEqual({
    tracks:[{target:"dialogue",phases:{},timing:common}],devices:{desktop:{"dialogue:timing":desktop},mobile:{"dialogue:timing":mobile}},
  });
});
it("reuses only selected device draft fields with local exceptions and keeps unrelated appearances inherited", () => {
  const { project, skin, source, one, two } = setup();
  const wave = { effect: "wave", amplitude: 2, period: 600, stagger: 30 };
  const base = replaceReadingLineValues({
    ...skin,
    readingDevices: { mobile: { "text:appearance": null } },
  }, [
    { scope: source, value: { devices: { mobile: { "text:appearance": { fontWeight: "bold" }, "text:textMotion": wave } } } },
    { scope: one, value: { devices: {
      desktop: { "text:reveal": null },
      mobile: { "text:appearance": { fontWeight: "bold", color: "#ee5522" }, "text:textMotion": wave, "name:emphasis": false },
    } } },
    { scope: two, value: { devices: { mobile: { "text:appearance": null, "text:textMotion": wave } } } },
  ]);
  const draft = replaceReadingLineValues(base, [{ scope: source, value: { devices: {
    desktop: { "text:textMotion": wave },
    mobile: { "text:appearance": { fontSize: 34 }, "text:reveal": null, "dialogue:entrance": false },
  } } }]);
  const edits = readingDraftDeviceEdits(base, draft, source);
  expect(edits.map(edit => [readingDeviceBatchEditKey(edit), edit.value])).toEqual([
    ["desktop:text:textMotion", wave],
    ["mobile:text:appearance:fontSize", 34],
    ["mobile:text:appearance:fontWeight", undefined],
    ["mobile:text:reveal", null],
    ["mobile:text:textMotion", undefined],
    ["mobile:dialogue:entrance", false],
  ]);
  const selected = edits.filter(edit => edit.device === "mobile");
  const exceptions = new Map([[webReadingLineKey(two), { preserve: false, operations: {}, keepDeviceEdits: ["mobile:text:textMotion"] }]]);
  const result = applyReadingLineBatch(project, draft, {}, [one, two], {}, {}, exceptions, { deviceEdits: selected });
  expect(result.changedScopes).toEqual([one, two]);
  expect(webReadingLinePerformance(result.skin, source)).toEqual(webReadingLinePerformance(draft, source));
  expect(webReadingLinePerformance(result.skin, one)?.value.devices).toEqual({
    desktop: { "text:reveal": null },
    mobile: { "text:appearance": { fontSize: 34, color: "#ee5522" }, "text:reveal": null, "name:emphasis": false, "dialogue:entrance": false },
  });
  expect(webReadingLinePerformance(result.skin, two)?.value.devices?.mobile).toMatchObject({
    "text:appearance": { fontSize: 34, color: null }, "text:reveal": null, "text:textMotion": wave,
  });
  expect(resolveWebReadingDeviceSkin(resolveWebReadingPerformanceSkin(result.skin, two, null), "mobile")
    .readingObjects?.text?.appearance?.normal).toEqual({ fontSize: 34 });
});
it("applies mixed per-category reuse to exact targets while preserving roles, unified objects, prose and sparse source omissions",()=>{
 const {project,skin,source,one,two}=setup(),before=JSON.stringify(project),preset=readingBatchSource(project,skin,source,"readingensemble_batch_text"),result=applyReadingLineBatch(project,skin,preset,[one,two],{"text:reveal":"replace","text:textMotion":"inherit","name:effect":"clear","name:timing":"replace"});expect(result.changedScopes).toHaveLength(2);expect(result.skin.readingObjects).toEqual(skin.readingObjects);expect(result.skin.readingSpeakerPerformances).toEqual(skin.readingSpeakerPerformances);expect(result.skin.readingEnsemblePresets).toEqual(skin.readingEnsemblePresets);expect(webReadingLinePerformance(result.skin,source)).toEqual(webReadingLinePerformance(skin,source));expect(webReadingLinePerformance(result.skin,one)!.value).toEqual({text:{reveal:{effect:"fade",interval:55,duration:350}},tracks:[{target:"name",phases:{emphasis:null}}]});expect(webReadingLinePerformance(result.skin,two)!.value.text!.textMotion).toBeUndefined();expect(resolveWebReadingPerformanceSkin(result.skin,two,"reader_b").readingObjects!.text!.reveal!.interval).toBe(55);expect(JSON.stringify(project)).toBe(before);
});
it("distinguishes the effective current line, inherited defaults and a portable sparse preset while retaining all supported phases without identity bindings",()=>{
 const {project,skin,source}=setup(),current=readingBatchSource(project,skin,source,"current"),defaults=readingBatchSource(project,skin,source,"defaults"),preset=readingBatchSource(project,skin,source,"readingensemble_batch_text");expect(current.text!.reveal!.interval).toBe(95);expect(defaults.text!.reveal!.interval).toBe(65);expect(current.tracks!.find(row=>row.target==="name")!.phases.emphasis).toBeNull();expect(preset.tracks).toBeUndefined();expect(current.tracks!.find(row=>row.target==="dialogue")!.phases).toHaveProperty("entrance");expect(JSON.stringify(current)).not.toMatch(/speakerId|sceneId|textId/);expect(()=>readingBatchSource(project,skin,source,"missing")).toThrow("来源搭配");
});
it("rejects missing, duplicate and oversized targets atomically and evaluates capacity after removals",()=>{
 const {project,skin,source,one}=setup(),full={...skin,readingLinePerformances:Array.from({length:512},(_,index)=>({sceneId:source.sceneId,textId:index===0?source.textId:`unused_${index}`,value:{text:{reveal:null}}}))},before=JSON.stringify(full),value=readingBatchSource(project,skin,source,"current");expect(()=>applyReadingLineBatch(project,full,value,[one],{"text:reveal":"replace"})).toThrow("最多512");expect(JSON.stringify(full)).toBe(before);expect(()=>applyReadingLineBatch(project,skin,value,[one,one],{})).toThrow("不重复");expect(()=>applyReadingLineBatch(project,skin,value,[{...one,textId:"deleted"}],{})).toThrow("不存在");expect(()=>applyReadingLineBatch(project,skin,value,Array.from({length:257},(_,index)=>({...one,textId:String(index)})),{})).toThrow("1–256");expect(()=>applyReadingLineBatch(project,skin,value,[one],{unknown:"replace"})).toThrow("类别");const released=replaceReadingLineValues(full,[{scope:one,value:{text:{reveal:null}}},{scope:source,value:undefined}]);expect(released.readingLinePerformances).toHaveLength(512);expect(isWebPlayerSkin(released)).toBe(true);
});
it("keeps all-preserve and absent-source reuse as no-ops, and restoring inheritance removes only the selected category",()=>{
 const {project,skin,source,one}=setup(),empty=applyReadingLineBatch(project,skin,{},[one],{"text:reveal":"replace"});expect(empty.changedScopes).toHaveLength(0);expect(empty.skin).toBe(skin);const inherited=applyReadingLineBatch(project,skin,{},[source],{"text:reveal":"inherit"});expect(webReadingLinePerformance(inherited.skin,source)!.value).toEqual({tracks:[{target:"name",phases:{emphasis:null}}]});expect(resolveWebReadingPerformanceSkin(inherited.skin,source,"reader_a").readingObjects!.text!.reveal!.interval).toBe(65);const preview=readingBatchPreview(project,inherited.skin,source);expect(readWebPlayerAppearance(preview)!.skin!.readingLinePerformances).toBeUndefined();expect(readWebPlayerAppearance(preview)!.skin!.readingSpeakerPerformances).toBeUndefined();expect(preview.scripts).toEqual(project.scripts);
});
it("honors whole-line and per-category exceptions ahead of shared operations and timing dimensions", () => {
  const { project, skin, source, one, two } = setup();
  const preset = readingBatchSource(project, skin, source, "readingensemble_batch_text");
  const exceptions = new Map<string, ReadingBatchLineException>([
    [webReadingLineKey(one), { preserve: true, operations: { "text:reveal": "clear" } }],
    [webReadingLineKey(source), { preserve: false, operations: { "text:reveal": "inherit", "name:timing": "keep" } }],
  ]);
  const result = applyReadingLineBatch(project, skin, preset, [one, source, two], { "text:reveal": "replace" }, { name: { when: "clear" } }, exceptions);
  expect(result.changedScopes).toEqual([source, two]);
  expect(webReadingLinePerformance(result.skin, one)).toEqual(webReadingLinePerformance(skin, one));
  expect(webReadingLinePerformance(result.skin, source)?.value).toEqual({ tracks: [{ target: "name", phases: { emphasis: null } }] });
  expect(resolveWebReadingPerformanceSkin(result.skin, source, "reader_a").readingObjects?.text?.reveal?.interval).toBe(65);
  expect(webReadingLinePerformance(result.skin, two)?.value.text?.reveal?.interval).toBe(55);
  expect(webReadingLinePerformance(result.skin, two)?.value.tracks?.[0]).toHaveProperty("timing");
  expect(() => applyReadingLineBatch(project, skin, preset, [two], {}, {}, exceptions)).toThrow("单句例外");
});
it("copies only explicit local metadata to a new identity and removes/restores it independently of other bindings",()=>{
 const {project,skin,source}=setup(),scene=source.sceneId,newScope={sceneId:scene,textId:"copy_text"},script=project.scripts[scene]!,original=script.statements.find(row=>row.textId===source.textId)!,copied={...project,scripts:{...project.scripts,[scene]:{...script,statements:[...script.statements,{...original,id:"copy_statement",textId:newScope.textId}]}}},after=copyReadingLinePerformances(copied,[{from:source,to:newScope}]),afterSkin=readWebPlayerAppearance(after)!.skin!;expect(webReadingLinePerformance(afterSkin,newScope)!.value).toEqual(webReadingLinePerformance(skin,source)!.value);expect(webReadingLinePerformance(afterSkin,newScope)!.value).not.toBe(webReadingLinePerformance(skin,source)!.value);expect(afterSkin.readingSpeakerPerformances).toEqual(skin.readingSpeakerPerformances);const removed=removeCopiedReadingBindings(after,[newScope]);expect(webReadingLinePerformance(readWebPlayerAppearance(removed.project)!.skin,newScope)).toBeUndefined();const restored=restoreCopiedReadingBindings(removed.project,removed.restore);expect(readWebPlayerAppearance(restored)!.skin).toEqual(afterSkin);expect(readWebPlayerAppearance(loadProject(importProjectZip(exportProjectZip(saveProject(restored)))))!.skin).toEqual(afterSkin);expect(()=>copyReadingLinePerformances(project,[{from:source,to:newScope}])).toThrow("对应无效");expect(isWebPlayerSkin(defaultWebPlayerSkin())).toBe(true);
});
