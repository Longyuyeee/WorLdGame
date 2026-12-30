import caseArchive from "../../../evidence/web-variable-lists/末班交接-证物册.zip?url";
import objectArchive from "../../../evidence/web-object-investigation/末班交接.zip?url";
import tideArchive from "../../../evidence/web-route-bookmarks/潮汐线索-潮签回跳.zip?url";
import dailyArchive from "../../../evidence/web-variable-lists/海岬夜班-可变列表.zip?url";
import tideCover from "../../../assets/showcase-covers/tide.jpg?url";
import officeCover from "../../../assets/showcase-covers/office.jpg?url";
import stationCover from "../../../assets/showcase-covers/station.jpg?url";
import dailyCover from "../../../assets/showcase-covers/night-shift.jpg?url";
import { importProjectArchiveInWorker } from "./project-archive-import-client";
import type { ProjectArchiveImportOptions } from "./project-archive-import-protocol";

export const showcases = {
  case: { title: "末班交接", description: "调查值班室和站台，核对两份记录，找出证词中的矛盾。", cover: officeCover, archive: import.meta.env.DEV ? `${import.meta.env.BASE_URL}samples/field-ribbon.world` : caseArchive },
  objects: { title: "末班交接 · 物件调查", description: "选择场景物件，再决定观察或收录。", cover: stationCover, archive: import.meta.env.DEV ? `${import.meta.env.BASE_URL}samples/object-investigation.world` : objectArchive },
  tide: { title: "潮汐线索", description: "在栈桥放置潮签，取到钥匙后返回分岔，打开灯塔。", cover: tideCover, archive: import.meta.env.DEV ? `${import.meta.env.BASE_URL}samples/route-bookmarks.world` : tideArchive },
  daily: { title: "海岬夜班", description: "上工核票，买一卷票纸，次日送给站务员。认识两位同事，解锁礼物和旧车票的故事。", cover: dailyCover, archive: import.meta.env.DEV ? `${import.meta.env.BASE_URL}samples/daily-counter.world` : dailyArchive },
} as const;
export type ShowcaseId = keyof typeof showcases;
export function isShowcaseId(id: string | null): id is ShowcaseId { return id !== null && Object.hasOwn(showcases, id); }
export async function loadShowcase(id: ShowcaseId, options: ProjectArchiveImportOptions) {
  const response = await fetch(showcases[id].archive, { signal: options.signal ?? null });
  const data = response.ok ? await response.blob() : null;
  if (!data?.size) throw Error(`未能下载《${showcases[id].title}》的游戏数据，请重试。`);
  return importProjectArchiveInWorker(data, options);
}
