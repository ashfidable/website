import { drawArt, plantInk, plants, type PlantName } from "./plants";
import { cat, cottage, inked, mountains, pine, tree } from "./garden-props";
import {
  aurora,
  christmasTree,
  paintBulbs,
  reindeer,
  santaHat,
  sleigh,
  snowTones,
  snowyCottage,
  treeLights,
  type Bulb,
} from "./garden-christmas";
import { inPond, layout, type Palette, type Plant } from "./garden-layout";
import {
  BLACK,
  blend,
  clamp,
  clumps,
  css,
  hex,
  mix,
  noise,
  random,
  smooth,
  Surface,
  WHITE,
  type Clump,
  type Rgb,
} from "./surface";

type Canvas = OffscreenCanvas | HTMLCanvasElement;
export type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

const GROW_MS = 900;

function makeCanvas(width: number, height: number): [Canvas, Context] {
  const canvas =
    typeof OffscreenCanvas === "undefined"
      ? Object.assign(document.createElement("canvas"), { width, height })
      : new OffscreenCanvas(width, height);
  return [canvas, canvas.getContext("2d") as Context];
}

function toCanvas(surface: Surface) {
  const [canvas, context] = makeCanvas(surface.width, surface.height);
  context.putImageData(new ImageData(surface.data, surface.width, surface.height), 0, 0);
  return canvas;
}

function skyColors({ base, accent, dark }: Palette): Rgb[] {
  if (dark)
    return [
      mix(base, BLACK, 0.5),
      mix(base, BLACK, 0.28),
      mix(base, BLACK, 0.08),
      mix(base, accent, 0.1),
      mix(base, accent, 0.2),
      mix(base, accent, 0.32),
      mix(base, accent, 0.46),
      mix(base, accent, 0.62),
    ];
  // Blue overhead and the theme's colour at the horizon: blending them in between only makes grey.
  const top = mix([104, 178, 250], accent, 0.24);
  const low = mix(mix(accent, base, 0.35), WHITE, 0.72);
  return [0, 0.14, 0.29, 0.44, 0.6, 0.75, 0.88, 1].map((step) => mix(top, low, step));
}

/** Tufts of grass, far to near: `l`it tips, the `m`iddle of a blade, and `d`ark roots. */
const tufts = [
  ["l.l", ".m."],
  ["l..", "m.l", ".dm"],
  ["..l", "l.m", "md."],
  ["..l..", "l.m.l", "m.m.m", ".ddd."],
  [".l...", ".m..l", "l.m.m", "mdmdm", ".ddd."],
];

/** A rolling silhouette from a few sines, so each layer has its own hills. */
function ridge(seed: number, height: number, roll: number) {
  const next = random(seed);
  const waves = [1, 2.3, 4.7].map((frequency, index) => ({
    frequency: (frequency * (0.8 + next() * 0.4)) / roll,
    phase: next() * Math.PI * 2,
    size: height / (index + 1) ** 1.4,
  }));
  return (x: number) =>
    waves.reduce((sum, wave) => sum + Math.sin(x * wave.frequency + wave.phase) * wave.size, 0);
}

export type Scene = ReturnType<typeof createScene>;

/** Everything that doesn't move, drawn once per size and theme. */
export function createScene(width: number, height: number, palette: Palette) {
  const { base, accent, dark, season } = palette;
  const spooky = season === "halloween";
  const snowy = season === "christmas";
  const place = layout(width, height);
  const { narrow, horizon, sun, house, pond } = place;
  const surface = new Surface(width, height);
  const next = random(width * 7 + 3);
  const bands = skyColors(palette);
  const haze = bands[bands.length - 1];
  const disk: Rgb = dark
    ? mix(accent, WHITE, spooky ? 0.15 : 0.74)
    : mix([255, 214, 102], WHITE, 0.25);
  const snow = snowTones(dark, base, accent);
  const bulbs: Bulb[] = [];
  const lightFrom = (x: number) => (x < sun.x ? 1 : -1);

  // ---- Sky ----
  const stars: { x: number; y: number; phase: number; big: boolean }[] = [];
  for (let y = 0; y < horizon + 12; y++) {
    const air = blend(bands, y / horizon);
    for (let x = 0; x < width; x++) {
      let color = air;
      // The Milky Way: a ragged diagonal of slightly brighter sky.
      if (dark && snowy)
        color = mix(color, mix([96, 240, 178], accent, 0.2), aurora(x, y, width, horizon) * 0.42);
      else if (dark && !spooky) {
        const across = (x - width * 0.12) * 0.55 + (y - horizon * 0.75) * 0.9;
        const river =
          1 - Math.abs(across) / (height * 0.2) + (noise(x / 14, y / 14) - 0.5) * 1.3 - 0.25;
        color = mix(color, accent, smooth(river * 0.6) * 0.08);
      }
      const distance = Math.hypot(x - sun.x, y - sun.y) / sun.r;
      const halo = smooth(1 - distance / (dark ? 3.4 : 5)) * (dark ? 0.16 : 0.42);
      surface.set(x, y, mix(color, dark ? disk : [255, 246, 214], halo));
    }
  }
  for (let index = 0; dark && index < width * (narrow ? 0.7 : 0.42); index++)
    stars.push({
      x: Math.floor(next() * width),
      y: Math.floor(next() ** 1.4 * horizon * 0.72),
      phase: next() * 10,
      big: next() > 0.9,
    });

  // ---- Sun or moon ----
  surface.disc(sun.x, sun.y, sun.r, disk);
  if (dark) {
    const crater = mix(disk, base, 0.17);
    const rim = mix(disk, WHITE, 0.55);
    const seas = [
      [-0.3, -0.28, 0.34],
      [0.08, -0.44, 0.2],
      [0.42, 0.3, 0.3],
      [-0.42, 0.42, 0.15],
      [0.5, -0.3, 0.12],
      [0.02, 0.62, 0.13],
    ];
    for (let y = -sun.r; y <= sun.r; y++)
      for (let x = -sun.r; x <= sun.r; x++) {
        const [u, v] = [x / sun.r, y / sun.r];
        if (Math.abs(x) > Math.round(Math.sqrt(sun.r ** 2 - y * y + sun.r * 0.6))) continue;
        let color = disk;
        for (const [left, top, size] of seas) {
          const reach = Math.hypot(u - left, v - top) + (noise(x / 2, y / 2) - 0.5) * 0.09;
          if (reach < size) color = crater;
          else if (reach < size + 0.075 && v > top) color = rim;
        }
        // The far limb falls into shadow.
        color = mix(color, base, smooth((Math.hypot(u + 0.3, v + 0.3) - 0.75) * 1.6) * 0.3);
        surface.set(sun.x + x, sun.y + y, color);
      }
  } else {
    surface.disc(sun.x - 2, sun.y - 2, sun.r - 5, mix(disk, WHITE, 0.4));
  }

  // Whatever still looks like this at the end is open sky, where stars can show.
  const sky = surface.data.slice();

  // ---- Mountains ----
  const rock = mix(haze, dark ? base : mix(accent, [90, 110, 170], 0.5), dark ? 0.42 : 0.42);
  const range = (seed: number, count: number, size: number) => {
    const roll = random(seed);
    return Array.from({ length: count }, (_, index) => ({
      x: ((index + 0.2 + roll() * 0.6) / count) * width,
      h: height * size * (index % 2 ? 0.45 + roll() * 0.3 : 0.8 + roll() * 0.4),
      slope: 0.62 + roll() * 0.4,
    }));
  };
  // Winter brings the snow further down the slopes.
  const white = snowy ? (dark ? 0.12 : 0.3) : 0;
  const farTone = mix(haze, rock, 0.45);
  mountains(
    surface,
    horizon + 4,
    range(8, narrow ? 4 : 8, narrow ? 0.13 : 0.24),
    {
      lit: mix(farTone, dark ? accent : WHITE, 0.12 + white),
      shade: mix(farTone, WHITE, white * 0.4),
      snow: mix(farTone, WHITE, dark ? 0.28 : 0.6),
      snowShade: mix(farTone, WHITE, dark ? 0.1 : 0.3),
      haze,
    },
    1,
  );
  mountains(
    surface,
    horizon + 4,
    range(21, narrow ? 3 : 5, narrow ? 0.12 : 0.24),
    {
      lit: mix(rock, dark && !snowy ? accent : WHITE, 0.16 + white),
      shade: mix(rock, dark ? base : [70, 80, 130], dark ? 0.28 : 0.22),
      snow: mix(rock, WHITE, dark ? 0.55 : 0.86),
      snowShade: mix(rock, WHITE, dark ? 0.22 : 0.45),
      haze,
    },
    1,
  );

  // ---- Hills ----
  const grass: Rgb = dark ? [44, 116, 82] : [128, 200, 108];
  const tint = (color: Rgb, amount = 1) =>
    mix(color, dark ? base : accent, (dark ? 0.38 : 0.1) * amount);
  const turf = tint(grass);
  const ground = snowy ? mix(snow.lit, snow.shade, 0.35) : turf;
  const roll = Math.max(70, width / 4);
  const greens = (far: number): Rgb[] => {
    const leaf = mix(tint(dark ? [30, 96, 74] : [70, 160, 96]), haze, far);
    return [
      mix(leaf, dark ? base : [30, 70, 90], dark ? 0.5 : 0.36),
      leaf,
      mix(leaf, dark ? accent : [230, 250, 150], dark ? 0.2 : 0.34),
    ];
  };

  /** What a hill is covered in: its colour, and the light along its top. */
  const cover = (greens: Rgb[], far: number): [Rgb, Rgb] =>
    snowy
      ? [mix(mix(snow.lit, snow.shade, 0.6), haze, far), mix(snow.bright, haze, far * 0.7)]
      : [greens[1], greens[2]];
  const frost = snowy ? snow.bright : undefined;
  // Snow settles on whatever leaves face the sky.
  const laden = (tones: Rgb[], far = 0): Rgb[] =>
    snowy ? [...tones.slice(0, -1), mix(snow.lit, haze, far), mix(snow.bright, haze, far)] : tones;

  const hill = (
    top: (x: number) => number,
    color: Rgb,
    shine: Rgb,
    mist: number,
    until: number,
  ) => {
    for (let x = 0; x < width; x++) {
      const start = Math.round(top(x));
      for (let y = start; y < height; y++) {
        // Light catches the brow and fades down the slope, so there's no outline along the top.
        const rim = smooth(1 - (y - start) / 5) * 0.55;
        const patch = smooth((noise(x / 17, y / 5) - 0.45) * 3) * 0.2;
        const lit = mix(color, shine, Math.max(rim, patch));
        surface.set(x, y, mix(lit, haze, smooth((y - start) / until) * mist * 0.35));
      }
    }
  };

  const farHill = ridge(5, height * 0.028, roll * 0.7);
  const farTop = (x: number) => horizon - height * 0.075 + farHill(x);
  const farGreens = greens(0.62);
  for (let x = 0; x < width; x += 4 + Math.floor(next() * 5))
    if (noise(x / 22, 1) > 0.34)
      pine(
        surface,
        x,
        Math.round(farTop(x)) + 2,
        7 + Math.floor(next() * 7),
        farGreens,
        lightFrom(x),
        frost && mix(frost, haze, 0.5),
      );
  hill(farTop, ...cover(farGreens, 0.45), 0.8, height * 0.05);

  const nearHill = ridge(31, height * 0.02, roll * 0.55);
  const nearTop = (x: number) => horizon - height * 0.026 + nearHill(x);
  const nearGreens = greens(0.34);
  for (let x = 0; x < width; x += 5 + Math.floor(next() * 7)) {
    const y = Math.round(nearTop(x)) + 2;
    if (noise(x / 30, 7) > 0.5)
      pine(
        surface,
        x,
        y,
        12 + Math.floor(next() * 9),
        nearGreens,
        lightFrom(x),
        frost && mix(frost, haze, 0.25),
      );
    else if (next() > 0.45)
      tree(
        surface,
        x,
        y,
        11 + next() * 7,
        laden(nearGreens, 0.25),
        mix(nearGreens[0], BLACK, 0.3),
        lightFrom(x),
        next,
      );
  }
  hill(nearTop, ...cover(nearGreens, 0.22), 0.7, height * 0.035);

  const groundHill = ridge(23, height * 0.014, roll);
  const groundTop = (x: number) => horizon + groundHill(x);
  house.y = Math.round(groundTop(house.x + 17)) + 6;
  const here = greens(0.05);
  const bark: Rgb = dark ? tint([92, 66, 62]) : [140, 98, 72];

  // Trees tucked behind the house.
  for (const [away, size, kind] of [
    [-12, 28, 0],
    [-24, 21, 1],
    [46, 30, 0],
    [59, 23, 1],
    [70, 26, 0],
  ]) {
    const x = house.x + away;
    const y = Math.round(groundTop(x)) + 2;
    if (kind) pine(surface, x, y, size, here, lightFrom(x), frost);
    else tree(surface, x, y, size, laden(here), bark, lightFrom(x), next);
  }

  const lift = (color: Rgb, amount: number) =>
    mix(color, snowy ? snow.bright : dark ? accent : [255, 255, 190], amount * (snowy ? 2 : 1));
  const deep: Rgb = snowy ? mix(snow.shade, base, dark ? 0.3 : 0) : dark ? base : [40, 128, 92];
  // Sunnier grass, kept green whatever the theme's colour is.
  const meadow: Rgb = dark ? [96, 172, 112] : [255, 255, 190];
  const steps = 5;
  for (let x = 0; x < width; x++) {
    const start = Math.round(groundTop(x));
    // Every column of grass ends at its own height, so patches meet in blades instead of a line.
    const blade = snowy ? 0 : noise(x, 200);
    for (let y = start; y < height; y++) {
      const depth = (y - start) / (height - start);
      const row = y + blade * (2 + depth * 2.5);
      // Bands follow the lie of the land rather than the screen.
      const slope = (noise(x / 46, row / 15) - 0.5) * 1.5;
      const level = ((row - start) / (height - start)) * steps + slope;
      const shade = snowy ? 0.13 : dark ? 0.075 : 0.1;
      let color: Rgb;
      if (snowy) {
        color = mix(ground, deep, clamp(level, 0, steps) * shade);
        // Wind-blown drifts: long ridges, bright on top and shaded underneath.
        const drift = noise(x / 34 + y / 60, y / 5.5) - noise(x / 34 + (y + 2) / 60, (y + 2) / 5.5);
        if (Math.abs(drift) > 0.13)
          color = mix(color, drift > 0 ? snow.bright : deep, Math.abs(drift) > 0.24 ? 0.26 : 0.14);
      } else {
        const patch = noise(x / 15, row / (4 + depth * 4) + 300);
        color = mix(ground, deep, clamp(Math.floor(level + 0.5), 0, steps) * shade);
        if (patch > 0.6) color = mix(color, meadow, patch > 0.74 ? 0.17 : 0.09);
        else if (patch < 0.38) color = mix(color, deep, patch < 0.25 ? 0.2 : 0.11);
      }
      const sheen = 1 - Math.hypot((x - sun.x) / (width * 0.34), (y - start - 4) / 34);
      color = mix(color, disk, smooth(sheen) * 0.12);
      // The brow catches the light.
      const rim = snowy ? smooth(1 - (y - start) / 6) * 0.2 : y - start < 1 + blade * 4 ? 0.14 : 0;
      surface.set(x, y, lift(color, rim));
    }
  }

  // ---- Path ----
  const dirt = snowy
    ? mix(snow.shade, dark ? base : [150, 140, 160], dark ? 0.35 : 0.3)
    : mix(ground, dark ? [176, 142, 128] : [255, 228, 186], dark ? 0.38 : 0.82);
  const pathAt = (y: number) => {
    const depth = clamp((y - house.y) / (height - house.y));
    const bend = Math.sin(depth * 4.4) * (narrow ? 9 : 15) * (0.6 + depth);
    return {
      x: house.x + 18 + bend + depth * width * (narrow ? 0.06 : 0.1),
      half: 2 + depth * (narrow ? 8 : 12),
    };
  };
  const onPath = (x: number, y: number, spare = 3) =>
    y > house.y - 2 && Math.abs(x - pathAt(y).x) < pathAt(y).half + spare;
  for (let y = house.y; y < height; y++) {
    const { x: center, half } = pathAt(y);
    for (let x = Math.round(center - half - 1); x <= center + half + 1; x++) {
      const edge = Math.abs(x - center) - half + (noise(x / 5, y / 5) - 0.5) * 3;
      if (edge > 0) continue;
      const worn = smooth(noise(x / 7, y / 4)) * 0.22;
      surface.set(x, y, mix(dirt, ground, edge > -1.3 ? 0.45 : worn));
    }
  }

  // ---- Pond ----
  const shore = mix(dirt, ground, 0.35);
  const reflections: { x: number; y: number; w: number; phase: number }[] = [];
  for (let y = Math.floor(pond.y - pond.ry - 4); y <= pond.y + pond.ry + 4; y++)
    for (let x = Math.floor(pond.x - pond.rx - 5); x <= pond.x + pond.rx + 5; x++) {
      const reach =
        Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) +
        (noise(x / 9, y / 4) - 0.5) * 0.22;
      if (reach > 1.12) continue;
      if (reach > 1) surface.set(x, y, reach > 1.08 ? mix(shore, ground, 0.5) : shore);
      else {
        // The sky upside down: bright far shore, deep near one.
        const down = (y - pond.y + pond.ry) / (pond.ry * 2);
        const mirrored = blend(bands, 1 - down * 0.64);
        const color = dark
          ? mix(mix(mirrored, accent, 0.08), [34, 84, 132], 0.42)
          : mix(mirrored, [70, 160, 230], 0.42);
        if (snowy) {
          // Frozen over.
          const ice = mix(color, dark ? [150, 196, 238] : [222, 242, 252], dark ? 0.4 : 0.72);
          const glint = noise(x / 13, y / 3 + 20);
          const sheen = glint > 0.66 ? 0.14 : glint > 0.54 ? 0.07 : 0;
          surface.set(x, y, mix(ice, WHITE, reach > 0.9 ? 0.28 : sheen));
          continue;
        }
        surface.set(x, y, reach > 0.93 && y < pond.y ? mix(color, BLACK, 0.3) : color);
      }
    }
  const water = surface.data.slice();
  for (let index = 0; !snowy && index < pond.rx / 2.6; index++) {
    const y = Math.round(pond.y + (next() * 1.5 - 0.75) * pond.ry);
    const room = Math.sqrt(1 - ((y - pond.y) / pond.ry) ** 2) * pond.rx * 0.8;
    reflections.push({
      x: Math.round(pond.x + (next() * 2 - 1) * room),
      y,
      w: 3 + Math.floor(next() * 4),
      phase: next() * 10,
    });
  }
  const pad = tint([72, 158, 92], 0.7);
  const pads = [
    [-0.55, 0.35, 1],
    [-0.38, 0.55, 0],
    [0.6, -0.25, 0],
    [0.72, 0.05, 1],
  ];
  for (const [x, y, bloom] of snowy ? [] : pads) {
    const left = Math.round(pond.x + x * pond.rx);
    const top = Math.round(pond.y + y * pond.ry);
    surface.rect(left, top, 5, 1, mix(pad, WHITE, 0.15));
    surface.rect(left - 1, top + 1, 6, 1, pad);
    surface.rect(left, top + 2, 4, 1, mix(pad, BLACK, 0.3));
    if (!bloom) continue;
    surface.rect(left + 1, top - 1, 3, 1, hex("#ffc2d4"));
    surface.rect(left + 2, top - 2, 1, 2, hex("#fff1f5"));
  }

  // Tundra patrols the fence and Maple keeps watch by the water.
  // On a small screen the big tree would hide her there, so she sits out past the fence.
  const hidden = house.x + 72 > width - 40;
  const tundra = {
    x: house.x + (narrow ? -24 : hidden ? -72 : 56),
    y: house.y + (narrow ? 0 : 6),
  };
  const maple = {
    x: Math.round(pond.x + pond.rx * (narrow ? 1 : 1.12)),
    y: Math.round(pond.y - 6),
  };
  const fir = {
    x: house.x + (narrow ? -50 : -34),
    y: house.y + (narrow ? 9 : 25),
    size: narrow ? 40 : 54,
  };
  const man = {
    x: Math.round(narrow ? width * 0.62 : fir.x - 48),
    y: Math.round(narrow ? height * 0.865 : fir.y + 4),
  };
  // ---- Everything standing on the grass, back to front ----
  const props: { y: number; draw: () => void }[] = [];
  const edge = (x: number) => Math.abs(x / width - 0.5) * 2;
  const blocked = (x: number, y: number, spare = 4) =>
    onPath(x, y, spare) ||
    inPond(place, x, y, 5) ||
    Math.hypot(x - maple.x - 4, y - maple.y - 8) < 13 ||
    Math.hypot(x - tundra.x - 7, y - tundra.y - 8) < 13 ||
    (snowy && Math.abs(x - fir.x) < 24 && Math.abs(y - fir.y) < 10) ||
    (snowy && Math.hypot(x - man.x, y - man.y) < 12) ||
    (x > house.x - 6 && x < house.x + 44 && y < house.y + 6) ||
    // Only slivers would show around the big tree.
    (!narrow && x > width - 52) ||
    // The same goes for the grass and snow in front.
    y > height - 6 - edge(x) ** 3 * 22 ||
    (!narrow &&
      !snowy &&
      x > house.x - 56 &&
      x < house.x - 6 &&
      y > house.y + 5 &&
      y < house.y + 32);

  // Picket fence, open where the path comes through.
  const picket = hex(snowy ? (dark ? "#6b4b52" : "#b98a6a") : dark ? "#a898b4" : "#fffaf0");
  const fence = (from: number, to: number) => {
    for (let x = from; x < to; x++) {
      const post = (x - from) % 4;
      const y = house.y + 5 + Math.round(groundHill(x - post) - groundHill(house.x + 17));
      props.push({
        y,
        draw: () => {
          if (post === 0) surface.rect(x, y - 7, 2, 7, picket);
          if (post === 1) surface.set(x, y - 8, picket);
          if (snowy && post < 2) surface.set(x, y - 8, snow.bright);
          surface.set(x, y - 5, mix(picket, BLACK, 0.12));
          surface.set(x, y - 2, mix(picket, BLACK, 0.12));
        },
      });
    }
  };
  if (!narrow) fence(house.x - 40, house.x + 9);
  fence(house.x + 29, house.x + (narrow ? 58 : 77));

  // Vegetable beds.
  if (!narrow && !snowy) {
    const soil = dark ? tint([84, 58, 60], 0.6) : hex("#a5714f");
    for (let row = 0; row < 3; row++) {
      const y = house.y + 13 + row * 6;
      const x = house.x - 44 - row * 3;
      props.push({
        y,
        draw: () => {
          surface.rect(x, y - 2, 34, 3, soil);
          surface.rect(x, y - 2, 34, 1, mix(soil, WHITE, 0.14));
          for (let crop = 2; crop < 33; crop += row === 1 ? 5 : 4) {
            surface.rect(x + crop, y - 4, 1, 2, here[1]);
            surface.set(x + crop - 1, y - 5, here[2]);
            surface.set(x + crop + 1, y - 5, here[2]);
            if (row === 0) surface.set(x + crop, y - 2, hex("#f0963c"));
            if (row === 1)
              surface.rect(x + crop - 1, y - 4, 3, 2, spooky ? hex("#f0963c") : here[2]);
            if (row === 2) surface.set(x + crop, y - 5, hex("#e5484d"));
          }
        },
      });
    }
  }

  // Lamps by the path.
  const flame = hex("#ffd982");
  for (const depth of narrow ? [0.3] : [0.2, 0.55]) {
    const y = Math.round(house.y + (height - house.y) * depth);
    const at = pathAt(y);
    const x = Math.round(at.x + (depth > 0.4 ? -at.half - 6 : at.half + 5));
    props.push({
      y,
      draw: () => {
        const iron = dark ? hex("#453a56") : hex("#6b5f78");
        if (dark) surface.glow(x + 1, y + 1, 15, 5, flame, 0.22);
        surface.rect(x + 1, y - 11, 1, 12, iron);
        surface.rect(x, y, 3, 1, iron);
        surface.rect(x - 1, y - 16, 5, 1, iron);
        surface.rect(x, y - 17, 3, 1, iron);
        surface.rect(x, y - 15, 3, 3, dark ? flame : hex("#fff1c9"));
        surface.rect(x - 1, y - 12, 5, 1, iron);
        if (dark) surface.glow(x + 1, y - 14, 9, 9, flame, 0.3);
        if (!snowy) return;
        surface.rect(x - 1, y - 17, 5, 1, snow.bright);
        surface.rect(x, y - 18, 3, 1, snow.bright);
        surface.rect(x - 1, y - 11, 2, 2, hex("#e0525a"));
        surface.rect(x + 2, y - 11, 2, 2, hex("#e0525a"));
        surface.set(x + 1, y - 10, hex("#c7353f"));
      },
    });
  }

  // Rocks, bushes, reeds.
  const stone = mix(turf, dark ? [150, 142, 176] : [214, 210, 222], 0.62);
  const taken: { x: number; y: number }[] = [];
  const free = (x: number, y: number, spare: number) =>
    taken.every((spot) => Math.abs(spot.x - x) >= spare || Math.abs(spot.y - y) >= spare);
  const boulder = (x: number, y: number, size: number) => {
    taken.push({ x, y });
    props.push({
      y,
      draw: () =>
        clumps(
          surface,
          [
            { x, y: y - size * 0.3, r: size },
            { x: x + size, y, r: size * 0.6 },
          ],
          laden([mix(stone, BLACK, 0.4), mix(stone, BLACK, 0.15), stone, mix(stone, WHITE, 0.3)]),
          lightFrom(x),
          { rough: 0.12, floor: y + 1, squash: 0.8 },
        ),
    });
  };
  boulder(Math.round(pond.x + pond.rx * 0.96), Math.round(pond.y + pond.ry * 0.7), 4);
  boulder(Math.round(pond.x - pond.rx * 1.02), Math.round(pond.y - pond.ry * 0.2), 3);
  for (let index = 0; index < width / 70; index++) {
    const x = Math.floor(next() * width);
    const y = Math.floor(horizon + 10 + next() * (height - horizon - 14));
    if (!blocked(x, y, 8)) boulder(x, y, 1.6 + next() * 1.6);
  }
  const reeds = (x: number, y: number) =>
    props.push({
      y,
      draw: () => {
        for (let stem = 0; stem < 7; stem++) {
          const tall = 7 + ((stem * 5) % 7);
          surface.rect(x + stem * 2, y - tall, 1, tall, here[stem % 2 ? 1 : 2]);
          if (stem % 2)
            surface.rect(x + stem * 2, y - tall - 2, 1, 4, hex(dark ? "#6b463c" : "#9a6242"));
        }
      },
    });
  if (!snowy) {
    reeds(Math.round(pond.x - pond.rx * 0.98), Math.round(pond.y + pond.ry * 0.45));
    reeds(Math.round(pond.x + pond.rx * 0.7), Math.round(pond.y - pond.ry * 0.7));
  }

  // Drifts of small flowers, thick in some places and missing in others.
  const blooms = spooky
    ? [hex("#f0963c"), hex("#c96f22"), hex("#d9c7ff")]
    : [mix(accent, WHITE, 0.35), hex("#fff8ec"), hex("#ffd166"), hex("#f7a8b8")];
  const scatter = random(61);
  for (let row = horizon + 6; !snowy && row < height - 2; row += 2)
    for (let x = 1; x < width; x += 3) {
      const at = x + Math.floor(scatter() * 3);
      const y = row + Math.floor(scatter() * 4);
      const drift = noise(at / 24, y / 9 + 40);
      if (drift < 0.71 || scatter() > (drift - 0.58) * 2.6 || blocked(at, y, 3)) continue;
      // Too far away to be more than a dot, or too close to another to keep its shape.
      if (y < horizon + (height - horizon) * 0.3) continue;
      if (!free(at, y, 4.4)) continue;
      taken.push({ x: at, y });
      const color =
        blooms[Math.floor(noise(at / 46, y / 22 + 90) * 1.5 * blooms.length) % blooms.length];
      props.push({
        y,
        draw: () => {
          surface.set(at, y, here[0]);
          surface.rect(at, y - 3, 1, 3, color);
          surface.rect(at - 1, y - 2, 3, 1, color);
          surface.set(at, y - 2, color[2] > 110 ? hex("#ffd166") : hex("#cf7422"));
        },
      });
    }

  const wild: PlantName[] = snowy
    ? ["little fir", "candy cane", "little fir", "little fir"]
    : spooky
      ? ["pumpkin", "mushroom", "pumpkin"]
      : ["tulip", "daisy", "bluebell", "mushroom", "tulip"];
  for (let index = 0; index < width / (snowy ? 38 : 26); index++) {
    const x = Math.floor(next() * width);
    const y = Math.floor(horizon + 16 + next() * (height - horizon - 18));
    const rows: string[] = plants[wild[Math.floor(next() * wild.length)]];
    const middle = { x: x + 3, y: y - 4 };
    if (x > width - 8 || !free(middle.x, middle.y, 8)) continue;
    if (blocked(middle.x, y, 7) || blocked(middle.x, y - rows.length, 0)) continue;
    taken.push(middle);
    props.push({ y, draw: () => surface.art(rows, plantInk, x, y - rows.length) });
  }

  if (snowy) {
    props.push(
      {
        y: fir.y,
        draw: () => bulbs.push(...christmasTree(surface, fir.x, fir.y, fir.size, dark, snow)),
      },
      {
        y: man.y,
        draw: () => {
          surface.rect(man.x - 4, man.y, 11, 1, mix(ground, BLACK, 0.18));
          surface.art(plants.snowman, plantInk, man.x - 4, man.y - plants.snowman.length + 1);
        },
      },
    );
  }

  // Grass tufts: thick in some places and thin in others, and longer towards the front.
  const sprout = random(77);
  for (let index = 0; !snowy && index < (width * (height - horizon)) / 10; index++) {
    const x = Math.floor(sprout() * width);
    const y = Math.floor(groundTop(x) + 5 + sprout() * (height - horizon));
    const depth = (y - horizon) / (height - horizon);
    if (y >= height || sprout() > noise(x / 24, y / 11 + 500) * 1.9 - 0.3) continue;
    if (blocked(x, y, 2) || !free(x, y, 4.5 + depth * 2.5)) continue;
    taken.push({ x, y });
    const rows = tufts[Math.min(tufts.length - 1, Math.floor(depth * 3.4 + sprout() * 1.8))];
    const under = surface.get(x, y);
    const tones = sprout() > 0.4 ? [0.3, 0.17, -0.12] : [-0.12, -0.2, -0.26];
    const [l, m, d] = tones.map((tone) =>
      tone > 0 ? mix(under, meadow, tone) : mix(under, BLACK, -tone),
    );
    surface.art(rows, { l, m, d }, x - 2, y - rows.length + 1);
  }

  if (dark) surface.glow(house.x + 18, house.y + 4, 34, 9, flame, 0.2);
  cottage(surface, house.x, house.y, dark);
  if (snowy) bulbs.push(...snowyCottage(surface, house.x, house.y, snow));
  props.sort((a, b) => a.y - b.y).forEach((prop) => prop.draw());

  surface.art(cat.tundra.rows, inked(cat.tundra.ink), tundra.x, tundra.y);
  surface.art(cat.maple.rows, inked(cat.maple.ink), maple.x, maple.y);
  if (snowy) {
    surface.art(santaHat, plantInk, maple.x + 2, maple.y - 3);
    surface.art(santaHat, plantInk, tundra.x + 10, tundra.y - 1);
    paintBulbs(surface, bulbs, dark);
  }

  // ---- The big tree at the edge, in the theme's own colour ----
  const front = new Surface(width, height);
  const frontBulbs: Bulb[] = [];
  if (!narrow) {
    const leaf = dark ? mix(accent, base, 0.42) : mix(accent, [255, 190, 200], 0.35);
    const leaves = [
      mix(leaf, dark ? base : [90, 60, 120], dark ? 0.62 : 0.34),
      mix(leaf, dark ? base : [90, 60, 120], dark ? 0.34 : 0.14),
      leaf,
      mix(leaf, WHITE, dark ? 0.14 : 0.34),
      mix(leaf, WHITE, dark ? 0.34 : 0.62),
    ];
    const root = { x: width - 24, y: Math.round(height * 0.9) };
    const trunkTop = Math.round(height * 0.3);
    const wood = mix(bark, BLACK, dark ? 0.25 : 0.1);
    for (let y = trunkTop; y < root.y + 8; y++) {
      const depth = (y - trunkTop) / (root.y - trunkTop);
      const flare = Math.max(0, depth - 0.86);
      const half = 5 + depth * 3 + flare * flare * 900;
      const center = root.x + Math.sin(depth * 3) * 5;
      for (let x = Math.round(center - half); x <= center + half; x++) {
        const across = (x - center) / half;
        // Roots run out unevenly into the grass.
        if (y > root.y + 4 + noise(x / 6, 2) * 4 - Math.abs(across) * 7) continue;
        const grain = noise(x / 1.6, y / 9);
        front.set(
          x,
          y,
          across < -0.62 && grain > 0.3
            ? mix(wood, WHITE, dark ? 0.16 : 0.3)
            : across > 0.3 || grain > 0.72
              ? mix(wood, BLACK, 0.32)
              : wood,
        );
      }
    }
    // A limb reaching over the garden, with a lantern on it.
    for (let step = 0; step < 34; step++) {
      const x = root.x - 4 - step;
      const y = Math.round(height * 0.4 - Math.sin(step / 22) * 9);
      front.rect(
        x,
        y,
        1,
        Math.max(2, 5 - Math.floor(step / 9)),
        step % 5 ? wood : mix(wood, BLACK, 0.3),
      );
    }
    const branch = random(12);
    const crown: Clump[] = [];
    for (let index = 0; index < Math.round(height / 9); index++) {
      const turn = branch() * Math.PI * 2;
      const reach = Math.sqrt(branch());
      crown.push({
        x: width - 12 + Math.cos(turn) * reach * 56,
        y: height * 0.2 + Math.sin(turn) * reach * height * 0.16,
        r: 11 + branch() * 9,
      });
    }
    // The lantern on the limb.
    const lantern = { x: root.x - 30, y: Math.round(height * 0.4) };
    front.rect(lantern.x + 1, lantern.y - 6, 1, 9, mix(wood, BLACK, 0.3));
    front.rect(lantern.x - 1, lantern.y + 3, 5, 1, hex(dark ? "#453a56" : "#6b5f78"));
    front.rect(lantern.x - 1, lantern.y + 4, 5, 5, dark ? flame : hex("#fff1c9"));
    front.rect(lantern.x, lantern.y + 5, 2, 2, hex("#fffbe8"));
    front.rect(lantern.x - 1, lantern.y + 9, 5, 1, hex(dark ? "#453a56" : "#6b5f78"));
    // Fill the middle, so no scraps of sky show through.
    crown.push({ x: width - 14, y: height * 0.2, r: 22 });
    for (let index = 0; index < 8; index++)
      crown.push({
        x: width - 14 + Math.cos(index * 0.8) * 26,
        y: height * 0.2 + Math.sin(index * 0.8) * height * 0.09,
        r: 17,
      });
    crown.push(
      { x: root.x - 40, y: height * 0.36, r: 9 },
      { x: root.x - 32, y: height * 0.335, r: 11 },
    );
    crown.sort((a, b) => a.y - b.y);
    clumps(front, crown, laden(leaves), -1, { rough: 0.3, grain: 4.2 });
    if (snowy && dark) frontBulbs.push(...treeLights(front));
    if (dark) front.glow(lantern.x + 1, lantern.y + 6, 13, 13, flame, 0.3);
  }

  paintBulbs(front, frontBulbs, dark);

  // A drift banked up in the corners.
  for (let x = 0; snowy && x < width; x++) {
    const tall = Math.round(edge(x) ** 2.4 * height * 0.055 + 2 + noise(x / 12, 60) * 3);
    for (let row = 0; row < tall; row++)
      front.set(
        x,
        height - 1 - row,
        mix(
          snow.lit,
          snow.shade,
          Math.min(3, Math.floor((tall - row + noise(x / 9, 61) * 3) / 4)) * 0.2,
        ),
      );
  }

  // Long grass right in front of the reader, thickest in the corners.
  for (let x = 0; !snowy && x < width; x++) {
    const tall = Math.round((edge(x) ** 3 * 18 + 5) * (0.55 + noise(x / 2.2, 60) * 0.7));
    const lean = noise(x / 6, 70) > 0.5 ? 1 : -1;
    const blade = mix(deep, dark ? BLACK : [20, 80, 70], 0.35 + noise(x / 2, 80) * 0.25);
    for (let row = 0; row < tall; row++)
      front.set(
        x + Math.round((row / 9) ** 2 * lean),
        height - 1 - row,
        tall > 6 && row > tall - 3 ? lift(blade, 0.16) : blade,
      );
  }

  // ---- Clouds, drawn once each and then only moved ----
  const cloudTones: Rgb[] = dark
    ? [
        mix(bands[4], WHITE, 0.02),
        mix(bands[4], WHITE, 0.07),
        mix(bands[5], WHITE, 0.08),
        mix(bands[5], WHITE, 0.18),
      ]
    : [mix(bands[1], WHITE, 0.35), mix(bands[2], WHITE, 0.62), WHITE, WHITE];
  const clouds = Array.from({ length: narrow ? 3 : 6 }, (_, index) => {
    const size = Math.round((narrow ? 26 : 34) + next() * 34);
    const tall = Math.round(size * 0.42);
    // Headroom for the puffs that rise highest, or their tops come out flat.
    const head = Math.ceil(tall * 0.35);
    const puff = new Surface(size + 4, head + tall + 4);
    // Small puffs behind, bigger ones in front of them, all sitting on one flat base.
    const balls: Clump[] = Array.from({ length: 11 }, () => {
      const across = next();
      const r = tall * (0.16 + Math.sin(across * Math.PI) * (0.14 + next() * 0.2));
      const rise = Math.sin(across * Math.PI) ** 1.5 * tall * 0.42 * next();
      return { x: 2 + r + across * (size - r * 2), y: head + tall - r * 0.5 - rise, r };
    }).sort((a, b) => a.y - b.y);
    clumps(puff, balls, cloudTones, -1, { rough: 0.1, grain: 3, floor: head + tall - 1 });
    return {
      image: toCanvas(puff),
      width: size + 4,
      x: next() * width,
      // Always above the chimney, however short the screen is.
      y:
        Math.min(
          Math.floor(height * (narrow ? 0.12 + next() * 0.3 : 0.1 + next() * 0.28)),
          house.y - 38 - tall,
        ) - head,
      speed: 0.5 + index * 0.22,
    };
  });

  const balloon = new Surface(25, 36);
  if (!narrow && !dark) {
    const stripes = [mix(accent, WHITE, 0.12), hex("#fff3df"), hex("#f0707a"), hex("#ffd166")];
    for (let y = 0; y < 27; y++) {
      const down = (y - 11.5) / 12;
      const half =
        12 * Math.sqrt(Math.max(0, 1 - down * down)) * (y > 12 ? 1 - (y - 12) * 0.022 : 1);
      const width = y > 22 ? Math.max(3, half) : half;
      for (let x = Math.ceil(12 - width); x <= 12 + width; x++) {
        const across = (x - 12) / Math.max(1, width);
        const stripe =
          stripes[Math.floor((Math.asin(clamp(across, -1, 1)) / Math.PI + 0.5) * 6.99) % 4];
        balloon.set(
          x,
          y,
          across + down * 0.3 > 0.45
            ? mix(stripe, [90, 50, 120], 0.24)
            : across + down < -0.7
              ? mix(stripe, WHITE, 0.4)
              : stripe,
        );
      }
    }
    balloon.rect(9, 27, 1, 4, hex("#8a5a3c"));
    balloon.rect(15, 27, 1, 4, hex("#8a5a3c"));
    balloon.rect(9, 31, 7, 4, hex("#a5714f"));
    balloon.rect(9, 31, 7, 1, hex("#c98f63"));
  }

  const flakes = Array.from({ length: snowy ? Math.round((width * height) / 1300) : 0 }, () => ({
    x: next() * width,
    y: next() * height,
    speed: 9 + next() * 14,
    phase: next() * 10,
    big: next() > 0.82,
  }));
  const bugs = Array.from({ length: snowy ? 0 : narrow ? 4 : 9 }, () => ({
    x: next() * width,
    y: horizon + 14 + next() * (height - horizon) * 0.7,
    phase: next() * 10,
  })).filter(({ x, y }) => !inPond(place, x, y, 12));

  const matches = (before: typeof sky, x: number, y: number) => {
    const at = (y * width + x) * 4;
    return [0, 1, 2].every((channel) => before[at + channel] === surface.data[at + channel]);
  };
  /** Nothing has been drawn on any of this since `before` was copied. */
  const untouched = (before: typeof sky, x: number, y: number, w: number, h: number) => {
    if (x < 0 || y < 0 || x + w > width || y + h > height) return false;
    for (let row = y; row < y + h; row++)
      for (let column = x; column < x + w; column++)
        if (!matches(before, column, row)) return false;
    return true;
  };

  return {
    canvas: toCanvas(surface),
    front: toCanvas(front),
    width,
    height,
    horizon,
    dark,
    stars: stars.filter(
      ({ x, y }, index) =>
        index % 2 === 0 &&
        Math.hypot(x - sun.x, y - sun.y) > sun.r + 3 &&
        untouched(sky, x - 1, y - 1, 3, 3),
    ),
    clouds,
    bugs,
    snowy,
    flakes,
    bulbs,
    frontBulbs,
    sleighY: Math.round(sun.y + (narrow ? 26 : -4)),
    // Each one slides two pixels as it shines, and only ever over open water.
    reflections: reflections.filter(({ x, y, w }) => untouched(water, x, y, w + 2, 1)),
    star: css(mix(accent, WHITE, 0.75)),
    bug: dark ? "#ffe58a" : css(mix(accent, WHITE, 0.25)),
    ripple: css(mix(haze, WHITE, dark ? 0.35 : 0.6)),
    balloon:
      narrow || dark ? null : { image: toCanvas(balloon), x: width * 0.44, y: height * 0.27 },
    maple,
    tundra,
    pond,
    birds: dark ? 0 : narrow ? 3 : 5,
    chimney: { x: house.x + 27, y: house.y - 33 },
  };
}

function blink(context: Context, bulbs: Bulb[], dark: boolean, time: number) {
  for (const { x, y, color, phase } of bulbs) {
    if (Math.sin(time * 1.6 + phase) < -0.35) continue;
    context.fillStyle = color;
    if (dark) {
      context.globalAlpha = 0.3;
      context.fillRect(x - 1, y, 3, 1);
      context.fillRect(x, y - 1, 1, 3);
    }
    context.globalAlpha = 1;
    context.fillRect(x, y, 1, 1);
  }
}

/** One frame: the still scene, then whatever moves. `time` is in seconds. */
export function drawScene(context: Context, scene: Scene, planted: Plant[], time: number) {
  const { width, height } = scene;
  context.globalAlpha = 1;
  context.drawImage(scene.canvas, 0, 0);

  context.fillStyle = scene.star;
  for (const star of scene.stars) {
    const glow = Math.sin(time * 1.3 + star.phase);
    context.globalAlpha = 0.35 + Math.max(0, glow) * 0.65;
    context.fillRect(star.x, star.y, 1, 1);
    if (star.big) {
      context.globalAlpha = 0.25 + Math.max(0, glow) * 0.3;
      context.fillRect(star.x - 1, star.y, 3, 1);
      context.fillRect(star.x, star.y - 1, 1, 3);
    }
  }

  // Every so often someone flies over, his reindeer rising and falling a little out of step.
  const flight = ((time + 20) % 48) / 17;
  if (scene.snowy && flight < 1) {
    context.globalAlpha = 1;
    const left = Math.round(flight * (width + 60)) - 45;
    const rise = Math.sin(flight * Math.PI) * height * 0.03;
    [sleigh, reindeer, reindeer, reindeer].forEach((rows, place) => {
      const bob = Math.sin(time * 5 - place * 1.6) * 0.8;
      drawArt(context, rows, left + place * 9, Math.round(scene.sleighY + bob - rise));
    });
    context.fillStyle = "#ffe9a8";
    for (let spark = 0; spark < 8; spark++) {
      context.globalAlpha = (1 - spark / 8) * 0.8;
      const drop = Math.sin(spark * 4 + time * 2) * 2;
      context.fillRect(left - 3 - spark * 3, Math.round(scene.sleighY + 6 + drop), 1, 1);
    }
  }

  // Birds pass behind the clouds: against white they would only be specks.
  context.globalAlpha = 1;
  context.fillStyle = "#5a4a78";
  for (let bird = 0; bird < scene.birds; bird++) {
    const x = Math.round((time * 5 + bird * 9 + width * 0.3) % (width + 60)) - 30;
    const y = Math.round(height * 0.36 + Math.abs(bird - 2) * 5 + Math.sin(time * 0.7 + bird) * 2);
    // Wings go up or down but never level: a flat bird is only a dash.
    const wing = Math.floor(time * 4 + bird * 0.7) % 2 ? -1 : 1;
    context.fillRect(x, y, 1, 1);
    context.fillRect(x - 1, y + (wing > 0 ? 0 : -1), 1, 1);
    context.fillRect(x + 1, y + (wing > 0 ? 0 : -1), 1, 1);
    context.fillRect(x - 2, y + wing, 1, 1);
    context.fillRect(x + 2, y + wing, 1, 1);
  }

  for (const cloud of scene.clouds) {
    const x = Math.floor((cloud.x + time * cloud.speed) % (width + cloud.width)) - cloud.width;
    context.drawImage(cloud.image, x, cloud.y);
  }

  if (scene.balloon) {
    const { image, x, y } = scene.balloon;
    context.drawImage(
      image,
      Math.round(x + Math.sin(time * 0.05) * 26),
      Math.round(y + Math.sin(time * 0.3) * 3),
    );
  }
  context.fillStyle = scene.dark ? "#d9cfe6" : "#ffffff";
  for (let puff = 0; puff < 5; puff++) {
    const age = (time * 0.22 + puff / 5) % 1;
    context.globalAlpha = (1 - age) ** 1.5 * 0.6;
    const size = 4 + Math.round(age * 2);
    const x = Math.round(scene.chimney.x + Math.sin(age * 5 + puff) * 2 + age * 9);
    const y = Math.round(scene.chimney.y - age * 24);
    // Corners off, so it billows instead of looking like a stray square.
    for (let row = 0; row < size; row++) {
      const inset = row === 0 || row === size - 1 ? 1 : 0;
      context.fillRect(x + inset, y + row, size - inset * 2, 1);
    }
  }

  context.fillStyle = scene.ripple;
  for (const ripple of scene.reflections) {
    const glow = Math.sin(time * 0.9 + ripple.phase);
    if (glow < 0) continue;
    context.globalAlpha = glow * 0.55;
    context.fillRect(ripple.x + Math.round(glow * 2), ripple.y, ripple.w, 1);
  }
  context.globalAlpha = 1;

  // A duck, turning round at each end of the pond.
  // Its beak and wake stay clear of the lily pads on both sides.
  const [west, east] = [-0.38 * scene.pond.rx + 8, 0.6 * scene.pond.rx - 14];
  const lap = (west + east) / 2 + (Math.sin(time * 0.06) * (east - west)) / 2;
  const ahead = Math.cos(time * 0.06) > 0;
  const duck = {
    x: Math.round(scene.pond.x + lap),
    y: Math.round(scene.pond.y - scene.pond.ry * 0.12 + Math.sin(time * 1.6) * 0.6),
  };
  const paddle = (color: string, x: number, y: number, w: number, h: number) => {
    context.fillStyle = color;
    context.fillRect(duck.x + (ahead ? x : 9 - x - w), duck.y + y, w, h);
  };
  paddle("#fff8ec", 0, 2, 7, 3);
  paddle("#fff8ec", 5, -1, 3, 4);
  paddle("#d8cbd6", 1, 4, 6, 1);
  paddle("#d8cbd6", 2, 3, 3, 1);
  paddle("#2a1f3d", 6, 0, 1, 1);
  paddle("#f0963c", 8, 1, 1, 1);
  context.globalAlpha = 0.4;
  if (!scene.snowy) paddle(scene.ripple, -3, 5, 12, 1);
  if (scene.snowy) {
    paddle("#e0525a", 5, 2, 3, 1);
    paddle("#e0525a", 4, 3, 1, 2);
  }
  context.globalAlpha = 1;
  blink(context, scene.bulbs, scene.dark, time);

  const { maple, tundra } = scene;
  if (time % 4.7 < 0.25) {
    context.fillStyle = "#cf7a2c";
    context.fillRect(maple.x + 2, maple.y + 4, 3, 1);
  }
  if (time % 7 < 1.6 && Math.floor(time * 3) % 2) {
    context.fillStyle = "#8a6a54";
    context.fillRect(tundra.x - 1, tundra.y, 1, 1);
    context.fillRect(tundra.x - 1, tundra.y - 1, 1, 1);
  }

  for (const plant of planted) {
    const rows = plants[plant.name];
    const age = Math.min(1, Math.max(0, (Date.now() - plant.born) / GROW_MS));
    const visible = Math.max(1, Math.ceil(age * rows.length));
    const y = Math.round(plant.y * height);
    drawArt(context, rows, Math.round(plant.x * width - rows[0].length / 2), y - visible, visible);
  }

  context.drawImage(scene.front, 0, 0);
  blink(context, scene.frontBulbs, scene.dark, time);

  context.fillStyle = "#ffffff";
  for (const flake of scene.flakes) {
    const y = Math.floor((flake.y + time * flake.speed) % (height + 4)) - 2;
    const drift = Math.sin(time * 0.6 + flake.phase) * 5 + time * 2.5;
    const x = Math.floor((flake.x + drift) % width);
    context.globalAlpha = flake.big ? 0.85 : 0.6;
    if (flake.big) {
      context.fillRect(x - 1, y, 3, 1);
      context.fillRect(x, y - 1, 1, 3);
    }
    context.fillRect(x, y, 1, 1);
  }
  context.globalAlpha = 1;

  context.fillStyle = scene.bug;
  for (const bug of scene.bugs) {
    const glow = Math.sin(time * 1.7 + bug.phase);
    if (scene.dark && glow < 0) continue;
    const x = Math.round(bug.x + Math.sin(time * 0.4 + bug.phase) * 9);
    const y = Math.round(bug.y + Math.cos(time * 0.55 + bug.phase * 2) * 5);
    if (scene.dark) {
      context.globalAlpha = glow * 0.28;
      context.fillRect(x - 1, y, 3, 1);
      context.fillRect(x, y - 1, 1, 3);
    }
    context.globalAlpha = scene.dark ? glow : 1;
    context.fillRect(x, y, 1, 1);
    // By day they're butterflies, so they flap.
    if (!scene.dark) {
      const open = Math.floor(time * 6 + bug.phase) % 2;
      context.fillRect(x - 1, y - 1, 1, 1 + open);
      context.fillRect(x + 1, y - 1, 1, 1 + open);
    }
  }
  context.globalAlpha = 1;
}
