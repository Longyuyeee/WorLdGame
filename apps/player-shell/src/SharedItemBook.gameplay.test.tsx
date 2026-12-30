import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { defaultGameplayRegions, defaultItemBookWindow, defaultItemTileProfile, gameplayButtonRegion } from "@world-studio/project-domain";
import { SharedItemBook } from "./SharedItemBook";

it("keeps inspection separate from submission and restores the selected belt slot", () => {
  const onSubmit = vi.fn(), onClose = vi.fn();
  render(<SharedItemBook title="物品" values={{stock:1}} media={[]} onSubmit={onSubmit} onMenu={() => {}} onClose={onClose}
    items={[{id:"log", stock:"stock", name:"登记簿", detail:"签字时间为 20:47。", image:"", limit:1}]}
    appearance={{items:"belt", beltSummary:"name", recordActivation:"document", recordViews:"commandR"}}
    command={{id:"use", mode:"submit", label:"递交", trigger:"option", origins:[], routes:[{itemId:"log", targetSceneId:"", consume:true}]}}/>);
  const tile = screen.getByRole("button", {name:/^登记簿/});
  expect(screen.queryByText("签字时间为 20:47。")).toBeNull();
  fireEvent.click(tile);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.keyDown(tile, {key:"Enter"});
  const info = screen.getByRole("dialog", {name:"物品说明"});
  expect(within(info).getByText("签字时间为 20:47。")).toBeVisible();
  fireEvent.keyDown(within(info).getByRole("button", {name:"返回物品栏"}), {key:"x"});
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.keyDown(info, {key:"Escape"});
  expect(tile).toHaveFocus();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(tile, {key:"x"});
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("log", undefined);
});

it("pages through a record strip without submitting and keeps the focused item on its page", () => {
  const onSubmit = vi.fn();
  const items = Array.from({ length: 12 }, (_, index) => ({
    id: "letter_" + index, name: "信件 " + index, stock: "letters", detail: "署名 " + index, image: "", limit: 1,
  }));
  render(<SharedItemBook items={items} title="信件" values={{ letters: 1 }} media={[]}
    onSubmit={onSubmit} onMenu={() => {}} onClose={() => {}}
    command={{ id: "deliver", mode: "submit", label: "交给收件人", trigger: "option", origins: [],
      book: { items: "strip", requireSelection: true, showQuantity: false },
      routes: items.map(row => ({ itemId: row.id, consume: false, targetSceneId: "" })) }}/>);
  const strip = screen.getByRole("navigation");
  const confirm = screen.getByRole("button", { name: "交给收件人" });
  expect(confirm).toBeDisabled();
  fireEvent.click(within(strip).getByRole("button", { name: "下一页道具" }));
  fireEvent.keyDown(document.activeElement!, { key: "End" });
  expect(within(strip).getByRole("button", { name: "信件 11" })).toHaveFocus();
  expect(screen.getByText("署名 11")).toBeVisible();
  expect(within(strip).getByRole("button", { name: "下一页道具" })).toBeDisabled();
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("letter_11", undefined);
});

it("waits for a deliberate evidence selection and can keep the reading menu out of submission", () => {
  const onSubmit = vi.fn();
  render(<SharedItemBook title="证物" media={[]} values={{ held: 1 }} onSubmit={onSubmit} onMenu={() => {}} onClose={() => {}}
    items={[{ id: "record", stock: "held", name: "登记簿", image: "", detail: "20:47 签字。", limit: 1 }]}
    command={{ id: "present", label: "确认出示", mode: "submit", trigger: "option", origins: [],
      book: { requireSelection: true, showMenu: false }, routes: [{ itemId: "record", targetSceneId: "", consume: false }] }} />);
  expect(screen.getByRole("button", { name: "确认出示" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "阅读菜单" })).toBeNull();
  expect(screen.getByRole("button", { name: "返回原处" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /登记簿/ }));
  expect(screen.getByText("20:47 签字。")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "确认出示" }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("record", undefined);
});

it("allows an item command to inherit or override mouse back without presenting the highlighted item", () => {
  const onClose = vi.fn(), onSubmit = vi.fn();
  const command = { id: "present", mode: "submit" as const, trigger: "option" as const, label: "确认出示", origins: [],
    routes: [{ itemId: "log", consume: false, targetSceneId: "" }] };
  const props = { title: "证物", items: [{ id: "log", stock: "held", name: "登记簿", detail: "", image: "", limit: 1 }],
    media: [], values: { held: 1 }, onMenu: () => {}, onClose, onSubmit };
  const { rerender } = render(<SharedItemBook {...props} command={command} />);
  const confirm = screen.getByRole("button", { name: "确认出示" });
  expect(fireEvent.contextMenu(confirm, { button: 2 })).toBe(true);
  rerender(<SharedItemBook {...props} appearance={{ rightClickBack: true }} command={command} />);
  expect(fireEvent.contextMenu(confirm, { button: 2, shiftKey: true })).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  expect(fireEvent.contextMenu(confirm, { button: 2 })).toBe(false);
  expect(onClose).toHaveBeenCalledTimes(1);
  rerender(<SharedItemBook {...props} appearance={{ rightClickBack: true }} command={{ ...command, book: { rightClickBack: false } }} />);
  expect(fireEvent.contextMenu(confirm, { button: 2 })).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
});

it.each([false, true])("moves the applicable confirmation only and preserves its item and target (consume=%s)", consume => {
  const onSubmit = vi.fn();
  const selected = consume ? "交出原件" : "递交核验";
  const missing = consume ? "递交核验" : "交出原件";
  const activeAction = consume ? "confirmConsume" : "confirmKeep";
  const { container } = render(<SharedItemBook
    title="手记" media={[]} items={[{ id: "record", stock: "held", name: "维修记录", detail: "", image: "", limit: 2 }]}
    values={{ held: 1 }} onMenu={() => {}} onClose={() => {}} onSubmit={onSubmit}
    command={{ id: "show_record", label: "交接", mode: "submit", trigger: "menu", origins: [],
      routes: [], targets: [{ id: "operator", label: "值班员",
        routes: [{ itemId: "record", consume, targetSceneId: "" }] }] }}
    layoutProfiles={{
      desktop: [...defaultGameplayRegions("itemBook", "desktop"),
        ...(["confirmKeep", "confirmConsume"] as const).map(action => ({ id: gameplayButtonRegion(action), columns: 8, align: "end" as const }))],
      buttonLooks: { desktop: { confirmKeep: { label: "递交核验" }, confirmConsume: { label: "交出原件" } } },
    }} />);
  expect(screen.queryByRole("button", { name: selected })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "值班员" }));
  fireEvent.click(screen.getByRole("button", { name: /维修记录/ }));
  const region = container.querySelector<HTMLElement>(`[data-gameplay-region="${gameplayButtonRegion(activeAction)}"]`)!;
  expect(screen.queryByRole("button", { name: missing })).toBeNull();
  expect(screen.getAllByRole("button", { name: selected })).toHaveLength(1);
  expect(screen.getByText(consume ? "确认后消耗 1 件" : "确认后保留这件道具")).toBeVisible();
  fireEvent.click(within(region).getByRole("button", { name: selected }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("record", "operator");
});

it("orders available tiles, retains a label for a missing image, and confirms the keyboard-selected item", () => {
  const onSubmit = vi.fn();
  const items = [
    { id: "record", stock: "record_stock", name: "维修记录", detail: "一份签字记录", image: "", limit: 2 },
    { id: "key", stock: "key_stock", name: "值班钥匙", detail: "", image: "", limit: 1 },
    { id: "stamp", stock: "stamp_stock", name: "车站印章", detail: "", image: "", limit: 1 },
  ];
  render(<SharedItemBook
    title="夜班手记" items={items} values={{ record_stock: 1, key_stock: 1, stamp_stock: 1 }} media={[]}
    onMenu={() => {}} onClose={() => {}} onSubmit={onSubmit}
    command={{ id: "present", label: "核验原件", mode: "submit", trigger: "menu", origins: [],
      routes: [{ itemId: "record", consume: false, targetSceneId: "" }, { itemId: "key", consume: false, targetSceneId: "" }] }}
    layoutProfiles={{ itemTiles: { desktop: {
      ...defaultItemTileProfile("desktop"), order: ["stamp", "key", "record"], content: "image", entries: { record: { columns: 2 } },
    } } }} />);
  const nav = screen.getByRole("navigation", { name: "持有道具" });
  const [key, record] = within(nav).getAllByRole("button");
  expect(key).toHaveAccessibleName("值班钥匙 ×1");
  expect(record).toHaveTextContent("维修记录");
  expect(record).toHaveStyle({ "--item-tile-span": "2" });
  expect(key).toHaveAttribute("aria-pressed", "true");
  key!.focus();
  fireEvent.keyDown(key!, { key: "End" });
  expect(record).toHaveFocus();
  expect(record).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("一份签字记录")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "核验原件" }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("record", undefined);
});

it("uses authored positions only for currently eligible items and keeps other items in the automatic grid", () => {
  const onSubmit = vi.fn();
  const items = [
    { id: "record", stock: "record_stock", name: "维修记录", detail: "", image: "", limit: 1 },
    { id: "key", stock: "key_stock", name: "值班钥匙", detail: "", image: "", limit: 1 },
    { id: "ticket", stock: "ticket_stock", name: "回程票", detail: "", image: "", limit: 1 },
  ];
  const { container } = render(<SharedItemBook
    title="夜班行囊" items={items} values={{ record_stock: 1, key_stock: 1, ticket_stock: 1 }}
    media={[]} onMenu={() => {}} onClose={() => {}} onSubmit={onSubmit}
    command={{ id: "verify", label: "核验", mode: "submit", trigger: "menu", origins: [],
      routes: [{ itemId: "record", targetSceneId: "", consume: false }, { itemId: "ticket", targetSceneId: "", consume: true }] }}
    layoutProfiles={{ itemTiles: { desktop: { ...defaultItemTileProfile("desktop"), board: {
      enabled: true, height: 320, positions: {
        key: { x: 5, y: 72, width: 21, height: 22 }, record: { x: 45, y: 16, width: 26, height: 27 },
      },
    } } } }} />);
  const board = container.querySelector<HTMLElement>("[data-item-tile-board]")!;
  expect(within(board).getAllByRole("button")).toHaveLength(1);
  expect(within(board).getByRole("button", { name: "维修记录 ×1" })).toHaveStyle({ left: "45%", top: "16%" });
  expect(screen.queryByRole("button", { name: /值班钥匙/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "回程票 ×1" }));
  fireEvent.click(screen.getByRole("button", { name: "核验" }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("ticket", undefined);
});

it("places the confirmation for the selected item and keeps browsing controls on their own canvas", () => {
  const onSubmit = vi.fn();
  const submitting = defaultItemBookWindow("desktop", true);
  const itemBook = {
    title: "夜班手记", media: [], onMenu: () => {}, onClose: () => {}, onSubmit,
    items: [
      { id: "record", stock: "held_record", name: "维修记录", detail: "", image: "", limit: 1 },
      { id: "key", stock: "held_key", name: "值班钥匙", detail: "", image: "", limit: 1 },
    ],
    values: { held_record: 1, held_key: 1 },
    layoutProfiles: {
      windows: { desktop: defaultItemBookWindow("desktop", false) },
      submissionWindows: { desktop: { ...submitting, positions: {
        ...submitting.positions,
        [gameplayButtonRegion("confirmKeep")]: { x: 73, y: 84, width: 24, height: 12 },
        [gameplayButtonRegion("confirmConsume")]: { x: 67, y: 3, width: 26, height: 10 },
        return: { x: 63, y: 16, width: 34, height: 10 },
        targets: { x: 3, y: 27, width: 94, height: 14 },
      } } },
      buttonLooks: { desktop: { confirmKeep: { label: "递交核验" }, confirmConsume: { label: "交出钥匙" } } },
    },
  };
  const { container, rerender } = render(<SharedItemBook {...itemBook}/>);
  expect(container.querySelector('[data-gameplay-window-board] [data-gameplay-region="items"]')).toHaveStyle({ "--gameplay-window-x": "57%" });
  expect(container.querySelector('[data-gameplay-region="targets"]')).toBeNull();
  rerender(<SharedItemBook {...itemBook} command={{
    id: "handoff", label: "交接", mode: "submit", trigger: "menu", origins: [], routes: [],
    targets: [{ id: "operator", label: "值班员", routes: [
      { itemId: "record", consume: false, targetSceneId: "" }, { itemId: "key", consume: true, targetSceneId: "" },
    ] }],
  }}/>);
  expect(container.querySelector('[data-gameplay-window-board] [data-gameplay-region="targets"]')).toBeInTheDocument();
  expect(container.querySelector('[data-gameplay-region="filters"],[data-gameplay-region="confirm"]')).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "值班员" }));
  fireEvent.click(screen.getByRole("button", { name: /维修记录/ }));
  const keep = screen.getByRole("button", { name: "递交核验" });
  expect(keep.closest('[data-gameplay-window-board] [data-gameplay-region]')).toHaveStyle({ "--gameplay-window-x": "73%" });
  fireEvent.click(screen.getByRole("button", { name: /值班钥匙/ }));
  expect(keep).not.toBeInTheDocument();
  const consume = screen.getByRole("button", { name: "交出钥匙" });
  expect(consume.closest('[data-gameplay-window-board] [data-gameplay-region]')).toHaveStyle({ "--gameplay-window-y": "3%" });
  fireEvent.click(consume);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("key", "operator");
});

it("keeps unlocked dossiers on a separate page and only offers profiles explicitly allowed by this command", () => {
  const onSubmit = vi.fn();
  const props = {
    title: "夜班行囊", media: [], onMenu: () => {}, onClose: () => {}, onSubmit,
    items: [
      { id: "record", stock: "record_stock", name: "维修记录", detail: "", image: "", limit: 1 },
      { id: "shen", stock: "stock_profile_shen", name: "沈岚", detail: "负责保管登记簿", image: "", limit: 1,
        profile: { role: "值班员", startsVisible: true } },
      { id: "other", stock: "stock_profile_other", name: "方平", detail: "", image: "", limit: 1,
        profile: { role: "巡查员", startsVisible: true } },
      { id: "secret", stock: "stock_profile_secret", name: "陌生人", detail: "", image: "", limit: 1,
        profile: { role: "", startsVisible: false } },
    ],
    values: { record_stock: 1, stock_profile_shen: 1, stock_profile_other: 1 },
    layoutProfiles: { submissionWindows: { mobile: defaultItemBookWindow("mobile", true) },
      buttonLooks: { desktop: { bookProfiles: { label: "当班人员" } } } },
    layoutPreviewDevice: "mobile" as const,
  };
  const { rerender } = render(<SharedItemBook {...props}/>);
  expect(screen.getByRole("button", { name: /维修记录/ })).toBeVisible();
  expect(screen.queryByRole("button", { name: "沈岚" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "当班人员" }));
  expect(screen.getByRole("button", { name: "沈岚" })).toBeVisible();
  expect(screen.getByRole("button", { name: "方平" })).toBeVisible();
  expect(screen.queryByRole("button", { name: /陌生人|维修记录/ })).toBeNull();
  expect(screen.getByText("值班员")).toBeVisible();

  rerender(<SharedItemBook key="present" {...props} command={{
    id: "present", label: "递交核验", mode: "submit", trigger: "menu", origins: [], routes: [],
    targets: [{ id: "inspector", label: "巡查员", routes: [{ itemId: "shen", targetSceneId: "", consume: false }] }],
  }}/>);
  fireEvent.click(screen.getByRole("button", { name: "巡查员" }));
  expect(screen.getByRole("button", { name: "当班人员" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("button", { name: /方平|陌生人|维修记录/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "沈岚" }));
  expect(screen.getByText("确认后保留这份人物资料")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "递交核验" }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("shen", "inspector");
});

it("keeps the prompt and requires a fresh pick in a focused case file even with a saved cursor", () => {
  const submit = vi.fn();
  const {container} = render(<SharedItemBook title="卷宗" prompt="先签字还是先到站？" values={{paper:1}} media={[]}
    onSubmit={submit} onMenu={()=>{}} onClose={()=>{}}
    items={[{id:"log",stock:"paper",name:"登记簿",detail:"签字时间为 20:47。",image:"",limit:1}]}
    initialCursor={{view:"held",picks:{held:"log"}}}
    appearance={{items:"caseFile",recordSubmit:"focus",recordColumns:5,requireSelection:false}}
    command={{id:"use",mode:"submit",label:"出示",trigger:"option",origins:[],routes:[{itemId:"log",targetSceneId:"",consume:false}]}}/>);
  expect(screen.getByText("先签字还是先到站？")).toBeVisible();
  const tile = screen.getByRole("button",{name:/登记簿/});
  const confirm = screen.getByRole("button",{name:"出示"});
  expect(confirm).toBeDisabled();
  expect(container.querySelector(".player-record-strip__empty")).toBeNull();
  fireEvent.keyDown(tile,{key:"x"});
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(tile);
  expect(confirm).toBeEnabled();
  fireEvent.keyDown(tile,{key:"x",repeat:true});
  expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(tile,{key:"x"});
  expect(submit).toHaveBeenCalledExactlyOnceWith("log",undefined);
});

it("previews held records without arming the submission shortcut until a deliberate selection", () => {
  const onSubmit = vi.fn();
  const items = ["登记簿", "车票", "未发现"].map((name, index) => ({
    id: "entry_" + index, name, stock: "stock_" + index, detail: name + "说明", image: "", limit: 1,
  }));
  // Give the strip space for two tiles in jsdom, which reports zero client width.
  const width = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(360);
  try {
    render(<SharedItemBook items={items} title="手记" values={{stock_0:1, stock_1:1, stock_2:0}} media={[]}
      onSubmit={onSubmit} onMenu={() => {}} onClose={() => {}}
      command={{id:"show", mode:"submit", label:"出示", trigger:"option", origins:[],
        book:{items:"caseFile", recordSubmit:"preview", showQuantity:false},
        routes:items.map(row => ({itemId:row.id, consume:false, targetSceneId:""}))}}/>);
  } finally {
    width.mockRestore();
  }
  const strip = within(screen.getByRole("navigation"));
  const first = strip.getByRole("button", {name:"登记簿"});
  const last = strip.getByRole("button", {name:"车票"});
  const submit = screen.getByRole("button", {name:"出示"});
  expect(screen.getByText("登记簿说明")).toBeVisible();
  expect(strip.queryByRole("button", {name:"未发现"})).toBeNull();
  first.focus();
  fireEvent.pointerMove(last);
  expect(last).toHaveFocus();
  expect(screen.getByText("车票说明")).toBeVisible();
  fireEvent.keyDown(last, {key:"Home"});
  expect(first).toHaveFocus();
  expect(first).toHaveAttribute("aria-pressed", "false");
  fireEvent.keyDown(first, {key:"x"});
  expect(submit).toBeDisabled();
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(first);
  fireEvent.pointerMove(last);
  expect(first).toHaveAttribute("aria-pressed", "true");
  fireEvent.keyDown(first, {key:"x"});
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("entry_0", undefined);
});

it("keeps the last eligible item as a reference on retry and never submits the alternative preview",()=>{
  const onSubmit=vi.fn();
  const items=["one","two","absent"].map(id=>({id,name:id,stock:id,limit:1,detail:id+" detail",image:""}));
  render(<SharedItemBook title="证物" retryItem="two" media={[]} values={{one:1,two:1,absent:0}} items={items}
    onMenu={()=>{}} onClose={()=>{}} onSubmit={onSubmit}
    command={{id:"present",label:"确认出示",mode:"submit",trigger:"option",origins:[],
      book:{items:"caseFile",recordComparison:"retry",recordSubmit:"preview"},
      routes:items.map(item=>({itemId:item.id,targetSceneId:"",consume:false}))}}/>);
  const pair=screen.getByRole("group",{name:"物品对照"});
  expect(pair.querySelector("section:first-child")).toHaveTextContent("two detail");
  expect(pair.querySelector("section:last-child")).toHaveTextContent("one detail");
  expect(screen.queryByText("absent detail")).toBeNull();
  const submit=screen.getByRole("button",{name:"确认出示"});
  fireEvent.keyDown(pair,{key:"x"});
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("button",{name:"退出对照"}));
  fireEvent.click(screen.getByRole("button",{name:"并排对照"}));
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/one/}));
  fireEvent.click(submit);
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("one",undefined);
});
