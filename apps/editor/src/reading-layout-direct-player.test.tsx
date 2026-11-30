import {act,render} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {PlayerShell} from '../../player-shell/src/PlayerShell';
import {readingLineFixture} from './reading-line-fixture';
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();localStorage.clear();});
it('retains exactly one live reading window through compact preview signal updates and restarts while keeping it muted',()=>{
 vi.stubGlobal('matchMedia',vi.fn((q:string)=>({matches:q.includes('max-width: 640px')||q.includes('max-width: 800px'),media:q,addEventListener:vi.fn(),removeEventListener:vi.fn()})));vi.useFakeTimers();const project=readingLineFixture(),renderPlayer=(serial:number,ready:boolean)=><PlayerShell project={project} editorPreview={{autoStart:true,readingObject:{target:'dialogue',state:'normal',readingEnsemblePhase:'emphasis',motionTest:{serial,line:1,ready,unread:false,auto:false}}}}/>,view=render(renderPlayer(1,false));
 for(let i=0;i<6;i++){view.rerender(renderPlayer(1,i%2===0));act(()=>vi.advanceTimersByTime(1200));expect(view.container.querySelectorAll('.player-stage > [data-reading-object="dialogue"]')).toHaveLength(1);}
 for(let serial=2;serial<=4;serial++){view.rerender(renderPlayer(serial,false));act(()=>vi.advanceTimersByTime(1200));expect(view.container.querySelectorAll('.player-stage > [data-reading-object="dialogue"]')).toHaveLength(1);}expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');expect(view.container.querySelector('main')).toHaveAttribute('data-compact-reading','true');
});
