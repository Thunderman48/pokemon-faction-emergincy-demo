// Main-thread side of the bake worker: one request at a time; newer requests replace older ones.
import type { BakeRequest, BakeResult, PatchRequest, TracedThing, TraceRequest } from './bake';
import type { Chunk } from './terrain';
import type { PackId } from '../packs/types';

type Listener = (fraction: number, label: string) => void;

export class BakeClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, { resolve: (r: never) => void; reject: (e: Error) => void; progress: Listener }>();

  constructor() {
    this.worker = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => {
      const msg = e.data as { id: number; progress?: number; label?: string; result?: unknown; error?: string };
      const p = this.pending.get(msg.id);
      if (!p) return;
      if (msg.progress !== undefined) p.progress(msg.progress, msg.label ?? '');
      else if (msg.error) { this.pending.delete(msg.id); p.reject(new Error(`Art bake failed: ${msg.error}`)); }
      else if (msg.result) { this.pending.delete(msg.id); p.resolve(msg.result as never); }
    };
    this.worker.onerror = (e) => {
      for (const p of this.pending.values()) p.reject(new Error(`Art worker error: ${e.message}`));
      this.pending.clear();
    };
  }

  private ask<T>(msg: object, progress: Listener = () => {}): Promise<T> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (r: never) => void, reject, progress });
      this.worker.postMessage({ id, ...msg });
    });
  }
  bake(req: BakeRequest, progress: Listener): Promise<BakeResult> { return this.ask({ req }, progress); }
  /** Matches: the chunks to show again after trees fell or buildings changed. */
  patch(patch: PatchRequest): Promise<Chunk[]> { return this.ask({ patch }); }
  /** A new match on the map painted last: it is as it was at the start again. */
  reset(): Promise<void> { return this.ask({ reset: true }); }
  /** One building, bush or rock, drawn on its own. */
  trace(pack: PackId, T: number, q: TraceRequest): Promise<TracedThing> { return this.ask({ trace: { pack, T, q } }); }
}
