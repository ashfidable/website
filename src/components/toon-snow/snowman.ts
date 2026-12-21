import * as THREE from "three";
import { SIZE, STEP, type Snow } from "./snow";
import type { Walker } from "./walker";
import { SNOWMAN } from "./world";

// Seconds before the first throw, between throws, and spent winding up.
const FIRST = 3.5;
const EVERY = 3.2;
const WIND_UP = 0.6;
// It aims at where the walker is heading, and misses by up to this much.
const SPREAD = 0.55;
// How close a snowball has to pass to the middle of a body to count as a hit.
const HIT = 0.3;
// A hit leaves the snowman dazed for this many seconds.
const DAZED = 3;
// The dent a snowball leaves where it lands.
const CRATER = 0.2;
const GRAVITY = 9.8;
const SHOTS = 6;

export const SHOT_RADIUS = 0.09;

export type Snowman = ReturnType<typeof createSnowman>;

/**
 * A snowman that lobs snowballs at the walker. All it knows about snow is
 * `snow.press`: every snowball that misses lands as a crater.
 */
export function createSnowman(
  snow: Snow,
  walker: Walker,
  onPuff: (x: number, z: number, strength: number, y?: number) => void,
) {
  const shots = Array.from({ length: SHOTS }, () => ({
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    flying: false,
    // The walker's snowballs can only hit the snowman, and the other way round.
    fromWalker: false,
  }));
  let next = 0;
  // `windUp` goes from 0 to 1 as the arm draws back. `wobble` is a lean, in radians.
  const state = { facing: 0, wait: FIRST, windUp: 0, dazed: 0, wobble: 0, wobbleSpeed: 0 };

  // The middle of each body: where a snowball is aimed, and what it must reach to hit.
  const walkerChest = (out: THREE.Vector3) =>
    out.set(walker.position.x, snow.floor() + walker.position.y + 0.45, walker.position.z);
  const snowmanChest = (out: THREE.Vector3) =>
    out.set(SNOWMAN.x, snow.state.depth + 0.6, SNOWMAN.z);

  const from = new THREE.Vector3();
  const target = new THREE.Vector3();

  // Throws a snowball from `from` in an arc that comes down on `target`.
  const lob = (fromWalker: boolean) => {
    const shot = shots[next++ % SHOTS];
    const flight = 0.5 + from.distanceTo(target) * 0.2;
    shot.position.copy(from);
    shot.velocity.copy(target).sub(from).divideScalar(flight);
    // Extra lift, to cancel what gravity takes away during the flight.
    shot.velocity.y += (GRAVITY * flight) / 2;
    shot.flying = true;
    shot.fromWalker = fromWalker;
  };

  const throwAtWalker = () => {
    // From the raised hand, toward where the walker will be about a second from now.
    from.set(
      SNOWMAN.x - Math.cos(state.facing) * 0.3,
      snow.state.depth + 1.05,
      SNOWMAN.z + Math.sin(state.facing) * 0.3,
    );
    const lead = walker.state.speed * 0.9;
    const miss = Math.random() * SPREAD;
    const angle = Math.random() * Math.PI * 2;
    walkerChest(target);
    target.x += Math.sin(walker.state.heading) * lead + Math.cos(angle) * miss;
    target.z += Math.cos(walker.state.heading) * lead + Math.sin(angle) * miss;
    lob(false);
  };

  const reset = () => {
    Object.assign(state, {
      facing: 0,
      wait: FIRST,
      windUp: 0,
      dazed: 0,
      wobble: 0,
      wobbleSpeed: 0,
    });
    for (const shot of shots) shot.flying = false;
  };

  return {
    shots,
    state,
    reset,
    /** The walker throws one back. Only one of theirs is in the air at a time. */
    throwBack() {
      if (shots.some((shot) => shot.flying && shot.fromWalker)) return;
      walkerChest(from).y += 0.25;
      snowmanChest(target);
      walker.state.heading = Math.atan2(target.x - from.x, target.z - from.z);
      lob(true);
    },
    step() {
      state.dazed = Math.max(0, state.dazed - STEP);
      if (state.dazed > 0) {
        // Too dizzy to throw.
        state.wait = EVERY;
      } else {
        // Turn to watch the walker, and throw whenever the wait runs out.
        const turn = Math.atan2(walker.position.x - SNOWMAN.x, walker.position.z - SNOWMAN.z);
        const wanted = turn - state.facing;
        state.facing += Math.atan2(Math.sin(wanted), Math.cos(wanted)) * 5 * STEP;
        state.wait -= STEP;
        if (state.wait <= 0) {
          throwAtWalker();
          state.wait = EVERY + Math.random() * 1.5;
          state.wobbleSpeed = -2;
        }
      }
      state.windUp = Math.min(Math.max(1 - state.wait / WIND_UP, 0), 1);
      // The wobble is a spring. A hit sets it swinging, and it comes to rest by itself.
      state.wobbleSpeed -= (state.wobble * 90 + state.wobbleSpeed * 5) * STEP;
      state.wobble += state.wobbleSpeed * STEP;

      for (const shot of shots) {
        if (!shot.flying) continue;
        shot.velocity.y -= GRAVITY * STEP;
        shot.position.addScaledVector(shot.velocity, STEP);
        const { x, y, z } = shot.position;

        // A hit knocks the walker back, or leaves the snowman dazed.
        if (
          shot.position.distanceTo(shot.fromWalker ? snowmanChest(target) : walkerChest(target)) <
          HIT
        ) {
          shot.flying = false;
          onPuff(x, z, 0.6, y);
          if (shot.fromWalker) {
            state.dazed = DAZED;
            state.wobbleSpeed = 4.5;
          } else {
            walker.knock(shot.velocity.x * 0.3, shot.velocity.z * 0.3);
          }
          continue;
        }

        // A miss leaves a crater where it lands. Off the edge, it just falls away.
        const overSnow = Math.max(Math.abs(x), Math.abs(z)) < SIZE / 2;
        if (overSnow && y < snow.heightAt(x, z)) {
          shot.flying = false;
          snow.press(x, snow.state.depth * 0.4 + CRATER, z, CRATER, 0.6);
          onPuff(x, z, 0.5);
        } else if (y < -1.5) {
          shot.flying = false;
        }
      }
    },
  };
}
