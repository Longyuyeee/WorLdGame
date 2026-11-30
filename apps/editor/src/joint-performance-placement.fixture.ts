import {jointFileFixture} from './joint-performance-file.fixture';
import {readJointPerformanceFile} from './joint-performance-file';
import {newCompositionVariable} from './custom-composition-variables';
import {newJointPage} from './joint-performance-placement';
export function placementFixture(){
 const f=jointFileFixture(),file=readJointPerformanceFile(JSON.stringify({...f.file,components:f.file.components.map((c,i)=>i===0?{...c,navigation:{kind:'page',pageId:'page_source_guide'}}:c)})),variable=newCompositionVariable(file.variables[0]!,f.target.variables.variables,{}),page=newJointPage(f.targetSkin,{}),mapping={...f.mapping,variables:{[f.flag]:variable.id},pages:{page_source_guide:page.id}},variables={[f.flag]:{...variable,name:'组合新开关',initial:'true'}},pages={page_source_guide:{...page,name:'我的月台手札'}};
 return {...f,file,mapping,variable,page,variables,pages};
}
