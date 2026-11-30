import { writeFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { exportProjectZip, importProjectZip, loadProject, readWebPlayerAppearance, saveProject } from "@world-studio/project-domain";
import { skinPreviewProject } from "./player-skin-preview";
import { LayoutMotionStageDialog } from "./LayoutMotionStageDialog";
import { choiceOptionProject, optionObject, optionScope, optionChoice, optionScene, otherOptionChoice, otherOptionScene } from "./choice-option-test-fixture";
import { choiceEffectBranches, replaceChoiceOptionOverride } from "./choice-option-effects";
vi.mock("./player-skin-preview", async original => ({ ...await original<typeof import("./player-skin-preview")>(), PlayerSkinPreview: (props: { readingObject?: unknown; layoutMotionStage?: unknown }) => <output data-testid="scope-stage">{JSON.stringify(props)}</output> }));
it("previews the selected non-first branch under its real scene and option identities, and refuses a missing source", () => {
  const project = choiceOptionProject(), preview = skinPreviewProject(project, "choice", "option_preview", "choiceNumber", undefined, { sceneId: otherOptionScene, choiceId: otherOptionChoice })!;
  expect(preview.manifest.entrySceneId).toBe(otherOptionScene); expect(preview.scripts[otherOptionScene]!.statements[0]!.id).toBe(otherOptionChoice);
  expect(skinPreviewProject(project, "choice", "missing", "choiceNumber", undefined, { sceneId: otherOptionScene, choiceId: optionChoice })).toBeNull();
  expect(project.manifest.entrySceneId).toBe(optionScene);
});
it("opens local state stage editing on the chosen option and locks its instance while preserving full source scope", () => {
  const object = optionObject(), cue = { ...object.motion!.emphasis!, preset: "custom" as const, custom: { path: "roundtrip" as const, tracks: { x: { from: 0, to: 8 } } } };
  render(<LayoutMotionStageDialog value={cue} phase="emphasis" context={{ project: choiceOptionProject(), reader: null, surface: "reading", component: { id: "reading_choiceNumber_focus", name: "本项编号", kind: "text", text: "2", assetId: "", fit: "contain", mobile: null, action: "preferences", desktop: { anchor: "top-left", x: 0, y: 0, width: 40, height: 12 } }, native: { target: "choiceNumber", object, optionScope, choiceScope: optionScope } }} onApply={() => {}} onClose={() => {}} />);
  expect(screen.getByLabelText("舞台编号示例")).toBeDisabled(); expect(screen.getByLabelText("舞台编号示例")).toHaveValue("1");
  const demo = JSON.parse(screen.getByTestId("scope-stage").textContent!); expect(demo.readingObject.choiceScope).toEqual(optionScope); expect(demo.layoutMotionStage.nativeInstance).toBe(1);
  fireEvent.change(screen.getByLabelText("舞台水平位移终点"), { target: { value: "12" } }); expect(screen.getByRole("button", { name: "应用舞台调整" })).toBeEnabled();
});
it("normalizes restored bindings, discovers real branch labels and exports an ordinary importable browser fixture", () => {
  const project = choiceOptionProject(), rows = [{ ...optionScope, states: { hover: { enabled: true, replay: "each" as const, retrigger: "restart" as const } } }];
  expect(replaceChoiceOptionOverride(rows, optionScope, { ...optionScope, states: {} })).toEqual([]); expect(choiceEffectBranches(project).map(value => value.choiceId)).toEqual([optionChoice, otherOptionChoice]);
  const archive = exportProjectZip(saveProject(project)); expect(importProjectZip(archive)).toEqual(saveProject(project)); expect(loadProject(importProjectZip(archive)).manifest.title).toBe(project.manifest.title);
  writeFileSync("evidence/web-choice-option-overrides/option-project.zip", archive); writeFileSync("evidence/web-choice-option-overrides/skin-before.json", JSON.stringify(readWebPlayerAppearance(project), null, 2));
});
