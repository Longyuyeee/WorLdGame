import {useState} from 'react';
import {WEB_NATIVE_CONTENT_STATES,type WebNativeContentScope,WEB_NATIVE_PART_LABELS, type WebLayoutVisualState, type WebPlayerScreens} from '@world-studio/project-domain';
import {applyNativeObjectStyle, captureNativeObjectStyle, compatibleNativeStyle, nextNativeStyleId, removeNativeObjectStyle, saveNativeObjectStyle, type NativeStyleOptions, type NativeStyleTarget} from './native-object-styles';

export function NativeObjectStyleLibrary({expanded=false,screens, target, device, state, onChange, onPreview}: {
  expanded?:boolean|undefined;screens: WebPlayerScreens; target: NativeStyleTarget; device: 'desktop' | 'mobile'; state: WebLayoutVisualState; onChange: (screens: WebPlayerScreens) => void; onPreview?: ((screens: WebPlayerScreens | undefined, label: string) => void) | undefined;
}) {
  const [selectedId, setSelectedId] = useState(''), [name, setName] = useState(((target.object?.label ?? WEB_NATIVE_PART_LABELS[target.part]) + '样式').slice(0, 80)), [message, setMessage] = useState('');
  const [contentScope,setContentScope]=useState<'all'|WebNativeContentScope>('all');
  const [content, setContent] = useState<NativeStyleOptions['content']>('appearance'), [devices, setDevices] = useState<NativeStyleOptions['devices']>('current'), [onlyState, setOnlyState] = useState(false), [replace, setReplace] = useState(false);
  const all = screens.objectStyles ?? [], rows = all.filter(row => compatibleNativeStyle(row.part, target.part)), selected = rows.find(row => row.id === selectedId), options: NativeStyleOptions = {content,contentScope, devices, device, state: onlyState ? state : 'all', replace};
  let candidate: WebPlayerScreens | undefined, error = '';
  try {if (selected) candidate = applyNativeObjectStyle(screens, target, selected, options);} catch (cause) {error = (cause as Error).message;}
  const changed = !!candidate && JSON.stringify(candidate) !== JSON.stringify(screens);
  const save = (update: boolean) => {
    try {
      const id = update ? selected?.id : nextNativeStyleId(screens);
      if (!id) return;
      const style = captureNativeObjectStyle(screens, target, id, name), next = saveNativeObjectStyle(screens, style);
      onChange(next); setSelectedId(id); setMessage('样式已存入外观草稿，包含共用与手机的已设置外观、排版和内容；应用外观并保存工程后保留。');
    } catch (cause) {setMessage((cause as Error).message);}
  };
  return <details className='native-object-style-library' open={expanded||undefined}><summary>我的原生对象样式 · {all.length}/64</summary>
    <p>把调好的外观、排版与内容命名保存，再用于同类对象或部件组。保存作者已设置的有效字段；实际游戏数据、按钮动作与对象身份保持独立。</p>
    <label>样式名称<input aria-label='原生样式名称' maxLength={80} value={name} onChange={event => {setName(event.target.value); setMessage('');}}/></label>
    <button type='button' disabled={!name.trim() || all.length >= 64} onClick={() => save(false)}>保存当前对象为命名样式</button>
    <label>样式方案<select aria-label='原生命名样式' value={selected?.id ?? ''} onChange={event => {onPreview?.(undefined, ''); setSelectedId(event.target.value); const row = rows.find(row => row.id === event.target.value); if (row) setName(row.name); if(row?.recipe){setContent('all');setDevices('both');setOnlyState(false);setReplace(false);setContentScope('all');} setMessage('');}}><option value=''>选择工程中保存的同类样式</option>{rows.map(row => <option key={row.id} value={row.id}>{row.name} · {WEB_NATIVE_PART_LABELS[row.part]}</option>)}</select></label>
    {!rows.length && <small>还没有可用于此类对象的方案；先调整当前对象，再命名保存。</small>}
    {selected && <>
      <label>取用内容<select aria-label='原生样式取用内容' value={content} onChange={event => {onPreview?.(undefined, ''); setContent(event.target.value as NativeStyleOptions['content']);}}><option value='appearance'>只取用外观与状态</option><option value='layout'>只取用尺寸与间距</option><option value='content'>只取用文字与图标内容</option><option value='all'>外观、排版与内容</option></select></label>
      {['content','all'].includes(content)&&<label>内容取用范围<select aria-label='原生样式内容范围' value={contentScope} onChange={event=>{onPreview?.(undefined,'');setContentScope(event.target.value as typeof contentScope);}}><option value='all'>通用与全部语义状态</option><option value='base'>只取用通用内容</option>{Object.entries(WEB_NATIVE_CONTENT_STATES).map(([id,label])=><option value={id} key={id}>只取用{label}状态</option>)}</select></label>}
      <label>取用设备<select aria-label='原生样式取用设备' value={devices} onChange={event => {onPreview?.(undefined, ''); setDevices(event.target.value as NativeStyleOptions['devices']);}}><option value='current'>仅当前{device === 'mobile' ? '手机覆盖' : '共用外观'}</option><option value='both'>共用与手机一起取用</option></select></label>
      {['appearance','all'].includes(content) && target.part !== 'text' && <label><input type='checkbox' aria-label='原生样式仅取用当前状态' checked={onlyState} onChange={event => {onPreview?.(undefined, ''); setOnlyState(event.target.checked);}}/>只取用当前状态（{({normal:'普通',hover:'悬停',pressed:'按下',selected:'选中',disabled:'禁用'} as const)[state]}）</label>}
      {!selected.recipe&&<label><input type='checkbox' aria-label='原生样式未设置字段恢复继承' checked={replace} onChange={event => {onPreview?.(undefined, ''); setReplace(event.target.checked);}}/>所选范围中，方案未设置的字段恢复继承</label>}
      <small>{selected.recipe ? '只取用配方中选定的字段；可在取用原生预设时编辑配方或另存变体。' : replace ? '替换选定的内容、状态与设备范围；其余内容保留。' : '叠加方案里已设置的字段，当前对象的其他设置保留。'}取用后独立编辑，不会跟随方案改变。</small>
      {onPreview && <button type='button' disabled={!changed || !!error} onClick={() => {if (candidate) onPreview(candidate, selected.name);}}>在画面静音预览所选样式</button>}
      <button type='button' disabled={!changed || !!error} onClick={() => {if (candidate) {onChange(candidate); setMessage('已取用到外观草稿，可一次撤销；继续调参不会修改保存的样式。');}}}>取用样式到当前对象</button>
      <details><summary>管理所选样式</summary>{!selected.recipe&&<button type='button' disabled={!name.trim()} onClick={() => save(true)}>用当前对象更新所选样式</button>}<button type='button' disabled={!name.trim() || name.trim() === selected.name} onClick={() => {try {onChange(saveNativeObjectStyle(screens, {...selected, name:name.trim()})); setMessage('所选样式已重命名。');} catch (cause) {setMessage((cause as Error).message);}}}>重命名所选样式</button><button type='button' onClick={() => {onChange(removeNativeObjectStyle(screens, selected.id)); setSelectedId(''); setMessage('已移除样式方案，可撤销；已经取用到对象的设置保留。');}}>移除所选样式</button></details>
    </>}
    {(message || error) && <p role='status'>{error || message}</p>}
  </details>;
}
