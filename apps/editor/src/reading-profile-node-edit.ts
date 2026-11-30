import { isWebReadingSegmentWeightProfile, webReadingSegmentSignature, type WebReadingSegmentWeightPoint as Point } from "@world-studio/project-domain";

export type ReadingProfileNodeAlignment = "first" | "last" | "average" | "minimum" | "maximum";
export type ReadingProfileNodeEdit = { readonly kind: "set" | "scale" | "offset"; readonly value: number } | { readonly kind: "move"; readonly position: number; readonly weight: number } | { readonly kind: "copy"; readonly position: number } | { readonly kind: "mirror" | "remove" | "ramp" } | { readonly kind: "align"; readonly reference: ReadingProfileNodeAlignment } | { readonly kind: "distribute"; readonly range?: { readonly from: number; readonly to: number } };
export const readingProfileNodeSignature = (profile: readonly Point[]) => webReadingSegmentSignature([{ from: 1, to: 2, speed: 100, profile }]);
export function readingProfileNodeBounds(profile: readonly Point[], selected: readonly number[]) {
  if (!isWebReadingSegmentWeightProfile(profile) || !selected.length || new Set(selected).size !== selected.length || selected.some(at => !profile.some(point => point.at === at))) throw Error("请先选择当前曲线中的权重点。");
  const indices = profile.flatMap((point, index) => selected.includes(point.at) ? [index] : []);
  const minimumPosition = Math.max(...indices.map(index => index === 0 || index === profile.length - 1 ? 0 : selected.includes(profile[index - 1]!.at) ? -1000 : profile[index - 1]!.at + 1 - profile[index]!.at));
  const maximumPosition = Math.min(...indices.map(index => index === 0 || index === profile.length - 1 ? 0 : selected.includes(profile[index + 1]!.at) ? 1000 : profile[index + 1]!.at - 1 - profile[index]!.at));
  return { minimumPosition, maximumPosition, minimumWeight: 50 - Math.min(...indices.map(index => profile[index]!.weight)), maximumWeight: 200 - Math.max(...indices.map(index => profile[index]!.weight)) };
}
export function editReadingProfileNodes(profile: readonly Point[], selected: readonly number[], edit: ReadingProfileNodeEdit) {
  const bounds = readingProfileNodeBounds(profile, selected), chosen = profile.filter(point => selected.includes(point.at)), first = chosen[0]!.at, last = chosen.at(-1)!.at;
  let next: readonly Point[], keys: readonly number[] = chosen.map(point => point.at);
  if (edit.kind === "set" || edit.kind === "scale" || edit.kind === "offset") {
    if (!Number.isInteger(edit.value) || (edit.kind === "offset" ? Math.abs(edit.value) > 150 : edit.value < 50 || edit.value > 200)) throw Error("统一权重／比例为50～200%整数，增减为−150～150的整数。");
    next = profile.map(point => selected.includes(point.at) ? { ...point, weight: edit.kind === "set" ? edit.value : edit.kind === "scale" ? Math.round(point.weight * edit.value / 100) : point.weight + edit.value } : { ...point });
  } else if (edit.kind === "move") {
    if (![edit.position, edit.weight].every(Number.isInteger)) throw Error("位置精度为0.1%，权重增减须为整数。");
    if (edit.position < bounds.minimumPosition || edit.position > bounds.maximumPosition) throw Error(`横移须在${bounds.minimumPosition / 10}～${bounds.maximumPosition / 10}%内，不能跨过未选节点；首尾位置固定。`);
    if (edit.weight < bounds.minimumWeight || edit.weight > bounds.maximumWeight) throw Error("共同调节后有权重超出50～200%；请减小增减量。");
    next = profile.map(point => selected.includes(point.at) ? { at: point.at + edit.position, weight: point.weight + edit.weight } : { ...point }); keys = chosen.map(point => point.at + edit.position);
  } else if (edit.kind === "copy") {
    if (!Number.isInteger(edit.position)) throw Error("复制偏移精度为0.1%。");
    const copied = chosen.map(point => ({ ...point, at: point.at + edit.position }));
    if (copied.some(point => point.at <= 0 || point.at >= 1000)) throw Error("复制的节点须位于0～100%之间；原首尾节点保留。");
    if (copied.some(point => profile.some(source => source.at === point.at))) throw Error("复制位置已有节点，请调整偏移；本次不覆盖已有点。");
    if (profile.length + copied.length > 8) throw Error(`复制后需要${profile.length + copied.length}点，每段最多8点；请减少选点或先移除中间点。`);
    next = [...profile.map(point => ({ ...point })), ...copied].sort((a, b) => a.at - b.at); keys = copied.map(point => point.at);
  } else if (edit.kind === "mirror") {
    if (chosen.length < 2) throw Error("水平镜像至少选择两个节点。");
    const mirrored = chosen.map(point => ({ ...point, at: first + last - point.at })), others = profile.filter(point => !selected.includes(point.at));
    if (mirrored.some(point => others.some(other => other.at === point.at))) throw Error("镜像后与未选节点重合；请调整选点。");
    next = [...others.map(point => ({ ...point })), ...mirrored].sort((a, b) => a.at - b.at); keys = mirrored.map(point => point.at).sort((a, b) => a - b);
  } else if (edit.kind === "align") {
    if (chosen.length < 2) throw Error("权重对齐至少选择两个节点。");
    const weights = chosen.map(point => point.weight), references = { first: chosen[0]!.weight, last: chosen.at(-1)!.weight, average: Math.round(weights.reduce((sum, weight) => sum + weight, 0) / weights.length), minimum: Math.min(...weights), maximum: Math.max(...weights) };
    if (!Object.hasOwn(references, edit.reference)) throw Error("请选择有效的权重对齐参照。");
    next = profile.map(point => selected.includes(point.at) ? { ...point, weight: references[edit.reference] } : { ...point });
  } else if (edit.kind === "distribute") {
    if (chosen.length < 2) throw Error("位置分布至少选择两个节点。");
    const from = edit.range?.from ?? first, to = edit.range?.to ?? last;
    if (![from, to].every(Number.isInteger) || from < 0 || to > 1000 || to - from < chosen.length - 1) throw Error("分布范围须在0～100%内、精度0.1%，并为每个节点保留至少0.1%的间隔。");
    if (selected.includes(0) && from !== 0 || selected.includes(1000) && to !== 1000) throw Error("首尾节点位置固定；请保留0%／100%，或只选择中间点。");
    keys = chosen.map((_, i) => Math.round(from + (to - from) * i / (chosen.length - 1)));
    next = profile.map(point => { const i = chosen.findIndex(chosen => chosen.at === point.at); return i < 0 ? { ...point } : { ...point, at: keys[i]! }; });
    if (!isWebReadingSegmentWeightProfile(next)) throw Error("分布后与未选节点重合或越过未选节点；请调整范围或选点，本次保持原曲线。");
  } else if (edit.kind === "ramp") {
    if (chosen.length < 3) throw Error("首尾渐变至少选择三个节点；所选最前和最后节点的权重保持。");
    next = profile.map(point => selected.includes(point.at) ? { ...point, weight: Math.round(chosen[0]!.weight + (chosen.at(-1)!.weight - chosen[0]!.weight) * (point.at - first) / (last - first)) } : { ...point });
  } else if (edit.kind === "remove") {
    if (selected.includes(0) || selected.includes(1000)) throw Error("首尾节点必须保留，请只选择中间点。");
    next = profile.filter(point => !selected.includes(point.at)).map(point => ({ ...point })); keys = [];
  } else throw Error("请选择有效的节点操作。");
  if (!isWebReadingSegmentWeightProfile(next)) throw Error("结果超出50～200%权重，或节点顺序无效；本次保持原曲线。");
  const changes = chosen.map((before, i) => ({ before, after: edit.kind === "remove" ? undefined : next.find(point => point.at === (edit.kind === "mirror" ? first + last - before.at : keys[i])) }));
  return { profile: next, selected: keys, changed: readingProfileNodeSignature(profile) !== readingProfileNodeSignature(next), bounds, changes };
}
