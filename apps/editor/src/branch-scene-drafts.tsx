import { useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { BranchSceneDraft } from "./choice-edit";
import { ProjectEntityDialog } from "./project-entity-dialog";

export function useBranchSceneDrafts(project: CanonicalProject | null | undefined, originSceneId: string, createId: (prefix: string) => string, selectScene: (optionId: string, sceneId: string) => void) {
  const [scenes, setScenes] = useState<readonly BranchSceneDraft[]>([]);
  const [editingOption, setEditingOption] = useState<string | null>(null);
  const returnTo = useRef<HTMLButtonElement | null>(null);
  const initialChapter = project?.chapters.find(chapter => chapter.scenePaths.includes(`scenes/${originSceneId}.json`)) ?? project?.chapters[0];
  const close = () => {
    setEditingOption(null);
    const trigger = returnTo.current;
    requestAnimationFrame(() => trigger?.isConnected && trigger.focus({ preventScroll: true }));
  };
  return {
    scenes,
    clear: () => setScenes([]),
    open: initialChapter ? (optionId: string, trigger: HTMLButtonElement) => {
      returnTo.current = trigger;
      setEditingOption(optionId);
    } : undefined,
    dialog: project && initialChapter && editingOption !== null ? <ProjectEntityDialog
      project={project} target={{ kind: "scene", chapterId: initialChapter.id }} createSceneLabel="设为选项目标"
      error={null} onClose={close} onSubmit={({ name, chapterId }) => {
        const id = createId("scene");
        setScenes(current => [...current, { id, title: name, chapterId }]);
        selectScene(editingOption, id);
        close();
      }} /> : null,
  };
}

export function BranchSceneOptions({ scenes, staged, originSceneId }: {
  scenes: readonly { id: string; title: string }[];
  staged: readonly BranchSceneDraft[];
  originSceneId: string;
}) {
  const titleCounts = new Map<string, number>();
  for (const scene of [...scenes, ...staged]) titleCounts.set(scene.title, (titleCounts.get(scene.title) ?? 0) + 1);
  const label = (scene: { id: string; title: string }) => scene.title
    + (scene.id === originSceneId ? "（当前场景）" : "")
    + ((titleCounts.get(scene.title) ?? 0) > 1 ? ` · ${scene.id}` : "");
  return <>
    {scenes.map(scene => <option key={scene.id} value={scene.id}>{label(scene)}</option>)}
    {staged.length > 0 && <optgroup label="应用时创建">
      {staged.map(scene => <option key={scene.id} value={scene.id}>{label(scene)}</option>)}
    </optgroup>}
  </>;
}
