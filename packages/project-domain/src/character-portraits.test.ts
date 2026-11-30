import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "./index";
import { isCharacterPortraitGroups, readCharacterPortraitGroups, writeCharacterPortraitGroups } from "./character-portraits";
const group = { id: "portrait_group_summer", name: "小夏 · 校服", characterId: "summer", portraits: [{ assetId: "smile", name: "微笑" }] };
it("persists authoring groups without changing character identities, story, art or UI", () => {
  const p=createProjectTemplate("表情库","018f08d8-71a1-7bc2-a627-2f4a843ee150");
  const original={...p,characters:{...p.characters,preservedFields:{custom:"kept"}}};
  expect(readCharacterPortraitGroups(original)).toEqual([]);
  const input=[structuredClone(group)],next=writeCharacterPortraitGroups(original,input);
  expect(readCharacterPortraitGroups(loadProject(saveProject(next)))).toEqual([group]);
  expect(next.characters.characters).toBe(original.characters.characters);expect(next.assets).toBe(original.assets);expect(next.scripts).toBe(original.scripts);expect(next.ui).toBe(original.ui);
  expect(next.characters.preservedFields?.custom).toBe("kept");
  input[0]!.portraits[0]!.name="已改";expect(readCharacterPortraitGroups(next)[0]!.portraits[0]!.name).toBe("微笑");
});
const invalid:unknown[]=[
  [{...group,script:"bad"}], [{...group,name:" "}], [{...group,name:"字".repeat(49)}], [group,group],
  [group,{...group,id:"portrait_group_second"}], [{...group,portraits:[...group.portraits,...group.portraits]}],
  [{...group,portraits:[{assetId:"smile",name:"微笑",extra:true}]}], [{...group,characterId:"../../bad"}],
  [{...group,portraits:Array.from({length:97},(_,n)=>({assetId:`actor_${n}`,name:"表情"}))}],
  Array.from({length:33},(_,n)=>({...group,id:`portrait_group_${n}`,name:`分组${n}`}))
];
it.each(invalid.map(value=>({value})))("refuses malformed or excessive group data %#", ({value}) => expect(isCharacterPortraitGroups(value)).toBe(false));
it("preserves invalid metadata and reports it instead of silently replacing it",()=>{
  const p=createProjectTemplate("表情库","018f08d8-71a1-7bc2-a627-2f4a843ee150");
  expect(()=>readCharacterPortraitGroups({...p,characters:{...p.characters,preservedFields:{portraitGroups:{bad:true}}}})).toThrow("配置无效");
  expect(()=>writeCharacterPortraitGroups(p,[group,group])).toThrow("不能重名");
});
it("allows costumes to share art and retains missing references for explicit repair",()=>{
  expect(isCharacterPortraitGroups([group,{...group,id:"portrait_group_casual",name:"小夏 · 便服"}])).toBe(true);
});
