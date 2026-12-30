import { useMemo } from "react";
import {
  applyWebPlayerAppearance,
  createProjectTemplate,
  type CanonicalProject,
  type JsonObject,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { PlayerSkinPreview } from "./player-skin-preview";
import { withRuleArt, type PortableItemCommandPlan } from "./item-command-portability";
import { withImportedRuleVariables } from "./item-command-package";
import type { AssetLibraryReader } from "./asset-library-card";

const fixedSurface = () => {};
const previewCommandId = "preview_rule_action";
export function ItemCommandButtonPreview({
  project,
  plan,
  reader,
  onClose,
}: {
  project: CanonicalProject;
  plan: PortableItemCommandPlan;
  reader: AssetLibraryReader | null;
  onClose: () => void;
}) {
  const candidate = useMemo(() => {
    const appearance = plan.appearance;
    const skin = appearance?.skin,
      layout = skin?.layout,
      button = plan.previewButton;
    if (!appearance || !skin || !layout || !button) return null;
    const assets = withRuleArt(project, plan.resources).assets;
    const vars = withImportedRuleVariables(project, plan.variables).variables.variables;
    const example = createProjectTemplate("阅读页预览", "item_command_button_preview");
    const id = example.manifest.entrySceneId;
    const origin = plan.command.lines?.[0] ?? plan.command.origins[0];
    const step = origin && project.scripts[origin.sceneId]?.statements.find((row) => row.id === origin.stepId);
    const text = String(step?.text ?? step?.prompt ?? "在这里查看这个按钮的外观和位置。");
    const choice = !plan.command.lines?.length && plan.command.origins[0];
    const options =
      choice && Array.isArray(step?.options)
        ? step.options.flatMap((row) =>
            row && typeof row === "object" && !Array.isArray(row) && typeof row.label === "string" ? [row] : [],
          )
        : [];
    const stubStep = "rule_example_choice",
      stubOption = "rule_example_option_";
    const selected = choice ? options.findIndex((row) => row.id === choice.optionId) : -1;
    const showChoice = selected >= 0;
    const sample: JsonObject = showChoice
      ? {
          id: stubStep,
          kind: "choice",
          prompt: text,
          options: options.map((row, index) => ({
            id: stubOption + index,
            label: row.label!,
            targetSceneId: id,
          })),
        }
      : { id: "rule_example_line", kind: "narration", textId: "rule_example_text", text };
    const sharedInventory = {
      version: 1,
      items: [],
      sources: [],
      menu: false,
      commands: [
        {
          id: previewCommandId,
          label: plan.command.label,
          mode: "browse",
          trigger: plan.command.trigger,
          routes: [],
          origins: [{ sceneId: id, stepId: stubStep, optionId: stubOption + selected }],
        },
      ],
    };
    const preview = applyWebPlayerAppearance(
      {
        ...example,
        assets,
        variables: {
          ...example.variables,
          variables: vars,
          ...(showChoice ? { preservedFields: { sharedInventory } } : {}),
        },
        scripts: {
          ...example.scripts,
          [id]: {
            ...example.scripts[id]!,
            statements: [sample, { id: "rule_example_end", kind: "end", endingName: "预览结束" }],
          },
        },
      },
      {
        ...appearance,
        skin: {
          ...skin,
          layout: {
            ...layout,
            reading: {
              ...layout.reading,
              components: layout.reading.components.map((row) =>
                row.id === button.id
                  ? { ...row, itemCommandOnly: showChoice, itemCommandIds: [previewCommandId] }
                  : row,
              ),
            },
          },
        },
      },
    );
    return { project: preview, surface: showChoice ? ("choice" as const) : ("reading" as const) };
  }, [project, plan]);
  const previewReader = useMemo<AssetLibraryReader>(
    () => ({
      read: async (digest) =>
        plan.resources.find((row) => row.digest === digest)?.input.bytes ??
        (await reader?.read(digest)) ??
        null,
    }),
    [plan.resources, reader],
  );
  return (
    <WorkspaceDialog
      title="阅读页按钮预览"
      location={plan.previewButton?.text ?? ""}
      onClose={onClose}
      className="item-rule-button-preview"
    >
      <p className="item-rule-button-preview-caption">预览布局和按钮样式。道具触发和结算可在采用草稿后试演。</p>
      <PlayerSkinPreview
        project={candidate?.project ?? null}
        reader={previewReader}
        surface={candidate?.surface ?? "reading"}
        setSurface={fixedSurface}
        fixedSurface
        hideStateExperiment
        hideObjectPicker
        readOnlyStage
        fitHeight
      />
    </WorkspaceDialog>
  );
}
