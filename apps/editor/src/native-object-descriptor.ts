import { isWebNativeObjectId, WEB_NATIVE_CONTENT_STATES, WEB_NATIVE_PART_LABELS, type WebNativeContentState, type WebNativeObjectDescriptor } from "@world-studio/project-domain";

export function readNativeObjectDescriptor(element: HTMLElement): WebNativeObjectDescriptor | undefined {
  const { nativeObject: id, nativePart: part, nativeContentState, nativeOrderGroup: orderGroup } = element.dataset;
  const label = element.dataset.nativeLabel?.trim().slice(0, 80);
  if (!isWebNativeObjectId(id) || !part || !Object.hasOwn(WEB_NATIVE_PART_LABELS, part) || !label) return;
  const parentId = element.parentElement?.closest<HTMLElement>("[data-native-object]")?.dataset.nativeObject;
  const defaultOrder = Number(element.dataset.nativeDefaultOrder);
  const contentSources = Object.fromEntries(Object.keys(WEB_NATIVE_CONTENT_STATES).flatMap(state => {
    const text = element.getAttribute("data-native-source-" + state);
    return text === null ? [] : [[state, text]];
  }));
  const nativeText = element.getAttribute("data-native-original-text");
  return {
    id, label, part: part as WebNativeObjectDescriptor["part"],
    ...(isWebNativeObjectId(parentId) ? { parentId } : {}),
    ...(nativeText === null ? {} : { nativeText }),
    ...(orderGroup ? { orderGroup, ...(Number.isInteger(defaultOrder) ? { defaultOrder } : {}) } : {}),
    ...(Object.keys(contentSources).length ? {
      contentSources,
      ...(nativeContentState && Object.hasOwn(WEB_NATIVE_CONTENT_STATES, nativeContentState)
        ? { contentState: nativeContentState as WebNativeContentState } : {}),
    } : {}),
    ...(element.closest('[data-native-structure-hidden="true"]') ? { hidden: true } : {}),
  };
}
