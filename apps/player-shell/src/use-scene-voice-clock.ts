import { useEffect, useRef, useState, type RefObject } from 'react';
import type { SceneVoiceMarker } from '@world-studio/story-core';

interface MarkerEvent {
  readonly index: number;
  readonly marker: SceneVoiceMarker;
}

const noEvents: readonly MarkerEvent[] = [];

/** Follow the native recording clock, including when output is muted. */
export function useSceneVoiceClock(
  owner: string | undefined,
  markers: readonly SceneVoiceMarker[] | undefined,
  voices: RefObject<Map<string, HTMLAudioElement>>,
  active: boolean
) {
  const definitions = useRef(markers);
  definitions.current = markers;
  const cursor = useRef<{element: HTMLAudioElement; fired: Set<number>} | null>(null);
  const [events,setEvents] = useState<{owner: string; events: readonly MarkerEvent[]}>();
  const hasMarkers = !!markers?.length;
  useEffect(() => {
    if (!owner || !hasMarkers || !active) return;
    let frame = 0;
    const sample = () => {
      const element = voices.current.get('voice');
      if (element?.dataset.sceneVoiceOwner === owner) {
        if (cursor.current?.element !== element) {
          const offset = Number(element.dataset.sceneVoiceSkipBefore ?? -1);
          cursor.current = {element,fired:new Set(definitions.current?.flatMap((marker,index)=>marker.at<=offset?[index]:[]))};
        }
        const fired = cursor.current.fired;
        if ((!element.paused || element.ended) && !element.seeking && !element.error && element.readyState >= 2) {
          const now = element.currentTime * 1000;
          const due = definitions.current?.flatMap((marker,index) => marker.at <= now && !fired.has(index) ? [{index,marker}] : [])
            .sort((a,b) => a.marker.at - b.marker.at) ?? [];
          if (due.length) {
            due.forEach(({index}) => fired.add(index));
            setEvents(current => ({owner,events:[...(current?.owner===owner?current.events:noEvents),...due]}));
          }
        }
        if (element.ended || element.error || fired.size === definitions.current?.length) return;
      }
      frame = requestAnimationFrame(sample);
    };
    frame = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(frame);
  }, [owner,hasMarkers,voices,active]);
  return events?.owner === owner ? events?.events ?? noEvents : noEvents;
}
