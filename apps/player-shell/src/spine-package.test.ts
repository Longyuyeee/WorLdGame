import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE } from "@world-studio/project-domain";
import { packModelFiles, readExternalModelPackage } from "./external-model-package";
import { readSpinePackage, spineMappingError } from "./spine-package";

const skeleton = "人物/worker.json", atlas = "人物/textures/worker.atlas", page = "人物/textures/images/body.png";
const png = new Uint8Array(33);
const header = new DataView(png.buffer);
header.setUint32(0, 0x89504e47); header.setUint32(4, 0x0d0a1a0a);
header.setUint32(12, 0x49484452); header.setUint32(16, 512); header.setUint32(20, 512);
const atlasText = "images/body.png\nsize:512,512\nfilter:Linear,Linear\nbody\nbounds:0,0,32,64\n";
const json = (version = "4.2.22") => strToU8(JSON.stringify({ skeleton: { spine: version }, bones: [{ name: "root" }] }));
const files = { [atlas]: strToU8(atlasText), [page]: png };

describe("Spine model ZIP", () => {
  it("detects JSON, retains referenced files only, and resolves PNG pages relative to the atlas", () => {
    const model = readExternalModelPackage(zipSync({ ...files, [skeleton]: json(), "工程说明.txt": strToU8("notes") }));
    expect(model.engine).toBe("spine");
    expect(readSpinePackage(packModelFiles(model)).textures.get("images/body.png")).toBe(page);
    expect([...model.files.keys()]).toEqual([skeleton, atlas, page]);
  });
  it("accepts an exported binary header, rejects a different major/minor, and reports the missing page by ZIP path", () => {
    const version = strToU8("4.2.22"), binary = new Uint8Array(32);
    binary[8] = version.length + 1; binary.set(version, 9);
    const model = readSpinePackage(zipSync({ ...files, "人物/worker.skel": binary }));
    expect(model.version).toBe("4.2.22");
    expect(() => readSpinePackage(zipSync({ ...files, [skeleton]: json("4.3.14") }))).toThrow("4.3.14");
    expect(() => readSpinePackage(zipSync({ [atlas]: files[atlas], [skeleton]: json() }))).toThrow(page);
  });
  it("rejects mixed formats and atlas paths outside the ZIP and exposes stale skin names", () => {
    expect(() => readExternalModelPackage(zipSync({ ...files, "other.model3.json": strToU8("{}") }))).toThrow("同时含有");
    expect(() => readSpinePackage(zipSync({ ...files, [atlas]: strToU8("../body.png\n"), [skeleton]: json() }))).toThrow("贴图路径不受支持");
    const state = { motions: ["walk"], skins: ["default", "travel-coat"] };
    expect(spineMappingError(state, { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, idle: "walk", skin: "travel-coat" })).toBe("");
    expect(spineMappingError(state, { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, skin: "old-coat" })).toContain("皮肤");
  });
});
