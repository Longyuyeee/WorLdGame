import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { defaultItemFeedbackLook, type ItemFeedbackCue } from "@world-studio/project-domain";
import { ItemResultFeedback } from "./ItemResultFeedback";

const cue: ItemFeedbackCue = {
  message: "登记簿记载 20:47 签字。",
  look: { ...defaultItemFeedbackLook, acknowledgement: true, title: "已核实", interjection: "有矛盾！", interjectionMs: 600 },
};

it("holds the actor before speech and lets one input reveal the exhibit without dismissing the reply", () => {
  vi.useFakeTimers();
  try {
    const onDismiss = vi.fn();
    const props = {inlinePreview:true, onDismiss, itemCard:{name:"登记簿",detail:"20:47"}, cue:{message:"看这里。",
      look:{...defaultItemFeedbackLook, acknowledgement:true as const, showItemCard:"top-right" as const,
        dialogue:{speaker:"林夏", replies:[], leadInMs:800}}}};
    const view = render(<ItemResultFeedback {...props}/>);
    expect(screen.queryByText("看这里。")).toBeNull();
    view.rerender(<ItemResultFeedback {...props} suspended/>);
    act(() => vi.advanceTimersByTime(1000));
    view.rerender(<ItemResultFeedback {...props}/>);
    fireEvent.click(screen.getByRole("button",{name:"开始听台词"}));
    expect(screen.getByText("看这里。")).toBeVisible();
    expect(screen.getByRole("complementary",{name:"登记簿"})).toHaveAttribute("data-corner","top-right");
    act(() => vi.advanceTimersByTime(1000));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"继续"}));
    expect(onDismiss).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); }
});

it("reveals each speaker in order and needs another confirmation to advance", () => {
  vi.useFakeTimers();
  try {
    const dismiss = vi.fn();
    const props = {inlinePreview:true, onDismiss:dismiss, readingSpeed:5, punctuationPause:200, cue:{
      message:"甲，乙\n丙", look:{...defaultItemFeedbackLook, acknowledgement:true as const,
        dialogue:{speaker:"沈岚", pace:"project" as const, replies:[{speaker:"我",text:"好。"}]}}
    }};
    const view = render(<ItemResultFeedback {...props}/>);
    const pending = () => view.container.querySelector("[data-reading-pending]")?.textContent;
    act(() => vi.advanceTimersByTime(200));
    expect(pending()).toBe("，乙\n丙");
    view.rerender(<ItemResultFeedback {...props} suspended/>);
    act(() => vi.advanceTimersByTime(1200));
    expect(pending()).toBe("，乙\n丙");
    view.rerender(<ItemResultFeedback {...props}/>);
    fireEvent.click(screen.getByRole("button",{name:"显示完整台词"}));
    expect(pending()).toBeUndefined();
    expect(screen.getByText("沈岚")).toBeVisible();
    fireEvent.click(screen.getByRole("button",{name:"继续"}));
    expect(pending()).toBe("好。");
    expect(screen.getByText("我")).toBeVisible();
    view.rerender(<ItemResultFeedback {...props} instantText/>);
    expect(pending()).toBeUndefined();
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"继续"}));
    expect(dismiss).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); }
});

it("uses the authored click area and reports a single speaking or waiting pose per line", () => {
  const onReplyChange = vi.fn(), onDismiss = vi.fn();
  const dialogue = { speaker:"沈岚", pace:1, replies:[{speaker:"林夏", text:"我再看看。"}] };
  const props = {inlinePreview:true, stageAdvanceDefault:true, onReplyChange, onDismiss,
    itemCard:{name:"登记簿",detail:"20:47"}, cue:{message:"这是什么？",look:{...defaultItemFeedbackLook,
      acknowledgement:true as const, showItemCard:true as const, dialogue}}};
  const view = render(<ItemResultFeedback {...props}/>);
  const stage = view.container.querySelector(".player-item-result")!;
  expect(onReplyChange).toHaveBeenLastCalledWith({line:1,speaker:"沈岚",speaking:true});
  fireEvent.click(screen.getByRole("complementary"));
  expect(screen.getByRole("button",{name:"显示完整台词"})).toBeVisible();
  fireEvent.click(stage);
  expect(onReplyChange).toHaveBeenLastCalledWith({line:1,speaker:"沈岚",speaking:false});
  expect(screen.getByRole("button",{name:"继续"})).toHaveFocus();
  fireEvent.click(screen.getByRole("button",{name:"继续"}));
  expect(onReplyChange).toHaveBeenLastCalledWith({line:2,speaker:"林夏",speaking:true});
  const look = {...props.cue.look, dialogue:{...dialogue,advanceOnStage:false}};
  view.rerender(<ItemResultFeedback {...props} cue={{...props.cue,look}}/>);
  fireEvent.click(stage);
  expect(screen.getByRole("button",{name:"显示完整台词"})).toBeVisible();
  expect(onDismiss).not.toHaveBeenCalled();
});

it("reaches authored word cues in text order and reveals the penalty on the final reply", () => {
  const pose = (id: string, phrase: string) => ({id, command:"show" as const, at:0, parameters:{asset:"witness"},
    onReply:{line:1, when:"phrase" as const, phrase}});
  const cue: ItemFeedbackCue = {message:"先甲再乙", stage:{name:"核对", cues:[pose("last","乙"), pose("first","甲")]},
    look:{...defaultItemFeedbackLook, acknowledgement:true,
      dialogue:{speaker:"证人", pace:1, meterAtLastReply:true, replies:[{speaker:"林夏", text:"再来一次。"}]}}};
  const change = vi.fn();
  vi.useFakeTimers();
  try {
    render(<ItemResultFeedback inlinePreview cue={cue} onReplyChange={change} onDismiss={vi.fn()}
      meterChange={{label:"机会", before:3, after:2, maximum:3}}/>);
    act(() => vi.advanceTimersByTime(1000));
    expect(change).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(change.mock.lastCall?.[0].phraseCues).toEqual(["first"]);
    fireEvent.click(screen.getByRole("button",{name:"显示完整台词"}));
    expect(change.mock.lastCall?.[0]).toMatchObject({speaking:false, phraseCues:["first","last"]});
    expect(screen.getByRole("meter")).toHaveAttribute("value","3");
    fireEvent.click(screen.getByRole("button",{name:"继续"}));
    expect(change.mock.lastCall?.[0]).toEqual({speaker:"林夏", line:2, speaking:true});
    expect(screen.getByRole("meter")).toHaveAttribute("value","2");
  } finally { vi.useRealTimers(); }
});

it("waits for acknowledgment after an interjection, including after the player skips it", () => {
  vi.useFakeTimers();
  try {
    const dismiss = vi.fn();
    const view = render(<ItemResultFeedback inlinePreview suspended cue={cue} onDismiss={dismiss}/>);
    act(() => vi.advanceTimersByTime(2000));
    view.rerender(<ItemResultFeedback inlinePreview cue={cue} onDismiss={dismiss}/>);
    fireEvent.click(screen.getByRole("button", { name: "查看结果" }));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText("已核实")).toBeVisible();
    expect(dismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "继续" }));
    expect(dismiss).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("shows the authored words and the result together for reduced motion", () => {
  render(<ItemResultFeedback inlinePreview reducedMotion cue={cue} onDismiss={() => {}}/>);
  expect(screen.getByText("有矛盾！")).toBeVisible();
  expect(screen.getByText("已核实")).toBeVisible();
  expect(screen.queryByRole("button", { name: "查看结果" })).toBeNull();
});

it("settles a staged reply only after the final speaker", () => {
  const dismissed = vi.fn();
  render(<ItemResultFeedback inlinePreview onDismiss={dismissed} cue={{ message:"这只是到站记录。",
    look:{...defaultItemFeedbackLook, acknowledgement:true, dismissLabel:"回到本句",
      dialogue:{speaker:"沈岚",replies:[{speaker:"我",text:"再听一次。"}]}} }}/>);
  expect(screen.getByText("沈岚")).toBeVisible();
  fireEvent.click(screen.getByRole("button",{name:"继续"}));
  expect(screen.getByText("再听一次。")).toBeVisible();
  expect(dismissed).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"回到本句"}));
  expect(dismissed).toHaveBeenCalledTimes(1);
});
