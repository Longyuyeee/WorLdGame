import {stageParticleSettings,stageParticleBurstLook,stageParticleBurstGeometry,stageParticleBurstStyle,stageParticleBurstExtras,stageParticleBurstSway,stageParticleBurstLifeGroup,stageParticleBurstLifeSettings,stageParticleLifePoints,type StageEffectSettings,type StageParticleBurst,type StageParticleLifePart} from '@world-studio/story-core';
export const BURST_BATCH_FIELDS=[
 ['at','发射时间','时间数量','ms',0,30000,1],['count','粒子数量','时间数量','片',1,120,1],
 ['direction','运动方向','布局','°',-180,180,1],['offsetX','横向偏移','布局','%',-100,100,.1],['offsetY','纵向偏移','布局','%',-100,100,.1],['width','发射宽度','布局','%',1,200,.1],['height','发射高度','布局','%',1,200,.1],
 ['color','固定颜色','外观运动','',0,0,1],['size','大小倍率','外观运动','%',10,300,.1],['opacity','透明度倍率','外观运动','%',0,100,.1],['speed','速度倍率','外观运动','%',0,300,.1],['lifetime','寿命基准','外观运动','ms',100,60000,100],
 ['rotation','基础旋转','旋转风摆','°',-180,180,1],['rotationMin','随机初始角度下限','旋转风摆','°',-180,180,1],['rotationMax','随机初始角度上限','旋转风摆','°',-180,180,1],['spinMin','简单自转速度下限','旋转风摆','°/秒',-720,720,1],['spinMax','简单自转速度上限','旋转风摆','°/秒',-720,720,1],
 ['windX','横向风速','旋转风摆','%/秒',-100,100,.1],['windY','纵向风速','旋转风摆','%/秒',-100,100,.1],['gust','阵风强度','旋转风摆','%',0,100,1],['gustPeriod','阵风周期','旋转风摆','ms',500,30000,100],['swayAmplitude','摆动幅度','旋转风摆','%',0,50,.1],['swayPeriod','摆动周期','旋转风摆','ms',200,30000,100]
] as const;
export type BurstBatchField=typeof BURST_BATCH_FIELDS[number][0];
export const burstBatchField=(key:BurstBatchField)=>BURST_BATCH_FIELDS.find(f=>f[0]===key)!;
export function burstResolved(row:StageParticleBurst,base:StageEffectSettings){
 const q=stageParticleSettings(base),look=stageParticleBurstLook(row,q),style=stageParticleBurstStyle(row,base),extras=stageParticleBurstExtras(row,base),inherited=stageParticleBurstExtras({},base),sway=stageParticleBurstSway(row,base);
 return {q,look,style,extras,inherited,geometry:stageParticleBurstGeometry(q,look),rotation:extras.rotationOverride?extras:inherited,wind:extras.windOverride?extras:inherited,sway,swayEffective:sway.override?sway:stageParticleBurstSway({},base)};
}
export function burstFieldState(row:StageParticleBurst,base:StageEffectSettings,key:BurstBatchField):{value:number|string;source:string;retained?:string}{
 const p=burstResolved(row,base),own=(yes:boolean)=>yes?'本次自定':'继承整层',state=(value:number|string,source:string,retained?:number|string)=>({value,source,...(retained===undefined||retained===value?{}:{retained:String(retained)})});
 if(key==='at'||key==='count')return state(row[key],'本次');
 if(key==='direction')return state(p.geometry.direction,own(p.look.directionEnabled),p.look.directionEnabled?undefined:p.look.direction);
 if(key==='offsetX'||key==='offsetY')return state(p.geometry[key],own(p.look.offsetEnabled),p.look.offsetEnabled?undefined:p.look[key]);
 if(key==='width'||key==='height')return state(p.geometry[key],own(p.look.rangeEnabled),p.look.rangeEnabled?undefined:p.look[key]);
 if(key==='color'){const active=p.style.colorEnabled,changing=stageParticleBurstLifeSettings(base,row.life).particleColorLifeEnabled;return state(active?p.style.color:base.color,active?`本次${p.style.colorMode==='replace'?'替换色':'叠乘色'}`:`继承整层${changing?' · 生命变色':''}`,active?undefined:p.style.color);}
 if(key==='size'||key==='opacity'||key==='speed'){const active=p.style[`${key}Enabled`];return state(active?p.style[key]:100,own(active),active?undefined:p.style[key]);}
 if(key==='lifetime')return state(p.style.lifeEnabled?p.style.lifetime:p.q.particleTravelDuration,p.style.lifeEnabled?'本次统一寿命':'继承整层 · 随随机速度变化',p.style.lifeEnabled?undefined:p.style.lifetime);
 if(['rotation','rotationMin','rotationMax','spinMin','spinMax'].includes(key)){const k=key as 'rotation'|'rotationMin'|'rotationMax'|'spinMin'|'spinMax';return state(p.rotation[k],`${own(p.extras.rotationOverride)}${p.rotation.rotationEnabled?'':' · 旋转停用'}`,p.extras.rotationOverride?undefined:p.extras[k]);}
 if(['windX','windY','gust','gustPeriod'].includes(key)){const k=key as 'windX'|'windY'|'gust'|'gustPeriod';return state(p.wind[k],`${own(p.extras.windOverride)}${p.wind.windEnabled?'':' · 风力停用'}`,p.extras.windOverride?undefined:p.extras[k]);}
 const k=key==='swayAmplitude'?'amplitude':'period';return state(p.swayEffective[k],`${own(p.sway.override)}${p.swayEffective.enabled?'':' · 摆动停用'}`,p.sway.override?undefined:p.sway[k]);
}
export const BURST_BATCH_GROUPS=[['enabled','整次启用状态'],['direction','运动方向'],['offset','位置偏移'],['range','发射范围'],['color','固定颜色'],['size','大小倍率'],['opacity','透明度倍率'],['speed','速度倍率'],['life','独立寿命'],['texture','粒子纹理'],['rotation','旋转'],['wind','风力'],['sway','摆动'],['sizeCurve','生命大小'],['opacityCurve','生命透明度'],['colorCurve','生命颜色'],['speedCurve','生命速度'],['spinCurve','生命自转'],['lifeCurves','五项生命变化']] as const;
export type BurstBatchGroup=typeof BURST_BATCH_GROUPS[number][0];
export const BURST_GROUP_PARTS:Partial<Record<BurstBatchGroup,StageParticleLifePart>>={sizeCurve:'size',opacityCurve:'opacity',colorCurve:'color',speedCurve:'speed',spinCurve:'spin'};
export function burstLifeSummary(row:StageParticleBurst,base:StageEffectSettings,part:StageParticleLifePart){const stored=stageParticleBurstLifeGroup(row,base,part),g=stored.override?stored:stageParticleBurstLifeGroup({},base,part),settings=stageParticleBurstLifeSettings(base,row.life);return `${stored.override?'本次自定':'继承整层'} · ${g.enabled?'启用':'停用'} · ${g.mode==='multi'?'多点':'三点'}：${stageParticleLifePoints(settings,part).map(p=>`${p.at}%:${p.value}`).join(' → ')}`;}
export function burstGroupSummary(row:StageParticleBurst,base:StageEffectSettings,group:BurstBatchGroup):string{
 const p=burstResolved(row,base),field=(key:BurstBatchField)=>{const s=burstFieldState(row,base,key);return `${s.value}${burstBatchField(key)[3]}（${s.source}${s.retained===undefined?'':` · 保留 ${s.retained}`}）`;},part=BURST_GROUP_PARTS[group];
 if(part)return burstLifeSummary(row,base,part);if(group==='lifeCurves')return (['size','opacity','color','speed','spin'] as const).map((part,i)=>`${['大小','透明度','颜色','速度','自转'][i]}：${burstLifeSummary(row,base,part)}`).join('\n');
 if(group==='enabled')return row.enabled?'已启用':'已停用';if(group==='texture')return `${p.extras.textureMode==='inherit'?'继承整层':p.extras.textureMode==='builtin'?'内置形状':'本次图片'} · ${p.extras.textureMode==='image'?p.extras.textureAssetId:p.extras.textureMode==='builtin'?'内置':base.textureAssetId??'内置'}${p.extras.textureAssetId?` · 保留 ${p.extras.textureAssetId}`:''}`;
 if(group==='direction')return field('direction');if(group==='offset')return `横${field('offsetX')} / 纵${field('offsetY')}`;if(group==='range')return `${field('width')} × ${field('height')}`;if(group==='life')return field('lifetime');if(group==='rotation')return `${field('rotation')} · 初始 ${p.rotation.rotationMin}～${p.rotation.rotationMax}° · 简单自转 ${p.rotation.spinMin}～${p.rotation.spinMax}°/秒`;
 if(group==='wind')return `${field('windX')} / ${field('windY')} · 阵风 ${p.wind.gust}% / ${p.wind.gustPeriod}ms`;if(group==='sway')return `${field('swayAmplitude')} / ${field('swayPeriod')}`;return group==='color'||group==='size'||group==='opacity'||group==='speed'?field(group):'';
}
