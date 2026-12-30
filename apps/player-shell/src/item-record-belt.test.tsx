import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ItemRecordStrip } from "./ItemRecordStrip";

it("翻到第二排和末页时，选中与焦点都落在真实物品上", () => {
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(280);
  const items = Array.from({ length: 8 }, (_, index) => ({
    id: String(index), name: `物品 ${index + 1}`, detail: "", image: "", stock: `stock_${index}`, limit: 1,
  }));
  function Belt() {
    const [id, select] = useState(items[0]!.id);
    return <ItemRecordStrip items={items} label="随身物品" selectedId={id} rows={2} fillSlots onSelect={select}
      renderItem={item => <button key={item.id} data-item-tile={item.id} aria-pressed={id === item.id}
        onClick={() => select(item.id)}>{item.name}</button>}/>;
  }
  const button = (name: string) => screen.getByRole("button", { name });
  try {
    render(<Belt/>);
    fireEvent.keyDown(button("物品 1"), { key: "ArrowDown" });
    expect(button("物品 4")).toHaveFocus();
    fireEvent.keyDown(button("物品 4"), { key: "ArrowUp" });
    expect(button("物品 1")).toHaveFocus();
    fireEvent.click(button("下一页道具"));
    expect(button("物品 7")).toHaveFocus();
    fireEvent.keyDown(button("物品 7"), { key: "ArrowDown" });
    expect(button("物品 7")).toHaveAttribute("aria-pressed", "true");
    expect(button("下一页道具")).toBeDisabled();
    fireEvent.keyDown(button("物品 7"), { key: "ArrowLeft" });
    expect(button("物品 6")).toHaveFocus();
  } finally {
    width.mockRestore();
  }
});

it("单排卷宗按上下键跨页，残页选中最后一件实物", () => {
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(280);
  const items = Array.from({ length: 5 }, (_, i) => ({
    id: String(i), stock: "stock" + i, name: "记录" + i, detail: "", image: "", limit: 1,
  }));
  function Record() {
    const [id, select] = useState("2");
    return <ItemRecordStrip items={items} label="证物" selectedId={id} fillSlots onSelect={select}
      renderItem={item => <button key={item.id} data-item-tile={item.id}>{item.name}</button>}/>;
  }
  try {
    render(<Record/>);
    const button = (name: string) => screen.getByRole("button", { name });
    fireEvent.keyDown(button("记录2"), { key: "ArrowUp" });
    expect(button("记录4")).toHaveFocus();
    fireEvent.keyDown(button("记录4"), { key: "PageUp" });
    expect(button("记录1")).toHaveFocus();
    fireEvent.keyDown(button("记录1"), { key: "PageDown" });
    fireEvent.keyDown(button("记录4"), { key: "ArrowDown" });
    expect(button("记录1")).toHaveFocus();
  } finally { width.mockRestore(); }
});
