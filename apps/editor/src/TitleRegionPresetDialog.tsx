import { useLayoutEffect, useRef, useState } from "react";
import { applyWebPlayerAppearance, webLayoutRegionNames, webPlayerSkinPreset, type CanonicalProject, type WebLayoutViewportSize, type WebPlayerAppearance, type WebPlayerSkin } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/native-object-batch.css";

export type TitlePresetRegion = keyof ReturnType<typeof webLayoutRegionNames>;
type Appearance = WebPlayerAppearance & { skin: WebPlayerSkin };
const recipes = [
  { id: "midnight", label: "月夜剧场", size: 76, radius: 16 },
  { id: "letter", label: "纸上来信", size: 54, radius: 6 },
  { id: "ocean", label: "海风书签", size: 64, radius: 28 },
] as const;

export function TitleRegionPresetDialog({ project, draft, region, reader, initialViewport, onApply, onClose }: {
  project: CanonicalProject; draft: Appearance; region: TitlePresetRegion; reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined; onApply: (skin: WebPlayerSkin) => void; onClose: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null), source = useRef<HTMLSelectElement>(null);
  const [recipe, setRecipe] = useState<(typeof recipes)[number]>(recipes[0]);
  const [look, setLook] = useState(true), [font, setFont] = useState(false), [motion, setMotion] = useState(false);
  const [compare, setCompare] = useState("after");
  useLayoutEffect(() => {
    panel.current?.showModal();
    source.current?.focus();
  }, []);
  const { skin } = draft, preset = webPlayerSkinPreset(recipe.id);
  const candidate: WebPlayerSkin = region === "primary" ? {
    ...skin,
    title: look ? { ...skin.title, align: preset.title.align, width: preset.title.width, fontSize: recipe.size, panelOpacity: preset.title.panelOpacity } : skin.title,
    fonts: font ? { ...skin.fonts, title: preset.fonts.title } : skin.fonts,
    motion: motion ? { ...skin.motion, title: preset.motion.title } : skin.motion,
  } : { ...skin, title: { ...skin.title, actionRadius: recipe.radius } };
  const changed = JSON.stringify(candidate) !== JSON.stringify(skin);
  const preview = applyWebPlayerAppearance(project, { ...draft, skin: compare === "before" ? skin : candidate });
  const heading = `为「${webLayoutRegionNames("title")[region]}」取用标题预设`;
  return <dialog ref={panel} className="native-object-batch-dialog" aria-label={heading} onCancel={event=>{event.preventDefault();onClose();}}>
    <header><div><h3>{heading}</h3><p>选择范围，在真实标题画面比较后采用。</p></div><button type="button" onClick={onClose}>取消标题预设</button></header>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="标题预设参数">
        <label>预设来源<select ref={source} aria-label="标题预设来源" value={recipe.id} onChange={event=>setRecipe(recipes.find(row=>row.id===event.target.value) ?? recipes[0])}>{recipes.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
        {region === "primary" ? <fieldset><legend>取用范围</legend>
          <label><input type="checkbox" checked={look} onChange={event=>setLook(event.target.checked)}/>标题排版与窗体</label>
          <label><input type="checkbox" checked={font} onChange={event=>setFont(event.target.checked)}/>标题字体</label>
          <label><input type="checkbox" checked={motion} onChange={event=>setMotion(event.target.checked)}/>标题入场动效</label>
        </fieldset> : <p>标题画面的开始按钮和作品菜单按钮圆角设为 {recipe.radius} 像素。</p>}
      </section>
      <section className="native-batch-preview" aria-label="标题预设静音比较">
        <label>比较画面<select aria-label="标题预设比较画面" value={compare} onChange={event=>setCompare(event.target.value)}><option value="after">取用结果</option><option value="before">当前外观</option></select></label>
        <PlayerSkinPreview project={preview} reader={reader} surface="title" setSurface={()=>{}} fixedSurface fitHeight viewportComparison initialViewport={initialViewport}/>
      </section>
    </div>
    <footer><small>采用后进入一次外观历史。</small><button type="button" disabled={!changed} onClick={()=>onApply(candidate)}>采用标题预设到外观草稿</button></footer>
  </dialog>;
}
