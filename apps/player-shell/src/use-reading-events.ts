import {useState} from 'react';
import {advanceReadingEvents,emptyReadingEventState,type ReadingEventSignal,type ReadingEventContext,type ReadingEventUsage,type WebLayoutVariableValues,type WebReadingEvent} from '@world-studio/project-domain';
/** Pure transitions are cached by input, before children render the resulting reading skin. */
export function useReadingEvents(projectId:string,rules:readonly WebReadingEvent[],context:ReadingEventContext,values:WebLayoutVariableValues,signal:ReadingEventSignal|null,timeline:{usage?:ReadingEventUsage},trace:boolean){
 const key=JSON.stringify([projectId,rules,context,values,signal,trace]);
 const [cache,setCache]=useState(()=>({key,projectId,timeline,values,result:advanceReadingEvents(emptyReadingEventState(timeline.usage),rules,context,values,signal,trace?values:undefined)}));
 const sameTimeline=cache.projectId===projectId&&cache.timeline===timeline;
 if(sameTimeline&&cache.key===key)return cache.result;
 const previous=sameTimeline?cache.result.state:emptyReadingEventState(timeline.usage);
 const next={key,projectId,timeline,values,result:advanceReadingEvents(previous,rules,context,values,signal,trace?(sameTimeline?cache.values:values):undefined)};
 setCache(next);
 return next.result;
}
