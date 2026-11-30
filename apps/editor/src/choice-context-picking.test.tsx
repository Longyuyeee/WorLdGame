import { createRef } from "react";
import { fireEvent,render,screen,waitFor } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { PlayerReadingObjectCanvas } from "./PlayerReadingObjectCanvas";
import { choiceObjectSelection,hasChoiceOption } from "./choice-customization";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
afterEach(()=>vi.restoreAllMocks());
it("reads source identity from the containing real option and rejects number-only guesses or another branch",()=>{
  const button=document.createElement("button"),number=document.createElement("span");button.append(number);button.dataset.choiceSceneId="garden";button.dataset.choiceId="garden_choice";button.dataset.choiceOptionId="take_right";button.textContent="同名选项";button.append(number);
  expect(choiceObjectSelection(number,"choiceNumber")).toEqual({target:"choiceNumber",scope:optionScope});expect(choiceObjectSelection(number,"choicePrompt")).toBeUndefined();expect(choiceObjectSelection(document.createElement("span"),"choiceNumber")).toBeUndefined();expect(hasChoiceOption(choiceOptionProject(),optionScope)).toBe(true);expect(hasChoiceOption(choiceOptionProject(),{...optionScope,sceneId:"station"})).toBe(false);
});
it("keeps visible option ordinals and stable identity when another number is hidden, clips hits and selects only the chosen scope",async()=>{
  const frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>(),picked=vi.fn(),global=vi.fn();
  const view=render(<><iframe ref={frame} title="测试Player"/><div ref={host}/></>),doc=frame.current!.contentDocument!;
  doc.body.innerHTML='<button data-reading-object="choice" data-choice-scene-id="garden" data-choice-id="garden_choice" data-choice-option-id="take_left" data-choice-option-index="1"><span data-reading-object="choiceNumber" hidden>1</span>第一项</button><button data-reading-object="choice" data-choice-scene-id="garden" data-choice-id="garden_choice" data-choice-option-id="take_right" data-choice-option-index="2"><span data-reading-object="choiceNumber">2</span>第二项</button>';
  for(const element of doc.querySelectorAll<HTMLElement>('[data-reading-object]'))vi.spyOn(element,"getBoundingClientRect").mockReturnValue({x:80,y:100,left:80,top:100,right:200,bottom:150,width:120,height:50,toJSON:()=>({})});
  view.rerender(<><iframe ref={frame} title="测试Player"/><div ref={host}/><PlayerReadingObjectCanvas frame={frame} host={host} revision={1} scale={.5} target="choiceNumber" selectedOptionId="take_right" onSelect={global} onSelectChoice={picked}/></>);
  const hit=await screen.findByRole("button",{name:"画面选择：选项编号 2"});expect(screen.queryByRole("button",{name:"画面选择：选项编号 1"})).toBeNull();expect(hit).toHaveAttribute("aria-pressed","true");expect(hit).toHaveStyle({left:"40px",top:"50px",width:"60px",height:"25px"});fireEvent.click(hit);expect(picked).toHaveBeenCalledWith({target:"choiceNumber",scope:optionScope},hit);expect(global).not.toHaveBeenCalled();
  const other=screen.getByRole("button",{name:"画面选择：选项按钮 1"});expect(other).toHaveAttribute("aria-pressed","false");
  const second=doc.querySelectorAll<HTMLElement>('[data-reading-object="choice"]')[1]!;second.hidden=true;await waitFor(()=>expect(screen.queryByRole("button",{name:"画面选择：选项编号 2"})).toBeNull());
  view.rerender(<><iframe ref={frame} title="测试Player"/><div ref={host}/><PlayerReadingObjectCanvas frame={frame} host={host} revision={1} scale={.5} target="choice" choicePresetsOnly onSelect={global} onSelectChoice={picked} onTakePreset={vi.fn()}/></>);
  const presetHit=screen.getByRole("button",{name:"画面取用预设：选项按钮 1"});
  expect(screen.queryByRole("button",{name:/舞台取用阅读预设/})).toBeNull();
  fireEvent.click(presetHit);
  expect(picked).toHaveBeenLastCalledWith({target:"choice",scope:{...optionScope,optionId:"take_left"}},presetHit);
});
