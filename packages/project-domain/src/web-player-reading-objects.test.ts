import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebPlayerSkin, readWebPlayerAppearance, remapWebPlayerSkinReferences, webPlayerSkinReferences, type WebPlayerSkin } from "./index";
const base = () => createProjectTemplate("阅读对象", "018f08d8-71a1-7bc2-a627-2f4a843ee458");
const skin = (): WebPlayerSkin => ({ ...defaultWebPlayerSkin(), readingObjects: { name: { appearance: { normal: { color: "#ffeedd", font: "asset:letter" } }, entrance: "rise", distance: 36, duration: 650 }, choice: { appearance: { normal: { imageAssetId: "art", frame: { enabled: true, top: 8, bottom: 8, left: 8, right: 8 } }, hover: { color: "#aaffee" } } } }, readingObjectPresets: [{ id: "reading_saved", name: "独立字体", target: "dialogue", object: { appearance: { normal: { font: "asset:saved_font" } } } }] });
it("persists composed choice feedback and rejects wrong targets, phases and excessive timelines", async () => {
  const { defaultWebLayoutMotionCue, webLayoutMotionWithEffects } = await import("./index");
  const click = defaultWebLayoutMotionCue("click", "custom"), exit = defaultWebLayoutMotionCue("exit", "sink");
  const feedback = { click: webLayoutMotionWithEffects(click, [{ ...click, id: "effect_1", name: "按压", enabled: true }, { ...defaultWebLayoutMotionCue("click", "glow"), id: "effect_2", name: "柔光", enabled: true }])!, exit };
  const value: WebPlayerSkin = { ...defaultWebPlayerSkin(), readingObjects: { choice: { appearance: { normal: { font: "asset:letter" } }, feedback } }, readingObjectPresets: [{ id: "reading_feedback", name: "交互", target: "choice", object: { feedback } }] };
  expect(isWebPlayerSkin(value)).toBe(true); expect(remapWebPlayerSkinReferences(value, id => `copy_${id}`).readingObjects?.choice?.feedback).toEqual(feedback);
  const applied = applyWebPlayerAppearance(base(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...value, readingObjects: { choice: { feedback } } } }); expect(readWebPlayerAppearance(applied)?.skin?.readingObjects?.choice?.feedback).toEqual(feedback);
  for (const readingObjects of [{ text: { feedback } }, { choice: { feedback: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } } }, { choice: { feedback: { click: { ...click, delay: 5000 } } } }, { choice: { feedback: { hover: { ...defaultWebLayoutMotionCue("hover", "lift"), strength: NaN } } } }]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects })).toBe(false);
});
it("round trips prompt, numbering and state-aware hints with named fonts and rejects misplaced or invalid content", async () => {
  const { DEFAULT_WEB_READING_INDICATOR, DEFAULT_WEB_READING_NUMBER } = await import("./index");
  const value: WebPlayerSkin = { ...defaultWebPlayerSkin(), readingObjects: { choicePrompt: { prompt: { visible: false }, appearance: { normal: { font: "asset:prompt_font" } } }, choiceNumber: { number: { ...DEFAULT_WEB_READING_NUMBER, format: "letters", side: "end", size: 44, gap: 8 } }, indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, label: "翻开下一页", motion: "bounce", period: 900 } } }, readingObjectPresets: [{ id: "reading_hint", name: "书签提示", target: "indicator", object: { indicator: DEFAULT_WEB_READING_INDICATOR } }] };
  expect(isWebPlayerSkin(value)).toBe(true); expect(webPlayerSkinReferences(value)).toContain("prompt_font");
  const mapped = remapWebPlayerSkinReferences(value, id => `copy_${id}`); expect(webPlayerSkinReferences(mapped)).toContain("copy_prompt_font"); expect(mapped.readingObjects?.choiceNumber).toEqual(value.readingObjects?.choiceNumber);
  for (const readingObjects of [{ choice: { number: DEFAULT_WEB_READING_NUMBER } }, { text: { indicator: DEFAULT_WEB_READING_INDICATOR } }, { choicePrompt: { prompt: { visible: "false" } } }, { choiceNumber: { number: { ...DEFAULT_WEB_READING_NUMBER, size: 65 } } }, { choiceNumber: { number: { ...DEFAULT_WEB_READING_NUMBER, gap: NaN } } }, { indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, label: " " } } }, { indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, period: 100 } } }, { indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, align: "absolute" } } }]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects })).toBe(false);
});
it("round trips independent body effects and choice sequencing while rejecting misplaced or unsafe parameters", () => {
  const text = { appearance: { normal: { font: "serif" as const } }, typography: { stroke: { width: .8, color: "#112233" }, shadow: { x: -2, y: 3, blur: 8, color: "#334455", opacity: 70 } }, reveal: { effect: "fade" as const, interval: 60, duration: 240 } };
  const value = { ...defaultWebPlayerSkin(), readingObjects: { text, choice: { entrance: "rise" as const, stagger: { enabled: true, delay: 120, order: "reverse" as const } } }, readingObjectPresets: [{ id: "reading_body", name: "发光逐字", target: "text" as const, object: structuredClone(text) }] };
  expect(isWebPlayerSkin(value)).toBe(true); expect(readWebPlayerAppearance(applyWebPlayerAppearance(base(), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: value }))?.skin).toEqual(value);
  const mapped = remapWebPlayerSkinReferences(value, id => `mapped_${id}`); expect(mapped.readingObjects?.text).toEqual(text); expect(mapped.readingObjectPresets?.[0]?.object).toEqual(text);
  for (const readingObjects of [{ name: { reveal: text.reveal } }, { dialogue: { typography: text.typography } }, { text: { entrance: "fade" } }, { text: { stagger: { enabled: true, delay: 10, order: "forward" } } }, { text: { typography: { stroke: { width: .15, color: "#ffffff" } } } }, { text: { typography: { shadow: { ...text.typography.shadow, blur: NaN } } } }, { text: { reveal: { ...text.reveal, interval: 0 } } }, { choice: { stagger: { enabled: true, delay: 241, order: "forward" } } }, { choice: { stagger: { enabled: true, delay: 100, order: "sideways" } } }]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects })).toBe(false);
});
it("keeps old skins compatible and strictly checks native targets, states and effect values", () => {
  expect(isWebPlayerSkin(defaultWebPlayerSkin())).toBe(true); expect(isWebPlayerSkin(skin())).toBe(true);
  for (const readingObjects of [{ mystery: {} }, { name: { appearance: { hover: { color: "#ffffff" } } } }, { dialogue: { appearance: { normal: { imageAssetId: "art" } } } }, { name: { entrance: "unsafe" } }, { choice: { duration: NaN } }, { name: { distance: 81 } }, { name: { surprise: true } }]) expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), readingObjects })).toBe(false);
  expect(isWebPlayerSkin({ ...skin(), readingObjectPresets: [skin().readingObjectPresets![0], skin().readingObjectPresets![0]] })).toBe(false);
});
it("collects and remaps resources in both native objects and saved presets without changing effects", () => {
  expect(new Set(webPlayerSkinReferences(skin()))).toEqual(new Set(["letter", "art", "saved_font"]));
  const mapped = remapWebPlayerSkinReferences(skin(), id => `mapped_${id}`);
  expect(new Set(webPlayerSkinReferences(mapped))).toEqual(new Set(["mapped_letter", "mapped_art", "mapped_saved_font"]));
  expect(mapped.readingObjects?.name).toMatchObject({ entrance: "rise", distance: 36, duration: 650 });
  const fallback = remapWebPlayerSkinReferences(skin(), () => "");
  expect(webPlayerSkinReferences(fallback)).toEqual([]); expect(fallback.readingObjects?.name?.appearance?.normal?.font).toBe("sans"); expect(isWebPlayerSkin(fallback)).toBe(true);
});
it("validates saved fonts and native choice slices, and round trips applied appearance independently of scripts", () => {
  const project = base(), assets = ["letter", "saved_font"].map(assetId => ({ assetId, kind: "font", source: { mimeType: "font/woff2", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass" } } }));
  const withAssets = { ...project, assets: { ...project.assets, assets: [...assets, { assetId: "art", kind: "cg", source: { mimeType: "image/png", byteLength: 100 }, assetIndexMetadata: { inspection: { status: "pass", width: 64, height: 64 } } }] } };
  const appearance = { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: skin() };
  expect(() => applyWebPlayerAppearance(project, appearance)).toThrow(/字体/u);
  const applied = applyWebPlayerAppearance(withAssets, appearance);
  expect(readWebPlayerAppearance(applied)?.skin).toEqual(skin()); expect(applied.scripts).toEqual(project.scripts);
  expect(() => applyWebPlayerAppearance({ ...withAssets, assets: { ...withAssets.assets, assets: withAssets.assets.assets.filter(row => row.assetId !== "saved_font") } }, appearance)).toThrow(/字体/u);
  const invalid = { ...skin(), readingObjects: { choice: { appearance: { normal: { imageAssetId: "art", frame: { enabled: true, top: 8, bottom: 8, left: 60, right: 8 } } } } } };
  expect(() => applyWebPlayerAppearance(withAssets, { ...appearance, skin: invalid })).toThrow(/九宫格/u);
});
