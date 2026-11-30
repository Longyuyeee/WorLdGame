import { createContext,useContext,useReducer,useState,type Dispatch,type SetStateAction } from "react";
/** Object/word scoped view choices live only for this appearance editing session. */
export const ReadingReuseViewContext=createContext<Map<string,unknown>|null>(null);
export function useReadingReuseView<T>(key:string,initial:T):[T,Dispatch<SetStateAction<T>>]{
 const memory=useContext(ReadingReuseViewContext),[fallback,setFallback]=useState(initial),[,render]=useReducer(v=>v+1,0);
 if(!memory)return [fallback,setFallback];
 if(!memory.has(key))memory.set(key,initial);
 return [memory.get(key) as T,next=>{const old=memory.get(key) as T;memory.set(key,typeof next === "function"?(next as (value:T)=>T)(old):next);render();}];
}
