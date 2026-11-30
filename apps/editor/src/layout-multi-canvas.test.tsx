import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { defaultWebPageLayout, type WebLayoutComponent, type WebPageLayout } from "@world-studio/project-domain";
import { LayoutCanvasEditor } from "./PlayerLayoutCanvas";
afterEach(() => vi.unstubAllGlobals());
function setup(moveOnly=false) {
  vi.stubGlobal("PointerEvent", MouseEvent); const host = document.createElement("div"); document.body.append(host);
  const rows: WebLayoutComponent[] = [1, 2, 3].map(i => ({ id: `layout_${i}`, name: `标签${i}`, kind: "text", text: `标签${i}`, assetId: "", action: "preferences", fit: "contain", locked: i === 3, desktop: { anchor: "top-left", x: i * 10, y: i * 10, width: 20, height: 10 }, mobile: null })), page = { ...defaultWebPageLayout("title"), enabled: true, components: rows }, changed = vi.fn();
  function Host() { const [value, setValue] = useState<WebPageLayout>(page), [selection, setSelection] = useState("layout_1"), [batch, setBatch] = useState<readonly string[] | undefined>(); return <LayoutCanvasEditor host={host} scale={.5} geometry={{ left: 0, top: 0, area: { left: 0, top: 0, width: 1000, height: 600 } }} binding={{ surface: "title", device: "desktop", moveOnly, page: value, selection, batchSelection: batch, onBatchSelection: ids => { setBatch(ids); if (ids?.length) setSelection(ids.at(-1)!); }, onSelect: id => { setSelection(id); setBatch(undefined); }, onDevice: () => {}, onChange: next => { changed(next); setValue(next); } }} />; }
  const view = render(<Host />); return { changed, page, cleanup: () => { view.unmount(); host.remove(); } };
}
const handle = (i: number) => screen.getByRole("button", { name: `移动布局组件：标签${i}` });
it("uses only rendered component bounds for preset picking and exits with Escape", () => {
  const host = document.createElement("div");
  const pickerControls = document.createElement("div");
  document.body.append(host, pickerControls);
  const changed = vi.fn(), exit = vi.fn();
  const rect = { left: 30, top: 40, width: 120, height: 60 };
  const row: WebLayoutComponent = {
    id: "layout_visible", name: "可见摘录", kind: "text", text: "正文", assetId: "", fit: "contain", action: "preferences",
    desktop: { anchor: "top-left", x: 0, y: 0, width: 20, height: 10 }, mobile: null,
  };
  const page = { ...defaultWebPageLayout("title"), enabled: true, components: [
    row, { ...row, id: "layout_clipped", name: "在容器下方" }, { ...row, id: "layout_hidden", name: "本画幅隐藏" },
  ] };
  function Host() {
    const [selection, setSelection] = useState("native_heading");
    return <LayoutCanvasEditor host={host} pickerControls={pickerControls} scale={1} geometry={{
      left: 0, top: 0, area: { left: 0, top: 0, width: 390, height: 740 },
      renderedComponents: { layout_visible: rect, layout_clipped: { ...rect, height: 0 } },
    }} binding={{
      surface: "title", page, device: "mobile", selection, selectionOnly: true, onExitPresetPicking: exit,
      onSelect: setSelection, onDevice: () => {}, onChange: changed,
    }}/>;
  }
  const view = render(<Host/>);
  const target = screen.getByRole("button", { name: "选择画面组件：可见摘录" });
  expect(screen.queryByRole("button", { name: "选择画面组件：在容器下方" })).toBeNull();
  const picker = screen.getByRole("combobox", { name: "画面组件" });
  expect(screen.queryByRole("option", { name: "本画幅隐藏" })).toBeNull();
  fireEvent.change(picker, { target: { value: "layout_clipped" } });
  expect(picker).toHaveValue("layout_clipped");
  fireEvent.click(target);
  expect(target).toHaveAttribute("aria-pressed", "true");
  fireEvent.keyDown(target, { key: "Escape" });
  expect(exit).toHaveBeenCalledOnce();
  expect(changed).not.toHaveBeenCalled();
  view.unmount();
  host.remove();
  pickerControls.remove();
});
it('restricts editable group canvases to free components while preserving direct movement and excluding system-region controls',()=>{
 const host=document.createElement('div');document.body.append(host);const changed=vi.fn(),row:WebLayoutComponent={id:'layout_1',name:'库内标题',kind:'text',text:'来信',assetId:'',action:'preferences',fit:'contain',desktop:{anchor:'top-left',x:5,y:5,width:30,height:12},mobile:null},page={...defaultWebPageLayout('title'),enabled:true,components:[row]},view=render(<LayoutCanvasEditor host={host} scale={1} geometry={{left:0,top:0,area:{left:0,top:0,width:1000,height:600}}} binding={{surface:'title',page,device:'desktop',selection:'layout_1',componentsOnly:true,onSelect:()=>{},onChange:changed,onDevice:()=>{}}}/>);expect(screen.getAllByRole('button',{name:/移动布局组件：/})).toHaveLength(1);expect(screen.getByLabelText('预览布局组件').querySelectorAll('option')).toHaveLength(1);fireEvent.keyDown(screen.getByRole('button',{name:'移动布局组件：库内标题'}),{key:'ArrowRight'});expect(changed.mock.lastCall![0].components[0].desktop.x).toBe(6);expect(changed.mock.lastCall![0].desktop).toEqual(page.desktop);view.unmount();host.remove();
});
it('allows click selection of locked and unlocked components in selection-only previews without movement or native-region handles',()=>{
 const host=document.createElement('div');document.body.append(host);const changed=vi.fn(),selected=vi.fn(),batch=vi.fn(),row:WebLayoutComponent={id:'layout_1',name:'锁定手札',kind:'text',text:'正文',assetId:'',action:'preferences',fit:'contain',locked:true,desktop:{anchor:'top-left',x:5,y:5,width:30,height:12},mobile:null},page={...defaultWebPageLayout('title'),enabled:true,components:[row]};const view=render(<LayoutCanvasEditor host={host} scale={1} geometry={{left:0,top:0,area:{left:0,top:0,width:1000,height:600}}} binding={{surface:'title',page,device:'desktop',selection:'layout_1',selectionOnly:true,batchSelection:['layout_1'],onBatchSelection:batch,onSelect:selected,onChange:changed,onDevice:()=>{}}}/>);const button=screen.getByRole('button',{name:'共同选择画面组件：锁定手札'});expect(button).toHaveAttribute('aria-pressed','true');fireEvent.click(button);expect(selected).toHaveBeenCalledWith('layout_1');expect(batch).toHaveBeenCalledWith([]);fireEvent.keyDown(button,{key:'ArrowRight'});fireEvent.pointerDown(button,{button:0,clientX:10,clientY:10});fireEvent.pointerMove(button,{clientX:80,clientY:80});fireEvent.pointerUp(button,{clientX:80,clientY:80});expect(changed).not.toHaveBeenCalled();expect(screen.queryByLabelText('移动布局组件：标题区')).toBeNull();expect(screen.queryByText('画布选择与操作提示')).toBeNull();view.unmount();host.remove();
});
it("adds selection with Ctrl/Meta without losing it to focus, commits a scaled group drag once, and cancels a transient drag", () => {
  const { changed, cleanup } = setup(); fireEvent.pointerDown(handle(2), { button: 0, ctrlKey: true, clientX: 100, clientY: 100 }); fireEvent.pointerUp(handle(2), { ctrlKey: true, clientX: 100, clientY: 100 }); expect(handle(1)).toHaveAttribute("aria-pressed", "true"); expect(handle(2)).toHaveAttribute("aria-pressed", "true"); expect(screen.getByLabelText("多选共同边界")).toBeVisible(); expect(screen.queryByRole("button", { name: "调整布局尺寸：标签1" })).toBeNull(); expect(changed).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle(1), { button: 0, clientX: 100, clientY: 100 }); fireEvent.pointerMove(handle(1), { clientX: 125, clientY: 115 }); expect(changed).not.toHaveBeenCalled(); fireEvent.pointerUp(handle(1), { clientX: 125, clientY: 115 }); expect(changed).toHaveBeenCalledOnce(); expect(changed.mock.lastCall![0].components[0].desktop).toMatchObject({ x: 15, y: 15 }); expect(changed.mock.lastCall![0].components[1].desktop).toMatchObject({ x: 25, y: 25 });
  fireEvent.pointerDown(handle(2), { button: 0, clientX: 100, clientY: 100 }); fireEvent.pointerMove(handle(2), { clientX: 140, clientY: 140 }); fireEvent.keyDown(handle(2), { key: "Escape" }); fireEvent.pointerUp(handle(2), { clientX: 140, clientY: 140 }); expect(changed).toHaveBeenCalledOnce(); expect(handle(1)).toHaveAttribute("aria-pressed", "true"); fireEvent.keyDown(handle(2), { key: "Escape" }); expect(handle(1)).toHaveAttribute("aria-pressed", "false"); cleanup();
});
it("moves unlocked selected objects with keyboard, keeps locked geometry, and requires deliberate batch resizing", () => {
  const { changed, page, cleanup } = setup(); for (const i of [2, 3]) { fireEvent.pointerDown(handle(i), { button: 0, metaKey: true, clientX: 0, clientY: 0 }); fireEvent.pointerUp(handle(i), { metaKey: true, clientX: 0, clientY: 0 }); }
  fireEvent.keyDown(handle(1), { key: "ArrowRight", shiftKey: true }); expect(changed.mock.lastCall![0].components[0].desktop.x).toBe(15); expect(changed.mock.lastCall![0].components[1].desktop.x).toBe(25); expect(changed.mock.lastCall![0].components[2]).toEqual(page.components[2]); fireEvent.keyDown(handle(1), { key: "ArrowDown", altKey: true }); expect(changed).toHaveBeenCalledOnce(); expect(screen.getByRole("status")).toHaveTextContent("统一尺寸"); cleanup();
});

it('restricts arrangement gestures to movement while keeping ordinary canvas resizing available',()=>{const f=setup(true);expect(screen.queryByRole('button',{name:'调整布局尺寸：标签1'})).toBeNull();fireEvent.keyDown(handle(1),{key:'ArrowRight',altKey:true});expect(f.changed).not.toHaveBeenCalled();fireEvent.keyDown(handle(1),{key:'ArrowRight'});expect(f.changed).toHaveBeenCalledTimes(1);expect(f.changed.mock.lastCall![0].components[0].desktop.x).toBe(11);f.cleanup();});
