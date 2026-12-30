import {
  commandOriginKey,
  type CanonicalProject,
  type ItemCommandOrigin,
  type ItemCommandLine,
} from "@world-studio/project-domain";

export function choiceOrigins(project: CanonicalProject) {
  return project.scenes.flatMap((scene) =>
    (project.scripts[scene.id]?.statements ?? []).flatMap((s) => {
      if (s.kind !== "choice" || !Array.isArray(s.options)) return [];
      return s.options.flatMap((o) => {
        if (!o || typeof o !== "object" || Array.isArray(o) || typeof o.id !== "string") return [];
        const origin: ItemCommandOrigin = { sceneId: scene.id, stepId: String(s.id), optionId: o.id };
        return [
          {
            origin,
            key: commandOriginKey(origin),
            scene: scene.title,
            prompt: String(s.prompt),
            option: String(o.label),
            target: String(o.targetSceneId),
          },
        ];
      });
    }),
  );
}
export function readingOrigins(project: CanonicalProject) {
  return project.scenes.flatMap((scene) =>
    (project.scripts[scene.id]?.statements ?? []).flatMap((step) => {
      if (step.kind !== "dialogue" && step.kind !== "narration") return [];
      const origin: ItemCommandLine = { sceneId: scene.id, stepId: String(step.id) };
      return [
        {
          origin,
          key: JSON.stringify([origin.sceneId, origin.stepId]),
          scene: scene.title,
          text: String(step.text),
          speaker: project.characters.characters.find((row) => row.id === step.speakerId)?.displayName,
        },
      ];
    }),
  );
}
export function rehearsalAnchors(project: CanonicalProject) {
  return [
    ...choiceOrigins(project).map((row) => ({
      ...row.origin,
      key: row.key,
      label: [row.scene, row.prompt, row.option].join(" · "),
    })),
    ...readingOrigins(project).map((row) => ({
      ...row.origin,
      optionId: "",
      key: row.key,
      label: [row.scene, row.speaker, row.text].filter(Boolean).join(" · "),
    })),
  ];
}
export type RehearsalAnchor = ReturnType<typeof rehearsalAnchors>[number];
