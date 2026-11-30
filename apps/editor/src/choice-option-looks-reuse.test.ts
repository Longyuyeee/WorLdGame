import { writeFileSync } from "node:fs";
import { expect,it } from "vitest";
import { applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_READING_STYLE_SELECTION,exportProjectZip,importProjectZip,loadProject,readWebPlayerAppearance,saveProject,type WebChoiceOptionLook } from "@world-studio/project-domain";
import { borrowChoiceOptionLook,replaceChoiceOptionLook } from "./choice-option-looks";
import { choiceOptionProject,optionScope } from "./choice-option-test-fixture";
it("copies sparse selected categories and explicit static decorations without freezing inherited values",()=>{
  const current:WebChoiceOptionLook={...optionScope,appearance:{normal:{fontSize:22},pressed:{background:"#334455"}},number:{gap:20},typography:{shadow:null}};
  const source:WebChoiceOptionLook={...optionScope,appearance:{normal:{color:"#ffcc88",fontSize:32},hover:{background:"#778899"}},typography:{stroke:null},number:{format:"letters"}};
  const result=borrowChoiceOptionLook(current,source,{parts:["colors","stroke"],states:["normal"]},false);expect(result).toEqual({...current,appearance:{normal:{fontSize:22,color:"#ffcc88"},pressed:{background:"#334455"}},typography:{shadow:null,stroke:null}});expect(source.appearance!.normal!.fontSize).toBe(32);
  expect(borrowChoiceOptionLook(current,source,DEFAULT_WEB_READING_STYLE_SELECTION,true).number).toEqual({gap:20,format:"letters"});expect(replaceChoiceOptionLook([current],optionScope,{...optionScope,appearance:{normal:{}},typography:{},number:{}})).toEqual([]);
});
it("updates existing capacity-bound entries, rejects overflow and exports a standard silent browser fixture",()=>{
  const rows=Array.from({length:256},(_,i)=>({...optionScope,optionId:String(i),number:{size:40}}));expect(()=>replaceChoiceOptionLook(rows,optionScope,{...optionScope,number:{size:42}})).toThrow("256");expect(replaceChoiceOptionLook(rows,rows[0]!,{...rows[0]!,number:{size:42}})[0]!.number!.size).toBe(42);
  const base=choiceOptionProject(),identity=createProjectTemplate("N582 具体选项外观验收","018f08d8-71a1-7bc2-a627-2f4a843ee582"),appearance=readWebPlayerAppearance(base)!;
  const project=applyWebPlayerAppearance({...base,manifest:{...base.manifest,title:identity.manifest.title,projectId:identity.manifest.projectId}},{...appearance,skin:{...appearance.skin!,readingObjects:{...appearance.skin!.readingObjects,choice:{appearance:{normal:{background:"#25374d",color:"#e8eef6",fontSize:21},hover:{background:"#365776"}}}}}});
  const archive=exportProjectZip(saveProject(project));expect(loadProject(importProjectZip(archive)).scripts).toEqual(project.scripts);writeFileSync("evidence/web-choice-option-looks/option-project.zip",archive);writeFileSync("evidence/web-choice-option-looks/skin-before.json",JSON.stringify(readWebPlayerAppearance(project),null,2));
});
