import type { ExternalPortraitPerformance } from "@world-studio/project-domain";
import { modelPngPixels, readModelZip, safeModelPath } from "./external-model-zip";
export { packModelFiles as packLive2dFiles } from "./external-model-zip";

type JsonRecord = Record<string, unknown>;
type ModelMotion = { File: string; FadeInTime?: number; FadeOutTime?: number };
type ModelExpression = { File: string; Name: string };
export interface Live2dPackage {
  readonly engine: "live2d";
  readonly name: string;
  readonly path: string;
  readonly files: ReadonlyMap<string, Uint8Array>;
  readonly settings: JsonRecord;
  readonly motions: readonly { id: string; label: string; definition: ModelMotion }[];
  readonly expressions: readonly ModelExpression[];
}

const object = (value: unknown): value is JsonRecord => !!value && typeof value === "object" && !Array.isArray(value);
const settingsReader = new TextDecoder("utf-8", { fatal: true });
const supportedFile = /\.(?:model3\.json|moc3|png|motion3\.json|exp3\.json|physics3\.json|pose3\.json|userdata3\.json|cdi3\.json)$/iu;

function parseJson(bytes: Uint8Array, path: string) {
  try {
    if (bytes.byteLength > 4 * 1024 * 1024) throw Error();
    const value: unknown = JSON.parse(settingsReader.decode(bytes));
    if (!object(value)) throw Error();
    return value;
  } catch {
    throw Error(`无法读取模型数据「${path}」。`);
  }
}

export function readLive2dPackage(bytes: Uint8Array): Live2dPackage {
  const entries = readModelZip(bytes, path => supportedFile.test(path));
  const paths = Object.keys(entries).filter(path => /\.model3\.json$/iu.test(path));
  const path = paths[0];
  if (paths.length !== 1 || !path) throw Error("ZIP 内需要且只能有一个 .model3.json 入口。");
  const name = path.slice(path.lastIndexOf("/") + 1, -".model3.json".length);
  const folder = path.slice(0, path.lastIndexOf("/") + 1);
  const settings = parseJson(entries[path]!, path);
  const refs = settings.FileReferences;
  if (settings.Version !== 3 || !object(refs)) throw Error(`「${path}」不是可用的 Cubism 模型描述。`);
  const files = new Map([[path, entries[path]!]]);
  const file = (relative: unknown, ending: string): string => {
    if (typeof relative !== "string" || !safeModelPath(relative) || !relative.toLowerCase().endsWith(ending)) {
      throw Error(`模型引用的资源路径不受支持「${typeof relative === "string" ? relative : ending}」。`);
    }
    const absolute = folder + relative, data = entries[absolute];
    if (!data?.length) throw Error(`ZIP 中缺少模型依赖「${absolute}」。保留导出文件夹原有层级后重试。`);
    if (!files.has(absolute) && ending.endsWith(".json")) parseJson(data, absolute);
    files.set(absolute, data);
    return relative;
  };
  const moc = file(refs.Moc, ".moc3");
  const mocBytes = entries[folder + moc]!;
  if (mocBytes.length < 64 || String.fromCharCode(...mocBytes.subarray(0, 4)) !== "MOC3") throw Error(`模型二进制无法识别「${moc}」。`);
  if (!Array.isArray(refs.Textures) || !refs.Textures.length || refs.Textures.length > 8) throw Error("需要 1 至 8 张 PNG 模型贴图。");
  let pixels = 0;
  const textures = refs.Textures.map((entry: unknown) => {
    const relative = file(entry, ".png");
    pixels += modelPngPixels(entries[folder + relative]!, relative);
    if (pixels > 20_000_000) throw Error(`贴图过大「${relative}」。合计最多 2000 万像素。`);
    return relative;
  });
  const optional: JsonRecord = {};
  for (const [key, suffix] of Object.entries({ Physics: ".physics3.json", Pose: ".pose3.json", UserData: ".userdata3.json", DisplayInfo: ".cdi3.json" })) {
    if (refs[key] !== undefined && refs[key] !== "") optional[key] = file(refs[key], suffix);
  }
  const motions: Live2dPackage["motions"][number][] = [];
  if (object(refs.Motions)) for (const [group, definitions] of Object.entries(refs.Motions)) {
    if (!Array.isArray(definitions)) throw Error(`动作组「${group}」结构有误。`);
    for (const item of definitions) {
      if (!object(item) || motions.length >= 200) throw Error("模型动作结构有误或超过 200 项。");
      const relative = file(item.File, ".motion3.json");
      if (motions.some(row => row.id === relative)) continue;
      const definition: ModelMotion = { File: relative };
      for (const key of ["FadeInTime", "FadeOutTime"] as const) {
        const value = item[key];
        if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 30) definition[key] = value;
      }
      motions.push({ id: relative, label: `${group} · ${relative.split("/").at(-1)!.replace(/\.motion3\.json$/iu, "")}`, definition });
    }
  }
  const expressions: ModelExpression[] = [];
  if (Array.isArray(refs.Expressions)) for (const item of refs.Expressions) {
    if (!object(item) || typeof item.Name !== "string" || !item.Name || item.Name.length > 120
      || expressions.some(row => row.Name === item.Name) || expressions.length >= 100) throw Error("模型表情名称重复、无效或超过 100 项。");
    expressions.push({ Name: item.Name, File: file(item.File, ".exp3.json") });
  }
  return { engine: "live2d", name, path, files, motions, expressions, settings: {
    ...settings, FileReferences: { Moc: moc, Textures: textures, ...optional, Expressions: expressions },
  } };
}

export function live2dMappingError(model: Live2dPackage, performance: ExternalPortraitPerformance): string {
  return [performance.idle, performance.entry].some(motion => motion && !model.motions.some(row => row.id === motion))
    ? "保存的动作已从模型移除，请重新对应动作。"
    : performance.expression && !model.expressions.some(row => row.Name === performance.expression)
      ? "保存的表情已从模型移除，请重新对应表情。" : "";
}
