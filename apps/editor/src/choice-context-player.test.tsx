import { fireEvent,render,screen } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { skinPreviewProject } from "./player-skin-preview";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
import { choiceObjectSelection } from "./choice-customization";
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();});
it("uses the real sample source scene when the entry scene contains no choice, and exposes source metadata only to editing previews",()=>{
  const base=choiceOptionProject(),project={...base,manifest:{...base.manifest,entrySceneId:"option_end"}},preview=skinPreviewProject(project,"choice","context_preview","choice")!;expect(preview.manifest.entrySceneId).toBe("garden");
  const view=render(<PlayerShell project={preview} editorPreview={{autoStart:true}}/>),button=screen.getByRole("button",{name:"去车站迎接来信的人"});expect(choiceObjectSelection(button.querySelector<HTMLElement>('[data-choice-number]')!,"choiceNumber")).toEqual({target:"choiceNumber",scope:optionScope});expect(button).toHaveAttribute("data-choice-option-index","2");expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');view.unmount();
  render(<PlayerShell project={base}/>);fireEvent.click(screen.getByRole("button",{name:"开始故事"}));expect(screen.getByRole("button",{name:"去车站迎接来信的人"})).not.toHaveAttribute("data-choice-option-id");
});
it("keeps identity after reorder and still performs a real immediate choice outside object-picking mode",()=>{
  const base=choiceOptionProject(),statement=base.scripts.garden!.statements[0]!,project={...base,scripts:{...base.scripts,garden:{...base.scripts.garden!,statements:[{...statement,options:Array.isArray(statement.options)?[...statement.options].reverse():[]}]}}};
  render(<PlayerShell project={project} editorPreview={{autoStart:true}}/>);const button=screen.getByRole("button",{name:"去车站迎接来信的人"});expect(button).toHaveAttribute("data-choice-option-id","take_right");expect(button).toHaveAttribute("data-choice-option-index","1");fireEvent.click(button);expect(screen.getByText("一封回信")).toBeVisible();
});
