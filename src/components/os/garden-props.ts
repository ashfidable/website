import {
  BLACK,
  clumps,
  hex,
  mix,
  noise,
  smooth,
  Surface,
  tidy,
  WHITE,
  type Clump,
  type Rgb,
} from "./surface";

/** Peaks with a lit face, a shaded face and snow, fading into haze at the foot. */
export function mountains(
  surface: Surface,
  foot: number,
  peaks: { x: number; h: number; slope: number }[],
  tones: { lit: Rgb; shade: Rgb; snow: Rgb; snowShade: Rgb; haze: Rgb },
  light: number,
) {
  const { width } = surface;
  const faces = [tones.shade, tones.lit, tones.snowShade, tones.snow];
  const cells = new Int8Array(width * (foot + 1)).fill(-1);
  const fog = new Float32Array(cells.length);
  for (let x = 0; x < width; x++) {
    const rough = (noise(x / 5, 3) - 0.5) * 5;
    let owner = peaks[0];
    let height = -Infinity;
    for (const peak of peaks) {
      const rise = peak.h - Math.abs(x - peak.x) * peak.slope;
      if (rise > height) [height, owner] = [rise, peak];
    }
    const top = Math.round(foot - Math.max(3, height + rough));
    for (let y = Math.max(0, top); y <= foot; y++) {
      const depth = y - (foot - owner.h);
      // The crest wanders as it comes down, and shade reaches past it into the gullies.
      const crest = owner.x + (noise(y / 7, owner.x) - 0.5) * (6 + depth * 0.5);
      const side = (x - crest) * light;
      const lit = side > noise(x / 9 + owner.x, y / 7) * depth * 0.3;
      const snowline = owner.h * (0.3 + (noise(x / 3, 5) - 0.5) * 0.2);
      const at = y * width + x;
      cells[at] = (depth < snowline ? 2 : 0) + (lit ? 1 : 0);
      fog[at] = smooth((depth / owner.h) * 1.35 - 0.55) * 0.6;
    }
  }
  tidy(cells, width);
  cells.forEach((face, at) => {
    if (face < 0) return;
    surface.set(at % width, Math.floor(at / width), mix(faces[face], tones.haze, fog[at]));
  });
}

export function pine(
  surface: Surface,
  x: number,
  y: number,
  size: number,
  tones: Rgb[],
  light: number,
  snow?: Rgb,
) {
  const [shade, body, shine] = tones;
  const tier = Math.max(3, Math.round(size / 4.5));
  for (let row = 0; row < size; row++) {
    // Each skirt starts a little narrower than the last one ended.
    const step = row % tier;
    // Little ones are stouter, or they'd be bare sticks.
    const half = Math.round(row * (size > 14 ? 0.31 : 0.4) * (0.62 + (0.38 * step) / (tier - 1)));
    for (let across = -half; across <= half; across++) {
      const lit = across * light;
      const edge = step === tier - 1 && size > 14;
      surface.set(
        x + across,
        y - size + row,
        snow && (step === 0 || (step < tier * 0.5 && lit > -half * 0.2))
          ? snow
          : edge || lit < -half * 0.25
            ? shade
            : lit > half * 0.35
              ? shine
              : body,
      );
    }
  }
  surface.rect(x, y, size > 14 ? 2 : 1, 2, mix(shade, BLACK, 0.4));
}

export function tree(
  surface: Surface,
  x: number,
  y: number,
  size: number,
  leaves: Rgb[],
  bark: Rgb,
  light: number,
  next: () => number,
) {
  const trunk = Math.max(2, Math.round(size / 7));
  surface.rect(x, y - Math.round(size * 0.6), trunk, Math.round(size * 0.6) + 1, bark);
  surface.rect(
    light > 0 ? x : x + trunk - 1,
    y - Math.round(size * 0.6),
    1,
    Math.round(size * 0.6) + 1,
    mix(bark, BLACK, 0.35),
  );
  const balls: Clump[] = Array.from({ length: 7 }, (_, index) => {
    const turn = (index / 7) * Math.PI * 2;
    return {
      x: x + trunk / 2 + Math.cos(turn) * size * 0.27 + (next() - 0.5) * 3,
      y: y - size * 0.82 + Math.sin(turn) * size * 0.2,
      r: size * (0.2 + next() * 0.07),
    };
  }).sort((a, b) => a.y - b.y);
  balls.push({ x: x + trunk / 2 + light, y: y - size * 0.86, r: size * 0.25 });
  clumps(surface, balls, leaves, light);
}

/** The cottage. `x` is its left wall and `y` the ground it stands on. */
export function cottage(surface: Surface, x: number, y: number, dark: boolean) {
  const night = (day: string, dusk: string) => hex(dark ? dusk : day);
  const wall = night("#fff3df", "#c2a08f");
  const wallShade = night("#ecd2b4", "#8d6e6c");
  const beam = night("#a86f4c", "#5a3a3c");
  const roof = night("#e8686a", "#9a4150");
  const roofShine = night("#f58e84", "#bb5a60");
  const roofShade = night("#b94456", "#692c43");
  const stone = night("#cdbcb4", "#7a6573");
  const glass = night("#8fd0ff", "#ffd982");
  const glassShine = night("#d8f1ff", "#fff3c4");
  const at = (color: Rgb, left: number, up: number, width: number, height: number) =>
    surface.rect(x + left, y - up, width, height, color);

  // Chimney first: the roof overlaps its foot.
  at(stone, 25, 30, 5, 13);
  at(mix(stone, BLACK, 0.25), 25, 30, 1, 13);
  at(mix(stone, WHITE, 0.25), 24, 31, 7, 2);
  at(mix(stone, BLACK, 0.2), 27, 26, 2, 1);
  at(mix(stone, BLACK, 0.2), 26, 22, 2, 1);

  // Long wall, with timber at the corners and a stone footing.
  at(wall, 2, 13, 32, 13);
  at(wallShade, 2, 13, 32, 2);
  at(beam, 2, 13, 1, 13);
  at(beam, 33, 13, 1, 13);
  at(stone, 2, 2, 32, 2);
  for (let index = 3; index < 33; index += 4) at(mix(stone, BLACK, 0.2), index, 2, 1, 1);

  // Shingles, a course at a time.
  for (let row = 0; row < 12; row++) {
    const left = 6 - Math.round(row * 0.6);
    const width = 24 + Math.round(row * 0.6) * 2;
    for (let across = 0; across < width; across++) {
      const course = row % 3;
      const seam = (across + left + Math.floor(row / 3) * 2) % 4 === 0;
      const color = course === 2 ? roofShade : seam && course === 1 ? roofShade : roof;
      at(
        row === 0 || (course === 0 && (across * 7 + row) % 11 < 3) ? roofShine : color,
        left + across,
        24 - row,
        1,
        1,
      );
    }
  }
  at(roofShade, -1, 12, 38, 1);

  // The gable over the door.
  for (let row = 0; row < 8; row++) {
    at(wall, 17 - row, 20 - row, row * 2 + 2, 1);
    at(roofShine, 16 - row, 20 - row, 2, 1);
    at(roofShade, 18 + row, 20 - row, 2, 1);
  }
  at(wall, 12, 12, 12, 12);
  at(glass, 17, 15, 2, 2);

  at(beam, 14, 10, 8, 10);
  at(night("#4f9d8c", "#2f6d70"), 15, 9, 6, 9);
  at(night("#6cbba6", "#418d8a"), 15, 9, 3, 9);
  at(glass, 16, 7, 4, 2);
  at(hex("#ffd166"), 19, 4, 1, 1);
  at(stone, 13, 1, 10, 1);

  for (const left of [5, 26]) {
    at(beam, left - 1, 10, 7, 7);
    at(glass, left, 9, 5, 5);
    at(glassShine, left, 9, 2, 2);
    at(beam, left + 2, 9, 1, 5);
    at(beam, left, 7, 5, 1);
    at(night("#a86f4c", "#6b4540"), left - 1, 4, 7, 2);
    [0, 2, 4, 6].forEach((bloom, index) =>
      at(hex(index % 2 ? "#ffd166" : "#f0707a"), left - 1 + bloom, 5, 1, 1),
    );
    at(hex("#4f9d5c"), left, 5, 1, 1);
    at(hex("#4f9d5c"), left + 4, 5, 1, 1);
  }
}

export const cat: Record<"maple" | "tundra", { rows: string[]; ink: Record<string, string> }> = {
  maple: {
    rows: [
      "..o...o...",
      "..oo.oo...",
      "..ooooo...",
      "..kokoo...",
      "..owwoo...",
      "...ooo....",
      "..rrrrr...",
      "..worooo..",
      "..wooOoo..",
      "..wooooOo.",
      "..oooOooo.",
      "..wowoooo.",
    ],
    ink: { o: "#f0a04b", O: "#cf7a2c", w: "#fff1dc", k: "#2a1f3d", r: "#c8324f" },
  },
  tundra: {
    rows: [
      "bB..............",
      ".bB.......b...b.",
      "..b.......bb.bb.",
      "..b.......bbbbb.",
      "..bbbbbbbbbykyk.",
      "..bBbBbBbBbbwwb.",
      "..bBbBbBbBbbbb..",
      "..bBbBbBbbbb....",
      "..bbbbwwwbbb....",
      "..bB.bB..bB.bB..",
      "..b..b...b..b...",
      "..w..w...w..w...",
    ],
    ink: { b: "#8a6a54", B: "#3f2e2c", w: "#e3cbae", k: "#1d1522", y: "#e2d25c" },
  },
};
export const inked = (colors: Record<string, string>) =>
  Object.fromEntries(Object.entries(colors).map(([key, value]) => [key, hex(value)]));
