import {customCompositionImageReferences,customCompositionFontReferences} from '@world-studio/project-domain';
import {
  readWebPlayerAppearance, webPlayerFontAssets, WEB_PLAYER_FONT_ROLE_LABELS, WEB_PLAYER_BUTTON_STATE_LABELS,
  WEB_PLAYER_SKIN_SURFACE_LABELS, WEB_LAYOUT_SURFACE_LABELS, WEB_OPTIONAL_LAYOUT_SURFACES, webLayoutIsAdditional,
  type CanonicalProject, type WebLayoutSurface, type WebPlayerScreenId
} from '@world-studio/project-domain';
import { WEB_LAYOUT_VISUAL_STATES, type WebLayoutComponent } from '@world-studio/project-domain';
import { additionalContentCatalogOverrides } from '@world-studio/project-compiler';
import type { StoryProject } from '@world-studio/story-core';
import type { AppearanceLocation } from './appearance-navigation';
import type { ProductionLocation } from './production-navigation';
import { assetSourceUsages } from './asset-repair';
import { readWebPublication } from './web-publication';

export type AssetUsageTarget =
  | { readonly kind: 'story'; readonly sceneId: string; readonly statementId: string }
  | { readonly kind: 'appearance'; readonly location: AppearanceLocation }
  | { readonly kind: 'publication' }
  | { readonly kind: 'production'; readonly section: 'collections' | 'localization'; readonly location: ProductionLocation };
export interface ProjectAssetUsage {
  readonly key: string;
  readonly assetId: string;
  readonly label: string;
  readonly target: AssetUsageTarget;
}
function appearancePage(surface: WebLayoutSurface): AppearanceLocation {
  if (surface === 'title' || surface === 'reading') return { page: surface, surface };
  return { page: 'pages', screen: webLayoutIsAdditional(surface) ? 'additional' : surface as WebPlayerScreenId, surface, ...(webLayoutIsAdditional(surface) ? { additionalSurface: surface } : {}) };
}

/** Read explicit typed references only; this never compiles the story or scans arbitrary text. */
export function projectAssetUsages(story: StoryProject, project: CanonicalProject): readonly ProjectAssetUsage[] {
  const positions = new Map(story.scenes.flatMap(scene => scene.statements.map((statement, index) => [`${scene.id}:${statement.id}`, index + 1] as const)));
  const rows: ProjectAssetUsage[] = assetSourceUsages(story).map(usage => {
    const position = positions.get(`${usage.sceneId}:${usage.statementId}`)!;
    return { key: `story:${usage.sceneId}:${usage.statementId}:${usage.parameter}${usage.parameter==='effectParticleBursts'?`:${usage.assetId}`:''}`, assetId: usage.assetId,
      label: `${usage.sceneTitle} · 第 ${position} 步${usage.parameter === 'transitionAsset' ? ' · 转场图片' : usage.parameter === 'effectTextureAssetId' ? ' · 特效图片' : usage.parameter==='effectParticleBursts'?' · 分次特效图片':''}`,
      target: { kind: 'story', sceneId: usage.sceneId, statementId: usage.statementId } };
  });
  const appearance = readWebPlayerAppearance(project), skin = appearance?.skin;
  const add = (key: string, assetId: string | undefined, label: string, target: AssetUsageTarget) => { if (assetId) rows.push({ key, assetId, label, target }); };
  const ui = (key: string, assetId: string | undefined, label: string, location: AppearanceLocation) => add(`appearance:${key}`, assetId, label, { kind: 'appearance', location });
  const componentResources = (key: string, component: WebLayoutComponent, label: string, location: AppearanceLocation) => {
    for (const state of WEB_LAYOUT_VISUAL_STATES) {
      const style = component.appearance?.[state], stateLabel = ({ normal: '普通', selected: '选中', hover: '悬停', pressed: '按下', disabled: '禁用' } as const)[state];
      if (style?.font?.startsWith('asset:')) ui(`${key}:${state}:font`, style.font.slice(6), `${label} · ${stateLabel}字体`, { ...location, componentStyleState: state, focusLabel: '组件字体' });
      ui(`${key}:${state}:image`, style?.imageAssetId, `${label} · ${stateLabel}底图`, { ...location, componentStyleState: state, focusLabel: '组件状态图片' });
    }
  };
  ui('cover', appearance?.coverAssetId, '标题画面 · 标题封面', { page: 'title', focusLabel: '标题封面' });
  if ((skin?.fonts.body ?? 'inherit') === 'inherit') for (const font of webPlayerFontAssets(project)) {
    ui(`automatic-font:${String(font.assetId ?? font.id)}`, String(font.assetId ?? font.id), '字体 · 自动字体候选', { page: 'fonts', focusLabel: '正文字体' });
  }
  if (skin) {
    for(const template of skin.listCompositions??[]){const location:AppearanceLocation={page:'custom',listCompositionId:template.id};for(const id of [...customCompositionImageReferences(template.pages),...customCompositionFontReferences(template.pages)])ui(`list-composition:${template.id}:${id}`,id,`资料组合 · ${template.name}`,location);}

    for (const template of skin.componentTemplates ?? []) {
      const key = `component-template:${template.id}`, label = `组件模板 · ${template.name}`, location = { ...appearancePage(template.surface), componentTemplateId: template.id };
      ui(key, template.component.assetId, label, { ...location, focusLabel: '模板图片' }); componentResources(key, template.component, label, location);
    }
    ui('window', skin.reading.windowAssetId, '阅读与选项 · 对白框图片', { page: 'reading', focusLabel: '对白框图片' });
    for (const [role, label] of Object.entries(WEB_PLAYER_FONT_ROLE_LABELS)) {
      const font = skin.fonts[role as keyof typeof skin.fonts];
      if (font.startsWith('asset:')) ui(`font:${role}`, font.slice(6), `字体 · ${label}`, { page: 'fonts', focusLabel: label });
    }
    for (const [surface, background] of Object.entries(skin.images?.backgrounds ?? {})) {
      const label = WEB_PLAYER_SKIN_SURFACE_LABELS[surface as keyof typeof WEB_PLAYER_SKIN_SURFACE_LABELS];
      ui(`background:${surface}`, background.assetId, `${label} · 背景图片`, { ...appearancePage(surface as WebLayoutSurface), focusLabel: '本页背景图片' });
    }
    for (const [state, assetId] of Object.entries(skin.images?.buttons ?? {})) {
      const label = WEB_PLAYER_BUTTON_STATE_LABELS[state as keyof typeof WEB_PLAYER_BUTTON_STATE_LABELS];
      ui(`button:${state}`, assetId, `按钮 · ${label}`, { page: 'skin', task: 'buttons', focusLabel: label });
    }
    ui('name', skin.template?.name.backgroundAssetId, '阅读与选项 · 姓名框图片', { page: 'reading', focusLabel: '姓名框图片' });
    for (const binding of skin.template?.portrait.bindings ?? []) {
      const character = project.characters.characters.find(row => row.id === binding.characterId);
      const name = String(character?.displayName ?? binding.characterName);
      ui(`portrait:${binding.characterId}`, binding.assetId, `阅读与选项 · ${name}头像`, { page: 'reading', focusLabel: character ? `角色头像：${name}` : `修复头像角色：${name}` });
    }
    for (const surface of ['title', 'reading', ...WEB_OPTIONAL_LAYOUT_SURFACES] as const) {
      const layout = skin.layout?.[surface];
      for (const component of layout?.components ?? []) {
        const key = `layout:${surface}:${component.id}`, label = `${WEB_LAYOUT_SURFACE_LABELS[surface]} · ${component.name ?? component.text}`, location = { ...appearancePage(surface), componentId: component.id };
        ui(key, component.assetId, label, { ...location, focusLabel: '组件图片' }); componentResources(key, component, label, location);
      }
    }
    for (const page of skin.layout?.pages ?? []) {
      const location: AppearanceLocation = { page: 'custom', customPageId: page.id };
      ui(`custom:${page.id}:background`, page.backgroundAssetId, `${page.name} · 页面背景`, { ...location, focusLabel: '自定义页面背景图片' });
      for(const list of page.lists??[])for(const item of list.items){
        const target={...location,listId:list.id,listItemId:item.button.id},key=`custom:${page.id}:${list.id}:${item.button.id}`,label=`${page.name} · ${list.name} · ${item.button.text}`;
        ui(key,item.assetId,label,{...target,focusLabel:'列表条目图片'});componentResources(key,item.button,label,target);
      }
      for (const component of page.layout.components) {
        const key = `custom:${page.id}:${component.id}`, label = `${page.name} · ${component.name ?? component.text}`, target = { ...location, componentId: component.id };
        ui(key, component.assetId, label, { ...target, focusLabel: '组件图片' });
        componentResources(key, component, label, target);
      }
    }
  }
  add('publication:icon', readWebPublication(project).iconAssetId, '发布 · 游戏图标', { kind: 'publication' });
  const assetNames = new Map(project.assets.assets.map(asset => [String(asset.assetId ?? asset.id ?? ''), String(asset.displayName ?? asset.assetId ?? asset.id ?? '')]));
  const sceneNames = new Map(story.scenes.map(scene => [scene.id, scene.title]));
  const endingNames = new Map(story.scenes.flatMap(scene => scene.statements.flatMap(statement => statement.kind === 'end' ? [[statement.id, statement.endingName] as const] : [])));
  for (const override of additionalContentCatalogOverrides(project)) {
    const name = override.title ?? (override.catalog === 'replay' ? sceneNames.get(override.entryId) : override.catalog === 'ending' ? endingNames.get(override.entryId) : assetNames.get(override.entryId)) ?? override.entryId;
    const label = `${({ gallery: 'CG 画廊', music: '音乐室', replay: '场景回想', ending: '结局收集' } as const)[override.catalog]} · ${name}`;
    const target = { kind: 'production' as const, section: 'collections' as const, location: { section: 'collections' as const, catalog: override.catalog, entryId: override.entryId } };
    add(`collection:${override.catalog}:${override.entryId}:cover`, override.coverAssetId ?? undefined, `${label} · 封面`, target);
    if (override.catalog === 'gallery' || override.catalog === 'music') add(`collection:${override.catalog}:${override.entryId}:entry`, override.entryId, label, target);
  }
  for (const asset of project.assets.assets) {
    const id = typeof asset.assetId === 'string' ? asset.assetId : typeof asset.id === 'string' ? asset.id : '';
    if (typeof asset.locale !== 'string') continue;
    if (typeof asset.voiceTextId === 'string' && asset.voiceTextId) add(`localization:voice:${id}`, id, `翻译与配音 · ${asset.locale} 配音`, { kind: 'production', section: 'localization', location: { section: 'localization', locale: asset.locale, binding: 'voice', entryId: asset.voiceTextId } });
    if (typeof asset.localeVariantOf === 'string' && asset.localeVariantOf) {
      const target = { kind: 'production' as const, section: 'localization' as const, location: { section: 'localization' as const, locale: asset.locale, binding: 'visual' as const, entryId: asset.localeVariantOf } };
      add(`localization:visual:${id}`, id, `翻译与配音 · ${asset.locale} 替代画面`, target);
      add(`localization:base:${id}`, asset.localeVariantOf, `翻译与配音 · ${asset.locale} 画面的原素材`, target);
    }
  }
  return rows;
}
