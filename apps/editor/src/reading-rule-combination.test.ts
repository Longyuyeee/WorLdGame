import { expect, it } from 'vitest';
import { readWebPlayerAppearance, type WebReadingEvent } from '@world-studio/project-domain';
import { conditionalJointFixture } from './conditional-joint.fixture';
import {
  defaultReadingRuleSelection, makeReadingRuleCombination, prepareReadingRuleImport, readReadingRuleCombination,
  readingRuleScopeKey, selectReadingRuleCombination, suggestReadingRuleMapping,
} from './reading-rule-combination';

it('keeps only dependencies of the chosen parts and rejects an inconsistent manifest',()=>{
 const source=conditionalJointFixture();
 const rule:WebReadingEvent={...source.rule,source:{...source.rule.source,
   looks:{text:{normal:{font:'asset:lamp_font'}}}}};
 const file=makeReadingRuleCombination('月台巡查',[rule],source.project,source.skin);
 expect(file.assets.map(asset=>asset.key)).toEqual(['character:actor','font:lamp_font']);
 expect(readReadingRuleCombination(JSON.stringify(file))).toEqual(file);
 expect(()=>readReadingRuleCombination(JSON.stringify({...file,assets:file.assets.slice(1)}))).toThrow('素材清单');
 const selection={[rule.id]:{cues:['zoom'],reading:false}};
 const selected=selectReadingRuleCombination(file,selection);
 expect(selected.assets).toHaveLength(0);
 expect(selected.slots).toHaveLength(0);
 expect(selected.rules[0]!.stage).toMatchObject({takeReading:false,cues:[{id:'zoom',at:100}]});
 expect(()=>selectReadingRuleCombination(file,{[rule.id]:{cues:[],reading:false}})).toThrow('至少');
});

it('maps a differently named variable and a new scope, appends independently, and skips discarded actions',()=>{
 const source=conditionalJointFixture();
 const scope={kind:'line',...source.scope} as const;
 const rule:WebReadingEvent={...source.rule,scope};
 const file=makeReadingRuleCombination('月台巡查',[rule],source.project,source.skin);
 const target={...source.project,manifest:{...source.project.manifest,projectId:'rule_target',title:'不同的作品'},
   variables:{...source.project.variables,variables:source.project.variables.variables.map(variable=>
     variable.id===source.flag?{...variable,id:'target_switch',name:'目标开关'}:variable)}};
 const existing=[{...source.rule,id:'reading_event_import_1',when:null}];
 const skin={...source.skin,readingEvents:existing};
 const defaults=suggestReadingRuleMapping(file,target,skin,target.variables,scope);
 expect(defaults.variables[source.flag]).toBe('');
 const selection={...defaultReadingRuleSelection(file),[rule.id]:{cues:['zoom'],reading:true}};
 expect(()=>prepareReadingRuleImport(file,selection,defaults,target,skin,existing,target.variables)).toThrow('选择当前作品');
 const result=prepareReadingRuleImport(file,selection,{...defaults,variables:{[source.flag]:'target_switch'},
   rules:{[rule.id]:{scope:readingRuleScopeKey(scope),source:''}}},target,skin,existing,target.variables);
 expect(result.rules[0]).toBe(existing[0]);
 expect(result.details[0]!.rule).toMatchObject({id:'reading_event_import_2',scope,stage:{cues:[{id:'zoom',at:100}]},
   when:{rules:[{variableId:'target_switch',value:true}]}});
 expect(result.details[0]!.overlaps).toEqual([existing[0]!.name]);
 expect(readWebPlayerAppearance(result.plan.project)?.skin?.readingEvents).toEqual(result.rules);
 expect(result.plan.project.scripts).toEqual(target.scripts);
 expect(result.plan.variables).toEqual(target.variables);
});
