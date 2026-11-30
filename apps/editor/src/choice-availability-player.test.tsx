import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it } from "vitest";
import { applyWebPlayerAppearance,readWebPlayerAppearance } from "@world-studio/project-domain";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { conditionalProject } from "./choice-availability-fixture";
import { choiceButtonStateStart } from "./choice-button-states";
it("hides unavailable options, shows authored disabled appearance/action/reason and skips locked options with keyboard",()=>{
  const base=conditionalProject(),appearance=readWebPlayerAppearance(base)!,profile=choiceButtonStateStart("soft"),project=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{appearance:{disabled:{background:"#445566"}},choiceButtonStateMotion:profile}}}}),view=render(<PlayerShell project={project} editorPreview={{autoStart:true}}/>);
  expect(screen.queryByRole("button",{name:"留在庭院读完来信"})).toBeNull();const locked=screen.getByRole("button",{name:"去车站迎接来信的人"}),ready=screen.getByRole("button",{name:"再等一封回信"});expect(locked).toBeDisabled();expect(locked).toHaveAccessibleDescription("好感度达到 3 后解锁");expect(locked).toHaveAttribute("data-reading-preview-state","disabled");expect(locked).toHaveAttribute("data-choice-button-effect-state","disabled");expect(locked).toHaveAttribute("data-choice-option-index","2");expect(ready).toHaveFocus();const hash=view.container.querySelector("main")!.dataset.runtimeStateHash;fireEvent.keyDown(window,{key:"1"});fireEvent.click(locked);expect(view.container.querySelector("main")).toHaveAttribute("data-runtime-state-hash",hash);fireEvent.keyDown(ready,{key:"ArrowUp"});expect(ready).toHaveFocus();fireEvent.keyDown(ready,{key:"2"});expect(screen.getByText("一封回信")).toBeVisible();expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");
});
it("does not select a disabled route when Enter or Space is dispatched directly at its DOM node",()=>{
  const view=render(<PlayerShell project={conditionalProject()} editorPreview={{autoStart:true}}/>),locked=screen.getByRole("button",{name:"去车站迎接来信的人"}),hash=view.container.querySelector("main")!.dataset.runtimeStateHash;fireEvent.keyDown(locked,{key:"Enter"});fireEvent.keyDown(locked,{key:" "});fireEvent.keyUp(locked,{key:" "});expect(view.container.querySelector("main")).toHaveAttribute("data-runtime-state-hash",hash);
});
it("shows an empty-choice explanation and leaves player menus available",()=>{
  const base=conditionalProject(),script=base.scripts.garden!,project={...base,scripts:{...base.scripts,garden:{...script,statements:[{...script.statements[0]!,options:[{id:"hidden",label:"隐藏路线",targetSceneId:"option_end",visibleWhen:"false"}]}]}}};const view=render(<PlayerShell project={project} editorPreview={{autoStart:true}}/>);expect(screen.getByRole("status")).toHaveTextContent("暂时没有可选项");fireEvent.keyDown(window,{key:"Enter"});expect(screen.queryByText("一封回信")).toBeNull();expect(view.container.querySelector("main")).not.toHaveAttribute("data-player-status","error");
});
