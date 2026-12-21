import { SIZE } from "./snow";

/** Trees, rocks, the lamp post, and the snowman. Each is a circle nothing can walk through. */
export const PINES = [
  { x: -2.15, z: -2.0, scale: 1.15 },
  { x: -0.85, z: -2.4, scale: 0.8 },
  { x: 2.2, z: -2.15, scale: 1 },
  { x: -2.45, z: 0.35, scale: 0.7 },
];
export const ROCKS = [
  { x: 1.55, z: -1.0, radius: 0.34 },
  { x: -1.6, z: 2.0, radius: 0.26 },
];
export const LAMP = { x: 2.35, z: 1.1, radius: 0.12 };
export const SNOWMAN = { x: -0.4, z: -1.4, radius: 0.34 };

const OBSTACLES = [
  ...PINES.map(({ x, z, scale }) => ({ x, z, radius: 0.42 * scale })),
  ...ROCKS,
  LAMP,
  SNOWMAN,
];

/** Slides a circle out of every obstacle and back inside the field. */
export function keepClear(position: { x: number; z: number }, radius: number) {
  for (const obstacle of OBSTACLES) {
    const dx = position.x - obstacle.x;
    const dz = position.z - obstacle.z;
    const distance = Math.hypot(dx, dz) || 1;
    const overlap = obstacle.radius + radius - distance;
    if (overlap > 0) {
      position.x += (dx / distance) * overlap;
      position.z += (dz / distance) * overlap;
    }
  }
  const edge = SIZE / 2 - radius - 0.06;
  position.x = Math.min(edge, Math.max(-edge, position.x));
  position.z = Math.min(edge, Math.max(-edge, position.z));
}
