import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE } from "@world-studio/project-domain";
import { live2dMappingError, packLive2dFiles, readLive2dPackage } from "./live2d-package";

const json = (value: unknown) => strToU8(JSON.stringify(value));
const moc = new Uint8Array(64);
moc.set(strToU8("MOC3"));
const texture = new Uint8Array(33);
const header = new DataView(texture.buffer);
header.setUint32(0, 0x89504e47);
header.setUint32(4, 0x0d0a1a0a);
header.setUint32(12, 0x49484452);
header.setUint32(16, 512);
header.setUint32(20, 512);
const files = (changes: Record<string, unknown> = {}) => ({
  "Alice看台/Alice.model3.json": json({ Version: 3, FileReferences: {
    Moc: "Alice.moc3", Textures: ["textures/body.png"],
    Motions: { Hello: [{ File: "motion/hello.motion3.json", Sound: "sounds/hello.wav" }] },
    Expressions: [{ File: "emotion/smile.exp3.json", Name: "微笑" }], ...changes,
  } }),
  "Alice看台/Alice.moc3": moc,
  "Alice看台/textures/body.png": texture,
  "Alice看台/motion/hello.motion3.json": json({}),
  "Alice看台/emotion/smile.exp3.json": json({}),
  "Alice看台/sounds/hello.wav": new Uint8Array([1]),
});

describe("Live2D author ZIP", () => {
  it("uses nested model paths and saves the checked dependencies without loading sound", () => {
    const model = readLive2dPackage(zipSync(files()));
    expect(model.motions).toEqual([{ id: "motion/hello.motion3.json", label: "Hello · hello", definition: { File: "motion/hello.motion3.json" } }]);
    expect(model.files.size).toBe(5);
    expect(readLive2dPackage(packLive2dFiles(model)).expressions[0]?.Name).toBe("微笑");
  });

  it("identifies the missing file and rejects references outside the archive", () => {
    const missing = files({ Textures: ["textures/winter.png"] });
    expect(() => readLive2dPackage(zipSync(missing))).toThrow("Alice看台/textures/winter.png");
    expect(() => readLive2dPackage(zipSync(files({ Moc: "../Alice.moc3" })))).toThrow("资源路径不受支持");
    expect(() => readLive2dPackage(zipSync({ ...files(), "../evil.png": texture }))).toThrow("不安全的文件路径");
  });

  it("rejects oversized textures and names a saved action that needs remapping", () => {
    const wide = texture.slice();
    new DataView(wide.buffer).setUint32(16, 8192);
    expect(() => readLive2dPackage(zipSync({ ...files(), "Alice看台/textures/body.png": wide }))).toThrow("贴图过大");
    const model = readLive2dPackage(zipSync(files()));
    expect(live2dMappingError(model, { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, entry: "old.motion3.json" })).toContain("动作");
    expect(live2dMappingError(model, { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, expression: "微笑" })).toBe("");
  });
});
