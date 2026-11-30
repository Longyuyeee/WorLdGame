import {expect,it} from "vitest";
import {DEFAULT_WEB_READING_MOTION_TIMING as timing,defaultWebLayoutMotionCue as cue,defaultWebPlayerSkin,isWebReadingMotionTiming,isWebPlayerSkin,applyWebPlayerAppearance,createProjectTemplate,DEFAULT_WEB_PLAYER_APPEARANCE,saveProject,loadProject,readWebPlayerAppearance} from "./index";
it("accepts legacy rules and validates context, replay, deadlines and impossible intervals strictly",()=>{
 expect(isWebReadingMotionTiming(timing)).toBe(true);
 for(const context of ["any","first","continuation","speaker-change","narration"])for(const until of ["condition","next-line","speaker-change","text-ready","page-read"])expect(isWebReadingMotionTiming({...timing,context,until,replay:"speaker"})).toBe(true);
 for(const patch of [{context:"choice"},{context:null},{context:undefined},{until:"forever"},{until:undefined},{when:"text-ready",until:"text-ready"},{when:"page-read",until:"page-read"},{when:"page-read",until:"text-ready"},{delay:100}])expect(isWebReadingMotionTiming({...timing,...patch})).toBe(false);
});
it("round trips new rules through global, role, local and saved rule-only ensemble layers",()=>{
 const policy={...timing,context:"speaker-change" as const,when:"text-ready" as const,replay:"speaker" as const,until:"next-line" as const},skin={...defaultWebPlayerSkin(),readingObjects:{name:{motion:{emphasis:cue("emphasis","glow")},motionTiming:policy}},readingSpeakerPerformances:[{speakerId:null,value:{tracks:[{target:"dialogue" as const,phases:{},timing:policy}]}}],readingLinePerformances:[{sceneId:"scene_a",textId:"text_a",value:{tracks:[{target:"name" as const,phases:{},timing:policy}]}}],readingEnsemblePresets:[{id:"readingensemble_context",name:"换人规则",tracks:[{target:"name" as const,phases:{},timing:policy}]}]};
 expect(isWebPlayerSkin(skin)).toBe(true);const project=applyWebPlayerAppearance(createProjectTemplate("台词关系","reading-context-595"),{...DEFAULT_WEB_PLAYER_APPEARANCE,skin});expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(skin);
 expect(isWebPlayerSkin({...skin,readingEnsemblePresets:[{...skin.readingEnsemblePresets[0]!,tracks:[{target:"name",phases:{},timing:{...policy,context:"bad"}}]}]})).toBe(false);
});
