import { unzipSync, zipSync } from "fflate";
import { EXTERNAL_PORTRAIT_MAX_BYTES } from "@world-studio/project-domain";

export const safeModelPath = (path: string) => path.length > 0 && path.length <= 240
  && !/[\\:?#%\u0000-\u001f\u007f]/u.test(path)
  && path.split("/").every(part => part && ![".", "..", "__proto__", "constructor", "prototype"].includes(part));

export function readModelZip(bytes: Uint8Array, include: (path: string) => boolean): Record<string, Uint8Array> {
  if (!bytes.length || bytes.length > EXTERNAL_PORTRAIT_MAX_BYTES) throw Error("请选择不超过 32 MiB 的模型 ZIP。");
  const seen = new Set<string>();
  let expanded = 0;
  try {
    return unzipSync(bytes, { filter({ name, originalSize }) {
      const directory = name.endsWith("/"), path = directory ? name.slice(0, -1) : name;
      if (seen.size >= 500 || !safeModelPath(path) || seen.has(name)) throw Error("ZIP 中有重复、过多或不安全的文件路径。");
      seen.add(name);
      if (directory || path.split("/").some(part => part.startsWith(".") || part === "__MACOSX") || !include(path)) return false;
      expanded += originalSize;
      if (expanded > EXTERNAL_PORTRAIT_MAX_BYTES - 512 * 1024) throw Error("ZIP 中的模型文件解压后超过 31.5 MiB，请减小贴图。");
      return true;
    } });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("ZIP")) throw error;
    throw Error("无法打开模型 ZIP，请重新压缩导出的模型文件夹。");
  }
}

export function packModelFiles(model: { readonly files: ReadonlyMap<string, Uint8Array> }): Uint8Array {
  const archive = zipSync(Object.fromEntries(model.files), { level: 0 });
  if (archive.length > EXTERNAL_PORTRAIT_MAX_BYTES) throw Error("整理后的模型包超过 32 MiB，请减小贴图。");
  return archive;
}

export function modelPngPixels(data: Uint8Array, path: string) {
  const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < 33 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a
    || header.getUint32(12) !== 0x49484452) throw Error(`贴图无法识别「${path}」。`);
  const width = header.getUint32(16), height = header.getUint32(20);
  if (!width || !height || width > 4096 || height > 4096) throw Error(`贴图过大「${path}」。单边最多 4096 像素。`);
  return width * height;
}
