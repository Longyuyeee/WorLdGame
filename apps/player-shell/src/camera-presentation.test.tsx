import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";
import { PlayerShell } from "./PlayerShell";
function fixture(duration: string, easing: string) {
  const base = createProjectTemplate("Camera", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = base.manifest.entrySceneId;
  return { ...base, scripts: { [sceneId]: { schemaVersion: 1 as const, sceneId, statements: [
    { id: "camera", kind: "direction", command: "camera", summary: `action=move x=8 y=-3 zoom=1.4 rotation=4 duration=${duration} easing=${easing}` },
    { id: "line", kind: "narration", textId: "words", text: "静音镜头测试" }, { id: "end", kind: "end", endingName: "完成" }
  ] } } };
}
it("uses authored milliseconds and easing on the formal native camera instead of a fixed CSS duration", () => {
  const project = fixture("1800ms", "ease-out"), state = dispatchPlayerCoreIntentV1(createPlayerCore(project), project, { kind: "primary" });
  expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state))).toMatchObject({ cameraTransform: "translate(8%, -3%) scale(1.4) rotate(4deg)", cameraDurationMilliseconds: 1800, cameraEasing: "ease-out" });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true }}/>);
  const world = container.querySelector<HTMLElement>(".player-stage-world")!;
  expect(world.style.transitionDuration).toBe("1800ms"); expect(world.style.transitionTimingFunction).toBe("ease-out"); expect(container.querySelector("[data-player-muted=true]")).toBeTruthy();
});
it("keeps an explicit zero duration instantaneous and converts authored seconds", () => {
  for (const [raw, expected] of [["0ms", 0], ["0.0s", 0], ["0.5ms", .5], ["2.4s", 2400], ["20s", 10000]] as const) {
    const p = fixture(raw, "linear"), state = dispatchPlayerCoreIntentV1(createPlayerCore(p), p, { kind: "primary" });
    expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state)).cameraDurationMilliseconds).toBe(expected);
  }
});
