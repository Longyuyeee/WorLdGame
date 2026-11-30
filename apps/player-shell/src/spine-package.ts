import type { ExternalPortraitPerformance } from "@world-studio/project-domain";
import { modelPngPixels, readModelZip, safeModelPath } from "./external-model-zip";

export interface SpinePackage {
  readonly engine: "spine";
  readonly name: string;
  readonly version: string;
  readonly skeleton: string;
  readonly atlas: string;
  readonly atlasText: string;
  readonly textures: ReadonlyMap<string, string>;
  readonly files: ReadonlyMap<string, Uint8Array>;
}

export interface SpineInventory {
  readonly motions: readonly string[];
  readonly skins: readonly string[];
}

const decoder = new TextDecoder("utf-8", { fatal: true });
const supported = /\.(atlas|skel|json|png)$/iu;

function decode(bytes: Uint8Array, path: string) {
  try {
    if (bytes.length > 4 * 1024 * 1024) throw Error();
    return decoder.decode(bytes);
  } catch { throw Error(`无法读取模型数据「${path}」。`); }
}

function spineBinaryVersion(bytes: Uint8Array) {
  // Spine 4.2 stores two 32-bit hash halves followed by its length-prefixed version.
  if (bytes.length < 15) return undefined;
  const length = bytes[8]! - 1;
  if (length < 3 || length > 48 || bytes.length < 9 + length) return undefined;
  try { return decoder.decode(bytes.subarray(9, 9 + length)); }
  catch { return undefined; }
}

function spineJsonVersion(bytes: Uint8Array) {
  if (bytes.length > 4 * 1024 * 1024) return undefined;
  try {
    const model = JSON.parse(decoder.decode(bytes));
    return Array.isArray(model?.bones) && typeof model?.skeleton?.spine === "string" ? model.skeleton.spine as string : undefined;
  } catch { return undefined; }
}

function atlasPages(text: string) {
  const pages: string[] = [];
  let startsPage = true;
  for (const line of text.split(/\r?\n/u)) {
    const row = line.trim();
    if (!row) startsPage = true;
    else if (startsPage && !row.includes(":")) {
      if (!safeModelPath(row) || !/\.png$/iu.test(row)) throw Error(`Spine 图集引用的贴图路径不受支持「${row}」。`);
      if (pages.includes(row) || pages.length >= 8) throw Error("Spine 图集的贴图重复或超过 8 张。");
      pages.push(row);
      startsPage = false;
    }
  }
  if (!pages.length) throw Error("Spine 图集中未找到 PNG 贴图。");
  return pages;
}

export function readSpinePackage(bytes: Uint8Array): SpinePackage {
  const entries = readModelZip(bytes, path => supported.test(path) && !/\.model3\.json$/iu.test(path));
  const paths = Object.keys(entries), atlases = paths.filter(path => /\.atlas$/iu.test(path));
  const atlas = atlases[0];
  if (!atlas || atlases.length !== 1) throw Error("Spine ZIP 需要且只能有一个 .atlas 图集。请选择同一个骨架的图集。");
  const candidates = paths.flatMap(path => {
    if (/\.skel$/iu.test(path)) return [{ path, version: spineBinaryVersion(entries[path]!) }];
    if (!/\.json$/iu.test(path)) return [];
    const version = spineJsonVersion(entries[path]!);
    return version === undefined ? [] : [{ path, version }];
  });
  const variants = new Set(candidates.map(row => row.path.replace(/\.(json|skel)$/iu, "")));
  if (variants.size !== 1) throw Error("Spine ZIP 需要一套 .json 或 .skel 骨架。只保留同一个角色的导出文件。");
  const rig = candidates.find(row => /\.json$/iu.test(row.path)) ?? candidates[0]!;
  const { path: skeleton, version } = rig;
  if (!version || !/^4\.2\.\d+(?:[-+][a-z0-9.-]+)?$/iu.test(version)) {
    throw Error(`「${skeleton}」的版本为 ${version?.slice(0,48) || "未知"}。请使用 Spine 4.2 重新导出骨架与图集。`);
  }
  const atlasText = decode(entries[atlas]!, atlas);
  const atlasFolder = atlas.slice(0, atlas.lastIndexOf("/") + 1);
  const textures = new Map<string, string>(), files = new Map([[skeleton, entries[skeleton]!], [atlas, entries[atlas]!]]);
  let pixels = 0;
  for (const page of atlasPages(atlasText)) {
    const path = atlasFolder + page, bytes = entries[path];
    if (!bytes?.length) throw Error(`ZIP 中缺少模型依赖「${path}」。请补齐图集引用的 PNG 后重新导入。`);
    pixels += modelPngPixels(bytes, path);
    if (pixels > 20_000_000) throw Error(`贴图过大「${path}」。合计最多 2000 万像素。`);
    files.set(path, bytes);
    textures.set(page, path);
  }
  return { engine: "spine", name: skeleton.slice(skeleton.lastIndexOf("/") + 1).replace(/\.(json|skel)$/iu, ""),
    version, skeleton, atlas, atlasText, textures, files };
}

export function spineMappingError(inventory: SpineInventory, performance: ExternalPortraitPerformance): string {
  if ([performance.idle, performance.entry].some(value => value && !inventory.motions.includes(value))) return "保存的动作已从模型移除，请重新对应动作。";
  if (performance.skin && !inventory.skins.includes(performance.skin)) return "保存的皮肤已从模型移除，请重新选择皮肤。";
  return "";
}
