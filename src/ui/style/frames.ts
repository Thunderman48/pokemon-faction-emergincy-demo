// Window designs for the UI style catalogue (owner, 2026-12-24: the UI style comes before the screens). Each is a tiny
// pixel tile given by its corner and stretched from there, the way the Pokémon games and PokéRogue do it. Drawn for this
// game; real tiles were only studied for how they are built (research/RTS-Polish.md).
//
// Letters: . nothing, o outline, f frame, i inner line, b body, d body's darker tone,
//          L frame edge that catches the light (lighter at the top and left, darker at the bottom and right),
//          D body, but the darker tone along the bottom.
export interface Corners { tl: string[]; tr?: string[]; bl?: string[]; br?: string[] }
export interface Design {
  id: string;
  /** Large tile (windows) and small tile (buttons, slots, rows). */
  win: Corners; btn: Corners;
  /** The title: a plain line, or a band across the top. */
  title: 'plain' | 'band';
  /** List rows: words only, or each on its own plate. */
  row: 'words' | 'plate';
  /** What the chosen row does: an arrow, a filled row, a bright edge, or all others going darker. */
  chosen: 'arrow' | 'fill' | 'edge' | 'dim';
  /** How solid the window's body is over the map. */
  solid?: number;
  /** The colour sets (palettes.ts) that suit it, in the catalogue's order: A, B, C… */
  sets: string[];
}

export const DESIGNS: Design[] = [
  { id: 'thick', title: 'plain', row: 'words', chosen: 'arrow', sets: ['redInk', 'blueInk', 'tealInk', 'goldInk', 'purpleInk', 'greyInk'],
    win: { tl: ['..oooooo', '.offffff', 'offfffff', 'offffiii', 'offfiddd', 'offfidbb', 'offfidbb', 'offfidbb'] }, btn: { tl: ['.ooo', 'offf', 'ofbb', 'ofbb'] } },
  { id: 'thin', title: 'plain', row: 'words', chosen: 'fill', sets: ['redInk', 'blueInk', 'tealInk', 'goldInk', 'greenInk', 'greyInk'],
    win: { tl: ['..oooooo', '.offffff', 'offddddd', 'ofdbbbbb', 'ofdbbbbb', 'ofdbbbbb', 'ofdbbbbb', 'ofdbbbbb'] }, btn: { tl: ['.ooo', 'obbb', 'obbb', 'obbb'] } },
  { id: 'double', title: 'plain', row: 'words', chosen: 'arrow', sets: ['slateWhite', 'blueWhite', 'redCream', 'greenWhite', 'brownCream'],
    win: { tl: ['..ffffff', '.fbbbbbb', 'fbbfffff', 'fbfbbbbb', 'fbfbbbbb', 'fbfbbbbb', 'fbfbbbbb', 'fbfbbbbb'] }, btn: { tl: ['.fff', 'fbbb', 'fbbb', 'fbbb'] } },
  { id: 'border', title: 'plain', row: 'words', chosen: 'arrow', sets: ['redWhite', 'blueWhite', 'greenWhite', 'slateWhite', 'goldCream', 'purpleWhite'],
    win: { tl: ['..oooooo', '.oLLLLLL', 'oLffffff', 'oLffffff', 'oLffiiii', 'oLffibbb', 'oLffibbb', 'oLffibbb'] }, btn: { tl: ['.ooo', 'oLLL', 'oLbb', 'oLbb'] } },
  { id: 'square', title: 'plain', row: 'words', chosen: 'fill', sets: ['slateWhite', 'blueWhite', 'redWhite', 'tealWhite', 'brownCream'],
    win: { tl: ['oooooooo', 'offfffff', 'ofiiiiii', 'ofibbbbb', 'ofibbbbb', 'ofibbbbb', 'ofibbbbb', 'ofibbbbb'] }, btn: { tl: ['oooo', 'oiii', 'oibb', 'oibb'] } },
  { id: 'bars', title: 'band', row: 'plate', chosen: 'edge', sets: ['tealInk', 'blueInk', 'redInk', 'goldInk'],
    win: { tl: ['dddddddd', 'dddddddd', 'dddddddd', 'dddddddd', 'dddddddd', 'dddddddd', 'dddddddd', 'dddddddd'] }, btn: { tl: ['bbbb', 'bbbb', 'bbbb', 'bbbb'] }, solid: 0.92 },
  { id: 'glass', title: 'plain', row: 'words', chosen: 'arrow', sets: ['whiteNavy', 'blueInk', 'goldInk', 'whiteBlack'], solid: 0.84,
    win: { tl: ['.ooooooo', 'offfffff', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb'] }, btn: { tl: ['.ooo', 'offf', 'ofbb', 'ofbb'] } },
  { id: 'plates', title: 'band', row: 'plate', chosen: 'fill', sets: ['brownCream', 'slateWhite', 'greenCream', 'blueWhite', 'redCream'],
    win: { tl: ['..oooooo', '.obbbbbb', 'obbbbbbb', 'obbbbbbb', 'obbbbbbb', 'obbbbbbb', 'obbbbbbb', 'obbbbbbb'] }, btn: { tl: ['.bbb', 'bbbb', 'bbbb', 'bbbb'] } },
  { id: 'flat', title: 'band', row: 'plate', chosen: 'fill', sets: ['blueNavy', 'redInk', 'greenInk', 'slateWhite', 'goldInk'],
    win: { tl: ['..DDDDDD', '.DDDDDDD', 'DDDDDDDD', 'DDDDDDDD', 'DDDDDDDD', 'DDDDDDDD', 'DDDDDDDD', 'DDDDDDDD'] }, btn: { tl: ['.DDD', 'DDDD', 'DDDD', 'DDDD'] } },
  { id: 'cut', title: 'band', row: 'plate', chosen: 'edge', sets: ['greyInk', 'blueNavy', 'greenInk', 'goldInk', 'redInk'],
    win: { tl: ['.....ooo', '....offf', '...ofbbb', '..ofbbbb', '.ofbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb'], tr: ['oooooooo', 'fffffffo', 'bbbbbbfo', 'bbbbbbfo', 'bbbbbbfo', 'bbbbbbfo', 'bbbbbbfo', 'bbbbbbfo'], bl: ['ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'ofbbbbbb', 'offfffff', 'oooooooo'], br: ['bbbbbbfo', 'bbbbbbfo', 'bbbbbbfo', 'bbbbbfo.', 'bbbbfo..', 'bbbfo...', 'fffo....', 'ooo.....'] },
    btn: { tl: ['..oo', '.obb', 'obbb', 'obbb'], tr: ['oooo', 'bbbo', 'bbbo', 'bbbo'], bl: ['obbb', 'obbb', 'obbb', 'oooo'], br: ['bbbo', 'bbbo', 'bbo.', 'oo..'] } },
];

/** The whole tile, `2 * corner + 2` wide; each pixel a letter, with L and D settled by which side they are on:
 *  h light edge, s dark edge, b body, d darker body. */
export function tile(c: Corners): string[] {
  const n = c.tl.length, N = n * 2 + 2, flipX = (r: string[]) => r.map((q) => [...q].reverse().join('')), flipY = (r: string[]) => [...r].reverse();
  const tr = c.tr ?? flipX(c.tl), bl = c.bl ?? flipY(c.tl), br = c.br ?? flipX(flipY(c.tl)), out: string[] = [];
  for (let y = 0; y < N; y++) {
    let row = '';
    for (let x = 0; x < N; x++) {
      const top = y <= n, left = x <= n, j = top ? Math.min(y, n - 1) : Math.max(0, y - n - 2), i = left ? Math.min(x, n - 1) : Math.max(0, x - n - 2);
      let p = (top ? (left ? c.tl : tr) : left ? bl : br)[j][i];
      if (p === 'L') p = Math.min(x, y) <= Math.min(N - 1 - x, N - 1 - y) ? 'h' : 's';
      if (p === 'D') p = y >= N - 2 ? 'd' : 'b';
      row += p;
    }
    out.push(row);
  }
  return out;
}
