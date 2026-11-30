import type { ExternalPortraitEngine } from "@world-studio/project-domain";
import { readModelZip } from "./external-model-zip";
import { readLive2dPackage, type Live2dPackage } from "./live2d-package";
import { readSpinePackage, type SpinePackage } from "./spine-package";

export type ExternalModelPackage = Live2dPackage | SpinePackage;
export { packModelFiles } from "./external-model-zip";

export function readExternalModelPackage(bytes: Uint8Array, engine?: ExternalPortraitEngine): ExternalModelPackage {
  if (!engine) {
    let live2d = false, spine = false;
    readModelZip(bytes, path => {
      if (/\.model3\.json$/iu.test(path)) live2d = true;
      if (/\.(atlas|skel)$/iu.test(path)) spine = true;
      return false;
    });
    if (live2d && spine) throw Error("这个 ZIP 同时含有 Live2D 和 Spine 文件。请每个 ZIP 只放一个模型。");
    if (!live2d && !spine) throw Error("找不到 Live2D 的 .model3.json 或 Spine 的 .atlas／.skel。请保留运行时导出文件。");
    engine = live2d ? "live2d" : "spine";
  }
  return engine === "spine" ? readSpinePackage(bytes) : readLive2dPackage(bytes);
}
