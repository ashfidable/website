import { hex, type Rgb } from "./surface";

/** Colours shared by the icons and the garden, one letter each. */
export const ink: Record<string, string> = {
  k: "#2a1f3d",
  w: "#fff8ec",
  W: "#ffffff",
  l: "#cfc4d8",
  L: "#9d8fb5",
  r: "#ef5b5f",
  R: "#c7353f",
  y: "#ffd166",
  Y: "#e0a030",
  g: "#6fd07a",
  G: "#2f8f55",
  b: "#4f82ee",
  B: "#2c4fb0",
  o: "#f6a24a",
  O: "#cf7422",
  p: "#f9bfc4",
  P: "#e58797",
  s: "#eef1f6",
  S: "#b9c1cf",
  D: "#7f8aa3",
  c: "#6fe8d6",
  C: "#2ea296",
  n: "#a5714f",
  N: "#6b4332",
};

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
  lily: ["...w...", "..pwp..", ".pwywp.", "GGpppGG", ".GGGGG."],
  pumpkin: [
    "....G....",
    "...GG....",
    ".oooOooo.",
    "oOkoOokOo",
    "oOooOooOo",
    "oOkkkkkOo",
    ".ooOOOoo.",
  ],
  snowman: [
    "...kkk...",
    "...kkk...",
    "..kkkkk..",
    "...www...",
    "..wkwkw..",
    "..wwoww..",
    "...rrrr..",
    "N.wwwwrN.",
    ".NwwkwwN.",
    ".wwwwwww.",
    ".swwkwws.",
    "..sssss..",
  ],
  present: ["..y.y..", "...y...", "rrryrrr", "RRRyRRR", "rrryrrr", "yyyyyyy", "rrryrrr", "RRRyRRR"],
  "candy cane": [".wrr.", "r..ww", "w...r", "....w", "...rr", "...ww", "...rr", "...ww", "...rr"],
  "little fir": [
    "...y...",
    "...w...",
    "..wGG..",
    "..ggG..",
    ".wwrGG.",
    ".gggGG.",
    "wwggGGG",
    "gygggrG",
    "...N...",
  ],
} satisfies Record<string, string[]>;
export type PlantName = keyof typeof plants;
export const plantInk: Record<string, Rgb> = Object.fromEntries(
  Object.entries(ink).map(([key, value]) => [key, hex(value)]),
);

export function drawArt(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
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
