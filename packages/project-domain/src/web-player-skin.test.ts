import { defaultListLayout, listKinds, listWindow, isVariableLayouts } from "./web-variable-lists";
import { defaultSystemMenu } from "./web-system-menu";
import { expect, it } from "vitest";
import { defaultReadingFrame, fitReadingRect, frameActor } from "./web-reading-frame";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, isWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, webPlayerSkinPreset } from "./index";
const fresh = () => createProjectTemplate("皮肤作品", "018f08d8-71a1-7bc2-a627-2f4a843ee155");
it("roundtrips a custom title, reading UI, font role and motion without changing the story", () => {
  const original = fresh(), skin = webPlayerSkinPreset("letter");
  const changed = applyWebPlayerAppearance(original, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, title: { ...skin.title, startLabel: "打开回信", width: 74 }, reading: { ...skin.reading, fontSize: 24, radius: 6 } } });
  const restored = loadProject(saveProject(changed));
  expect(readWebPlayerAppearance(restored)?.skin).toMatchObject({ title: { startLabel: "打开回信", width: 74 }, reading: { fontSize: 24, radius: 6 }, fonts: { body: "serif" }, motion: { text: "ink" } });
  expect(restored.scripts).toEqual(original.scripts);
  expect(original.ui.preservedFields).toBeUndefined();
});
it("keeps old appearance opt-in and rejects malformed styles rather than emitting arbitrary CSS", () => {
  const original = fresh(), skin = defaultWebPlayerSkin();
  expect(readWebPlayerAppearance(applyWebPlayerAppearance(original, DEFAULT_WEB_PLAYER_APPEARANCE))).not.toHaveProperty("skin");
  expect(isWebPlayerSkin({ ...skin, colors: { ...skin.colors, text: "url(https://bad.test)" } })).toBe(false);
  expect(isWebPlayerSkin({ ...skin, reading: { ...skin.reading, fontSize: 999 } })).toBe(false);
  expect(isWebPlayerSkin({ ...skin, motion: { ...skin.motion, duration: NaN } })).toBe(false);
  expect(isWebPlayerSkin({ ...skin, fonts: { ...skin.fonts, body: "asset:" } })).toBe(false);
  expect(isWebPlayerSkin({ ...skin, title: { ...skin.title, css: "background:red" } })).toBe(false);
});
it("requires inspected font and window references before applying", () => {
  const project = fresh(), skin = defaultWebPlayerSkin();
  expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, fonts: { ...skin.fonts, body: "asset:missing" } } })).toThrow("字体");
  expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, reading: { ...skin.reading, windowAssetId: "missing" } } })).toThrow("对话框");
  const withFont = { ...project, assets: { ...project.assets, assets: [{ assetId: "font", kind: "font", source: { mimeType: "font/woff2", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass" } } }] } };
  expect(readWebPlayerAppearance(applyWebPlayerAppearance(withFont, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, fonts: { ...skin.fonts, body: "asset:font" } } }))?.skin?.fonts.body).toBe("asset:font");
});

it("saves and validates the reading frame independently of stage and story data", () => {
  const project=fresh(),skin=webPlayerSkinPreset("letter");
  const name=fitReadingRect("name",{...defaultReadingFrame.name,x:99,width:32});
  expect(name.x).toBe(68);
  const readingFrame={...defaultReadingFrame,name,namePrefix:"夜班 · "};
  const appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,readingFrame}};
  const result=loadProject(saveProject(applyWebPlayerAppearance(project,appearance)));
  expect(readWebPlayerAppearance(result)?.skin?.readingFrame).toEqual(readingFrame);
  expect(result.scenes).toEqual(project.scenes);
  expect(skin.readingFrame).toBeUndefined();
  for(const patch of [{name:{...name,x:80}},{bar:{...readingFrame.bar,ink:"red"}},
    {next:{...readingFrame.next,size:200}},{cast:{...readingFrame.cast,zoom:0}},{namePrefix:"a\nb"}]){
    expect(isWebPlayerSkin({...skin,readingFrame:{...readingFrame,...patch}})).toBe(false);
  }
  const pair=[{x:30,y:100,scale:1,slot:"left"},{x:70,y:100,scale:1,slot:"right"}];
  expect(pair.map(actor=>frameActor(actor,{...readingFrame.cast,x:10,width:80,zoom:110}))).toEqual([
    {x:34,y:100,scale:1.1,slot:"left"},{x:66,y:100,scale:1.1,slot:"right"},
  ]);
});

it("validates and round-trips the optional system menu without changing the story", () => {
  const project = fresh(), skin = webPlayerSkinPreset("letter");
  const systemMenu = { ...defaultSystemMenu, entries: [...defaultSystemMenu.entries].reverse() };
  const result = loadProject(saveProject(applyWebPlayerAppearance(project,
    { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...skin, systemMenu } })));
  expect(readWebPlayerAppearance(result)?.skin?.systemMenu).toEqual(systemMenu);
  expect(result.scenes).toEqual(project.scenes);
  expect(skin.systemMenu).toBeUndefined();
  const entries = systemMenu.entries;
  for (const patch of [{ heading: " " }, { columns: 4 }, { accent: "red" }, { anchor: "top" },
    { entries: entries.slice(1) }, { entries: [entries[1], ...entries.slice(1)] },
    { resume: entries[0]!.label }, { entries: [{ ...entries[0], action: "unknown" }, ...entries.slice(1)] }]) {
    expect(isWebPlayerSkin({ ...skin, systemMenu: { ...systemMenu, ...patch } })).toBe(false);
  }
});

it("round-trips variable lists, validating sizes and retaining the item across edits", () => {
  const project=fresh(), skin=webPlayerSkinPreset("letter");
  const variableLists=Object.fromEntries(listKinds.map(kind=>[kind,defaultListLayout(kind)]));
  const result=loadProject(saveProject(applyWebPlayerAppearance(project,
    {...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,variableLists}})));
  expect(readWebPlayerAppearance(result)?.skin?.variableLists).toEqual(variableLists);
  expect(result.scenes).toEqual(project.scenes);
  expect(isVariableLayouts({})).toBe(false);
  for(const kind of listKinds){
    const layout=defaultListLayout(kind);
    for(const patch of [{align:"top"},{columns:7},{rows:0},{gap:1.5},{width:59},{selected:"red"},{disabled:""},{empty:" "}])
      expect(isWebPlayerSkin({...skin,variableLists:{[kind]:{...layout,...patch}}})).toBe(false);
    const size=layout.rows*layout.columns;
    const ids=Array.from({length:size},(_,i)=>String(i));
    const anchor={id:"末班车次线路交接文件".repeat(6),index:size};
    expect(listWindow([],layout,anchor).page).toBe(0);
    expect(listWindow([anchor.id],layout,anchor).index).toBe(0);
    expect(listWindow([...ids,anchor.id],layout,anchor).page).toBe(1);
    expect(listWindow([anchor.id,...ids],layout,anchor).index).toBe(0);
    expect(listWindow(ids,layout,anchor).index).toBe(size-1);
  }
});
