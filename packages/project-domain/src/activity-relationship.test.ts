import { describe, expect, it } from "vitest";
import { createProjectTemplate } from "./project-lifecycle";
import { relationshipProblem,relationshipProgress,removedRelationshipReference,resolveRelationship } from "./activity-relationship";

const relation={person:"staff",label:"信任",variableId:"score",stages:[
  {minimum:0,name:"初识",hint:""},{minimum:2,name:"熟悉",hint:""},{minimum:4,name:"朋友",hint:""}
]};
const contacts={am:{name:"站务员",shift:{person:"staff"}},pm:{name:"站务员",shift:{person:"staff"}}};
const initial=createProjectTemplate("人物","018f08d8-71a1-7bc2-a627-2f4a843ee583");
const sceneId=initial.scenes[0]!.id;
const source={sceneId,choiceId:"map",person:"staff"};
const project={...initial,variables:{...initial.variables,variables:[{id:"score",type:"number"}]},
  scripts:{...initial.scripts,[sceneId]:{...initial.scripts[sceneId]!,preservedFields:{activityBoards:{
    map:{layout:"map",contacts,relationships:[relation]},receipt:{layout:"journal",relationSource:source}
  }}}}};

describe("交件与人物关系",()=>{
  it("按实时数值解析各阶段，回退和重开不缓存结果",()=>{
    expect(relationshipProgress(relation,{score:2})).toMatchObject({stage:{name:"熟悉"},fraction:.5});
    expect(relationshipProgress(relation,{score:12})).toMatchObject({stage:{name:"朋友"},fraction:1});
    expect(relationshipProgress(relation,{score:-1})).toMatchObject({stage:{name:"初识"},fraction:0});
    expect(relationshipProgress(relation,{})).toBeUndefined();
  });
  it("班次共享同一人物，已被引用的关系需要先解除关联",()=>{
    expect(resolveRelationship(project,source)).toMatchObject({relation,name:"站务员"});
    expect(resolveRelationship(project,{...source,choiceId:"receipt"})).toBeUndefined();
    expect(removedRelationshipReference(project,source,[relation])).toBeUndefined();
    expect(removedRelationshipReference(project,source,[])).toBeTruthy();
  });
  it("拒绝无效的配置",()=>{
    expect(relationshipProblem(project,contacts,[relation,relation])).toMatch(/重复/);
    expect(relationshipProblem(project,contacts,[{...relation,variableId:"gone"}])).toMatch(/数值变量/);
    expect(relationshipProblem(project,contacts,[{...relation,stages:[...relation.stages,{minimum:4,name:"好友",hint:""}]}])).toMatch(/递增/);
    expect(relationshipProblem(project,contacts,[{...relation,person:"unknown"}])).toMatch(/排班|班次/);
  });
});
