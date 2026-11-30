import {applyWebPlayerAppearance} from '@world-studio/project-domain';
import {layoutComponentGroupFixture} from './layout-component-group.fixture';
import {saveLayoutTemplate} from './layout-component-templates';
export function templateEditingFixture(){const f=layoutComponentGroupFixture(),source=f.custom.layout.components[0]!,first=saveLayoutTemplate([],'menu',source,'手札标题','copy'),second=saveLayoutTemplate(first.library,'menu',{...source,text:'夜色的来信',appearance:{normal:{fontSize:36,color:'#ffeedd'}}},'夜色标题','copy'),library=second.library,project=applyWebPlayerAppearance(f.project,{...f.appearance,skin:{...f.appearance.skin,componentTemplates:library}});return {...f,project,source,library,template:library[0]!};}
