import {fireEvent,screen} from '@testing-library/react';
import {expect} from 'vitest';
export function pickLayoutObject(id:string){
 fireEvent.click(screen.getByRole('button',{name:'选择编辑对象'}));
 const dialog=screen.getByRole('dialog',{name:'选择页面编辑对象'}),button=Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-object-selection]')).find(row=>row.dataset.objectSelection===id);
 expect(button).toBeDefined();expect(button).toBeVisible();fireEvent.click(button!);
}
