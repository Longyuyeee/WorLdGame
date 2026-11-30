import {StudioIcon,type StudioIconName} from './studio-icon';
import type {Ref} from 'react';
import './styles/object-editing-tasks.css';

export interface ObjectEditingTask<T extends string=string>{id:T;label:string;icon:StudioIconName;description:string;}
export type ObjectEditingTaskId='content'|'layout'|'style'|'motion'|'conditions'|'reuse';
export const OBJECT_EDITING_TASKS:readonly ObjectEditingTask<ObjectEditingTaskId>[]=[
 {id:'content',label:'内容与动作',icon:'write',description:'修改文字、图片、变量与功能内容。'},
 {id:'layout',label:'位置与尺寸',icon:'appearance',description:'调整位置、尺寸、间距与内部排列。'},
 {id:'style',label:'外观与状态',icon:'assets',description:'调整字体、配色、素材与各个视觉状态。'},
 {id:'motion',label:'动效与触发',icon:'sparkles',description:'选择效果、调整节奏并试看演出。'},
 {id:'conditions',label:'状态与条件',icon:'variables',description:'设置显示、可用与选中条件。'},
 {id:'reuse',label:'保存与复用',icon:'folder',description:'命名保存，选择范围后独立取用。'}
];
export function ObjectEditingTaskBar<T extends string>({tasks,value,onChange,label,objectName,scope,activeButtonRef}:{tasks:readonly ObjectEditingTask<T>[];value:T;onChange:(value:T)=>void;label:string;objectName?:string|undefined;scope?:string|undefined;activeButtonRef?:Ref<HTMLButtonElement>}){
 const current=tasks.find(task=>task.id===value);
 return <div className='object-editing-tasks'>
  <nav className='object-editing-task-nav' aria-label={label}>{tasks.map(task=><button type='button' key={task.id} ref={value===task.id?activeButtonRef:undefined} aria-pressed={value===task.id} data-task={task.id} onClick={()=>onChange(task.id)}><StudioIcon name={task.icon}/><span>{task.label}</span></button>)}</nav>
  <div className='object-editing-task-context' role='note'>{objectName&&<strong>{objectName}</strong>}{scope&&<span>{scope}</span>}<small>{current?.description}</small></div>
 </div>;
}
