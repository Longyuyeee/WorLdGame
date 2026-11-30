import {act,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,readWebPlayerAppearance,defaultWebPlayerSkin,isWebReadingToolbar,loadProject,remapWebPlayerSkinReferences,saveProject,webPlayerSkinImageReferences,type WebReadingToolbar} from '@world-studio/project-domain';
import {PlayerShell} from '../../player-shell/src/PlayerShell';
import {readingLineFixture} from './reading-line-fixture';
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();localStorage.clear();});
it("persists a standalone toolbar and moves its box without enabling the reading skin or dialogue layout", () => {
 const project=readingLineFixture(), appearance=readWebPlayerAppearance(project)!;
 vi.stubGlobal("innerWidth",390);
 vi.stubGlobal("innerHeight",740);
 vi.spyOn(HTMLElement.prototype,"clientWidth","get").mockReturnValue(366);
 vi.spyOn(HTMLElement.prototype,"clientHeight","get").mockReturnValue(716);
 const buttons={shared:{appearance:{normal:{background:"#223b51"}}},menu:{appearance:{hover:{background:"#844e9c"}}}};
 const readingToolbar:WebReadingToolbar={
  buttons,
  rules:[{id:"viewport_toolbar",name:"窄屏快捷栏",range:{minWidth:null,maxWidth:800,minHeight:null,maxHeight:null},
   patch:{"toolbar.gap":15,"layout.secondary.anchor":"top-left","toolbar.flow":"column"}}],
  presets:[{id:"toolbar_original",name:"快捷栏样式",buttons}],
 };
 const next=loadProject(saveProject(applyWebPlayerAppearance(project,{...appearance,skin:{
  ...defaultWebPlayerSkin(),libraryOnly:"native",readingToolbar,
 }})));
 expect(readWebPlayerAppearance(next)?.skin?.readingToolbar).toEqual(readingToolbar);
 const view=render(<PlayerShell project={next} editorPreview={{autoStart:true}}/>);
 const toolbar=view.container.querySelector<HTMLElement>(".player-compact-toolbar")!;
 const menu=screen.getByRole("button",{name:"打开阅读菜单"});
 expect(view.container.querySelector("main")).not.toHaveAttribute("data-player-skin");
 expect(view.container.querySelector("main")).toHaveAttribute("data-layout-reading","false");
 expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted","true");
 expect(toolbar).toHaveAttribute("data-toolbar-geometry","true");
 expect(toolbar).toHaveAttribute("data-toolbar-flow","column");
 expect(toolbar.style.gap).toBe("15px");
 expect(menu.style.getPropertyValue("--layout-background")).toBe("#223b51");
 expect(menu.style.getPropertyValue("--layout-hover-background")).toBe("#844e9c");
 act(()=>{vi.stubGlobal("innerWidth",960);window.dispatchEvent(new Event("resize"));});
 expect(toolbar).not.toHaveAttribute("data-toolbar-geometry");
 expect(toolbar).not.toHaveAttribute("data-toolbar-flow");
 expect(toolbar.style.gap).toBe("");
 expect(screen.getByRole("button",{name:"打开阅读菜单"})).toBe(menu);
});
it("tracks and remaps toolbar icon and state images in live settings and reusable presets", () => {
 const buttons={menu:{content:{label:"星夜手札",iconAssetId:"toolbar_icon",display:"icon" as const},
  appearance:{hover:{imageAssetId:"toolbar_hover"}}}};
 const rules=[{id:"viewport_column",name:"紧凑",range:{minWidth:null,maxWidth:480,minHeight:null,maxHeight:null},patch:{"toolbar.flow":"column"}}];
 const skin={...defaultWebPlayerSkin(),readingToolbar:{buttons,rules,presets:[{id:"toolbar_one",name:"快捷栏",buttons}]}};
 expect(isWebReadingToolbar(skin.readingToolbar)).toBe(true);
 expect(isWebReadingToolbar({...skin.readingToolbar,rules:[{...rules[0],patch:{"toolbar.flow":"grid"}}]})).toBe(false);
 expect(webPlayerSkinImageReferences(skin)).toEqual(expect.arrayContaining(["toolbar_icon","toolbar_hover"]));
 const mapped=remapWebPlayerSkinReferences(skin,id=>id==="toolbar_icon"?"replaced_icon":"");
 expect(mapped.readingToolbar?.buttons?.menu?.content?.iconAssetId).toBe("replaced_icon");
 expect(mapped.readingToolbar?.presets?.[0]?.buttons?.menu?.appearance?.hover?.imageAssetId).toBe("");
 expect(webPlayerSkinImageReferences(mapped)).toEqual(["replaced_icon"]);
 const fallback=remapWebPlayerSkinReferences(skin,()=>"");
 expect(fallback.readingToolbar?.presets?.[0]?.buttons?.menu?.content).toEqual({label:"星夜手札",display:"icon",icon:"default"});
 expect(isWebReadingToolbar(fallback.readingToolbar)).toBe(true);
});
it("positions the two reading regions only while the viewport rule matches", () => {
 const project=readingLineFixture(), appearance=readWebPlayerAppearance(project)!;
 vi.stubGlobal("innerWidth",844);
 vi.stubGlobal("innerHeight",390);
 vi.spyOn(HTMLElement.prototype,"clientWidth","get").mockReturnValue(760);
 vi.spyOn(HTMLElement.prototype,"clientHeight","get").mockReturnValue(350);
 const {layout:_layout,...skin}=appearance.skin!;
 const next=applyWebPlayerAppearance(project,{...appearance,skin:{
   ...skin,
   readingViewportRules:[{
     id:"viewport_low",name:"横屏",range:{minWidth:null,maxWidth:null,minHeight:null,maxHeight:440},
     patch:{"layout.primary.height":48,"layout.secondary.anchor":"top-left","layout.inset":12},
   }],
 }});
 const view=render(<PlayerShell project={next} editorPreview={{autoStart:true}}/>);
 const dialogue=screen.getByRole("button",{name:"继续下一句"}), line=dialogue.textContent;
 const toolbar=view.container.querySelector<HTMLElement>(".player-compact-toolbar")!;
 expect(dialogue.style.height).toBe("168px");
 expect(toolbar.style.left).toBe("0px");
 expect(view.container.querySelector("main")).toHaveAttribute("data-reading-viewport-layout","active");
 expect(screen.getByRole("button",{name:"打开阅读菜单"})).toBeEnabled();
 act(()=>{vi.stubGlobal("innerHeight",700);window.dispatchEvent(new Event("resize"));});
 expect(view.container.querySelector("main")).not.toHaveAttribute("data-reading-viewport-layout");
 expect(dialogue.style.height).toBe("");
 expect(screen.getByRole("button",{name:"继续下一句"})).toBe(dialogue);
 expect(dialogue.textContent).toBe(line);
});
it("updates the effective width rule during reading without replacing the live dialogue button", () => {
 const project=readingLineFixture(), appearance=readWebPlayerAppearance(project)!;
 vi.stubGlobal("innerWidth",620);
 vi.stubGlobal("innerHeight",720);
 const next=applyWebPlayerAppearance(project,{...appearance,skin:{
   ...appearance.skin!,
   readingViewportRules:[{
     id:"viewport_narrow",name:"窄屏",range:{minWidth:null,maxWidth:620,minHeight:null,maxHeight:null},
     patch:{"text.fontSize":26,"dialogue.padding":9,"toolbar.gap":0},
   }],
 }});
 const view=render(<PlayerShell project={next} editorPreview={{autoStart:true}}/>);
 const dialogue=screen.getByRole("button",{name:"继续下一句"}), line=dialogue.textContent;
 const text=()=>view.container.querySelector<HTMLElement>('[data-reading-object="text"]')!;
 expect(text().style.getPropertyValue("--reading-font-size")).toBe("26px");
 expect(dialogue.style.getPropertyValue("--reading-padding")).toBe("9px");
 expect(Number.parseFloat(view.container.querySelector<HTMLElement>(".player-compact-toolbar")!.style.gap)).toBe(0);
 act(()=>{vi.stubGlobal("innerWidth",621);window.dispatchEvent(new Event("resize"));});
 expect(view.container.querySelector("main")).not.toHaveAttribute("data-reading-viewport-rule");
 expect(screen.getByRole("button",{name:"继续下一句"})).toBe(dialogue);
 expect(dialogue.textContent).toBe(line);
 expect(text().style.getPropertyValue("--reading-font-size")).not.toBe("26px");
});
it('uses global device overrides on a native reading appearance without activating full skin styling',()=>{
 vi.stubGlobal('matchMedia',vi.fn((query:string)=>({matches:query==='(max-width: 800px), (max-height: 480px)',media:query,addEventListener:vi.fn(),removeEventListener:vi.fn()})));const project=readingLineFixture(),appearance=readWebPlayerAppearance(project)!,skin={...defaultWebPlayerSkin(),libraryOnly:'native' as const,readingDevices:{mobile:{'text:appearance':{fontSize:24}}}},view=render(<PlayerShell project={applyWebPlayerAppearance(project,{...appearance,skin})} editorPreview={{autoStart:true,readingObject:{target:'text',state:'normal'}}}/>);expect(view.container.querySelector<HTMLElement>('[data-reading-object="text"]')!.style.getPropertyValue('--reading-font-size')).toBe('24px');expect(view.container.querySelector('main')).not.toHaveAttribute('data-player-skin');expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
});
it('resolves the real viewport at runtime and switches phone/desktop appearance while keeping the current line and mute preference',()=>{
 let mobile=true;const listeners=new Set<()=>void>();vi.stubGlobal('matchMedia',vi.fn((query:string)=>({get matches(){return query==='(max-width: 800px), (max-height: 480px)'&&mobile;},media:query,addEventListener:(_event:string,fn:()=>void)=>{if(query==='(max-width: 800px), (max-height: 480px)')listeners.add(fn);},removeEventListener:(_event:string,fn:()=>void)=>listeners.delete(fn)})));vi.useFakeTimers();const project=readingLineFixture(),appearance=readWebPlayerAppearance(project)!,skin={...appearance.skin!,readingDevices:{mobile:{'text:appearance':{fontSize:22,color:'#225544'}},desktop:{'text:appearance':{fontSize:34}}}},view=render(<PlayerShell project={applyWebPlayerAppearance(project,{...appearance,skin})} editorPreview={{autoStart:true,readingObject:{target:'text',state:'normal'}}}/>),text=()=>view.container.querySelector<HTMLElement>('[data-reading-object="text"]')!;expect(text().style.getPropertyValue('--reading-font-size')).toBe('22px');expect(text().style.getPropertyValue('--reading-color')).toBe('#225544');const line=screen.getByRole('button',{name:'继续下一句'}).textContent;act(()=>{mobile=false;for(const fn of listeners)fn();});expect(text().style.getPropertyValue('--reading-font-size')).toBe('34px');expect(screen.getByRole('button',{name:'继续下一句'})).toHaveTextContent(line!);expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
});
it('applies device-only line overrides on a native reading surface and restores the following line without activating global skin styling',()=>{
 vi.stubGlobal('matchMedia',vi.fn((query:string)=>({matches:query==='(max-width: 800px), (max-height: 480px)',media:query,addEventListener:vi.fn(),removeEventListener:vi.fn()})));vi.useFakeTimers();const project=readingLineFixture(),appearance=readWebPlayerAppearance(project)!,skin={...defaultWebPlayerSkin(),libraryOnly:'native' as const,readingLinePerformances:[{sceneId:project.manifest.entrySceneId,textId:'letter_1',value:{devices:{mobile:{'text:appearance':{fontSize:23},layout:{enabled:true,inset:16,primary:{anchor:'bottom-center' as const,x:0,y:0,width:96,height:55},secondary:{anchor:'top-right' as const,x:0,y:0,width:68,height:18}}}}}}]},view=render(<PlayerShell project={applyWebPlayerAppearance(project,{...appearance,skin})} editorPreview={{autoStart:true,readingObject:{target:'text',state:'normal'}}}/>),text=()=>view.container.querySelector<HTMLElement>('[data-reading-object="text"]')!;expect(text().style.getPropertyValue('--reading-font-size')).toBe('23px');expect(view.container.querySelector('main')).not.toHaveAttribute('data-player-skin');expect(view.container.querySelector('main')).toHaveAttribute('data-reading-device-layout','true');act(()=>vi.advanceTimersByTime(6000));fireEvent.click(screen.getByRole('button',{name:'继续下一句'}));expect(text().style.getPropertyValue('--reading-font-size')).not.toBe('23px');expect(view.container.querySelector('main')).toHaveAttribute('data-player-muted','true');
});
