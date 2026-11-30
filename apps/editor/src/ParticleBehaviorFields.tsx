import {particleBehaviorForm} from "./stage-particle-behavior";
import type {StageParticleSettings} from "@world-studio/story-core";
import {STAGE_PARTICLE_BEHAVIOR_BOUNDS} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export function ParticleBehaviorFields({form,onChange,fields}:{form:StageEffectForm;onChange:(f:StageEffectForm)=>void;fields:readonly (readonly [keyof typeof STAGE_PARTICLE_BEHAVIOR_BOUNDS,string,number?])[]}){return <div className="effect-values">{fields.map(([key,label,step])=><label key={key}>{label.replace(/^粒子/u,"")}<input type="number" aria-label={label} min={STAGE_PARTICLE_BEHAVIOR_BOUNDS[key][0]} max={STAGE_PARTICLE_BEHAVIOR_BOUNDS[key][1]} step={step??1} value={form[key]} onChange={e=>onChange({...form,[key]:e.target.value})}/></label>)}</div>;}

export function ParticleBehaviorStarter({label,form,onChange,starters}:{label:string;form:StageEffectForm;onChange:(f:StageEffectForm)=>void;starters:readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]}){return <select aria-label={label} value="" onChange={e=>{const starter=starters.find(s=>s.name===e.target.value);if(starter)onChange(particleBehaviorForm(form,starter.settings));}}><option value="">{label.replace(/^粒子/u,"选择")}</option>{starters.map(s=><option value={s.name} key={s.name}>{s.icon} {s.name}</option>)}</select>;}
