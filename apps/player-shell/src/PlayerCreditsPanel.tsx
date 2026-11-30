import {NativeContent} from './NativeObjectStructure';
import {nativeObject} from './native-object';
import type { RefObject } from 'react';
import type { WebCredits, WebPlayerScreens, WebPlayerSkin } from '@world-studio/project-domain';
import { playerScreenProps } from './player-screen-skin';
import { PlayerPanelRegion, type PlayerPanelContent } from './PlayerPanelLayout';
import './player-credits.css';

export function PlayerCreditsPanel({ credits, title, panel, close, skin, layout, nativeScreens }: { credits: WebCredits; title: string; panel: RefObject<HTMLDivElement | null>; close: () => void; skin?: WebPlayerSkin | undefined; layout?: PlayerPanelContent; nativeScreens?: WebPlayerScreens | undefined }) {
  return <NativeContent surface='credits'><div {...playerScreenProps(skin, 'credits', 'credits', nativeScreens)} data-layout-panel-surface={layout?.enabled ? 'credits' : undefined} data-panel-layout={layout?.layout ? 'credits' : undefined} ref={panel} className="player-preferences player-credits" role="dialog" aria-modal="true" aria-labelledby="player-credits-heading">
    <PlayerPanelRegion enabled={!!layout?.enabled} rect={layout?.layout?.secondary} kind="secondary">
    <header><div><span className="player-credits__eyebrow">{title}</span><h2 {...nativeObject('heading','text','制作名单标题')} id="player-credits-heading">制作名单与致谢</h2></div><button {...nativeObject('return','return','返回游戏按钮')} type="button" onClick={close}>返回游戏</button></header>
    </PlayerPanelRegion>
    <PlayerPanelRegion enabled={!!layout?.enabled} rect={layout?.layout?.primary} kind="primary">
    {credits.studio && <h3 {...nativeObject('studio','text','制作组名称')} className="player-credits__studio">{credits.studio}</h3>}
    {credits.website && <a {...nativeObject('website','button','作品网站链接')} className="player-credits__website" href={credits.website} target="_blank" rel="noopener noreferrer">访问作品网站 ↗</a>}
    {credits.entries.length > 0 && <section aria-label="制作人员"><h3 {...nativeObject('people_heading','text','制作人员标题')}>制作人员</h3><dl>{credits.entries.map((entry, i) => <div {...nativeObject('person_'+i,'card',`制作人员 · ${entry.role} · ${entry.name}`)} key={i}><dt {...nativeObject('role_'+i,'text',`职位 · ${entry.role}`)}>{entry.role}</dt><dd>{entry.url ? <a {...nativeObject('name_'+i,'text',`署名 · ${entry.name}`)} href={entry.url} target="_blank" rel="noopener noreferrer">{entry.name}<span aria-hidden="true"> ↗</span></a> : <span {...nativeObject('name_'+i,'text',`署名 · ${entry.name}`)}>{entry.name}</span>}</dd></div>)}</dl></section>}
    {credits.acknowledgements && <section><h3 {...nativeObject('thanks_heading','text','致谢标题')}>素材与特别鸣谢</h3><p {...nativeObject('thanks','text','致谢正文')} className="player-credits__text">{credits.acknowledgements}</p></section>}
    {credits.copyright && <footer><p {...nativeObject('copyright','text','版权说明')} className="player-credits__text">{credits.copyright}</p></footer>}
    {layout?.inline}</PlayerPanelRegion>{layout?.floating}{layout?.audit}
  </div></NativeContent>;
}
