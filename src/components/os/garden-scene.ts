import { drawArt, plants, type PlantName } from "./pixel-art";

type Rgb = [number, number, number];
export type Plant = { name: PlantName; x: number; y: number; born: number };
export type Palette = { base: Rgb; accent: Rgb; dark: boolean; spooky: boolean };

/** Share of the screen above the grass, where planting starts. */
export const HORIZON = 0.7;
const GROW_MS = 900;
const BLACK: Rgb = [8, 6, 20];
const WHITE: Rgb = [255, 255, 255];

const mix = (a: Rgb, b: Rgb, amount: number): Rgb => [
  a[0] + (b[0] - a[0]) * amount,
  a[1] + (b[1] - a[1]) * amount,
  a[2] + (b[2] - a[2]) * amount,
];
const css = (color: Rgb) => `rgb(${color.map(Math.round).join(" ")})`;

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// Ordered dithering turns a few flat colours into a sky.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function sky(palette: Palette) {
  const { base, accent, dark } = palette;
  if (dark)
    return [
      mix(base, BLACK, 0.45),
      mix(base, BLACK, 0.15),
      mix(base, accent, 0.1),
      mix(base, accent, 0.22),
      mix(base, accent, 0.38),
      mix(base, accent, 0.56),
    ];
  const blue: Rgb = [120, 190, 255];
  const top = mix(mix(accent, blue, 0.45), WHITE, 0.32);
  return [0, 0.2, 0.4, 0.58, 0.74, 0.9].map((step) => mix(top, mix(base, WHITE, 0.4), step));
}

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

function fillRidge(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  top: (x: number) => number,
  color: Rgb,
  light: Rgb,
) {
  for (let x = 0; x < width; x++) {
    const y = Math.round(top(x));
    context.fillStyle = css(color);
    context.fillRect(x, y, 1, height - y);
    context.fillStyle = css(light);
    context.fillRect(x, y, 1, 1);
  }
}

function pine(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: Rgb) {
  context.fillStyle = css(color);
  for (let row = 0; row < size; row++) {
    const half = Math.floor(((row % 4) + row / 2.4) / 2);
    context.fillRect(x - half, y - size + row, half * 2 + 1, 1);
  }
  context.fillRect(x, y, 1, 2);
}

function disc(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: Rgb) {
  context.fillStyle = css(color);
  for (let row = -radius; row <= radius; row++) {
    const half = Math.round(Math.sqrt(radius * radius - row * row + radius * 0.6));
    context.fillRect(x - half, y + row, half * 2 + 1, 1);
  }
}

function cottage(context: CanvasRenderingContext2D, x: number, y: number, dark: boolean) {
  const paint = (color: string, ...box: [number, number, number, number]) => {
    context.fillStyle = color;
    context.fillRect(x + box[0], y + box[1], box[2], box[3]);
  };
  const wall = dark ? "#b89a86" : "#fff1dc";
  const shade = dark ? "#8a6f66" : "#e8cfb2";
  const roof = dark ? "#8f3f4c" : "#e5686c";
  const glow = dark ? "#ffd982" : "#8ecbff";
  paint(dark ? "#6b5560" : "#c9a58d", 20, -17, 3, 8);
  paint(wall, 3, -9, 21, 9);
  paint(shade, 3, -2, 21, 2);
  for (let row = 0; row < 7; row++)
    paint(row === 6 ? "#5f2a3a" : roof, 7 - row, -15 + row, 13 + row * 2, 1);
  paint("#5b3a2e", 12, -6, 4, 6);
  paint("#ffd166", 14, -3, 1, 1);
  for (const left of [6, 19]) {
    paint(glow, left, -6, 3, 3);
    paint(shade, left + 1, -6, 1, 3);
  }
}

export type Scene = ReturnType<typeof createScene>;

/** Everything that doesn't move, drawn once per size and theme. */
export function createScene(width: number, height: number, palette: Palette) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const { base, accent, dark, spooky } = palette;
  const horizon = Math.round(height * HORIZON);
  const bands = sky(palette);

  const pixels = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const position = Math.min(0.999, y / horizon) * (bands.length - 1);
    const band = Math.floor(position);
    for (let x = 0; x < width; x++) {
      const dither = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      const color = bands[position - band > dither ? band + 1 : band];
      const offset = (y * width + x) * 4;
      pixels.data.set([color[0], color[1], color[2], 255], offset);
    }
  }
  context.putImageData(pixels, 0, 0);

  const next = random(width * 7 + 3);
  const stars = Array.from({ length: dark ? Math.round(width / 3) : 0 }, () => ({
    x: Math.floor(next() * width),
    y: Math.floor(next() ** 1.4 * horizon * 0.8),
    phase: next() * 10,
  }));

  // Sun or moon, in the open sky between the widgets and the edge.
  const narrow = width < height;
  const radius = narrow ? 13 : 17;
  const sunX = Math.round(width * (narrow ? 0.59 : 0.79));
  const sunY = Math.round(height * (narrow ? 0.075 : 0.25));
  const disk = dark ? mix(accent, WHITE, spooky ? 0.15 : 0.72) : mix([255, 214, 102], WHITE, 0.25);
  for (const [grow, alpha] of [
    [9, 0.1],
    [4, 0.16],
  ]) {
    context.globalAlpha = alpha;
    disc(context, sunX, sunY, radius + grow, disk);
  }
  context.globalAlpha = 1;
  disc(context, sunX, sunY, radius, disk);
  if (dark) {
    const crater = mix(disk, base, 0.18);
    disc(context, sunX - 6, sunY - 4, 3, crater);
    disc(context, sunX + 5, sunY + 5, 4, crater);
    disc(context, sunX + 4, sunY - 8, 2, crater);
    disc(context, sunX - 7, sunY + 8, 1, crater);
  }

  const haze = bands[bands.length - 1];
  const grass: Rgb = dark ? [38, 92, 74] : [128, 196, 112];
  const tint = (color: Rgb) => mix(color, dark ? base : accent, dark ? 0.42 : 0.1);
  const lift = (color: Rgb, amount = 0.14) => mix(color, dark ? accent : WHITE, amount);
  const roll = Math.max(70, width / 4);

  const far = mix(haze, dark ? base : accent, dark ? 0.35 : 0.22);
  const farRidge = ridge(11, height * 0.06, roll * 0.42);
  fillRidge(context, width, height, (x) => horizon - height * 0.13 + farRidge(x), far, lift(far));

  const middle = mix(haze, tint(grass), dark ? 0.72 : 0.5);
  const middleRidge = ridge(5, height * 0.035, roll * 0.6);
  const middleTop = (x: number) => horizon - height * 0.055 + middleRidge(x);
  for (let x = 3; x < width; x += 3 + Math.floor(next() * 9))
    pine(context, x, Math.round(middleTop(x)) + 1, 7 + Math.floor(next() * 8), middle);
  fillRidge(context, width, height, middleTop, middle, lift(middle, 0.08));

  const ground = tint(grass);
  const groundRidge = ridge(23, height * 0.022, roll);
  const groundTop = (x: number) => horizon + groundRidge(x);
  const houseX = Math.round(width * (narrow ? 0.62 : 0.7));
  const houseY = Math.round(groundTop(houseX + 13)) + 2;
  for (const x of [houseX - 9, houseX - 17, houseX + 33, houseX + 41])
    pine(context, x, Math.round(groundTop(x)) + 1, 17 + (x % 6), mix(ground, middle, 0.3));
  fillRidge(context, width, height, groundTop, ground, lift(ground, 0.22));

  // Nearer grass is a step deeper, with a dithered edge between the bands.
  const steps = 4;
  for (let y = horizon; y < height; y++) {
    const position = ((y - horizon) / (height - horizon)) * steps;
    for (let x = 0; x < width; x++) {
      if (y <= groundTop(x) + 1) continue;
      const dither = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      const level = Math.floor(position) + (position % 1 > dither ? 1 : 0);
      if (!level) continue;
      context.fillStyle = css(
        mix(ground, dark ? base : [44, 122, 86], level * (dark ? 0.12 : 0.1)),
      );
      context.fillRect(x, y, 1, 1);
    }
  }

  // A path from the door towards the reader.
  const path = mix(ground, dark ? [170, 140, 130] : [255, 232, 196], dark ? 0.35 : 0.8);
  for (let y = houseY; y < height; y++) {
    const depth = (y - houseY) / (height - houseY);
    const center = houseX + 14 + Math.sin(depth * 4.2) * 12 * (1 + depth) - depth * width * 0.08;
    const half = 1.5 + depth * 9;
    for (let x = Math.round(center - half); x <= center + half; x++) {
      if (Math.abs(x - center) > half - 1.5 && (x + y) % 2) continue;
      context.fillStyle = css(path);
      context.fillRect(x, y, 1, 1);
    }
  }
  cottage(context, houseX, houseY, dark);

  // Grass tufts, then a few flowers so the garden never starts empty.
  for (let index = 0; index < (width * (height - horizon)) / 55; index++) {
    const x = Math.floor(next() * width);
    const y = Math.floor(groundTop(x) + 3 + next() * (height - horizon));
    context.fillStyle = css(next() > 0.5 ? lift(ground, 0.16) : mix(ground, BLACK, 0.16));
    context.fillRect(x, y, 1, 2);
    context.fillRect(x + 2, y, 1, 2);
    context.fillRect(x + 1, y + 1, 1, 1);
  }
  const wild: PlantName[] = spooky
    ? ["pumpkin", "mushroom", "pumpkin"]
    : ["tulip", "daisy", "bluebell", "mushroom"];
  const beds = Array.from({ length: Math.round(width / 24) }, () => ({
    x: Math.floor(next() * width),
    y: Math.floor(horizon + 14 + next() * (height - horizon - 18)),
    name: wild[Math.floor(next() * wild.length)],
  })).sort((a, b) => a.y - b.y);
  for (const bed of beds) {
    if (Math.abs(bed.x - houseX - 12) < 26) continue;
    drawArt(context, plants[bed.name], bed.x, bed.y - plants[bed.name].length);
  }

  const clouds = Array.from({ length: narrow ? 3 : 5 }, (_, index) => ({
    x: next() * width,
    y: Math.floor(height * (0.1 + next() * 0.32)),
    size: 14 + Math.floor(next() * 16),
    speed: 0.6 + index * 0.25,
  }));
  const bugs = Array.from({ length: narrow ? 7 : 14 }, () => ({
    x: next() * width,
    y: horizon - 6 + next() * (height - horizon) * 0.8,
    phase: next() * 10,
  }));

  return {
    canvas,
    width,
    height,
    horizon,
    dark,
    stars,
    clouds,
    bugs,
    star: css(mix(accent, WHITE, 0.7)),
    cloud: dark ? css(mix(bands[2], accent, 0.16)) : "#ffffff",
    cloudShade: dark ? css(mix(bands[1], accent, 0.12)) : css(mix(bands[1], WHITE, 0.6)),
    bug: dark ? "#ffe58a" : css(mix(accent, WHITE, 0.25)),
    chimney: { x: houseX + 21, y: houseY - 18 },
  };
}

/** One frame: the still scene, then whatever moves. `time` is in seconds. */
export function drawScene(
  context: CanvasRenderingContext2D,
  scene: Scene,
  planted: Plant[],
  time: number,
) {
  const { width, height } = scene;
  context.drawImage(scene.canvas, 0, 0);

  context.fillStyle = scene.star;
  for (const star of scene.stars) {
    const glow = Math.sin(time * 1.3 + star.phase);
    context.globalAlpha = 0.35 + Math.max(0, glow) * 0.65;
    context.fillRect(star.x, star.y, 1, 1);
    if (glow > 0.97) {
      context.globalAlpha = 0.35;
      context.fillRect(star.x - 1, star.y, 3, 1);
      context.fillRect(star.x, star.y - 1, 1, 3);
    }
  }
  context.globalAlpha = scene.dark ? 0.7 : 0.95;

  for (const cloud of scene.clouds) {
    const span = width + cloud.size * 2;
    const x = Math.floor((cloud.x + time * cloud.speed) % span) - cloud.size;
    const { y, size } = cloud;
    context.fillStyle = scene.cloud;
    context.fillRect(x + size * 0.35, y - 4, Math.round(size * 0.35), 2);
    context.fillRect(x + size * 0.2, y - 2, Math.round(size * 0.65), 2);
    context.fillRect(x, y, size, 2);
    context.fillStyle = scene.cloudShade;
    context.fillRect(x + 2, y + 2, size - 5, 1);
  }

  context.fillStyle = scene.dark ? "#d9cfe6" : "#ffffff";
  for (let puff = 0; puff < 4; puff++) {
    const age = (time * 0.35 + puff / 4) % 1;
    context.globalAlpha = (1 - age) * 0.6;
    const size = 1 + Math.round(age * 3);
    context.fillRect(
      Math.round(scene.chimney.x + Math.sin(age * 5 + puff) * 2 + age * 6),
      Math.round(scene.chimney.y - age * 16),
      size,
      size,
    );
  }
  context.globalAlpha = 1;

  for (const plant of planted) {
    const rows = plants[plant.name];
    const age = Math.min(1, Math.max(0, (Date.now() - plant.born) / GROW_MS));
    const visible = Math.max(1, Math.ceil(age * rows.length));
    const y = Math.round(plant.y * height);
    drawArt(context, rows, Math.round(plant.x * width - rows[0].length / 2), y - visible, visible);
  }

  context.fillStyle = scene.bug;
  for (const bug of scene.bugs) {
    const glow = Math.sin(time * 1.7 + bug.phase);
    if (scene.dark && glow < -0.2) continue;
    context.globalAlpha = scene.dark ? 0.4 + Math.max(0, glow) * 0.6 : 1;
    const x = Math.round(bug.x + Math.sin(time * 0.4 + bug.phase) * 9);
    const y = Math.round(bug.y + Math.cos(time * 0.55 + bug.phase * 2) * 5);
    context.fillRect(x, y, 1, 1);
    // By day the same dots are butterflies, so they flap.
    if (!scene.dark && Math.floor(time * 6 + bug.phase) % 2) {
      context.fillRect(x - 1, y - 1, 1, 1);
      context.fillRect(x + 1, y - 1, 1, 1);
    }
  }
  context.globalAlpha = 1;
}
