import { webLayoutMotionOffsets,webLayoutMotionPoseAt,type WebLayoutMotionCue,type WebLayoutMotionEffect } from "@world-studio/project-domain";

export function layoutMotionFrames(cue: WebLayoutMotionCue | WebLayoutMotionEffect): Keyframe[] {
  const distance = cue.strength * .4, scale = 1 + cue.strength / 1000;
  switch (cue.preset) {
    case "custom": {
      const custom = cue.custom; if (!custom) return [];
      if(custom.curve || Object.values(custom.tracks).some(r=>r?.via || r?.easings)){const route=webLayoutMotionOffsets(custom),offsets=custom.path === "roundtrip"?[...route.map(p=>p/2),...route.slice(0,-1).reverse().map(p=>1-p/2)]:route;return offsets.map(offset=>{const p=webLayoutMotionPoseAt(custom,offset),t=custom.tracks;return {offset,...(t.x || t.y?{translate:`${p.x}% ${p.y}%`}:{}),...(t.rotate || t.scale?{transformOrigin:`${custom.origin?.x ?? 50}% ${custom.origin?.y ?? 50}%`}:{}),...(t.rotate?{rotate:`${p.rotate}deg`}:{}),...(t.scale?{scale:String(p.scale/100)}:{}),...(t.opacity?{opacity:p.opacity/100}:{}),...(t.brightness?{filter:`brightness(${p.brightness/100})`}:{})};});}
      const frame = (end: "from" | "to"): Keyframe => {
        const t = custom.tracks, result: Keyframe = {};
        if(t.rotate || t.scale)result.transformOrigin=`${custom.origin?.x ?? 50}% ${custom.origin?.y ?? 50}%`;
        if (t.x || t.y) result.translate = `${t.x?.[end] ?? 0}% ${t.y?.[end] ?? 0}%`;
        if (t.scale) result.scale = String(t.scale[end] / 100);
        if (t.rotate) result.rotate = `${t.rotate[end]}deg`;
        if (t.opacity) result.opacity = t.opacity[end] / 100;
        if (t.brightness) result.filter = `brightness(${t.brightness[end] / 100})`;
        return result;
      };
      return custom.path === "roundtrip" ? [frame("from"), { ...frame("to"), offset: .5 }, frame("from")] : [frame("from"), frame("to")];
    }
    case "fade-out": return [{ opacity: 1 }, { opacity: 1 - cue.strength / 100 }];
    case "sink": return [{ opacity: 1, transform: "translateY(0px)" }, { opacity: 1 - cue.strength / 100, transform: `translateY(${distance}px)` }];
    case "exit-left": case "exit-right": return [{ opacity: 1, transform: "translateX(0px)" }, { opacity: 1 - cue.strength / 100, transform: `translateX(${cue.preset === "exit-left" ? -distance : distance}px)` }];
    case "shrink": return [{ opacity: 1, transform: "scale(1)" }, { opacity: 1 - cue.strength / 100, transform: `scale(${1 - cue.strength / 500})` }];
    case "fade": return [{ opacity: 1 - cue.strength / 100 }, { opacity: 1 }];
    case "rise": return [{ opacity: 1 - cue.strength / 100, transform: `translateY(${distance}px)` }, { opacity: 1, transform: "translateY(0px)" }];
    case "slide-left": case "slide-right": return [{ opacity: 1 - cue.strength / 100, transform: `translateX(${cue.preset === "slide-left" ? -distance : distance}px)` }, { opacity: 1, transform: "translateX(0px)" }];
    case "pop": return [{ transform: `scale(${1 - cue.strength / 500})` }, { transform: `scale(${scale})`, offset: .7 }, { transform: "scale(1)" }];
    case "press": return [{ transform: "scale(1)" }, { transform: `scale(${1 - cue.strength / 600})`, offset: .4 }, { transform: "scale(1)" }];
    case "pulse": return [{ transform: "scale(1)" }, { transform: `scale(${scale})`, offset: .5 }, { transform: "scale(1)" }];
    case "float": case "lift": return [{ transform: "translateY(0px)" }, { transform: `translateY(${-cue.strength * .15}px)`, offset: .5 }, { transform: "translateY(0px)" }];
    case "sway": return [{ transform: "rotate(0deg)" }, { transform: `rotate(${-cue.strength * .06}deg)`, offset: .25 }, { transform: `rotate(${cue.strength * .06}deg)`, offset: .75 }, { transform: "rotate(0deg)" }];
    case "glow": return [{ filter: "brightness(1)" }, { filter: `brightness(${1 + cue.strength / 200})`, offset: .5 }, { filter: "brightness(1)" }];
  }
}


export function composedLayoutMotionFrames(cue: WebLayoutMotionEffect): Keyframe[] {
  return layoutMotionFrames(cue).map(frame => {
    const { transform, ...rest } = frame;
    if (!transform) return rest;
    const text = String(transform), value = text.slice(text.indexOf("(") + 1, -1);
    if (text.startsWith("scale(")) return { ...rest, scale: value };
    if (text.startsWith("rotate(")) return { ...rest, rotate: value };
    return { ...rest, translate: text.startsWith("translateX(") ? `${value} 0px` : `0px ${value}` };
  });
}
