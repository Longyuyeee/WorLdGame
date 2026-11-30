import {NativeContent} from './NativeObjectStructure';
import {nativeObject} from './native-object';
import { useMemo, useRef, type ReactNode } from 'react';
import { resolveWebSaveButtonLook, webButtonLookPreviewId, webSaveButtonKind, type WebButtonLooks, type WebSaveButtonAction } from '@world-studio/project-domain';
import { useLayoutComponentMotion } from './use-layout-component-motion';
import type { LayoutStatePreview } from './layout-component-appearance';
import type { WorldPlayerSaveSummaryV3 } from './player-save-store';
import { playerSaveLabel } from './player-save-label';

function saveDetailsContent({ prefix, nativeLabel, slot, emptyText = '在这里保存当前故事进度', example=false }: { prefix?:string; nativeLabel?:string; slot: WorldPlayerSaveSummaryV3 | undefined; emptyText?: string; example?:boolean }) {
  return slot ? <><strong {...(prefix?nativeObject(prefix+'_scene','text',(nativeLabel?nativeLabel+' · ':'')+'槽位场景标题'):{})} className="player-save-card__scene">{slot.sceneTitle}</strong><span {...(prefix?nativeObject(prefix+'_chapter','text',(nativeLabel?nativeLabel+' · ':'')+'槽位章节'):{})}>{slot.chapterTitle ?? '未归属章节'}</span>{slot.readingExcerpt && <span {...(prefix?nativeObject(prefix+'_excerpt','text',(nativeLabel?nativeLabel+' · ':'')+'槽位正文摘要'):{})} className="player-save-card__excerpt">{slot.readingExcerpt}</span>}<time {...(prefix?nativeObject(prefix+'_time','text',(nativeLabel?nativeLabel+' · ':'')+'槽位保存时间'):{})}>{new Date(slot.savedAtEpochMilliseconds).toLocaleString('zh-CN', { hour12: false })} · 本地时间</time></> : <><strong {...(prefix?nativeObject(prefix+'_scene','text',(nativeLabel?nativeLabel+' · ':'')+'槽位场景标题'):{})} className="player-save-card__scene">{example?'存档样例':'空槽位'}</strong><span {...(prefix?nativeObject(prefix+'_summary','text',(nativeLabel?nativeLabel+' · ':'')+'空槽位说明'):{})}>{example?'用于预览按钮样式':emptyText}</span></>;
}

export function PlayerSaveDetails(props:Parameters<typeof saveDetailsContent>[0]){return <NativeContent surface='save'>{saveDetailsContent(props)}</NativeContent>;}

export function PlayerSaveCard({ slotId, slot, preview, intent, disabled, canSave, overwrite, onSave, onRead, verified = true, busy=false, buttonLooks, buttonPreview, reducedMotion, lookSample, ...structure }: {
  slotId: string; slot: WorldPlayerSaveSummaryV3 | undefined; preview: ReactNode; intent: 'save' | 'load'; disabled: boolean; canSave: boolean; overwrite: boolean;
  onSave: () => void; onRead: () => void;
  verified?: boolean;busy?:boolean;
  buttonLooks?:WebButtonLooks|undefined;buttonPreview?:LayoutStatePreview|undefined;reducedMotion?:boolean;lookSample?:WebSaveButtonAction|undefined;
  [key:`data-${string}`]:string|number|undefined;
}) {
  const sources={save:'保存',confirm:'确认覆盖',load:'读取',busy:'处理中…'};
  const kind=webSaveButtonKind(slotId);
  const action=lookSample??(intent==='load'?'load':overwrite?'confirm':'save');
  const state=busy?'busy':action;
  const look=useMemo(()=>resolveWebSaveButtonLook(buttonLooks,{kind,action}),[buttonLooks,kind,action]);
  const button=useRef<HTMLButtonElement>(null);
  const demo=buttonPreview?.componentId===webButtonLookPreviewId('saveAction')?buttonPreview:undefined;
  const blocked=lookSample?demo?.state==="disabled":busy||disabled||!verified||(intent==='save'?!canSave:slot===undefined);
  useLayoutComponentMotion(button,look.feedback,!reducedMotion && (!blocked||!!demo) && (!demo||!!lookSample||slotId==='manual-1'),demo?.state??'normal',false,false,demo?.motionPreview);
  return <NativeContent surface='save'><section {...structure} {...nativeObject('slot_'+slotId,'card',playerSaveLabel(slotId))} className="player-save__slot player-save-card" data-save-slot={slotId} aria-label={playerSaveLabel(slotId)}>
    {slot?.preview.status === 'available' && <div className="player-save-card__preview">{preview}</div>}<div className="player-save-card__details"><small {...nativeObject('slot_'+slotId+'_label','text',playerSaveLabel(slotId)+' · 编号')}>{playerSaveLabel(slotId)}</small>{!verified && <small>尚未核对最新列表</small>}{!verified && !slot ? <strong {...nativeObject('slot_'+slotId+'_scene','text',playerSaveLabel(slotId)+' · 场景标题')} className="player-save-card__scene">尚未核对</strong> : saveDetailsContent({prefix:'slot_'+slotId,nativeLabel:playerSaveLabel(slotId),slot,example:!!lookSample&&lookSample!=="save",emptyText:intent === 'load' ? '这里还没有保存过进度' : '在这里保存当前故事进度'})}</div>
    <button {...nativeObject('slot_'+slotId+'_action','button',playerSaveLabel(slotId)+' · 保存或读取',{state,sources})} ref={button} data-button-look="saveAction"
      data-save-look-kind={kind} data-save-look-action={action} data-save-look-sample={lookSample?true:undefined}
      type="button" disabled={blocked} onClick={lookSample?undefined:intent==='save'?onSave:onRead}>{sources[state]}</button>
  </section></NativeContent>;
}
