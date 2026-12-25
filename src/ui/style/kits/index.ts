// Twelve UI styles to choose from (owner, 2026-12-25: more diverse than colours). Each draws a match screen and a menu.
import { battleStyle } from './battle';
import { cardStyle } from './card';
import { compactStyle } from './compact';
import { consoleStyle } from './console';
import { dexStyle } from './dex';
import { gameboyStyle } from './gameboy';
import { Kit, kitReady, type Style } from './kit';
import { pcStyle } from './pc';
import { slantStyle } from './slant';
import { storyStyle } from './story';
import { touchStyle } from './touch';
import { warStyle } from './war';
import { watchStyle } from './watch';
export const STYLES: Style[] = [battleStyle, touchStyle, slantStyle, compactStyle, storyStyle, dexStyle, watchStyle, cardStyle, pcStyle, warStyle, consoleStyle, gameboyStyle];
/** One style's screen as a canvas of w × h real pixels. */
export async function styleScreen(id: string, what: 'match' | 'menu', w: number, h: number): Promise<HTMLCanvasElement> { await kitReady(); const k = new Kit(w, h); (STYLES.find((s) => s.id === id) ?? STYLES[0])[what](k); return k.g.canvas; }
export { pics } from './kit';
