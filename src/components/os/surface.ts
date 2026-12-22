export type Rgb = [number, number, number];

export const BLACK: Rgb = [8, 6, 20];
export const WHITE: Rgb = [255, 255, 255];

export const mix = (a: Rgb, b: Rgb, amount: number): Rgb => [
  a[0] + (b[0] - a[0]) * amount,
  a[1] + (b[1] - a[1]) * amount,
  a[2] + (b[2] - a[2]) * amount,
];
export const css = (color: Rgb) => `rgb(${color.map(Math.round).join(" ")})`;
export const hex = (value: string): Rgb => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** The same garden every visit: seeded, not `Math.random`. */
export function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// Ordered dithering turns a few flat colours into a gradient.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

function lattice(x: number, y: number) {
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

/** Smooth value noise, 0 to 1. */
export function noise(x: number, y: number) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const ease = (value: number) => value * value * (3 - 2 * value);
  const u = ease(x - left);
  const v = ease(y - top);
  const upper = lattice(left, top) * (1 - u) + lattice(left + 1, top) * u;
  const lower = lattice(left, top + 1) * (1 - u) + lattice(left + 1, top + 1) * u;
  return upper * (1 - v) + lower * v;
}

/** A pixel buffer. Thousands of single pixels are far cheaper here than as canvas calls. */
export class Surface {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  set(x: number, y: number, color: Rgb, alpha = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const at = (y * this.width + x) * 4;
    const { data } = this;
    if (alpha < 1 && data[at + 3]) {
      data[at] += (color[0] - data[at]) * alpha;
      data[at + 1] += (color[1] - data[at + 1]) * alpha;
      data[at + 2] += (color[2] - data[at + 2]) * alpha;
      return;
    }
    data[at] = color[0];
    data[at + 1] = color[1];
    data[at + 2] = color[2];
    data[at + 3] = 255 * alpha;
  }

  get(x: number, y: number): Rgb {
    const at = (clamp(y, 0, this.height - 1) * this.width + clamp(x, 0, this.width - 1)) * 4;
    return [this.data[at], this.data[at + 1], this.data[at + 2]];
  }

  rect(x: number, y: number, width: number, height: number, color: Rgb, alpha = 1) {
    for (let row = 0; row < height; row++)
      for (let column = 0; column < width; column++) this.set(x + column, y + row, color, alpha);
  }

  disc(x: number, y: number, radius: number, color: Rgb, alpha = 1) {
    for (let row = -radius; row <= radius; row++) {
      const half = Math.round(Math.sqrt(radius * radius - row * row + radius * 0.6));
      this.rect(x - half, y + row, half * 2 + 1, 1, color, alpha);
    }
  }

  /** Light that thins out with dithering instead of transparency. */
  glow(x: number, y: number, radiusX: number, radiusY: number, color: Rgb, alpha: number) {
    for (let row = -radiusY; row <= radiusY; row++)
      for (let column = -radiusX; column <= radiusX; column++) {
        const strength = 1 - Math.hypot(column / radiusX, row / radiusY);
        if (strength > dither(x + column, y + row)) this.set(x + column, y + row, color, alpha);
      }
  }

  art(rows: string[], colors: Record<string, Rgb>, x: number, y: number) {
    rows.forEach((row, down) => {
      for (let across = 0; across < row.length; across++) {
        const color = colors[row[across]];
        if (color) this.set(x + across, y + down, color);
      }
    });
  }
}

export type Clump = { x: number; y: number; r: number };

/**
 * Overlapping balls, each lit from one side: leaves, bushes and clouds. `tones` runs dark to
 * light, and later clumps sit in front.
 */
export function clumps(
  surface: Surface,
  balls: Clump[],
  tones: Rgb[],
  light: number,
  { rough = 0.28, grain = 2.6, floor = Infinity, squash = 1 } = {},
) {
  const left = Math.floor(Math.min(...balls.map((ball) => ball.x - ball.r))) - 1;
  const right = Math.ceil(Math.max(...balls.map((ball) => ball.x + ball.r))) + 1;
  const top = Math.floor(Math.min(...balls.map((ball) => ball.y - ball.r))) - 1;
  const bottom = Math.min(floor, Math.ceil(Math.max(...balls.map((ball) => ball.y + ball.r))) + 1);
  for (let y = Math.max(0, top); y <= Math.min(surface.height - 1, bottom); y++) {
    for (let x = Math.max(0, left); x <= Math.min(surface.width - 1, right); x++) {
      const texture = noise(x / grain, y / grain) - 0.5;
      for (let index = balls.length - 1; index >= 0; index--) {
        const ball = balls[index];
        const across = (x - ball.x) / ball.r;
        const down = (y - ball.y) / (ball.r * squash);
        const reach = across * across + down * down;
        if (reach > 1 + texture * rough * 2) continue;
        const shine = 0.46 + across * light * 0.3 - down * 0.42 + texture * rough * 1.9;
        const level = clamp(shine, 0, 0.999) * tones.length;
        const step = Math.floor(level + (dither(x, y) - 0.5) * 0.7);
        surface.set(x, y, tones[clamp(step, 0, tones.length - 1)]);
        break;
      }
    }
  }
}
