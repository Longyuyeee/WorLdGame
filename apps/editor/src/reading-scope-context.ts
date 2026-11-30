import type {CanonicalProject,WebReadingLineScope,WebReadingMotionContext} from "@world-studio/project-domain";
/** A local authoring hint; branches are deliberately left for the explicit relation selector. */
export function readingScopeTestContext(project:CanonicalProject,scope:WebReadingLineScope):WebReadingMotionContext{
 const rows=project.scripts[scope.sceneId]?.statements ?? [],index=rows.findIndex(row=>(row.kind==="dialogue" || row.kind==="narration") && row.textId===scope.textId),current=rows[index];
 if(!current)return "first";
 const speaker=current.kind==="dialogue"?current.speakerId:null;
 for(let i=index-1;i>=0;i--){const row=rows[i]!;if(row.kind==="dialogue" || row.kind==="narration"){const before=row.kind==="dialogue"?row.speakerId:null;return before===speaker?"continuation":speaker===null?"narration":"speaker-change";}if(["choice","jump","call","return","condition","label","end"].includes(String(row.kind)))return "first";}
 return "first";
}
