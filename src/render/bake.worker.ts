// Web Worker: bakes art off the main thread so the page never freezes. The painted chunks and occluder
// pages are then compressed to PNG (lossless, so pixel art stays exact): the whole map is painted at the
// start, but only kept compressed in memory, and the view unpacks the chunks near the camera.
import { bake, patch, resetLive, traceThing, transferables, type BakeRequest, type BakeResult, type PatchRequest, type TraceRequest } from './bake';
import type { PackId } from '../packs/types';

const post = (msg: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

async function png(w: number, h: number, data: Uint8ClampedArray): Promise<Blob> {
  const c = new OffscreenCanvas(w, h);
  c.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c.convertToBlob({ type: 'image/png' });
}

/** Replaces chunk and occluder pixels with PNGs, where the browser can encode in a worker. */
async function compress(r: BakeResult, progress: (f: number) => void) {
  if (typeof OffscreenCanvas === 'undefined' || !('convertToBlob' in OffscreenCanvas.prototype)) return;
  const empty = new Uint8ClampedArray(0);
  let done = 0;
  const total = r.chunks.length + r.occPages.length;
  for (const c of r.chunks) {
    c.png = await png(c.w, c.h, c.data);
    c.waterPng = c.water ? await png(c.w, c.h, c.water) : null;
    c.data = empty;
    c.water = null;
    progress(++done / total);
  }
  for (const p of r.occPages) {
    p.png = await png(p.w, p.h, p.data);
    p.data = empty;
    progress(++done / total);
  }
}

type Msg = { id: number; req?: BakeRequest; patch?: PatchRequest; trace?: { pack: PackId; T: number; q: TraceRequest }; reset?: boolean };
self.onmessage = async (e: MessageEvent<Msg>) => {
  const { id, req } = e.data;
  try {
    if (e.data.trace) { const t = traceThing(e.data.trace.pack, e.data.trace.T, e.data.trace.q); post({ id, result: t }, [t.data.buffer as ArrayBuffer]); return; }
    if (e.data.patch) {
      const r = { chunks: patch(e.data.patch), occPages: [] } as unknown as BakeResult;
      await compress(r, () => {});
      post({ id, result: r.chunks }, r.chunks.flatMap((c) => [c.data, c.water]).filter((d) => d && d.byteLength).map((d) => d!.buffer as ArrayBuffer));
      return;
    }
    if (e.data.reset) { resetLive(); post({ id, result: true }); return; }
    if (!req) return;
    const result = bake(req, (fraction, label) => post({ id, progress: fraction * 0.85, label }));
    await compress(result, (f) => post({ id, progress: 0.85 + f * 0.15, label: 'compressing' }));
    post({ id, result }, transferables(result));
  } catch (err) {
    post({ id, error: err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : String(err) });
  }
};
