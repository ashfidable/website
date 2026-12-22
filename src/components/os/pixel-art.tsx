import type { CSSProperties } from "react";

/** Colours shared by the icons and the garden, one letter each. */
const ink: Record<string, string> = {
  k: "#2a1f3d",
  w: "#fff8ec",
  l: "#cfc4d8",
  r: "#e5484d",
  R: "#c7353f",
  y: "#ffd166",
  g: "#5fc26d",
  G: "#2f8f55",
  b: "#3f6fe0",
  B: "#2c4fb0",
  o: "#f0963c",
  O: "#c96f22",
  p: "#f7b3b8",
  s: "#eef1f6",
  S: "#b9c1cf",
  c: "#5ee6d0",
  n: "#8a5a3c",
};

const mirror = (rows: string[]) => rows.map((row) => row + row.split("").reverse().join(""));

const art = {
  blog: [
    "................",
    "..kkkkkkkkkkkk..",
    ".kbBwwwwwwwwwwk.",
    ".kbBwwwwwwggwwk.",
    ".kbBwggwwgGgwwk.",
    ".kbBwgGgwGgwwwk.",
    ".kbBwwgGGwwwwwk.",
    ".kbBwwwwGwwwwwk.",
    ".kbBwwwwGwwwwwk.",
    ".kbBwwwwwwwwwwk.",
    ".kbBwlllllllwwk.",
    ".kbBwwwwwwwwwwk.",
    ".kbBwlllllwwwwk.",
    ".kbBwwwwwwwwwwk.",
    "..kkkkkkkkkkkk..",
    "................",
  ],
  snippets: mirror([
    "........",
    "........",
    "...www..",
    "..www...",
    "..ww....",
    "..ww....",
    "..ww....",
    ".ww....y",
    ".ww....y",
    "..ww....",
    "..ww....",
    "..ww....",
    "..www...",
    "...www..",
    "........",
    "........",
  ]),
  tools: mirror([
    "........",
    "........",
    "....kkkk",
    "...kk...",
    "...kk...",
    ".kkkkkkk",
    "krrrrrrr",
    "krRRRRRR",
    "krRRRRRy",
    "kkkkkkky",
    "krRRRRRy",
    "krRRRRRR",
    "krRRRRRR",
    ".kkkkkkk",
    "........",
    "........",
  ]),
  settings: mirror([
    "........",
    "......ss",
    "..ss..ss",
    ".sssssss",
    ".sssssss",
    "..ssssss",
    "..ssss..",
    "ssssss..",
    "SSSSSS..",
    "..SSSS..",
    "..SSSSSS",
    ".SSSSSSS",
    ".SSSSSSS",
    "..SS..SS",
    "......SS",
    "........",
  ]),
  cats: mirror([
    "........",
    ".oo.....",
    ".ooo....",
    ".opoo...",
    ".oppoooo",
    ".ooooooO",
    ".ooooOoO",
    ".ooooooo",
    "OOokkooo",
    ".ookwooo",
    "OOokkooo",
    ".opoowwp",
    ".ooowwwk",
    "..oowkkw",
    "...ooooo",
    "........",
  ]),
  terminal: [
    "................",
    "................",
    "................",
    "...cc...........",
    "...ccc..........",
    "....ccc.........",
    ".....ccc........",
    "......ccc.......",
    ".....ccc........",
    "....ccc.........",
    "...ccc..........",
    "...cc...wwwwww..",
    "........wwwwww..",
    "................",
    "................",
    "................",
  ],
  search: [
    "................",
    "....kkkkk.......",
    "...kwwwwwk......",
    "..kwwccccwk.....",
    ".kwwcccccwwk....",
    ".kwccccccccwk...",
    ".kwccccccccwk...",
    ".kwccccccccwk...",
    ".kwwccccccwwk...",
    "..kwwccccwwk....",
    "...kwwwwwwkk....",
    "....kkkkkkook...",
    "..........kook..",
    "...........kook.",
    "............kk..",
    "................",
  ],
  coffee: [
    ".....l...l......",
    "......l...l.....",
    ".....l...l......",
    "................",
    "..kkkkkkkkkk....",
    "..knnnnnnnnkkk..",
    "..kwwwwwwwwkwwk.",
    "..kwrrwrrwwk.wk.",
    "..kwrrrrrwwk.wk.",
    "..kwwrrrwwwk.wk.",
    "..kwwwrwwwwkwwk.",
    "..kwwwwwwwwkkk..",
    "..klwwwwwwlk....",
    "...kkkkkkkk.....",
    "................",
    "................",
  ],
} satisfies Record<string, string[]>;

export type PixelName = keyof typeof art;

/** Horizontal runs of one colour become one rect. */
function runs(rows: string[]) {
  return rows.flatMap((row, y) =>
    [...row.matchAll(/([^.])\1*/g)].map((run) => ({
      x: run.index,
      y,
      width: run[0].length,
      fill: ink[run[1]],
    })),
  );
}

export function PixelArt({ name, className }: { name: PixelName; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" className={className}>
      {runs(art[name]).map((run) => (
        // A hair taller than its row, or fractional sizes leave seams between them.
        <rect key={`${run.x}-${run.y}`} height={1.04} {...run} />
      ))}
    </svg>
  );
}

const digits: Record<string, string[]> = {
  "0": [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
  "1": ["..#.", ".##.", "..#.", "..#.", "..#.", "..#.", ".###"],
  "2": [".##.", "#..#", "...#", "..#.", ".#..", "#...", "####"],
  "3": ["###.", "...#", "...#", ".##.", "...#", "...#", "###."],
  "4": ["#..#", "#..#", "#..#", "####", "...#", "...#", "...#"],
  "5": ["####", "#...", "###.", "...#", "...#", "#..#", ".##."],
  "6": [".##.", "#...", "###.", "#..#", "#..#", "#..#", ".##."],
  "7": ["####", "...#", "..#.", "..#.", ".#..", ".#..", ".#.."],
  "8": [".##.", "#..#", "#..#", ".##.", "#..#", "#..#", ".##."],
  "9": [".##.", "#..#", "#..#", ".###", "...#", "...#", ".##."],
  ":": [".", ".", "#", ".", "#", ".", "."],
};

/** The home screen clock, drawn on the same grid as everything else in the garden. */
export function PixelClock({ time, className }: { time: string; className?: string }) {
  let x = 0;
  const cells: { x: number; y: number }[] = [];
  for (const char of time) {
    const glyph = digits[char];
    if (!glyph) continue;
    glyph.forEach((row, y) =>
      row.split("").forEach((cell, column) => {
        if (cell === "#") cells.push({ x: x + column, y });
      }),
    );
    x += glyph[0].length + 1;
  }
  return (
    <svg
      viewBox={`0 0 ${Math.max(1, x - 1)} 7`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill="currentColor"
      className={className}
    >
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} width={1.04} height={1.04} {...cell} />
      ))}
    </svg>
  );
}

/** Things that grow when you tap the grass. Rows are drawn from the bottom up as they grow. */
export const plants = {
  tulip: ["r.r.r", "rrrrr", "rrrrr", ".rRr.", "..G..", "G.G..", "GGG.G", "..GGG", "..G.."],
  daisy: [".w.w.", "wwyww", ".yyy.", "wwyww", ".w.w.", "..G..", "G.G..", ".GG.G", "..GG."],
  sunflower: [
    "..yyy..",
    ".yynyy.",
    "yynnnyy",
    ".yynyy.",
    "..yyy..",
    "...G...",
    "GG.G...",
    ".GGG.GG",
    "...GGG.",
    "...G...",
    "...G...",
  ],
  bluebell: [
    "..G...",
    ".bGb..",
    ".b.Gb.",
    "bBb.b.",
    "...GbB",
    "..G...",
    "G.G..",
    ".GG...",
    "..G...",
  ],
  mushroom: ["..rrr..", ".rwrrr.", "rrrrwrr", "RwRRRRR", "..www..", "..wlw..", "..www.."],
  pumpkin: [
    "....G....",
    "...GG....",
    ".oooOooo.",
    "oOkoOokOo",
    "oOooOooOo",
    "oOkkkkkOo",
    ".ooOOOoo.",
  ],
} satisfies Record<string, string[]>;
export type PlantName = keyof typeof plants;

export function drawArt(
  context: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  visible = rows.length,
) {
  for (let row = 0; row < visible; row++) {
    const source = rows[row];
    for (let column = 0; column < source.length; column++) {
      const color = ink[source[column]];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(x + column, y + row, 1, 1);
    }
  }
}

export const pixelated: CSSProperties = { imageRendering: "pixelated" };
