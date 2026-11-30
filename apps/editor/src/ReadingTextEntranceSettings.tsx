import { WEB_READING_REVEAL_EASINGS, WEB_READING_TEXT_ENTRANCE_RANGES, type WebReadingTextEntrance } from "@world-studio/project-domain";
import { ReadingEffectNumberField } from "./ReadingTextFields";

const fadeIn: WebReadingTextEntrance = {
  delay: 0, duration: 480, opacity: 0, x: 0, y: 0, scale: 100, rotate: 0, blur: 0, easing: "ease-out",
};
const starts: readonly { name: string; value: WebReadingTextEntrance }[] = [
  { name: "整段柔和淡入", value: fadeIn },
  { name: "字幕轻推", value: { ...fadeIn, y: 18, opacity: 20, duration: 420 } },
  { name: "留白后聚焦", value: { ...fadeIn, delay: 500, duration: 720, scale: 108, blur: 8 } },
];
const fields = [
  ["delay", "整段入场等待 ms"], ["duration", "整段入场时长 ms"], ["opacity", "整段起始不透明度 %"],
  ["x", "整段横向位移 px"], ["y", "整段纵向位移 px"], ["scale", "整段起始缩放 %"],
  ["rotate", "整段起始旋转 °"], ["blur", "整段起始柔焦 px"],
] as const;

export function ReadingTextEntranceSettings({ value, onChange, onReplay }: {
  value: WebReadingTextEntrance | undefined;
  onChange: (value: WebReadingTextEntrance | undefined) => void;
  onReplay: () => void;
}) {
  return <section className="reading-text-motion-settings" aria-label="正文整段入场">
    <div className="reading-object-looks" role="group" aria-label="整段入场预设">
      {starts.map(start => <button type="button" key={start.name} onClick={() => onChange(start.value)}>{start.name}</button>)}
    </div>
    {value && <>
      <div className="reading-text-fields reading-text-entrance-fields">
        {fields.map(([key, label]) => {
          const [min, max] = WEB_READING_TEXT_ENTRANCE_RANGES[key];
          return <ReadingEffectNumberField key={key} label={label} value={value[key]} min={min} max={max}
            onChange={field => onChange({ ...value, [key]: field })}/>;
        })}
      </div>
      <label>整段入场缓动<select aria-label="整段入场缓动" value={value.easing}
        onChange={event => onChange({ ...value, easing: event.target.value as WebReadingTextEntrance["easing"] })}>
        {Object.entries(WEB_READING_REVEAL_EASINGS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <div className="reading-reveal-actions">
        <button type="button" onClick={onReplay}>重播整段入场</button>
        <button type="button" onClick={() => onChange(undefined)}>关闭整段入场</button>
      </div>
    </>}
    <small>整段入场作用于正文。等待结束后，整段动画与已有的逐字效果一起开始。</small>
  </section>;
}
