import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createProjectTemplate, defaultWebPlayerSkin, isWebPlayerSkin, type WebPlayerSkin, type WebReadingObjectTarget } from "@world-studio/project-domain";
import { PlayerReadingObjectSettings } from "./PlayerReadingObjectSettings";
function Host({ initial, target = "text", replay = () => {}, preview }: { preview?: ((request: LayoutMotionPreview | undefined) => void) | undefined; initial?: WebPlayerSkin; target?: WebReadingObjectTarget; replay?: () => void }) {
  const [skin, setSkin] = useState(initial ?? defaultWebPlayerSkin()), [selected, setSelected] = useState(target);
  return <><PlayerReadingObjectSettings project={createProjectTemplate("文字", "018f08d8-71a1-7bc2-a627-2f4a843ee459")} skin={skin} target={selected} state="normal" onSelect={setSelected} onState={() => {}} onMotionPreview={preview} onChange={setSkin} onReplay={replay} onEditLayout={() => {}} /><output data-testid="saved">{JSON.stringify(skin)}</output><output data-testid="valid">{String(isWebPlayerSkin(skin))}</output></>;
}
const click = (text: string) => fireEvent.click(screen.getByRole("button", { name: text }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const current = (): WebPlayerSkin => JSON.parse(screen.getByTestId("saved").textContent!);
it("edits composed native feedback and reuses its named style without losing entrance or button art", () => {
  const preview = vi.fn(); render(<Host preview={preview} target="choice" initial={{ ...defaultWebPlayerSkin(), readingObjects: { choice: { entrance: "rise", stagger: { enabled: true, delay: 180, order: "reverse" }, appearance: { normal: { font: "serif" }, pressed: { background: "#112233" } } } } }} />);
  click("交互与退场"); click("轻提与回弹"); click("点击 · 已设置"); click("恢复选项操作"); click("重播选项交互动效"); expect(preview.mock.lastCall![0]).toMatchObject({ phase: "click" }); click("悬停／聚焦 · 已设置"); change("组件动效时长", "320"); change("组件动效缓动", "cubic-bezier(0.22,1,0.36,1)"); click("组合多个效果"); change("待添加动效", "glow"); click("添加到效果列表"); change("所选效果时长", "200");
  expect(current().readingObjects?.choice?.feedback?.hover).toMatchObject({ mode: "parallel", duration: 320, effects: [{ preset: "glow", duration: 200 }] }); expect(current().readingObjects?.choice).toMatchObject({ entrance: "rise", stagger: { delay: 180 }, appearance: { pressed: { background: "#112233" } } });
  click("保存与复用"); change("阅读样式名称", "交互式薄荷"); click("保存当前对象样式"); click("恢复当前对象继承"); click("使用阅读样式：交互式薄荷"); expect(current().readingObjects?.choice?.feedback?.hover?.effects).toHaveLength(1); expect(screen.getByTestId("valid")).toHaveTextContent("true");
  click("交互与退场"); click("所选效果参数"); change("所选效果延迟", "5000"); expect(screen.getByRole("alert")).toHaveTextContent("超过5000ms"); expect(screen.getByTestId("valid")).toHaveTextContent("false");
});
it("edits native prompt, numbering and hint content as independent reusable objects", () => {
  render(<Host target="choiceNumber" />);
  change("编号显示", "show"); change("编号格式", "letters"); change("编号位置", "end"); change("编号尺寸 px", "44"); change("编号与文字间距 px", "8");
  click("保存与复用"); change("阅读样式名称", "字母徽章"); click("保存当前对象样式"); click("恢复当前对象继承"); click("使用阅读样式：字母徽章");
  expect(current().readingObjects?.choiceNumber?.number).toMatchObject({ format: "letters", side: "end", size: 44, gap: 8 });
  click("选项提示"); click("布局与文字"); fireEvent.click(screen.getByLabelText("显示选项提示"));
  click("继续提示"); change("等待继续文字", "翻开下一页"); change("提示符号动效", "bounce"); change("提示动效周期", "900");
  expect(current().readingObjects?.indicator?.indicator).toMatchObject({ label: "翻开下一页", motion: "bounce", period: 900 });
  expect(current().readingObjects?.choicePrompt?.prompt?.visible).toBe(false); expect(current().readingObjects?.choiceNumber?.number?.format).toBe("letters"); expect(screen.getByTestId("valid")).toHaveTextContent("true");
});
it("authors independent body decoration and reveal parameters, then saves and reuses a named body style", () => {
  const replay = vi.fn(); render(<Host replay={replay} initial={{ ...defaultWebPlayerSkin(), readingObjects: { name: { appearance: { normal: { color: "#ffeedd" } } } } }} />);
  click("文字效果"); click("月光辉光"); change("描边宽度 px", "1.2"); change("阴影颜色HEX", "#88ccee"); click("逐字呈现"); click("柔和逐字"); change("逐字间隔 ms", "70"); change("单字动效时长 ms", "300"); click("重播正文效果"); expect(replay).toHaveBeenCalledOnce();
  expect(current().readingObjects?.text).toMatchObject({ typography: { stroke: { width: 1.2 }, shadow: { color: "#88ccee" } }, reveal: { effect: "fade", interval: 70, duration: 300 } }); expect(current().readingObjects?.name?.appearance?.normal?.color).toBe("#ffeedd");
  click("保存与复用"); change("阅读样式名称", "月光正文"); click("保存当前对象样式"); click("恢复当前对象继承"); expect(current().readingObjects?.text).toBeUndefined(); click("使用阅读样式：月光正文");
  click("文字效果"); click("逐字呈现"); expect(screen.getByLabelText("逐字间隔 ms")).toHaveValue(70); change("逐字间隔 ms", "90"); expect(current().readingObjectPresets?.[0]?.object.reveal?.interval).toBe(70);
  click("描边与阴影"); change("描边宽度 px", "9"); expect(screen.getByTestId("valid")).toHaveTextContent("false");
});
it("authors choice sequence presets and order without losing fonts, decoration or button states", () => {
  render(<Host target="choice" initial={{ ...defaultWebPlayerSkin(), readingObjects: { choice: { appearance: { normal: { font: "serif" }, pressed: { background: "#112233" } }, typography: { stroke: { width: 1, color: "#ffffff" } } } } }} />);
  click("入场动效"); click("逐项浮现"); change("选项入场间隔", "180"); change("选项入场顺序", "reverse");
  expect(current().readingObjects?.choice).toMatchObject({ entrance: "rise", stagger: { enabled: true, delay: 180, order: "reverse" }, appearance: { normal: { font: "serif" }, pressed: { background: "#112233" } }, typography: { stroke: { width: 1 } } });
  click("保存与复用"); change("阅读样式名称", "逆序选项"); click("保存当前对象样式"); click("恢复当前对象继承"); click("使用阅读样式：逆序选项"); click("入场动效"); expect(screen.getByLabelText("选项入场间隔")).toHaveValue(180); expect(screen.getByLabelText("选项依次入场")).toBeChecked();
  change("选项入场间隔", "241"); expect(screen.getByTestId("valid")).toHaveTextContent("false");
});
