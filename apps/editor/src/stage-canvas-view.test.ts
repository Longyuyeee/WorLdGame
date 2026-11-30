import { expect,it } from "vitest";
import { FIT_STAGE_CANVAS as fit,focusStageCanvas,panStageCanvas,stageCanvasTransform,zoomStageCanvas } from "./stage-canvas-view";
import { transformCharacterStageGeometry } from "./use-character-stage-geometry";
import { characterPathStagePoint,characterPathStageValue,characterStageArtPoint,characterStageArtValue } from "./character-stage-path";

it("keeps the native point under the cursor fixed while zooming, bounds navigation and reverses screen panning",()=>{
 const zoomed=zoomStageCanvas(fit,2,400,200,{x:300,y:150});expect(zoomed).toEqual({zoom:2,centerX:.625,centerY:.625});const t=stageCanvasTransform(zoomed,400,200);expect(.75*400*t.zoom+t.offsetX).toBe(300);expect(.75*200*t.zoom+t.offsetY).toBe(150);
 expect(panStageCanvas(panStageCanvas(zoomed,40,-20,400,200),-40,20,400,200)).toEqual(zoomed);expect(zoomStageCanvas(fit,99,400,200).zoom).toBe(8);expect(zoomStageCanvas(fit,0,400,200).zoom).toBe(.5);expect(zoomStageCanvas(fit,NaN,400,200)).toBe(fit);expect(panStageCanvas(fit,9999,-9999,400,200)).toMatchObject({centerX:0,centerY:1});
 const wide=zoomStageCanvas(fit,2,600,200,{x:400,y:100},{width:300,height:200}),wideTransform=stageCanvasTransform(wide,600,200,{width:300,height:200});expect(wide.centerX).toBeCloseTo(2/3,5);expect(wideTransform.offsetX+300*2*(.5+100/300)).toBeCloseTo(400,3);expect(focusStageCanvas(fit,{x:400,y:100},600,200,{width:300,height:200}).centerX).toBeCloseTo(5/6,5);
});
it("centres an off-screen edit point without changing zoom and uses normalized centres across viewport sizes",()=>{
 const view={zoom:4,centerX:.5,centerY:.5},focused=focusStageCanvas(view,{x:600,y:-100},400,200);expect(focused).toEqual({zoom:4,centerX:.75,centerY:.25});expect(stageCanvasTransform(focused,800,400)).toEqual({zoom:4,offsetX:-2000,offsetY:-200});expect(focusStageCanvas(view,{x:9999,y:-9999},400,200)).toMatchObject({centerX:1,centerY:0});
});
it("keeps path, pivot and placement coordinate inversion correct through viewport zoom/pan and a rotated camera",()=>{
 const g={path:{originX:80,originY:180,xx:0,xy:.5,yx:-.5,yy:0,stageWidth:960,stageHeight:540,characterWidth:270,characterHeight:480},art:{originX:120,originY:50,xx:1.2,xy:.8,yx:-1.6,yy:2.4},rest:{width:300,height:600,originX:50,originY:100}},view={zoom:3,offsetX:-123,offsetY:42},next=transformCharacterStageGeometry(g,view);
 for(const unit of ["px","stage","character"] as const){const point={x:12.34,y:-7.89},before=characterPathStagePoint(g.path,unit,2,point),after=characterPathStagePoint(next.path,unit,2,point);expect(after.x).toBeCloseTo(before.x*3-123);expect(after.y).toBeCloseTo(before.y*3+42);expect(characterPathStageValue(next.path,unit,2,after)).toEqual(point);}
 const pivot={pivotX:23.45,pivotY:78.91};expect(characterStageArtValue(next.art,characterStageArtPoint(next.art,pivot))).toEqual(pivot);expect(next.rest).toBe(g.rest);expect(next.path.stageWidth).toBe(960);expect(next.path.characterHeight).toBe(480);expect(g.path.originX).toBe(80);
});
