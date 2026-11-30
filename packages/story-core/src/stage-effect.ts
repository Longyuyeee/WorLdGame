import {stageParticleBurstLifeSettings,stageParticleBurstSway} from "./stage-particle-burst-life";
import {stageParticleBurstTexture} from "./stage-particle-burst-extras";
import {stageParticleSpaceSettings,validStageParticleSpace,STAGE_PARTICLE_SPACE_KEYS,STAGE_PARTICLE_SPACE_BOUNDS,type StageParticleSpaceSettings} from "./stage-particle-space";
import {readStageParticleBursts,validStageParticleBursts,stageParticleBurstTotal,createStageParticleBurstSchedule,stageParticleBurstGeometry,stageParticleBurstEnd,stageParticleBurstTextureIds} from "./stage-particle-bursts";
import {createStageParticleMotionLifeSampler,validStageParticleLifeCurves,STAGE_PARTICLE_LIFE_KEYS,STAGE_PARTICLE_LIFE_BOUNDS,STAGE_PARTICLE_LIFE_BOOLEAN_KEYS,STAGE_PARTICLE_LIFE_COLOR_KEYS,STAGE_PARTICLE_LIFE_EASING_KEYS,STAGE_PARTICLE_LIFE_EASINGS,stageParticleLifeSettings,createStageParticleLifeSampler,type StageParticleLifeSettings} from "./stage-particle-life";
export const STAGE_EFFECT_KINDS = ["tint", "flash", "vignette", "rain", "snow", "fog"] as const;
export type StageEffectKind = typeof STAGE_EFFECT_KINDS[number];
export interface StageParticleSettings extends StageParticleLifeSettings,StageParticleSpaceSettings {
  readonly particleEmission?: "legacy" | "continuous" | "burst" | "sequence";
  readonly particleBursts?:string;
  readonly particleRate?: number;
  readonly particleMaxAlive?: number;
  readonly particleBurstCount?: number;
  readonly particlePrewarm?: boolean;
  readonly particleEnd?: "cut" | "drain";
  readonly particleRotationEnabled?: boolean;
  readonly particleAlignDirection?: boolean;
  readonly particleRotation?: number;
  readonly particleRotationMin?: number;
  readonly particleRotationMax?: number;
  readonly particleSpinMin?: number;
  readonly particleSpinMax?: number;
  readonly particleSwayEnabled?: boolean;
  readonly particleSwayAmplitude?: number;
  readonly particleSwayPeriod?: number;
  readonly particleWindEnabled?: boolean;
  readonly particleWindX?: number;
  readonly particleWindY?: number;
  readonly particleGust?: number;
  readonly particleGustPeriod?: number;
  readonly particleMotion?: "legacy" | "custom";
  readonly particleTravelDuration?: number;
  readonly particleDirection?: number;
  readonly particleDistance?: number;
  readonly emitterX?: number;
  readonly emitterY?: number;
  readonly emitterWidth?: number;
  readonly emitterHeight?: number;
  readonly particleSizeMin?: number;
  readonly particleSizeMax?: number;
  readonly particleSpeedMin?: number;
  readonly particleSpeedMax?: number;
}
export const STAGE_PARTICLE_ROTATION_KEYS=["particleRotationEnabled","particleAlignDirection","particleRotation","particleRotationMin","particleRotationMax","particleSpinMin","particleSpinMax"] as const;
export const STAGE_PARTICLE_SWAY_KEYS=["particleSwayEnabled","particleSwayAmplitude","particleSwayPeriod"] as const;
export const STAGE_PARTICLE_WIND_KEYS=["particleWindEnabled","particleWindX","particleWindY","particleGust","particleGustPeriod"] as const;
export const STAGE_PARTICLE_EMISSION_KEYS=["particleEmission","particleRate","particleMaxAlive","particleBurstCount","particlePrewarm","particleEnd","particleBursts"] as const;
export const STAGE_PARTICLE_EMISSION_BOUNDS={particleRate:[.1,60],particleMaxAlive:[1,120],particleBurstCount:[1,120]} as const;
export const STAGE_PARTICLE_BOOLEAN_KEYS=["particleRotationEnabled","particleAlignDirection","particleSwayEnabled","particleWindEnabled","particlePrewarm",...STAGE_PARTICLE_LIFE_BOOLEAN_KEYS] as const;
export const STAGE_PARTICLE_BEHAVIOR_BOUNDS={particleRotation:[-180,180],particleRotationMin:[-180,180],particleRotationMax:[-180,180],particleSpinMin:[-720,720],particleSpinMax:[-720,720],particleSwayAmplitude:[0,50],particleSwayPeriod:[200,30000],particleWindX:[-100,100],particleWindY:[-100,100],particleGust:[0,100],particleGustPeriod:[500,30000]} as const;
export const STAGE_PARTICLE_KEYS = ["particleMotion", "particleTravelDuration", "particleDirection", "particleDistance", "emitterX", "emitterY", "emitterWidth", "emitterHeight", "particleSizeMin", "particleSizeMax", "particleSpeedMin", "particleSpeedMax",...STAGE_PARTICLE_ROTATION_KEYS,...STAGE_PARTICLE_SWAY_KEYS,...STAGE_PARTICLE_WIND_KEYS,...STAGE_PARTICLE_EMISSION_KEYS,...STAGE_PARTICLE_LIFE_KEYS,...STAGE_PARTICLE_SPACE_KEYS] as const;
export const STAGE_PARTICLE_REGION_KEYS = ["emitterX", "emitterY", "emitterWidth", "emitterHeight"] as const;
export const STAGE_PARTICLE_VARIATION_KEYS = ["particleSizeMin", "particleSizeMax", "particleSpeedMin", "particleSpeedMax"] as const;
export interface StageEffectSettings extends StageParticleSettings {
  readonly layer: 1 | 2 | 3 | 4;
  readonly enabled: boolean;
  readonly kind: StageEffectKind;
  readonly placement: "back" | "front";
  readonly blend: "normal" | "screen" | "multiply";
  readonly color: string;
  readonly opacity: number;
  readonly amount: number;
  readonly size: number;
  readonly angle: number;
  readonly duration: number;
  /** Legacy symmetric envelope, used when independent fades are absent. */
  readonly fade: number;
  readonly loop: boolean;
  readonly seed: number;
  readonly textureAssetId?: string;
  readonly delay?: number;
  readonly fadeIn?: number;
  readonly fadeOut?: number;
  readonly handoff?: "replace" | "crossfade";
  readonly handoffDuration?: number;
}
export interface StageEffectCue {
  readonly key: string;
  readonly settings: StageEffectSettings;
  readonly texture?: { readonly assetId: string; readonly url: string };
  readonly textures?:readonly {readonly assetId:string;readonly url:string}[];
}
export const DEFAULT_STAGE_EFFECT: StageEffectSettings = { layer: 1, enabled: false, kind: "tint", placement: "front", blend: "normal", color: "#7186c4", opacity: 35, amount: 45, size: 35, angle: -15, duration: 4000, fade: 600, loop: true, seed: 1 };
const optionalKeys = ["textureAssetId", "delay", "fadeIn", "fadeOut", "handoff", "handoffDuration", ...STAGE_PARTICLE_KEYS] as const;
export const STAGE_EFFECT_PARAMETERS = Object.fromEntries([...Object.keys(DEFAULT_STAGE_EFFECT), ...optionalKeys].map(key => [key, `effect${key[0]!.toUpperCase()}${key.slice(1)}`])) as Record<keyof StageEffectSettings, string>;
const bounds = { layer: [1, 4], opacity: [0, 100], amount: [1, 100], size: [1, 100], angle: [-80, 80], duration: [100, 30000], fade: [0, 15000], seed: [0, 9999], delay: [0, 30000], fadeIn: [0, 30000], fadeOut: [0, 30000], handoffDuration: [0, 10000], particleTravelDuration:[100,60000],particleDirection:[-180,180],particleDistance:[0,300],emitterX:[0,100],emitterY:[0,100],emitterWidth:[1,200],emitterHeight:[1,200],particleSizeMin:[10,300],particleSizeMax:[10,300],particleSpeedMin:[10,300],particleSpeedMax:[10,300],...STAGE_PARTICLE_BEHAVIOR_BOUNDS,...STAGE_PARTICLE_EMISSION_BOUNDS,...STAGE_PARTICLE_LIFE_BOUNDS,...STAGE_PARTICLE_SPACE_BOUNDS } as const;
const times = new Set(["duration", "fade", "delay", "fadeIn", "fadeOut", "handoffDuration", "particleTravelDuration","particleSwayPeriod","particleGustPeriod"]);
const milliseconds = (v: unknown) => { const m = typeof v === "string" ? /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(v) : null; return m ? Number(m[1]) * (m[2] === "s" ? 1000 : 1) : NaN; };
export const stageEffectTiming = (p: StageEffectSettings) => ({ delay: p.delay ?? 0, fadeIn: p.fadeIn ?? p.fade, fadeOut: p.fadeOut ?? p.fade, handoff: p.handoff ?? "replace", handoffDuration: p.handoffDuration ?? 600 });
export const stageParticleEmits = (p: StageEffectSettings) => ["rain","snow","fog"].includes(p.kind) && p.particleMotion === "custom" && p.particleEmission !== undefined && p.particleEmission !== "legacy";
export const stageEffectRepeats = (p: StageEffectSettings) => p.loop && !(stageParticleEmits(p) && (p.particleEmission === "burst"||p.particleEmission === "sequence"));
/** A drain reserves the longest configured life, so no surviving particle is cut off. */
export const stageEffectLength = (p: StageEffectSettings) => {
  const q=stageParticleSettings(p),life=q.particleTravelDuration/(q.particleSpeedMin/100);
  return (p.delay??0)+(stageParticleEmits(p)?q.particleEmission==="sequence"?stageParticleBurstEnd(q.particleBursts,q):q.particleEmission==="burst"?life:p.duration+(!p.loop&&q.particleEnd==="drain"?life:0):p.duration);
};
export function stageParticleCount(p:StageEffectSettings){
  if(!["rain","snow","fog"].includes(p.kind))return 0;
  const q=stageParticleSettings(p);return stageParticleEmits(p)?q.particleEmission==="sequence"?Math.min(q.particleMaxAlive,stageParticleBurstTotal(q.particleBursts)):q.particleEmission==="burst"?q.particleBurstCount:q.particleMaxAlive:Math.ceil(p.amount*(p.kind==="fog"?.12:.6));
}
export const stageEffectUsesTexture = (p: StageEffectSettings) => ["rain", "snow", "fog"].includes(p.kind) && !!p.textureAssetId;
export const stageEffectTextureIds=(p:StageEffectSettings)=>[...new Set([p.textureAssetId,...stageParticleBurstTextureIds(p.particleBursts)].filter((v):v is string=>!!v))];
export const stageEffectRenderedTextureIds=(p:StageEffectSettings)=>[...new Set((!["rain","snow","fog"].includes(p.kind)?[]:p.particleMotion==="custom"&&p.particleEmission==="sequence"?(readStageParticleBursts(p.particleBursts)??[]).filter(r=>r.enabled).map(r=>stageParticleBurstTexture(p,r.extras)):[p.textureAssetId]).filter((v):v is string=>!!v))];
export function validStageEffect(value: unknown): value is StageEffectSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as StageEffectSettings;
  if (Object.keys(DEFAULT_STAGE_EFFECT).some(k => !Object.hasOwn(p, k)) || Object.keys(p).some(k => !Object.hasOwn(STAGE_EFFECT_PARAMETERS, k))) return false;
  const timing = stageEffectTiming(p),length=stageEffectLength(p)-(p.delay??0);
  return typeof p.enabled === "boolean" && typeof p.loop === "boolean" && (STAGE_EFFECT_KINDS as readonly unknown[]).includes(p.kind)
    && ["back", "front"].includes(p.placement) && ["normal", "screen", "multiply"].includes(p.blend)
    && typeof p.color === "string" && /^#[0-9a-f]{6}$/iu.test(p.color)
    && Object.entries(bounds).every(([key, [min, max]]) => { const n = p[key as keyof typeof bounds]; return n === undefined ? optionalKeys.includes(key as typeof optionalKeys[number]) : typeof n === "number" && Number.isFinite(n) && n >= min && n <= max; })
    && Number.isInteger(p.layer) && Number.isInteger(p.seed)
    && (p.particleMaxAlive===undefined||Number.isInteger(p.particleMaxAlive)) && (p.particleBurstCount===undefined||Number.isInteger(p.particleBurstCount))
    && (p.particleEmission===undefined||["legacy","continuous","burst","sequence"].includes(p.particleEmission))
    && validStageParticleBursts(p.particleBursts)&&(p.particleEmission!=="sequence"||!!readStageParticleBursts(p.particleBursts))
    && (p.particleEnd===undefined||p.particleEnd==="cut"||p.particleEnd==="drain")
    && (p.textureAssetId === undefined || typeof p.textureAssetId === "string" && /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(p.textureAssetId))
    && STAGE_PARTICLE_BOOLEAN_KEYS.every(key=>p[key]===undefined||typeof p[key]==="boolean")
    && validStageParticleSpace(p)
    && validStageParticleLifeCurves(p)
    && STAGE_PARTICLE_LIFE_COLOR_KEYS.every(key=>p[key]===undefined||typeof p[key]==="string"&&/^#[0-9a-f]{6}$/iu.test(p[key]))
    && STAGE_PARTICLE_LIFE_EASING_KEYS.every(key=>p[key]===undefined||(STAGE_PARTICLE_LIFE_EASINGS as readonly unknown[]).includes(p[key]))
    && (p.particleColorMode===undefined||p.particleColorMode==="tint"||p.particleColorMode==="replace")
    && stageParticleSettings(p).particleRotationMin<=stageParticleSettings(p).particleRotationMax
    && stageParticleSettings(p).particleSpinMin<=stageParticleSettings(p).particleSpinMax
    && (p.particleMotion === undefined || p.particleMotion === "legacy" || p.particleMotion === "custom")
    && stageParticleSettings(p).particleSizeMin <= stageParticleSettings(p).particleSizeMax
    && stageParticleSettings(p).particleSpeedMin <= stageParticleSettings(p).particleSpeedMax
    && (p.handoff === undefined || p.handoff === "replace" || p.handoff === "crossfade")
    && (p.fadeIn !== undefined || p.fadeOut !== undefined ? stageEffectRepeats(p) || timing.fadeIn + timing.fadeOut <= length : p.fade <= length / 2)
    && (!p.loop || p.kind !== "flash" || p.duration >= 1000);
}
export function stageEffectError(p: Readonly<Record<string, unknown>>): string | undefined {
  const allowed = ["action", ...Object.values(STAGE_EFFECT_PARAMETERS)];
  if (Object.keys(p).some(key => !allowed.includes(key))) return "舞台效果不能包含镜头构图或未知参数";
  if (p.effectLayer === undefined || p.effectKind === undefined) return "请选择舞台效果图层和种类";
  for (const key of ["effectEnabled", "effectLoop",...STAGE_PARTICLE_BOOLEAN_KEYS.map(key=>STAGE_EFFECT_PARAMETERS[key])]) if (p[key] !== undefined && ![true, false, "true", "false"].includes(p[key] as boolean | string)) return `${key}需为true或false`;
  const value=readStageEffect(p),particles=stageParticleSettings(value);
  if(!validStageParticleBursts(value.particleBursts)||value.particleEmission==="sequence"&&!readStageParticleBursts(value.particleBursts))return "爆发表需1–8次，时间0–30000ms且按整数严格递增，数量1–120整数；本次方向±180°、偏移±100%、范围1–200%；本次颜色#RRGGBB、大小10–300%、不透明度0–100%、速度0–300%、寿命100–60000ms；独立纹理需稳定素材ID，旋转及风力需在标注范围且最小值不超过最大值，独立摆动及五项生命曲线也需有效，潜伏参数同样校验";
  if(!validStageParticleSpace(value))return "粒子参照需为舞台或角色；跟随方式需为local或world，角色绑定需有效站位标识，偏移范围为−100%到100%";
  if(!validStageParticleLifeCurves(value))return "生命多点曲线需2–8个节点，首尾为0%和100%，相邻至少1%，数值、颜色与逐段缓动需有效";
  if(particles.particleSizeMin>particles.particleSizeMax||particles.particleSpeedMin>particles.particleSpeedMax)return "粒子大小和速度的最小值不能大于最大值";
  if(particles.particleRotationMin>particles.particleRotationMax||particles.particleSpinMin>particles.particleSpinMax)return "粒子初始旋转和自转速度的最小值不能大于最大值";
  return validStageEffect(value) ? undefined : "舞台效果参数无效：一轮100–30000ms；有限演出淡入与淡出之和不能超过可播放时长；延迟及淡入出0–30000ms，衔接0–10000ms；发射频率0.1–60，数量与上限为1–120整数；图层1–4，颜色#RRGGBB，素材使用稳定标识";
}
export function readStageEffect(p: Readonly<Record<string, unknown>>): StageEffectSettings {
  const out = { ...DEFAULT_STAGE_EFFECT };
  for (const key of Object.keys(STAGE_EFFECT_PARAMETERS) as (keyof StageEffectSettings)[]) {
    const v = p[STAGE_EFFECT_PARAMETERS[key]]; if (v === undefined) continue;
    const value = times.has(key) ? milliseconds(v) : key === "enabled" || key === "loop" || (STAGE_PARTICLE_BOOLEAN_KEYS as readonly string[]).includes(key) ? v === true || v === "true" : key in bounds ? typeof v === "number" ? v : typeof v === "string" && /^-?\d+(?:\.\d+)?$/u.test(v) ? Number(v) : NaN : v;
    (out as unknown as Record<string, unknown>)[key] = value;
  }
  return out;
}
export function stageEffectParameters(value: StageEffectSettings): Record<string, string> {
  return { action: "effect", ...Object.fromEntries((Object.keys(STAGE_EFFECT_PARAMETERS) as (keyof StageEffectSettings)[]).filter(key => value[key] !== undefined && !((key.endsWith("Curve")||key==="particleTargetSlot"||key==="particleBursts") && value[key] === "")).map(key => [STAGE_EFFECT_PARAMETERS[key], `${value[key]}${times.has(key) ? "ms" : ""}`])) };
}
export const stageEffectEqual = (a: StageEffectSettings, b: StageEffectSettings) => {
  const left = { ...a, ...stageEffectTiming(a),...stageParticleSettings(a) }, right = { ...b, ...stageEffectTiming(b),...stageParticleSettings(b) };
  return (Object.keys(STAGE_EFFECT_PARAMETERS) as (keyof StageEffectSettings)[]).every(key => left[key] === right[key]);
};
export function stageEffectOpacity(p: StageEffectSettings, elapsed: number, reduced = false) {
  if (!p.enabled || reduced && p.kind === "flash") return 0;
  if (reduced) return p.opacity / 100;
  const { delay, fadeIn, fadeOut } = stageEffectTiming(p), t = elapsed - delay;
  const repeats=stageEffectRepeats(p),length=stageEffectLength(p)-delay;
  if (t < 0 || !repeats && t >= length) return 0;
  const phase = (p.loop ? t % p.duration : t) / p.duration;
  const envelope = Math.max(0, Math.min(1, fadeIn ? t / fadeIn : 1, repeats || !fadeOut ? 1 : (length - t) / fadeOut));
  return p.opacity / 100 * envelope * (p.kind === "flash" ? Math.sin(Math.PI * phase) : 1);
}
/** Deterministic per layer; never consumes the game's random state. */
export function stageEffectParticle(seed: number, index: number) { let n = ((seed + 1) * 1664525 + (index + 1) * 1013904223) >>> 0; const next = () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; return { x: next(), y: next(), speed: .65 + next() * .7, size: .65 + next() * .7, phase: next(), rotation:next(), spin:next(), sway:next() }; }

/** Optional controls keep the exact legacy renderer until custom motion is enabled. */
export function stageParticleSettings(p: StageEffectSettings): Required<StageParticleSettings> {
  const fog=p.kind==="fog";
  return {
    ...stageParticleLifeSettings(p),...stageParticleSpaceSettings(p),
    particleEmission:p.particleEmission??"legacy",particleBursts:p.particleBursts??"",particleRate:p.particleRate??8,particleMaxAlive:p.particleMaxAlive??60,particleBurstCount:p.particleBurstCount??24,particlePrewarm:p.particlePrewarm??false,particleEnd:p.particleEnd??"drain",
    particleRotationEnabled:p.particleRotationEnabled??false,particleAlignDirection:p.particleAlignDirection??!fog,particleRotation:p.particleRotation??0,
    particleRotationMin:p.particleRotationMin??0,particleRotationMax:p.particleRotationMax??0,particleSpinMin:p.particleSpinMin??0,particleSpinMax:p.particleSpinMax??0,
    particleSwayEnabled:p.particleSwayEnabled??false,particleSwayAmplitude:p.particleSwayAmplitude??3,particleSwayPeriod:p.particleSwayPeriod??4000,
    particleWindEnabled:p.particleWindEnabled??false,particleWindX:p.particleWindX??3,particleWindY:p.particleWindY??0,particleGust:p.particleGust??0,particleGustPeriod:p.particleGustPeriod??6000,
    particleMotion:p.particleMotion??"legacy",particleTravelDuration:p.particleTravelDuration??(fog?12000:p.kind==="rain"?2200:8500),
    particleDirection:p.particleDirection??(fog?90:p.angle),particleDistance:p.particleDistance??(fog?200:130),
    emitterX:p.emitterX??(fog?0:50),emitterY:p.emitterY??(fog?50:0),emitterWidth:p.emitterWidth??(fog?30:110),emitterHeight:p.emitterHeight??(fog?100:4),
    particleSizeMin:p.particleSizeMin??65,particleSizeMax:p.particleSizeMax??135,particleSpeedMin:p.particleSpeedMin??65,particleSpeedMax:p.particleSpeedMax??135
  };
}
export function stageParticleRegion(p:StageEffectSettings){const q=stageParticleSettings(p);return {x:(q.emitterX-q.emitterWidth/2)*10,y:(q.emitterY-q.emitterHeight/2)*5.625,width:q.emitterWidth*10,height:q.emitterHeight*5.625};}
/** Prepared per cue. Per-frame sampling reuses settings and seeded particles. */
export function createStageParticleSampler(p:StageEffectSettings){
  const q=stageParticleSettings(p),distance=q.particleDistance*5.625;
  const baseWind={enabled:q.particleWindEnabled,x:q.particleWindX,y:q.particleWindY,gust:q.particleGust,period:q.particleGustPeriod};
  const omega=2*Math.PI/(q.particleGustPeriod/1000),gustPhase=(p.seed*.61803398875%1)*2*Math.PI;
  const emission=stageParticleEmits(p),count=stageParticleCount(p),interval=1000/q.particleRate;
  const sequence=emission&&q.particleEmission==="sequence",schedule=sequence?createStageParticleBurstSchedule(q.particleBursts,q.particleMaxAlive):undefined;
  const prepare=(look:ReturnType<typeof stageParticleBurstGeometry>)=>({...look,region:{x:(q.emitterX+look.offsetX-look.width/2)*10,y:(q.emitterY+look.offsetY-look.height/2)*5.625,width:look.width*10,height:look.height*5.625},dx:Math.sin(look.direction*Math.PI/180),dy:Math.cos(look.direction*Math.PI/180)}),baseGeometry=prepare(stageParticleBurstGeometry(q)),geometries=sequence?(readStageParticleBursts(q.particleBursts)??[]).map(r=>prepare(stageParticleBurstGeometry(q,r.look))):[];
  const lifeSampler=(textureAssetId:string|undefined,style?:import("./stage-particle-bursts").StageParticleBurstStyle,lifeSettings:StageParticleLifeSettings&{color:string}=p)=>createStageParticleLifeSampler(p.particleMotion==="custom"?{...lifeSettings,...(!textureAssetId?{particleColorMode:"replace" as const}:{})}:{color:p.color},style?.colorEnabled?{color:style.color,mode:style.colorMode,texture:!!textureAssetId}:undefined),sampleLife=lifeSampler(p.textureAssetId);
  const styles=sequence?(readStageParticleBursts(q.particleBursts)??[]).map(r=>{const e=r.extras,rotation=e?.rotationOverride?{enabled:e.rotationEnabled,align:e.alignDirection,base:e.rotation,min:e.rotationMin,max:e.rotationMax,spinMin:e.spinMin,spinMax:e.spinMax}:{enabled:q.particleRotationEnabled,align:q.particleAlignDirection,base:q.particleRotation,min:q.particleRotationMin,max:q.particleRotationMax,spinMin:q.particleSpinMin,spinMax:q.particleSpinMax},wind=e?.windOverride?{enabled:e.windEnabled,x:e.windX,y:e.windY,gust:e.gust,period:e.gustPeriod}:baseWind,textureAssetId=stageParticleBurstTexture(p,e),lifeSettings=stageParticleBurstLifeSettings(p,r.life),sway=stageParticleBurstSway(r,q);return {style:r.style,rotation,wind,sway:sway.override?sway:{enabled:q.particleSwayEnabled,amplitude:q.particleSwayAmplitude,period:q.particleSwayPeriod},textureAssetId,sampleLife:lifeSampler(textureAssetId,r.style,lifeSettings),sampleMotion:createStageParticleMotionLifeSampler(lifeSettings)};}):[];
  const sampleMotion=createStageParticleMotionLifeSampler(p.particleMotion==="custom"?p:{color:p.color});
  // Cache by visible slot, never by the unbounded emission sequence.
  const particles=new Map<number,ReturnType<typeof stageEffectParticle>&{event:number;speedFactor:number;sizeFactor:number;spinRate:number;startRotation:number}>();
  // An explicit life phase is an authoring sample: a fixed cohort at the same
  // normalized age, independent of spawn timing. It is never a story setting.
  return (index:number,elapsed:number,lifePhase?:number)=>{
    const inspecting=lifePhase!==undefined;
    const time=Math.max(0,elapsed-(p.delay??0));
    const scheduleTime=q.particleEmission==="continuous"&&!p.loop?Math.min(time,p.duration-interval*1e-9):time;
    const entry=!inspecting?schedule?.(index,time):undefined;
    const event=entry?.event??(!inspecting&&emission&&q.particleEmission==="continuous"?index+Math.floor((scheduleTime/interval-index)/count)*count:index);
    const birth=entry?.birth??(emission&&q.particleEmission==="continuous"?event*interval:0);
    const geometry=entry?geometries[entry.stage]??baseGeometry:baseGeometry,{region,dx,dy}=geometry;
    let a=particles.get(index);
    if(!a||a.event!==event){const raw=stageEffectParticle(p.seed,event);a={...raw,event,speedFactor:(q.particleSpeedMin+(q.particleSpeedMax-q.particleSpeedMin)*(raw.speed-.65)/.7)/100,sizeFactor:(q.particleSizeMin+(q.particleSizeMax-q.particleSizeMin)*(raw.size-.65)/.7)/100,spinRate:q.particleSpinMin+(q.particleSpinMax-q.particleSpinMin)*raw.spin,startRotation:q.particleRotationMin+(q.particleRotationMax-q.particleRotationMin)*raw.rotation};particles.set(index,a);}
    const tuning=entry?styles[entry.stage]:undefined,style=tuning?.style,baseLife=q.particleTravelDuration/a.speedFactor,lifetime=style?.lifeEnabled?style.lifetime:baseLife,speed=style?.speedEnabled?style.speed/100:1;
    const phase=inspecting?Math.max(0,Math.min(1,lifePhase!)):emission?(time-birth)/lifetime:(time/baseLife+a.phase)%1,age=phase*lifetime/1000;
    const alive=inspecting||!emission||(!sequence||!!entry&&entry.stage>=0)&&elapsed>=(p.delay??0)&&(sequence||q.particleEmission==="burst"||q.particlePrewarm||event>=0)&&phase>=0&&phase<1&&(sequence||p.loop||q.particleEmission==="burst"||q.particleEnd==="drain"||time<p.duration);
    const swayValues=tuning?.sway,sway=(swayValues?.enabled??q.particleSwayEnabled)?(swayValues?.amplitude??q.particleSwayAmplitude)*5.625*.5*(Math.sin(a.sway*2*Math.PI+age/((swayValues?.period??q.particleSwayPeriod)/1000)*2*Math.PI)-Math.sin(a.sway*2*Math.PI)):0;
    const windClock=inspecting?age:time/1000;
    const wind=tuning?.wind??baseWind,windOmega=tuning?2*Math.PI/(wind.period/1000):omega;
    const windTime=wind.enabled?age+wind.gust/100/windOmega*(Math.cos(windOmega*(windClock-age)+gustPhase)-Math.cos(windOmega*windClock+gustPhase)):0;
    const motion=(tuning?.sampleMotion??sampleMotion)(phase),rotationValues=tuning?.rotation,spinRate=rotationValues?rotationValues.spinMin+(rotationValues.spinMax-rotationValues.spinMin)*a.spin:a.spinRate,spin=motion.rotation===undefined?spinRate*age:motion.rotation*lifetime/1000;
    const rotation=(rotationValues?.enabled??q.particleRotationEnabled)?((rotationValues?.align??q.particleAlignDirection)?-geometry.direction:0)+(rotationValues?.base??q.particleRotation)+(rotationValues?rotationValues.min+(rotationValues.max-rotationValues.min)*a.rotation:a.startRotation)+spin:p.kind==="fog"?0:-geometry.direction;
    const life=(tuning?.sampleLife??sampleLife)(phase),travel=distance*motion.distance*(lifetime/baseLife)*speed;
    return {x:region.x+a.x*region.width+dx*travel+dy*sway+wind.x*10*windTime,y:region.y+a.y*region.height+dy*travel-dx*sway+wind.y*5.625*windTime,
      birth:(p.delay??0)+(emission?birth:(Math.floor(time/q.particleTravelDuration*a.speedFactor+a.phase)-a.phase)*q.particleTravelDuration/a.speedFactor),burstStage:entry?.stage,alive,
      size:a.sizeFactor*life.scale*(style?.sizeEnabled?style.size/100:1),speed:a.speedFactor*motion.speed*speed,phase,rotation,opacity:alive?life.opacity*(style?.opacityEnabled?style.opacity/100:1):0,color:life.color,colorMatrix:life.colorMatrix,textureAssetId:tuning?tuning.textureAssetId:p.textureAssetId};
  };
}
/** Pure convenience sampler for authoring and verification. */
export function stageParticlePosition(p:StageEffectSettings,index:number,elapsed:number){return createStageParticleSampler(p)(index,elapsed);}
