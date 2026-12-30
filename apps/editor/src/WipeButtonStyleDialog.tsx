import { useState } from "react";
import { GameplayActionButton, type PlayerMediaAssetSourceV1 } from "@world-studio/player-shell";
import { gameplayButtonIcons, sharedItemWipeButtonActions, sharedItemWipeButtonLabels, sharedItemWipeButtonTextureStates as states, sharedItemWipeStageLabel, sharedItemWipeStageList,
  type GameplayButtonLook, type JsonObject, type SharedItemInspectionWipe, type SharedItemWipeButton,
  type SharedItemWipeButtonLooks, type SharedItemWipePhase } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { useWipeArtwork } from "./WipeRegionDialog";

type PreviewState = keyof typeof states;
const radii = [[0, "直角"], [6, "微圆"], [12, "圆角"], [20, "大圆角"], [32, "胶囊"]] as const;

export function WipeButtonStyleDialog({ settings, images, reader, location, onApply, onClose }: {
  settings: SharedItemInspectionWipe;
  images: readonly JsonObject[];
  reader: AssetLibraryReader | null;
  location: string;
  onApply: (looks: SharedItemWipeButtonLooks) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<SharedItemWipeButtonLooks>(() => settings.buttonLooks ?? {});
  const [phase, setPhase] = useState<SharedItemWipePhase>(() => sharedItemWipeStageList(settings)[0] ?? "wipe");
  const [button, setButton] = useState<SharedItemWipeButton>("primary");
  const [state, setState] = useState<PreviewState>("normal");
  const phases = sharedItemWipeStageList(settings);
  const labels: Partial<Record<SharedItemWipeButton, string>> = phase === "wipe" && settings.clearBatch !== undefined
    ? { ...sharedItemWipeButtonLabels.wipe, assist: "清除一批" } : sharedItemWipeButtonLabels[phase];
  const current = draft[phase]?.[button] ?? {};
  const media = [usePreviewImage(current.textures?.normal, images, reader),
    usePreviewImage(state === "normal" ? undefined : current.textures?.[state], images, reader),
    usePreviewImage(current.iconAssetId, images, reader)].filter((asset): asset is PlayerMediaAssetSourceV1 => !!asset);

  function updateLook(look: GameplayButtonLook) {
    const buttons = { ...draft[phase] };
    if (Object.keys(look).length) buttons[button] = look;
    else delete buttons[button];
    const next = { ...draft };
    if (Object.keys(buttons).length) next[phase] = buttons;
    else delete next[phase];
    setDraft(next);
  }

  function edit<K extends keyof GameplayButtonLook>(key: K, value: GameplayButtonLook[K] | undefined) {
    const { [key]: _previous, ...look } = current;
    updateLook(value === undefined ? look : { ...look, [key]: value });
  }

  function editTexture(assetId: string) {
    const textures = { ...current.textures };
    if (assetId) textures[state] = assetId;
    else delete textures[state];
    edit("textures", Object.keys(textures).length ? textures : undefined);
  }

  const assetOptions = images.map(asset => <option key={String(asset.assetId ?? asset.id)} value={String(asset.assetId ?? asset.id)}>
    {String(asset.displayName ?? asset.name ?? asset.assetId ?? asset.id)}
  </option>);
  const radiusValue = current.radius ?? "";

  return <WorkspaceDialog title="取证按钮外观" className="shared-item-inspection-editor item-inspection-wipe-style"
    location={location} onClose={onClose} footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={() => onApply(draft)}>采用按钮外观</button>
    </footer>}>
    <div className="item-inspection-wipe-style__switch" role="group" aria-label="取证阶段">
      {phases.map(id => <button key={id} type="button" aria-pressed={id === phase} onClick={() => {
        setPhase(id);
        setButton("primary");
        setState("normal");
      }}>{sharedItemWipeStageLabel(settings, id)}</button>)}
    </div>
    <div className="item-inspection-wipe-style__columns">
      <div className="item-inspection-author-fields">
        <label>当前按钮<select aria-label="当前按钮" value={button} onChange={event => {
          setButton(event.currentTarget.value as SharedItemWipeButton);
          setState("normal");
        }}>{Object.entries(labels).filter(([id]) => id !== "mic" || !!settings.clearMicrophone)
          .map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label>自定义文字<input maxLength={48} value={current.label ?? ""} placeholder={labels[button]}
          onChange={event => edit("label", event.currentTarget.value || undefined)}
          onBlur={event => edit("label", event.currentTarget.value.trim() || undefined)} /></label>
        <label>内置图标<select aria-label="内置图标" value={current.icon ?? "none"} onChange={event => {
          const icon = event.currentTarget.value as keyof typeof gameplayButtonIcons;
          edit("icon", icon === "none" ? undefined : icon);
        }}>{Object.entries(gameplayButtonIcons).map(([id, icon]) => <option key={id} value={id}>{icon || "无"}</option>)}</select></label>
        <label>图标图片<select aria-label="图标图片" value={current.iconAssetId ?? ""} onChange={event => edit("iconAssetId", event.currentTarget.value || undefined)}>
          <option value="">无自定义图标</option>{assetOptions}
        </select></label>
        <label>按钮圆角<select aria-label="按钮圆角" value={radiusValue} onChange={event => edit("radius", event.currentTarget.value === "" ? undefined : Number(event.currentTarget.value))}>
          <option value="">沿用皮肤</option>
          {radiusValue !== "" && !radii.some(([value]) => value === radiusValue) && <option value={radiusValue}>{radiusValue} px</option>}
          {radii.map(([value, label]) => <option key={value} value={value}>{label} · {value} px</option>)}
        </select></label>
        <div className="item-inspection-wipe-style__colors">
          {([{ key: "fill", label: "底色", fallback: "#182d2d" }, { key: "ink", label: "文字颜色", fallback: "#f8ead7" }] as const)
            .map(({ key, label, fallback }) => <div key={key}>
              <label><input type="checkbox" checked={!!current[key]} onChange={event => edit(key, event.currentTarget.checked ? fallback : undefined)} />{label}</label>
              {current[key] && <input type="color" aria-label={label + "色值"} value={current[key]} onChange={event => edit(key, event.currentTarget.value)} />}
            </div>)}
        </div>
      </div>
      <div className="item-inspection-author-fields">
        <div className="item-inspection-wipe-style__switch" role="group" aria-label="按钮状态">
          {(Object.keys(states) as PreviewState[]).map(id => <button key={id} type="button" aria-pressed={id === state}
            onClick={() => setState(id)}>{states[id]}</button>)}
        </div>
        <label>{states[state]}纹理<select aria-label={states[state] + "纹理"} value={current.textures?.[state] ?? ""} onChange={event => editTexture(event.currentTarget.value)}>
          <option value="">{state === "normal" ? "无纹理" : "沿用常态"}</option>{assetOptions}
        </select></label>
        <label>纹理填充<select aria-label="纹理填充" value={current.imageFit ?? "stretch"} onChange={event => {
          const fit = event.currentTarget.value as GameplayButtonLook["imageFit"];
          edit("imageFit", fit === "stretch" ? undefined : fit);
        }}><option value="stretch">拉伸</option><option value="cover">裁切填满</option><option value="contain">完整显示</option></select></label>
        <div className="gameplay-layout-stage item-inspection-wipe-style__preview" aria-label="按钮预览">
          <GameplayActionButton action={sharedItemWipeButtonActions[button]} look={current} media={media} previewState={state}
            tabIndex={-1} aria-disabled={state === "disabled"}>{labels[button]}</GameplayActionButton>
        </div>
        <button type="button" disabled={!Object.keys(current).length} onClick={() => updateLook({})}>还原这个按钮</button>
      </div>
    </div>
  </WorkspaceDialog>;
}

function usePreviewImage(assetId: string | undefined, images: readonly JsonObject[], reader: AssetLibraryReader | null) {
  const asset = assetId ? images.find(row => (row.assetId ?? row.id) === assetId) : undefined;
  const source = asset?.source as JsonObject | undefined;
  const url = useWipeArtwork(source, reader);
  return assetId && url && typeof source?.mimeType === "string" ? {
    assetId, url, mimeType: source.mimeType, displayName: String(asset?.displayName ?? assetId),
  } : undefined;
}
