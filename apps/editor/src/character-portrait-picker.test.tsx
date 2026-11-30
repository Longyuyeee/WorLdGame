import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createBlobDigest } from "@world-studio/project-persistence";
import { createProjectTemplate, readCharacterPortraitGroups, writeCharacterPortraitGroups, type CanonicalProject } from "@world-studio/project-domain";
import { CharacterPortraitPicker } from "./CharacterPortraitPicker";
afterEach(()=>vi.unstubAllGlobals());
function project(count=3):CanonicalProject {
  const p=createProjectTemplate("人物库","018f08d8-71a1-7bc2-a627-2f4a843ee150");
  return {...p,characters:{...p.characters,characters:[{id:"summer",displayName:"小夏"}]},assets:{...p.assets,assets:Array.from({length:count},(_,n)=>({assetId:`actor_${n}`,kind:"character",displayName:`原立绘${n}`}))}};
}
function harness(p=project()) {
  const changed=vi.fn(),picked=vi.fn();let serial=0;
  function Host(){const [current,setCurrent]=useState(p),[value,setValue]=useState("");return <CharacterPortraitPicker project={current} reader={null} currentAssetId="actor_0" value={value} onChange={v=>{setValue(v);picked(v);}} onProjectChange={v=>{setCurrent(v);changed(v);}} createId={prefix=>`${prefix}_${++serial}`}/>;}
  render(<Host/>);return {changed,picked};
}
const click=(name:string)=>fireEvent.click(screen.getByRole("button",{name}));
const select=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
it("organizes pictures, names expressions and links a character without selecting a story picture",()=>{
  const h=harness();fireEvent.click(screen.getByText("管理人物与表情分组"));select("新人物分组名称","小夏 · 校服");click("创建人物分组");
  select("人物分组所属角色","summer");click("保存分组信息");click("加入所选立绘");
  select("要加入分组的立绘","actor_1");click("加入所选立绘");
  select("表情名称：原立绘1","害羞");click("保存表情名称：原立绘1");
  expect(h.picked).not.toHaveBeenCalled();
  expect(readCharacterPortraitGroups(h.changed.mock.calls.at(-1)![0])[0]).toMatchObject({name:"小夏 · 校服",characterId:"summer",portraits:[{assetId:"actor_0",name:"原立绘0"},{assetId:"actor_1",name:"害羞"}]});
  click("上移表情：害羞");
  expect(readCharacterPortraitGroups(h.changed.mock.calls.at(-1)![0])[0]!.portraits[0]!.name).toBe("害羞");
  click("选择表情：害羞");expect(h.picked).toHaveBeenLastCalledWith("actor_1");
  click("移出分组：害羞");expect(screen.queryByRole("button",{name:"选择表情：害羞"})).toBeNull();
  click("撤销分组整理");expect(screen.getByRole("button",{name:"选择表情：害羞"})).toBeVisible();
  click("重做分组整理");expect(screen.queryByRole("button",{name:"选择表情：害羞"})).toBeNull();
  expect(h.changed.mock.calls.at(-1)![0].assets).toEqual(project().assets);
});
it("starts in the current portrait group and supports search, adjacent expression selection and ungrouped filtering",()=>{
  const p=writeCharacterPortraitGroups(project(),[{id:"portrait_group_summer",name:"小夏",portraits:[{assetId:"actor_0",name:"正常"},{assetId:"actor_1",name:"微笑"}]}]);
  const h=harness(p);expect(screen.getByLabelText("人物表情分组")).toHaveValue("portrait_group_summer");click("下个表情");expect(h.picked).toHaveBeenLastCalledWith("actor_1");
  click("上个表情");expect(h.picked).toHaveBeenLastCalledWith("actor_0");select("搜索人物表情","微笑");expect(screen.queryByRole("button",{name:"选择表情：正常"})).toBeNull();
  expect(screen.getByRole("button",{name:"选择表情：微笑"})).toBeVisible();select("搜索人物表情","");select("人物表情分组","unassigned");
  expect(screen.getByRole("button",{name:"选择表情：原立绘2"})).toBeVisible();expect(screen.queryByRole("button",{name:"选择表情：原立绘0"})).toBeNull();
});
it("creates another group after reopening even when the caller restarts its ID counter",()=>{
  const p=writeCharacterPortraitGroups(project(),[{id:"portrait_group_1",name:"校服",portraits:[]}]),h=harness(p);
  fireEvent.click(screen.getByText("管理人物与表情分组"));select("新人物分组名称","便服");click("创建人物分组");
  const groups=readCharacterPortraitGroups(h.changed.mock.calls.at(-1)![0]);expect(groups.map(group=>group.id)).toEqual(["portrait_group_1","portrait_group_1_2"]);expect(groups[1]!.name).toBe("便服");
});
it("limits rendered thumbnails to twelve and keeps the selected picture across a page and filter change",()=>{
  harness(project(25));expect(screen.getAllByRole("button",{name:/选择表情：/})).toHaveLength(12);click("下一页立绘");click("选择表情：原立绘12");
  expect(screen.getByLabelText("人物表情立绘")).toHaveValue("actor_12");select("搜索人物表情","原立绘24");
  expect(screen.getAllByRole("button",{name:/选择表情：/})).toHaveLength(1);expect(screen.getByLabelText("人物表情立绘")).toHaveValue("actor_12");
});
it("keeps malformed group data untouched and provides the full portrait fallback",()=>{
  const p=project(),h=harness({...p,characters:{...p.characters,preservedFields:{portraitGroups:{broken:true}}}});
  expect(screen.getByRole("alert")).toHaveTextContent("配置无效");click("选择表情：原立绘1");expect(h.picked).toHaveBeenCalledWith("actor_1");
  expect(h.changed).not.toHaveBeenCalled();
});
it("shows missing pictures for removal and dissolves a group without deleting any assets",()=>{
  const p=writeCharacterPortraitGroups(project(),[{id:"portrait_group_summer",name:"小夏",portraits:[{assetId:"actor_0",name:"正常"},{assetId:"missing",name:"已移除"}]}]);
  const h=harness(p);fireEvent.click(screen.getByText("管理人物与表情分组"));expect(screen.getByText("图片缺失 · 表情名称")).toBeVisible();
  click("移出分组：已移除");click("解散分组，保留素材与剧情");expect(readCharacterPortraitGroups(h.changed.mock.calls.at(-1)![0])).toEqual([]);
  expect(h.changed.mock.calls.at(-1)![0].scripts).toEqual(p.scripts);expect(h.changed.mock.calls.at(-1)![0].assets).toEqual(p.assets);
});
it.each(["canonical","index"] as const)("loads and releases a verified portrait thumbnail from %s metadata",async mode=>{
  const p=project(1),bytes=new Uint8Array([1,2,3]),create=vi.fn(()=>"blob:portrait"),revoke=vi.fn();
  vi.stubGlobal("URL",class extends URL {static override createObjectURL=create;static override revokeObjectURL=revoke;});
  const asset={assetId:"actor_0",displayName:"原立绘0",kind:"character" as const,tags:[],source:{digest:createBlobDigest(bytes),byteLength:3,mimeType:"image/svg+xml"}};
  const populated={...p,assets:{...p.assets,assets:[{...asset,...(mode === "canonical"?{assetIndexMetadata:{inspection:{status:"pass"}}}:{})}]}};
  const assetIndex=mode === "index"?{schemaVersion:1 as const,indexRevision:0,assets:[{...asset,preservedFields:{inspection:{status:"pass"}}}]}:undefined;
  const view=render(<CharacterPortraitPicker project={populated} assetIndex={assetIndex} reader={{read:async()=>bytes}} currentAssetId="actor_0" value="" onChange={vi.fn()} onProjectChange={vi.fn()} createId={p=>p}/>);
  expect(await screen.findByRole("img",{name:"原立绘0"})).toHaveAttribute("src","blob:portrait");view.unmount();expect(revoke).toHaveBeenCalledWith("blob:portrait");
});
