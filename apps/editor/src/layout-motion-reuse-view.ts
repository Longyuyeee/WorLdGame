import { useReducer,useState,type Dispatch,type SetStateAction } from "react";
export function useLayoutMotionReuseView<T>(memory:Map<string,unknown>|undefined,key:string,initial:T):[T,Dispatch<SetStateAction<T>>]{
 const [fallback,setFallback]=useState(initial),[,render]=useReducer(v=>v+1,0);
 if(!memory)return [fallback,setFallback];
 if(!memory.has(key))memory.set(key,initial);
 return [memory.get(key) as T,next=>{const old=memory.get(key) as T;memory.set(key,typeof next === "function"?(next as (value:T)=>T)(old):next);render();}];
}
