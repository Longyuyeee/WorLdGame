import {expect,it} from 'vitest';
import {createCustomCardCanvas,isCustomCardCanvas,updateCustomCardPartBox} from './web-custom-card-canvas';
import {defaultCustomListCardStyle} from './web-custom-list-presentation';
import {customCardSelectionBounds,moveCustomCardSelection,resizeCustomCardSelection,alignCustomCardSelection,distributeCustomCardSelection} from './web-custom-card-selection';
function fixture(){let c=createCustomCardCanvas(defaultCustomListCardStyle());for(const [part,x,y,width,height] of [['title',10,5,20,10],['description',60,25,15,10],['fields',75,55,20,10]] as const)c=updateCustomCardPartBox(c,part,{x,y,width,height});return c;}
it('moves a selection as one bounded shape, retains distances and leaves unselected and hidden boxes untouched',()=>{
 const c=fixture(),before=JSON.stringify(c),ids=['title','description'] as const,moved=moveCustomCardSelection(c,ids,100,-100);expect(moved.boxes.title).toMatchObject({x:35,y:0});expect(moved.boxes.description).toMatchObject({x:85,y:20});expect(moved.boxes.fields).toBe(c.boxes.fields);expect(moved.boxes.image).toBe(c.boxes.image);expect(JSON.stringify(c)).toBe(before);expect(isCustomCardCanvas(moved)).toBe(true);expect(()=>moveCustomCardSelection(c,ids,NaN,0)).toThrow();
});
it('rescales shared coordinates while respecting every minimum and the card boundary',()=>{
 const c=fixture(),ids=['title','description','fields'] as const,sized=resizeCustomCardSelection(c,ids,999,999);expect(customCardSelectionBounds(sized,ids)).toMatchObject({x:10,y:5,width:90,height:95});expect(isCustomCardCanvas(sized)).toBe(true);expect(sized.boxes.image).toBe(c.boxes.image);const tiny=resizeCustomCardSelection(c,ids,1,1);expect(Math.min(...ids.map(p=>tiny.boxes[p].width))).toBeGreaterThanOrEqual(4);expect(Math.min(...ids.map(p=>tiny.boxes[p].height))).toBeGreaterThanOrEqual(4);expect(isCustomCardCanvas(tiny)).toBe(true);
});
it('aligns against selection, card or active part and distributes three boxes without touching unrelated parts',()=>{
 const c=fixture(),ids=['title','description','fields'] as const;expect(alignCustomCardSelection(c,ids,'left').boxes.description.x).toBe(10);expect(alignCustomCardSelection(c,ids,'right','card').boxes.title.x).toBe(80);expect(alignCustomCardSelection(c,ids,'top','active','description').boxes.fields.y).toBe(25);const x=distributeCustomCardSelection(c,ids,'x'),y=distributeCustomCardSelection(c,ids,'y');expect(x.boxes.description.x).toBe(45);expect(y.boxes.description.y).toBe(30);expect(x.boxes.image).toBe(c.boxes.image);expect(()=>distributeCustomCardSelection(c,['title','description'],'x')).toThrow('三个');const tight=updateCustomCardPartBox(c,'description',{x:11,width:70});expect(()=>distributeCustomCardSelection(tight,ids,'x')).toThrow('超过');
});
