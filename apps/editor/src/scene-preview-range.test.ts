import { expect, it } from 'vitest';
import { buildSceneRangePreview } from './scene-preview-range';
import { performanceFixture } from './performance-arrangement.fixture';

it('uses the original scene prefix to estimate the camera and cross-line recording at a later entry',()=>{
  const base=performanceFixture(),sceneId=base.manifest.entrySceneId;
  const project={...base,scripts:{...base.scripts,[sceneId]:{...base.scripts[sceneId]!,statements:[
    {id:'camera_fixed',kind:'direction',command:'camera',summary:'action=move zoom=1.4 sceneAt=1450ms'},
    {id:'voice',kind:'direction',command:'audio',summary:'action=play bus=voice asset=take voiceFrom=first voiceThrough=second'},
    {id:'first',kind:'narration',textId:'first_words',text:'一句。'},
    {id:'camera_relative',kind:'direction',command:'camera',summary:'action=move zoom=1.1'},
    {id:'gap',kind:'wait',duration:'500ms'},
    {id:'second',kind:'narration',textId:'second_words',text:'两句。'},
    {id:'branch',kind:'jump',targetLabel:'other'},
    {id:'third',kind:'narration',textId:'third_words',text:'三句。'},
  ]}}};
  expect(buildSceneRangePreview(project,sceneId,'second','second')).toEqual({sceneId,startTextId:'second_words',endTextId:'second_words',
    position:{sceneId,camera:{elapsed:1700,recentCueId:'camera_fixed',active:true},voice:{assetId:'take',elapsed:1700,ended:false}}});
  expect(()=>buildSceneRangePreview(project,sceneId,'second','third')).toThrow('包含分支或跳转');
});
