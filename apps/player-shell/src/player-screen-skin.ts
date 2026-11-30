import type { CSSProperties } from "react";
import type { WebPlayerScreenId, WebPlayerSkin, WebNativeRegionSurface, WebPlayerScreens } from "@world-studio/project-domain";
import {layoutComponentAppearance} from "./layout-component-appearance";
import {defaultWebLayoutPair} from "@world-studio/project-domain";
import { defaultWebPlayerScreens } from "@world-studio/project-domain";

const builtin = defaultWebPlayerScreens();

export function playerScreenProps(skin: WebPlayerSkin | undefined, screen: WebPlayerScreenId, surface: WebNativeRegionSurface = screen,
  nativeScreens: WebPlayerScreens | undefined = skin?.screens): {style?:CSSProperties;[key:`data-${string}`]:string|undefined} {
  const scope = {
    'data-native-surface': surface,
    'data-native-object-layout': nativeScreens?.nativeObjectCustomization?.defaultLayoutSurfaces.includes(surface) ? 'true' : undefined,
  };
  if (!skin || !skin.screens && !skin.images) return scope;
  const screens = skin.screens ?? builtin, panel = screens.panels[screen], color = skin.colors.panel;
  if(screens.nativeObjectCustomization?.preserveBuiltinPanels && !skin.images?.backgrounds[screen].assetId && !screens.regions?.[surface] &&
    (screen!=="save"||screens.saveColumns===builtin.saveColumns) &&
    (Object.keys(panel) as (keyof typeof panel)[]).every(key=>panel[key]===builtin.panels[screen][key]))return scope;
  const regions=screens.regions?.[surface],regionStyles:Record<string,string|number>={},regionFlags:Record<string,string>={};
  for(const region of ['primary','secondary'] as const)for(const mobile of [false,true]){const values=mobile?regions?.mobile?.[region]:regions?.[region];if(!values)continue;for(const [property,field] of [['color','color'],['font-size','fontSize'],['font','font'],['font-weight','fontWeight'],['align','align']] as const)if(values[field]!==undefined)regionFlags[`data-screen-${mobile?'mobile-':''}${region}-${property}`]='true';const css=layoutComponentAppearance({id:'layout_native_'+region,kind:'text',text:'',assetId:'',action:'resume',fit:'contain',desktop:defaultWebLayoutPair(surface)[region],mobile:null,appearance:{normal:values}});for(const [key,value] of Object.entries(css))regionStyles[`--screen-${mobile?'mobile-':''}${region}-${key.slice('--layout-'.length)}`]=value;}
  return {
    ...regionFlags,
    ...scope,
    'data-screen-primary':regions?.primary||regions?.mobile?.primary?'true':undefined,
    'data-screen-secondary':regions?.secondary||regions?.mobile?.secondary?'true':undefined,
    "data-skin-screen": screen,
    "data-skin-placement": panel.placement,
    "data-skin-motion": panel.motion,
    style: {
      ...regionStyles,
      "--screen-width": `${panel.width}px`, "--screen-radius": `${panel.radius}px`, "--screen-padding": `${panel.padding}px`, "--screen-font-size": `${panel.fontSize}px`,
      "--screen-background": `rgba(${parseInt(color.slice(1, 3), 16)},${parseInt(color.slice(3, 5), 16)},${parseInt(color.slice(5, 7), 16)},${panel.opacity / 100})`,
      "--screen-save-columns": screens.saveColumns,
      "--screen-image": `var(--skin-${screen}-background, none)`, "--screen-image-fit": `var(--skin-${screen}-background-fit, cover)`
    } as CSSProperties
  };
}
