import { afterEach, expect, it, vi } from "vitest";
import { connectAppearanceFlowPicker, type AppearanceFlowHit } from "./appearance-flow-pick";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it("selects title layers outside the title card and only hits the innermost selected layer", () => {
  document.body.innerHTML = `<main class="player-shell">
    <div class="player-layout-components"><div data-layout-container="container_1" aria-label="提示栏">
      <div data-layout-component="layout_1"><button>打开纸条</button></div>
    </div></div><div class="player-title-screen"><button data-title-start>开始</button></div>
  </main>`;
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{ width: 80, height: 30 }] as unknown as DOMRectList);
  const hits = vi.fn<(rows: readonly AppearanceFlowHit[]) => void>(), pick = vi.fn();
  const stop = connectAppearanceFlowPicker(document, { surface: "title" }, hits, pick, vi.fn(), "layout");
  const container = document.querySelector<HTMLElement>("[data-layout-container]")!;
  try {
    expect(hits.mock.lastCall?.[0].map(hit => hit.key)).toEqual(["container:container_1", "component:layout_1"]);
    let navigations = 0;
    const member = container.querySelector("button")!;
    member.onclick = () => { navigations++; };
    member.click();
    expect(pick.mock.lastCall?.[0].key).toBe("component:layout_1");
    expect(navigations).toBe(0);
    container.click();
    expect(pick.mock.lastCall?.[0].key).toBe("container:container_1");
  } finally { stop(); }
  expect(container).not.toHaveAttribute("data-flow-pick-key");
});

it("keeps a custom layer selection inside the current page, apart from list entries", () => {
  document.body.innerHTML = `<main class="player-shell">
    <div class="player-layout-components"><div data-layout-component="layout_1">标题页组件</div></div>
    <dialog data-custom-page="page_a" open><div data-layout-component="layout_1">页面组件</div>
      <div class="player-custom-list"><div data-layout-component="layout_2">列表项</div></div>
    </dialog>
  </main>`;
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{ width: 80, height: 30 }] as unknown as DOMRectList);
  const hits = vi.fn<(rows: readonly AppearanceFlowHit[]) => void>();
  const stop = connectAppearanceFlowPicker(document, { surface: "custom", customPageId: "page_a" }, hits, vi.fn(), vi.fn());
  try {
    expect(hits.mock.lastCall?.[0]).toMatchObject([{ key: "component:layout_1", object: { label: "页面组件" } }]);
  } finally { stop(); }
});

it("can pick the visible decorative number separately from its option", () => {
  document.body.innerHTML = `<main class="player-shell">
    <button data-choice-scene-id="scene" data-choice-id="branch" data-choice-option-id="first" data-choice-option-index="1">
      <span data-choice-number data-reading-object="choiceNumber" aria-hidden="true">1</span>
      <span class="player-typography-text">去海边</span>
    </button>
  </main>`;
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{ width: 80, height: 30 }] as unknown as DOMRectList);
  const picks = vi.fn<(hit: AppearanceFlowHit) => void>();
  const stop = connectAppearanceFlowPicker(document, { surface: "choice" }, vi.fn(), picks, vi.fn());
  try {
    document.querySelector<HTMLElement>("[data-choice-number]")!.click();
    expect(picks.mock.lastCall?.[0].object).toMatchObject({ kind: "choice", label: "选项 1 的编号",
      selection: { target: "choiceNumber", scope: { sceneId: "scene", choiceId: "branch", optionId: "first" } } });
  } finally { stop(); }
});
