import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, defaultWebPlayerSkin, isWebPlayerSkin, type WebPlayerSkin } from "@world-studio/project-domain";
import { PlayerReadingObjectSettings } from "./PlayerReadingObjectSettings";
function Host({ replay }: { replay: () => void }) {
  const base = createProjectTemplate("重点词", "018f08d8-71a1-7bc2-a627-2f4a843ee462"), scene = base.scenes[0]!, project = { ...base, scripts: { [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "words", text: "雨停了，月光落在信上。又是一阵雨。" }] } } };
  const [skin, setSkin] = useState<WebPlayerSkin>({ ...defaultWebPlayerSkin(), readingObjects: { text: { appearance: { normal: { font: "serif", fontSize: 25 } } }, name: { entrance: "rise" } } });
  return <><PlayerReadingObjectSettings project={project} skin={skin} target="text" state="normal" onSelect={() => {}} onState={() => {}} onChange={setSkin} onReplay={replay} onEditLayout={() => {}} /><output data-testid="value">{JSON.stringify(skin)}</output><output data-testid="valid">{String(isWebPlayerSkin(skin))}</output></>;
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name, { exact: true }), { target: { value } });
const current = (): WebPlayerSkin => JSON.parse(screen.getByTestId("value").textContent!);
it("authors punctuation rhythm, independent literal keywords and continuous motion then saves and reuses the whole body style", () => {
  const replay = vi.fn(); render(<Host replay={replay} />); click("文字效果"); click("逐字呈现"); click("轻盈浮现"); fireEvent.click(screen.getByLabelText("启用标点停顿")); click("悬念留白"); change("逗号与短停顿 ms", "120");
  click("重点词"); change("新的重点词", "雨"); fireEvent.keyDown(screen.getByLabelText("新的重点词"), { key: "Enter", isComposing: true }); expect(current().readingObjects?.text?.emphasis).toBeUndefined(); fireEvent.keyDown(screen.getByLabelText("新的重点词"), { key: "Enter" }); expect(screen.getByLabelText("重点词匹配文字")).toHaveFocus(); expect(screen.getByText(/参考片段命中 2 处/u)).toBeInTheDocument(); change("重点词匹配范围", "first"); change("重点词动效", "glow"); change("重点词动效周期 ms", "2000"); expect(screen.getByText(/参考片段命中 1 处/u)).toBeInTheDocument();
  change("新的重点词", "月光"); change("强调起点", "2"); click("添加重点词"); change("重点词动效", "none"); click("上移重点词规则");
  click("连续动效"); change("正文动效", "wave"); change("正文动效幅度 px", "1"); change("正文动效周期 ms", "2400"); click("重播连续文字效果"); expect(replay).toHaveBeenCalledOnce();
  const authored = current().readingObjects!.text!; expect(authored).toMatchObject({ appearance: { normal: { font: "serif", fontSize: 25 } }, reveal: { rhythm: { comma: 120, sentence: 600, newline: 700 } }, emphasis: [{ phrase: "月光", underline: true, motion: { effect: "none" } }, { phrase: "雨", match: "first", motion: { period: 2000 } }], textMotion: { effect: "wave", amplitude: 1, period: 2400 } }); expect(current().readingObjects?.name?.entrance).toBe("rise");
  click("保存与复用"); change("阅读样式名称", "月下停顿与重点词"); click("保存当前对象样式"); click("恢复当前对象继承"); click("使用阅读样式：月下停顿与重点词"); expect(current().readingObjects?.text).toEqual(authored);
  click("文字效果"); click("重点词"); click("编辑重点词：雨"); change("重点词动效周期 ms", "2200"); expect(current().readingObjectPresets?.[0]?.object.emphasis?.[1]?.motion?.period).toBe(2000); expect(screen.getByTestId("valid")).toHaveTextContent("true"); change("重点词动效周期 ms", "399"); expect(screen.getByTestId("valid")).toHaveTextContent("false");
});
