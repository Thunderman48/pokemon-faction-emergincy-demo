// Random maps are worked out off the main thread (a second or two on an iPad), so the menus stay smooth.
import { buildMatchMap, type MatchMap } from '../sim/mapGen';

self.onmessage = (e: MessageEvent<{ id: number; map: MatchMap }>) => {
  const d = buildMatchMap({ parties: [] }, e.data.map);
  (self as unknown as Worker).postMessage({ id: e.data.id, def: { ...d, map: d.map.toData() } });
};
