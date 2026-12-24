// The random map of the next match: worked out in a worker, then ready to preview, paint ahead and play.
import type { MatchRules } from '../sim/game';
import { GameMap, type MapData } from '../sim/map';
import { buildMatchMap, mapId, type MatchMap } from '../sim/mapGen';
import type { SceneDef } from '../sim/scene';

export type MatchDef = ReturnType<typeof buildMatchMap>;
let worker: Worker | null = null, next = 1;
const waiting = new Map<number, { o: MatchMap; done: (d: MatchDef) => void }>();

/** Builds a map. Each call gives a fresh copy: a match cuts its trees and mines its rocks. */
export function makeMap(o: MatchMap): Promise<MatchDef> {
  if (!worker) {
    try {
      worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; def: Omit<MatchDef, 'map'> & { map: MapData } }>) => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.done({ ...e.data.def, map: GameMap.fromData(e.data.def.map) } as MatchDef); };
    } catch { return Promise.resolve(buildMatchMap({ parties: [] }, o)); }
  }
  return new Promise((res, rej) => {
    const id = next++, w = worker!;
    waiting.set(id, { o, done: res });
    // (no worker here after all: work them out on the spot)
    w.onerror = (e) => { console.error(e.message); worker = null; const all = [...waiting.values()]; waiting.clear(); for (const q of all) { try { q.done(buildMatchMap({ parties: [] }, q.o)); } catch (x) { rej(x as Error); } } };
    w.postMessage({ id, map: o });
  });
}
export const withRules = (d: SceneDef, rules: MatchRules): SceneDef => ({ ...d, rules });
export { mapId };
