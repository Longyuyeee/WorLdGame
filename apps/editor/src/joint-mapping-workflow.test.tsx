import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {JointPerformanceTransferDialog} from './JointPerformanceTransferDialog';
import {jointPageTransferFixture} from './joint-page-transfer.fixture';
import {copyJointPageGraph} from './joint-performance-placement';
import {makeJointMappingRecipe} from './joint-mapping-recipe';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({storyPreview}:any)=><output data-testid='recipe-preview'>{JSON.stringify(storyPreview.ui.preservedFields.webPlayerAppearance.skin.layout.pages)}</output>}));
it('loads a saved mapping through the actual file field, previews the restored graph, then adopts once',async()=>{
 const f=jointPageTransferFixture(),copy=copyJointPageGraph(f.file,f.targetSkin,f.mapping,{}),recipe=makeJointMappingRecipe(f.file,f.target,copy.mapping,f.variables,copy.drafts,[f.rule.id]),apply=vi.fn();render(<JointPerformanceTransferDialog project={f.target} skin={f.targetSkin} stage={f.preset.stage} scope={f.scope} statements={f.target.scripts[f.scope.sceneId]!.statements as any} lineId='line' reader={null} onApply={apply} onClose={vi.fn()}/>);
 const upload=(label:string,text:string)=>{const file=new File([text],'sample.json');Object.defineProperty(file,'text',{value:async()=>text});fireEvent.change(screen.getByLabelText(label),{target:{files:[file]}});};upload('导入完整组合文件',JSON.stringify(f.file));await screen.findByText('保存与重用这部作品的对应方案');fireEvent.click(screen.getByText('保存与重用这部作品的对应方案'));upload('读入完整组合对应方案',JSON.stringify(recipe));await waitFor(()=>expect(screen.getByRole('button',{name:'静音试看完整组合'})).toBeEnabled());expect(apply).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'静音试看完整组合'}));expect(screen.getByTestId('recipe-preview')).toHaveTextContent('背面写着：在终点站见。');fireEvent.click(screen.getByRole('button',{name:'采用完整组合到共同草稿'}));expect(apply).toHaveBeenCalledOnce();expect(apply.mock.calls[0]![2].variables.at(-1)).toMatchObject({defaultValue:'留给下一站的你'});
},20000);
