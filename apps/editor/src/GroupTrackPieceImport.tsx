import {useEffect,useRef,useState} from 'react';
import {CHARACTER_TRACK_RECIPE_BYTES,importCharacterTrackRecipe,type CharacterTrackRecipe} from './character-track-recipes';

export function GroupTrackPieceImport({onImport}:{onImport:(recipe:CharacterTrackRecipe)=>void}) {
 const serial=useRef(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>()=>{serial.current++;},[]);
 return <div className='group-composer-import'><label>从其他人物或工程导入配方<input aria-label='导入组合动作配方' type='file' accept='.json,.worldtrackrecipe.json,application/json' disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;const request=++serial.current;setBusy(true);setError('');try{if(file.size>CHARACTER_TRACK_RECIPE_BYTES)throw Error('轨道配方文件最大64KB。');const recipe=importCharacterTrackRecipe(await file.text());if(request===serial.current)onImport(recipe);}catch(e){if(request===serial.current)setError((e as Error).message);}finally{if(request===serial.current)setBusy(false);}}}/></label>{busy && <p role='status'>正在读取动作配方…</p>}{error && <p role='alert'>{error}</p>}</div>;
}
