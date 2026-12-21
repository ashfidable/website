import { DataUtils } from "three";

/** The snow field is a SIZE × SIZE square lying on the ground, centred on the origin. */
export const SIZE = 6;
/** Grid cells per side. Each cell stores how thick the snow is at that spot. */
export const CELLS = 256;
export const STEP = 1 / 60;

const CELL = SIZE / CELLS;
// Trodden snow packs down to this share of its depth. It never vanishes.
const PACKED = 0.15;
// A dent is a bowl: flat in the middle, with a wall that curves up to the
// surface over this share of its radius.
const WALL = 0.45;
// Pushed-out snow stands up in a lip around the dent. The lip is this many
// radii wide, and this tall compared with how deep the dent is.
const LIP_WIDTH = 0.6;
const LIP_HEIGHT = 0.35;
// Depth restored per second when the snowfall is at full strength.
const SNOWFALL = 0.03;
// The GPU blends neighbouring texels before the fallen snow is applied, and that
// is only close to exact while little of it is waiting. So the stored heights are brought
// up to date whenever this much has fallen.
const BAKE = 0.02;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
// The same curve as GLSL's smoothstep: 0 below `from`, 1 above `to`, and no sharp corner between.
const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export type Snow = ReturnType<typeof createSnow>;

export function createSnow() {
  // `fallen` is how much snow has come down since the heights were last baked.
  // `changed` tells the renderer that the map needs sending to the GPU again.
  const state = { depth: 0.3, snowfall: 0.15, fallen: 0, changed: true };
  // Each cell holds its height as it was when last pressed, not as it is now.
  const height = new Float32Array(CELLS * CELLS);
  // The same numbers as half floats, which is what the texture is made of.
  const map = new Uint16Array(CELLS * CELLS);
  const write = (index: number, value: number) => {
    height[index] = value;
    map[index] = DataUtils.toHalfFloat(value);
    state.changed = true;
  };

  // Falling snow moves every cell toward the fresh depth at the same speed. So
  // rather than visit 65,000 cells every step, keep one number for the snow that
  // has fallen, and apply it whenever a height is read. The shader does the same.
  const settled = (stored: number) =>
    stored + clamp(state.depth - stored, -state.fallen, state.fallen);
  // The reverse: the height to store so that it reads back as `now`.
  const unsettled = (now: number) => now + Math.sign(now - state.depth) * state.fallen;

  const toCell = (world: number) => Math.round((world + SIZE / 2) / CELL - 0.5);
  const toWorld = (cell: number) => (cell + 0.5) * CELL - SIZE / 2;

  /** How thick the snow is at a point in the world. */
  const heightAt = (x: number, z: number) =>
    settled(height[clamp(toCell(z), 0, CELLS - 1) * CELLS + clamp(toCell(x), 0, CELLS - 1)]);

  // Visits every cell within `radius` of a point.
  const forCells = (
    x: number,
    z: number,
    radius: number,
    visit: (index: number, distance: number) => void,
  ) => {
    const reach = Math.ceil(radius / CELL);
    const column = toCell(x);
    const row = toCell(z);
    for (let j = Math.max(0, row - reach); j <= Math.min(CELLS - 1, row + reach); j++) {
      for (let i = Math.max(0, column - reach); i <= Math.min(CELLS - 1, column + reach); i++) {
        const distance = Math.sqrt((toWorld(i) - x) ** 2 + (toWorld(j) - z) ** 2);
        if (distance <= radius) visit(j * CELLS + i, distance);
      }
    }
  };

  /**
   * Presses a ball into the snow. `y` is the height of its centre above the ground.
   * The lowest point of the ball sets how deep the dent goes, so a ball resting on
   * the ground digs right down, and one held above the snow leaves nothing.
   * Returns the volume of snow it pushed out of the way.
   */
  const press = (x: number, y: number, z: number, radius: number, lip = LIP_HEIGHT) => {
    const fresh = state.depth;
    const bottom = Math.max(y - radius, fresh * PACKED);
    if (bottom >= fresh) return 0;

    const outer = radius * (1 + LIP_WIDTH);
    const lipHeight = (fresh - bottom) * lip;
    let pushed = 0;
    forCells(x, z, outer, (index, distance) => {
      const now = settled(height[index]);
      if (distance < radius) {
        // Inside the ball: snow can't stand higher than the bowl.
        const bowl = bottom + (fresh - bottom) * smoothstep(1 - WALL, 1, distance / radius);
        if (now > bowl) {
          pushed += now - bowl;
          write(index, unsettled(bowl));
        }
      } else if (now > fresh * 0.98) {
        // Around it: a lip. Only untouched snow rises, so an old track never fills in.
        const across = (distance - radius) / (outer - radius);
        const raised = fresh + lipHeight * Math.sin(Math.PI * across) ** 2;
        if (raised > now) write(index, unsettled(raised));
      }
    });
    return pushed * CELL * CELL;
  };

  // Writes every height as it is right now, so `fallen` can start again from zero.
  // `scale` is for when the fresh depth itself changes.
  const bake = (scale = 1) => {
    for (let index = 0; index < height.length; index++) {
      write(index, settled(height[index]) * scale);
    }
    state.fallen = 0;
  };

  /** Covers every track with fresh snow. */
  const reset = () => {
    height.fill(state.depth);
    bake();
  };
  reset();

  /** One step of weather. Falling snow evens everything out, and it's one addition. */
  const settle = () => {
    state.fallen += state.snowfall * SNOWFALL * STEP;
    if (state.fallen > BAKE) bake();
  };

  return {
    state,
    map,
    heightAt,
    press,
    settle,
    /** The height of fully trodden snow, where feet come to rest. */
    floor: () => state.depth * PACKED,
    /** Changes the depth of fresh snow, keeping every track in proportion. */
    setDepth(depth: number) {
      bake(depth / state.depth);
      state.depth = depth;
    },
    reset,
  };
}
