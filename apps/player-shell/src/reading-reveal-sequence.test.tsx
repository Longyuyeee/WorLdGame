import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createGalSettingsApplicationV1 } from "@world-studio/gal-settings";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealGroups, readingRevealRanks, readingRevealSchedule, readingRevealPlan } from "./reading-text-reveal";
import { PlayerShell } from "./PlayerShell";
const base = () => createProjectTemplate("文字编排", "018f08d8-71a1-7bc2-a627-2f4a843ee541");
it("groups complete words, graphemes and ruby without altering source order, and merges sentence punctuation and decimals", () => {
 const text="Hello world, 👨‍👩‍👧‍👦｜月光来信《げっこう》 e\u0301！", units=readingGlyphs(text,"zh-CN")!, groups=readingRevealGroups(units,"word","zh-CN");
 expect(groups.flatMap(row=>units.slice(row.start,row.end))).toEqual(units);expect(groups.map(row=>units.slice(row.start,row.end).map(unit=>unit.text).join("")).slice(0,2)).toEqual(["Hello ","world, 👨‍👩‍👧‍👦"]); expect(groups.some(row=>units.slice(row.start,row.end).some(unit=>unit.annotation))).toBe(true);
 const sentence="甲，乙3.14。？！』\n丙！丁", glyphs=readingGlyphs(sentence,"zh-CN")!;
 expect(readingRevealGroups(glyphs,"sentence").map(row=>glyphs.slice(row.start,row.end).map(unit=>unit.text).join(""))).toEqual(["甲，乙3.14。？！』\n","丙！","丁"]);
 expect(readingRevealGroups([],"word")).toEqual([]);
});
it("supports paired center and edge tiers, reverse and simultaneous scheduling, with duration based on the last finishing group", () => {
 expect(readingRevealRanks(5,"center")).toEqual([2,1,0,1,2]);expect(readingRevealRanks(4,"center")).toEqual([1,0,0,1]);expect(readingRevealRanks(5,"edges")).toEqual([0,1,2,1,0]);
 const text="甲乙丙丁戊",glyphs=readingGlyphs(text,"zh-CN")!,config={effect:"rise" as const,interval:100,duration:300},app=createGalSettingsApplicationV1(base().settings,"web");
 expect(readingRevealPlan(text,glyphs,{...config,order:"reverse"},app,"project")).toMatchObject({offsets:[400,300,200,100,0],duration:700});
 expect(readingRevealPlan(text,glyphs,{...config,order:"center"},app,"project")).toMatchObject({offsets:[200,100,0,100,200],duration:500});
 expect(readingRevealPlan(text,glyphs,{...config,order:"edges"},app,"project")).toMatchObject({offsets:[0,100,200,100,0],duration:500});
 expect(readingRevealPlan(text,glyphs,{...config,order:"together"},app,"project")).toMatchObject({offsets:[0,0,0,0,0],duration:300});
});
it("uses independent group timing and only boundary punctuation, scales speed, caps duration and honors player overrides", () => {
 const text="甲，乙。？！』\n丙！",glyphs=readingGlyphs(text,"zh-CN")!,config={effect:"custom" as const,interval:70,duration:500,group:"sentence" as const,groupInterval:400,rhythm:{comma:140,sentence:320,newline:420}},app=createGalSettingsApplicationV1(base().settings,"web"),plan=readingRevealPlan(text,glyphs,config,app,"project");
 expect(plan.groups!.map(row=>row.at)).toEqual([0,820]);expect(plan.duration).toBe(1320);expect(readingRevealPlan(text,glyphs,config,app,"project",false,2).duration).toBe(660);
 expect(readingRevealPlan(text,glyphs,config,app,"instant").duration).toBe(0);expect(readingRevealPlan(text,glyphs,config,app,"project",true).duration).toBe(0);
 const long="甲。".repeat(300),schedule=readingRevealSchedule(readingGlyphs(long,"zh-CN")!,{...config,groupInterval:2400});expect(schedule.duration).toBeLessThanOrEqual(30000);expect(schedule.groups.at(-1)!.at).toBeGreaterThan(29000);
});
it("renders one delay per word in a muted real player, keeps source text accessible and supports reveal before advance", () => {
 const original=base(),scene=original.scenes[0]!,text="Hello world, moon!";
 const project=applyWebPlayerAppearance({...original,scripts:{[scene.id]:{...original.scripts[scene.id]!,statements:[{id:"line",kind:"narration",textId:"text",text},{id:"end",kind:"end",endingName:"读完了"}]}}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),readingObjects:{text:{reveal:{effect:"custom",interval:70,duration:400,group:"word",order:"reverse",groupInterval:650,rotate:-20,blur:4},textMotion:{effect:"wave",amplitude:2,period:1600,stagger:80}}}}});
 const {container}=render(<PlayerShell project={project} editorPreview={{autoStart:true,readingObject:{target:"text",state:"normal"}}}/>);
 expect(container.querySelector("main")).toHaveAttribute("data-player-muted","true");expect(container.querySelector(".player-reading-accessible")).toHaveTextContent(text);
 const delays=(group:string)=>[...container.querySelectorAll<HTMLElement>(`[data-reading-reveal-group="${group}"]`)].map(el=>el.style.getPropertyValue("--reading-glyph-delay"));
 expect(new Set(delays("0"))).toEqual(new Set(["1300ms"]));expect(new Set(delays("1"))).toEqual(new Set(["650ms"]));expect(new Set(delays("2"))).toEqual(new Set(["0ms"]));expect(container.querySelector('[data-reading-text-motion="wave"] .player-reading-arrival')).not.toBeNull();
 const reader=screen.getByRole("button",{name:"继续下一句"});expect(reader).toHaveAttribute("data-text-ready","false");fireEvent.click(reader);expect(reader).toHaveAttribute("data-text-ready","true");fireEvent.click(reader);expect(screen.getByText("读完了")).toBeVisible();
});
