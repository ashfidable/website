import { BLACK, dither, hex, mix, noise, Surface, WHITE, type Rgb } from "./surface";

/** A bulb that's painted dim into the scene and blinks on top of it. */
export type Bulb = { x: number; y: number; color: string; phase: number };

const bulbColors = ["#ff5d5d", "#ffd166", "#6fe08a", "#6fb4ff", "#ff9ad5"];
const bulb = (x: number, y: number, index: number): Bulb => ({
  x: Math.round(x),
  y: Math.round(y),
  color: bulbColors[index % bulbColors.length],
  phase: (index * 2.4) % 6.3,
});

export function snowTones(dark: boolean, base: Rgb, accent: Rgb) {
  return dark
    ? {
        bright: mix([232, 240, 255], base, 0.08),
        lit: mix(mix([200, 214, 250], base, 0.2), accent, 0.06),
        shade: mix(mix([128, 146, 204], base, 0.32), accent, 0.08),
      }
    : {
        bright: WHITE,
        lit: [240, 246, 254] as Rgb,
        shade: mix([182, 206, 236], accent, 0.1),
      };
}

/** Curtains of northern light, rippling sideways and fading up. Returns how bright a spot is. */
export function aurora(x: number, y: number, width: number, horizon: number) {
  let glow = 0;
  for (const [level, drift, tall] of [
    [0.5, 0, 0.42],
    [0.27, 2.1, 0.26],
  ]) {
    const across = (x / width) * 6 + drift;
    const hem =
      horizon * (level + Math.sin(across) * 0.09 + Math.sin(across * 2.7 + drift) * 0.035);
    const up = (hem - y) / (horizon * tall);
    if (up < 0 || up > 1) continue;
    // Rises quickly from the hem, then trails off into the dark.
    const body = Math.min(1, up / 0.16) * (1 - up) ** 1.4;
    const folds = 0.5 + noise(x / 4, drift * 9) * 0.6;
    const patch = Math.min(1, Math.max(0, noise(x / 70 + drift * 3, 4) * 1.9 - 0.35));
    glow = Math.max(glow, body * folds * patch);
  }
  return glow;
}

/** The big fir by the house, with a star, baubles, and presents underneath. */
export function christmasTree(
  surface: Surface,
  x: number,
  y: number,
  size: number,
  dark: boolean,
  snow: ReturnType<typeof snowTones>,
): Bulb[] {
  const leaf: Rgb = dark ? [36, 104, 78] : [58, 146, 92];
  const bulbs: Bulb[] = [];
  const tier = Math.round(size / 5);
  surface.rect(x - 1, y - 4, 4, 5, hex(dark ? "#5a3a3c" : "#8a5a3c"));
  for (let row = 0; row < size - 4; row++) {
    const step = row % tier;
    const half = Math.round(row * 0.34 * (0.6 + (0.4 * step) / (tier - 1)));
    const top = y - size + row;
    for (let across = -half; across <= half; across++) {
      const rough = noise((x + across) / 2, top / 2);
      const snowy = step < 2 + rough * 2 && rough > 0.4 && row > 2;
      surface.set(
        x + across,
        top,
        snowy
          ? across > half * 0.3
            ? snow.shade
            : snow.bright
          : step === tier - 1 || across > half * 0.45
            ? mix(leaf, BLACK, 0.32)
            : rough > 0.6
              ? mix(leaf, WHITE, 0.16)
              : leaf,
      );
    }
    // Strings of lights hang in swags, one across the foot of each tier.
    if (step === tier - 2 && half > 2)
      for (let across = -half + 1; across < half; across += 3)
        bulbs.push(
          bulb(x + across, top - Math.round((across / half) ** 2 * 2), bulbs.length + row),
        );
  }
  const gold = hex("#ffd166");
  surface.rect(x - 2, y - size - 1, 5, 1, gold);
  surface.rect(x, y - size - 3, 1, 5, gold);
  surface.rect(x - 1, y - size - 2, 3, 3, hex("#fff3c4"));
  if (dark) surface.glow(x, y - size, 11, 11, gold, 0.28);
  if (dark) surface.glow(x, y - 1, size * 0.62, 7, gold, 0.16);
  for (const [left, wide, tall, box, ribbon] of [
    [-16, 7, 6, "#e0525a", "#ffd166"],
    [-8, 5, 4, "#5b8def", "#fff8ec"],
    [6, 8, 5, "#4fae74", "#ffd166"],
    [15, 5, 7, "#b58ae6", "#fff8ec"],
  ] as const) {
    const color = dark ? mix(hex(box), BLACK, 0.18) : hex(box);
    surface.rect(x + left, y - tall + 2, wide, tall, color);
    surface.rect(x + left, y + 1, wide, 1, mix(color, BLACK, 0.3));
    surface.rect(x + left + (wide >> 1), y - tall + 2, 1, tall, hex(ribbon));
    surface.rect(x + left + (wide >> 1) - 1, y - tall + 1, 1, 1, hex(ribbon));
    surface.rect(x + left + (wide >> 1) + 1, y - tall + 1, 1, 1, hex(ribbon));
  }
  return bulbs;
}

/** Snow on the cottage, a wreath on its door, and lights along the eaves. */
export function snowyCottage(
  surface: Surface,
  x: number,
  y: number,
  snow: ReturnType<typeof snowTones>,
): Bulb[] {
  const at = (color: Rgb, left: number, up: number, width: number, height: number) =>
    surface.rect(x + left, y - up, width, height, color);
  for (let row = 0; row < 9; row++) {
    const left = 6 - Math.round(row * 0.6);
    const width = 24 + Math.round(row * 0.6) * 2;
    for (let across = 0; across < width; across++) {
      const column = left + across;
      // The gable pokes out of the roof, so its snow comes separately.
      if (Math.abs(column - 17.5) < row - 3) continue;
      const depth = 5.5 + noise(column / 2.2, 5) * 4;
      if (row > depth) continue;
      at(row > depth - 1.4 ? snow.shade : snow.bright, column, 25 - row, 1, 1);
    }
  }
  for (let row = 0; row < 8; row++) {
    at(snow.bright, 16 - row, 21 - row, 2, 1);
    at(row % 3 ? snow.lit : snow.shade, 18 + row, 21 - row, 2, 1);
  }
  at(snow.bright, 24, 33, 7, 2);
  at(snow.shade, 25, 31, 2, 1);
  for (const left of [4, 25]) at(snow.bright, left, 5, 7, 1);
  at(snow.bright, -1, 0, 14, 1);
  at(snow.bright, 23, 0, 14, 1);
  const leaf = hex("#3f9a5c");
  at(leaf, 16, 8, 4, 4);
  at(hex(surface.get(x + 20, y - 3)[0] > 60 ? "#4f9d8c" : "#2f6d70"), 17, 7, 2, 2);
  at(hex("#ef5b5f"), 17, 5, 2, 1);
  return Array.from({ length: 12 }, (_, index) =>
    bulb(x + index * 3.1, y - 12 + (index % 2), index),
  ).filter(({ x: left }) => left < x + 10 || left > x + 25);
}

/** Lights wound through the big tree at the edge of the screen. */
export function treeLights(
  surface: Surface,
  crown: { x: number; y: number; r: number }[],
  next: () => number,
) {
  return crown.flatMap(({ x, y, r }, index) => {
    const turn = next() * Math.PI * 2;
    const spot = bulb(x + Math.cos(turn) * r * 0.6, y + Math.sin(turn) * r * 0.6, index);
    const inside = spot.x >= 0 && spot.x < surface.width - 1 && spot.y > 0;
    return inside && surface.data[(spot.y * surface.width + spot.x) * 4 + 3] ? [spot] : [];
  });
}

/** Unlit bulbs, for the frames when they're off. */
export function paintBulbs(surface: Surface, bulbs: Bulb[], dark: boolean) {
  for (const { x, y, color } of bulbs) {
    surface.set(x, y, mix(hex(color), BLACK, dark ? 0.35 : 0.12));
    if (dark && dither(x, y) > 0.5) surface.set(x, y - 1, mix(hex(color), BLACK, 0.6), 0.5);
  }
}

export const santaHat = ["...ww", "..rr.", ".rrrr", "wwwww"];

/** Santa, his sleigh and three reindeer, small enough to cross the moon. */
export const sleigh = [
  "...........................n.n.......",
  "..r...............n.n.......nn.n.n...",
  ".rwr...n.n.........nn........nn.nn...",
  ".wrr....nn....nnnnnnnr..nnnnnnn..nnr.",
  "rrrr.r.nnnr...nnnnn.....nnnnn...nnn..",
  "Rrrrrr.nnn....n...n....n....n..n..n..",
  "RRRRRy.n..n...........................",
  ".y..y................................",
  "yyyyyy...............................",
];
