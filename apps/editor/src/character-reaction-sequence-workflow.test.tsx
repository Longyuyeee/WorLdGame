import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import type { StoryMotion } from "@world-studio/story-language";
import { CharacterReactionSequence } from "./CharacterReactionSequence";
import { BUILTIN_MOTION_PRESETS } from "./motion-presets";

it("copies and deletes individual reactions, enforces six items and previews the selected item",()=>{
 const preview=vi.fn();
 function Host(){const [motion,setMotion]=useState<StoryMotion>(BUILTIN_MOTION_PRESETS.find(p=>p.name === "左右回应与强调")!.motion);return <CharacterReactionSequence motion={motion} onChange={setMotion} onPreview={preview}/>;}
 render(<Host/>);
 fireEvent.click(screen.getByRole("button",{name:"编辑第2段反应：点头"}));fireEvent.click(screen.getByRole("button",{name:"试看这一段"}));expect(preview).toHaveBeenLastCalledWith(1);
 for(let i=0;i<3;i++)fireEvent.click(screen.getByRole("button",{name:"复制这一段"}));
 expect(preview).toHaveBeenLastCalledWith(4);expect(screen.getByRole("button",{name:"复制这一段"})).toBeDisabled();expect(screen.getByRole("button",{name:"添加一段反应"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"删除这一段"}));expect(screen.getByRole("button",{name:"添加一段反应"})).toBeEnabled();
 fireEvent.click(screen.getByRole("button",{name:"预览完整编排"}));expect(preview).toHaveBeenLastCalledWith(null);
});
