import {isWebNativeObjectStyle,pruneWebNativePresetPins,mergeWebNativeContent,nativeContentBase,replaceWebNativeContentScope,type WebNativeContentScope,webNativePartContent,webNativeObjectAppearance,webNativeStyleFieldValues, webNativePartLayout, type WebLayoutComponentAppearance, type WebLayoutComponentStyle, type WebLayoutVisualState, type WebNativeObjectDescriptor, type WebNativeObjectGroupMember, type WebNativeObjectStyle, type WebNativePart, type WebNativePartAppearance, type WebNativePartLayout, type WebNativeRegionSurface, type WebPlayerScreens} from '@world-studio/project-domain';

export interface NativeStyleTarget {surface: WebNativeRegionSurface; part: WebNativePart; object?: WebNativeObjectDescriptor | undefined;}
export interface NativeStyleOptions {
  protect?:boolean;content: 'all' | 'appearance' | 'layout' | 'content';
  contentScope?:'all'|WebNativeContentScope; contentScopes?:readonly WebNativeContentScope[]|undefined;
  devices: 'current' | 'both'; device: 'desktop' | 'mobile';
  state: WebLayoutVisualState | 'all'; appearanceStates?:readonly WebLayoutVisualState[]|undefined;
  replace: boolean;
}
const visualStates = ['normal','hover','selected','pressed','disabled'] as const;
const cleanAppearance = (appearance: WebLayoutComponentAppearance): WebLayoutComponentAppearance => Object.fromEntries(Object.entries(appearance).filter(([, style]) => style && Object.keys(style).length));
export const compatibleNativeStyle = (source: WebNativePart, target: WebNativePart) => source === target || ['button', 'return'].includes(source) && ['button', 'return'].includes(target);

export function sparseNativeStyle(values: Readonly<Record<string, unknown>>): WebNativePartAppearance {
  const entries = Object.entries(values).filter(([, value]) => value !== undefined);
  const fields = (prefix: string) => Object.fromEntries(entries.flatMap(([key,value]) => key.startsWith(`${prefix}.`) ? [[key.slice(prefix.length+1), value]] : []));
  const nonEmpty = (row: object) => Object.keys(row).length > 0;
  const row: Record<string, unknown> = {};
  for (const area of ['common','mobile'] as const) {
    const states = Object.fromEntries(visualStates.map(state => [state,fields(`${area}.${state}`)] as const).filter(([,value]) => nonEmpty(value)));
    if (nonEmpty(states)) row[area] = states;
  }
  for (const area of ['layout','mobileLayout'] as const) {
    const layout = fields(area);
    if (nonEmpty(layout)) row[area] = layout;
  }
  for (const area of ['content','mobileContent'] as const) {
    const base = fields(`${area}.base`), states = Object.fromEntries(['save','confirm','load','busy'].map(state => [state,fields(`${area}.${state}`)] as const).filter(([,value]) => nonEmpty(value)));
    if (nonEmpty(base) || nonEmpty(states)) row[area] = { ...base, ...(nonEmpty(states)?{states}:{}) };
  }
  return row as WebNativePartAppearance;
}

export function nextNativeStyleId(screens: WebPlayerScreens): string {
  let index = 1;
  while (screens.objectStyles?.some(row => row.id === `native_style_${index}`)) index++;
  return `native_style_${index}`;
}

export function captureNativeStyleRecipe(part: WebNativePart, id: string, name: string, values: Readonly<Record<string, unknown>>): WebNativeObjectStyle {
  const style = { ...sparseNativeStyle(values), id, name: name.trim(), part, recipe: { fields: Object.keys(values) } };
  if (!isWebNativeObjectStyle(style)) throw Error('配方名称、字段或取值无效，请至少选择一个有效字段。');
  return style;
}

export function nativeGroupMemberStyle(member:WebNativeObjectGroupMember,excluded:readonly string[]=[]){
 const {key,parentKey:_parent,role:_role,label,recipe,...fields}=member;
 if(!recipe)return {...fields,id:key,name:label};
 const selected=recipe.fields.filter(field=>!excluded.includes(field));
 if(!selected.length)return undefined;
 const values=webNativeStyleFieldValues(fields);
 return captureNativeStyleRecipe(member.part,key,label,Object.fromEntries(selected.map(field=>[field,recipe.inherit?.includes(field)?undefined:values[field]])));
}

export function nativeStyleRangeIncludesField(options: NativeStyleOptions, key: string): boolean {
  const [area, scope] = key.split('.');
  const mobile = area === 'mobile' || area === 'mobileLayout' || area === 'mobileContent';
  if (options.devices !== 'both' && mobile !== (options.device === 'mobile')) return false;
  const category = area === 'common' || area === 'mobile' ? 'appearance' : area === 'layout' || area === 'mobileLayout' ? 'layout' : 'content';
  if (options.content !== 'all' && options.content !== category) return false;
  if (category === 'appearance') {
    return options.appearanceStates ? options.appearanceStates.includes(scope as WebLayoutVisualState) : options.state === 'all' || options.state === scope;
  }
  if (category === 'content') {
    if (options.contentScopes) return options.contentScopes.includes(scope as WebNativeContentScope);
    return !options.contentScope || options.contentScope === 'all' || options.contentScope === scope;
  }
  return true;
}

function applyRecipeFields(original: WebNativePartAppearance | undefined, source: WebNativeObjectStyle, target: NativeStyleTarget, options: NativeStyleOptions, excludedFields: readonly string[]): WebNativePartAppearance {
  const from = webNativeStyleFieldValues(source), current = { ...webNativeStyleFieldValues(original) };
  for (const key of source.recipe!.fields) {
    if (excludedFields.includes(key) || !nativeStyleRangeIncludesField(options,key)) continue;
    const [area, scope] = key.split('.');
    if ((area === 'content' || area === 'mobileContent') && scope !== 'base'
      && target.object && !Object.hasOwn(target.object.contentSources ?? {}, scope!)) continue;
    if (!options.protect || current[key] === undefined) current[key] = from[key];
  }
  return sparseNativeStyle(current);
}

/** A preset contains authored effective fields, never runtime data, native actions or source identities. */
export function captureNativeObjectStyle(screens: WebPlayerScreens, target: NativeStyleTarget, id: string, name: string): WebNativeObjectStyle {
  const object = target.object ?? {id: 'native_style_capture', part: target.part, label: '部件组'};
  const base = {...screens, objects: {...screens.objects, [target.surface]: {...screens.objects?.[target.surface], [object.id]: {...(target.object ? screens.objects?.[target.surface]?.[object.id] : {}), part: object.part, label: object.label}}}};
  const common = cleanAppearance(webNativeObjectAppearance(base, target.surface, object.id)), mobile = cleanAppearance(webNativeObjectAppearance(base, target.surface, object.id, true));
  const layout = webNativePartLayout(screens, target.surface, target.part, target.object?.id), mobileLayout = webNativePartLayout(screens, target.surface, target.part, target.object?.id, true);
  const content=webNativePartContent(screens,target.surface,target.part,target.object?.id),mobileContent=webNativePartContent(screens,target.surface,target.part,target.object?.id,true);
  if (![common, mobile, layout, mobileLayout,content,mobileContent].some(row => Object.keys(row).length)) throw new Error('请先调整至少一项外观、排版或内容，再保存样式。');
  return structuredClone({id, name: name.trim(), part: target.part, ...(Object.keys(common).length ? {common} : {}), ...(Object.keys(mobile).length ? {mobile} : {}), ...(Object.keys(layout).length ? {layout} : {}), ...(Object.keys(mobileLayout).length ? {mobileLayout} : {}),...(Object.keys(content).length?{content}:{}),...(Object.keys(mobileContent).length?{mobileContent}:{})});
}

export function saveNativeObjectStyle(screens: WebPlayerScreens, style: WebNativeObjectStyle): WebPlayerScreens {
  if (!style.name.trim() || style.name.length > 80) throw new Error('样式名称需要1—80个字符。');
  if (!isWebNativeObjectStyle(style)) throw new Error('样式字段或参数无效。');
  const rows = screens.objectStyles ?? [], existing = rows.some(row => row.id === style.id);
  if (rows.some(row => row.id !== style.id && row.name === style.name.trim())) throw new Error('已有同名样式，请换个名称，或更新所选样式。');
  if (!existing && rows.length >= 64) throw new Error('本工程已保存64个原生样式，请更新已有样式或移除不再需要的方案。');
  return {...screens, objectStyles: existing ? rows.map(row => row.id === style.id ? structuredClone(style) : row) : [...rows, structuredClone(style)]};
}

export function removeNativeObjectStyle(screens: WebPlayerScreens, id: string): WebPlayerScreens {
  const {objectStyles, ...rest} = screens, rows = objectStyles?.filter(row => row.id !== id) ?? [];
  return pruneWebNativePresetPins(rows.length ? {...rest, objectStyles: rows} : rest);
}

function applyAppearance(current: WebLayoutComponentAppearance | undefined, source: WebLayoutComponentAppearance | undefined, states: readonly WebLayoutVisualState[] | 'all', replace: boolean): WebLayoutComponentAppearance | undefined {
  if (states !== 'all') {
    const row = {...current};
    for (const state of states) {
      const style: WebLayoutComponentStyle = {...source?.normal, ...source?.[state]};
      const next = replace ? style : {...row[state], ...style};
      if (Object.keys(next).length) row[state] = next; else delete row[state];
    }
    return Object.keys(row).length ? row : undefined;
  }
  if (replace) return source && Object.keys(source).length ? structuredClone(source) : undefined;
  return cleanAppearance(Object.fromEntries([...new Set([...Object.keys(current ?? {}), ...Object.keys(source ?? {})])].map(key => {const state = key as WebLayoutVisualState; return [state, {...current?.[state], ...source?.[state]}];})));
}

export function applyNativeObjectStyle(screens: WebPlayerScreens, target: NativeStyleTarget, source: WebNativeObjectStyle, options: NativeStyleOptions, excludedFields: readonly string[] = []): WebPlayerScreens {
  if (!compatibleNativeStyle(source.part, target.part)) throw new Error('请选择同类对象的样式；功能按钮与返回按钮可以互相取用。');
  const original = target.object ? screens.objects?.[target.surface]?.[target.object.id] : screens.parts?.[target.surface]?.[target.part];
  const row = {...(source.recipe ? applyRecipeFields(original,source,target,options,excludedFields) : structuredClone(original ?? {}))};
  const devices = options.devices === 'both' ? ['common', 'mobile'] as const : [options.device === 'mobile' ? 'mobile' : 'common'] as const;
  const states = target.part === 'text' ? ['normal'] as const : options.appearanceStates ?? (options.state === 'all' ? 'all' : [options.state]);
  const scope = options.contentScope ?? 'all';
  const scopes = options.contentScopes ?? (scope === 'all' ? 'all' : [scope]);
  for (const device of source.recipe ? [] : devices) {
    if (options.content === 'appearance'||options.content === 'all') {
      const sourceAppearance = device === 'mobile' ? cleanAppearance(Object.fromEntries(visualStates.map(state=>[state,{...source.common?.normal,...source.mobile?.normal,...(state==='normal'?{}:{...source.common?.[state],...source.mobile?.[state]})}]))) : source.common;
      let appearance = applyAppearance(row[device], sourceAppearance, states, options.replace);
      const priorAppearance = original?.[device];
      if (options.protect && priorAppearance) {
        const protectedAppearance:Partial<Record<WebLayoutVisualState,WebLayoutComponentStyle>>={...appearance};
        for (const state of states === 'all' ? visualStates : states) {
          if (priorAppearance[state]) protectedAppearance[state]={...protectedAppearance[state],...priorAppearance[state]};
        }
        appearance=protectedAppearance;
      }
      if (appearance && Object.keys(appearance).length) row[device] = appearance; else delete row[device];
    }
    if (options.content === 'layout'||options.content === 'all') {
      const key = device === 'mobile' ? 'mobileLayout' : 'layout', sourceLayout = device === 'mobile' ? {...source.layout, ...source.mobileLayout} : source.layout, layout: WebNativePartLayout = options.replace ? {...sourceLayout} : {...row[key], ...sourceLayout};
      if(options.protect)Object.assign(layout,original?.[key]);
      if (Object.keys(layout).length) row[key] = layout; else delete row[key];
    }
    if(options.content==='content'||options.content==='all'){
      const key=device==='mobile'?'mobileContent':'content',sourceContent=device==='mobile'?mergeWebNativeContent(source.content,source.mobileContent):source.content;
      let content=row[key];
      if (scopes === 'all') content=options.replace?sourceContent:mergeWebNativeContent(content,sourceContent);
      else for (const selectedScope of scopes) {
        const picked=selectedScope==='base'?nativeContentBase(sourceContent):sourceContent?.states?.[selectedScope];
        const current=selectedScope==='base'?nativeContentBase(content):content?.states?.[selectedScope];
        content=replaceWebNativeContentScope(content,selectedScope,options.replace?{...picked}:{...current,...picked});
      }
      if(options.protect)content=mergeWebNativeContent(content,original?.[key]);
      if(content&&Object.keys(content).length)row[key]=content;else delete row[key];
    }
  }
  if (target.object) {
    const objects = {...screens.objects}, page = {...objects[target.surface]};
    if (Object.keys(row).some(key => !['part', 'label'].includes(key))) page[target.object.id] = {...row, part: target.part, label: target.object.label}; else delete page[target.object.id];
    if (Object.keys(page).length) objects[target.surface] = page; else delete objects[target.surface];
    const {objects: _objects, ...rest} = screens; return Object.keys(objects).length ? {...rest, objects} : rest;
  }
  const parts = {...screens.parts}, page = {...parts[target.surface]};
  if (Object.keys(row).length) page[target.part] = row; else delete page[target.part];
  if (Object.keys(page).length) parts[target.surface] = page; else delete parts[target.surface];
  const {parts: _parts, ...rest} = screens; return Object.keys(parts).length ? {...rest, parts} : rest;
}
