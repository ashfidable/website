import * as THREE from "three";
import { STEP, type Snow } from "./snow";
import { keepClear } from "./world";

// Top speed on a trodden path, and the share of it lost wading through deep snow.
const WALK = 1.5;
const SLOG = 0.6;
const TURN = 9;
// One step covers this much ground and lifts the foot this high.
const STRIDE = 0.42;
const LIFT = 0.3;
// Each foot is a small ball, set this far from the centre line.
const FOOT = 0.1;
const GAP = 0.1;
// The belly is a bigger ball. In deep snow it ploughs a trench between the footprints.
const BELLY = { height: 0.33, radius: 0.23 };
const JUMP = 3.4;
const GRAVITY = 9.8;

export const WALKER_RADIUS = BELLY.radius;

export type Walker = ReturnType<typeof createWalker>;

/**
 * The little character. All it knows about snow is `snow.press`: once for each
 * foot and once for its belly, on every step that it moves.
 */
export function createWalker(snow: Snow, onPuff: (x: number, z: number, strength: number) => void) {
  // `position.y` is the height of a jump. Feet rest on the trodden snow.
  const position = new THREE.Vector3();
  const feet = [new THREE.Vector3(), new THREE.Vector3()];
  const planted = [true, true];
  // Keys push `steer`; a tap sets `goal`.
  const steer = new THREE.Vector2();
  const goal = new THREE.Vector2();
  // A push from outside, such as a snowball. It fades within a moment.
  const shove = new THREE.Vector2();
  const state = { heading: 0, speed: 0, stride: 0, rise: 0, stuck: 0, hasGoal: false };

  // Where the walker and each foot were a step ago, to tell whether they moved.
  const lastPosition = new THREE.Vector3();
  const lastFoot = new THREE.Vector3();

  /** Puts the feet where the stride has them, and presses each one that moved. */
  const placeFeet = () => {
    let moved = false;
    const forwardX = Math.sin(state.heading);
    const forwardZ = Math.cos(state.heading);
    // Feet swing less as the walker slows, and tuck in during a jump.
    const swing = position.y > 0 ? 0 : Math.min(state.speed / WALK, 0.5) * 2;
    feet.forEach((foot, index) => {
      const side = index ? 1 : -1;
      const phase = state.stride + index * Math.PI;
      const reach = Math.sin(phase) * (STRIDE / 2) * swing;
      const raised = Math.max(0, Math.cos(phase)) * LIFT * swing;
      lastFoot.copy(foot);
      foot.set(
        position.x - forwardZ * side * GAP + forwardX * reach,
        snow.floor() + position.y + raised,
        position.z + forwardX * side * GAP + forwardZ * reach,
      );
      // A foot standing still has made its dent already.
      if (foot.distanceTo(lastFoot) < 0.0002) return;
      moved = true;
      const pushed = snow.press(foot.x, foot.y + FOOT, foot.z, FOOT, 0.2);
      // A foot coming down into fresh snow kicks up a puff.
      const down = raised === 0;
      if (down && !planted[index] && pushed > 0.00002) onPuff(foot.x, foot.z, 0.35);
      planted[index] = down;
    });
    return moved;
  };

  return {
    position,
    feet,
    steer,
    goal,
    state,
    place(x: number, z: number, heading: number) {
      position.set(x, 0, z);
      shove.set(0, 0);
      Object.assign(state, { heading, speed: 0, stride: 0, rise: 0, stuck: 0, hasGoal: false });
      placeFeet();
    },
    walkTo(x: number, z: number) {
      // A spot inside a tree can't be reached, so aim for the nearest clear ground.
      const spot = { x, z };
      keepClear(spot, WALKER_RADIUS);
      goal.set(spot.x, spot.z);
      state.stuck = 0;
      state.hasGoal = true;
    },
    jump() {
      if (position.y === 0) state.rise = JUMP;
    },
    /** A hit knocks the walker off their feet. They land with a crater, like any jump. */
    knock(x: number, z: number) {
      shove.set(x, z);
      state.hasGoal = false;
      if (position.y === 0) state.rise = JUMP * 0.55;
    },
    step() {
      let towardX = steer.x;
      let towardZ = steer.y;
      if (towardX || towardZ) {
        state.hasGoal = false;
      } else if (state.hasGoal) {
        towardX = goal.x - position.x;
        towardZ = goal.y - position.z;
        if (Math.hypot(towardX, towardZ) < 0.08) state.hasGoal = false;
      }

      let topSpeed = 0;
      if (state.hasGoal || steer.x || steer.y) {
        // Turn toward the target, and only stride out once roughly facing it.
        const wanted = Math.atan2(towardX, towardZ) - state.heading;
        const turn = Math.atan2(Math.sin(wanted), Math.cos(wanted));
        state.heading += Math.min(Math.max(turn, -TURN * STEP), TURN * STEP);
        // Deep snow is slow going. A path you've already trodden is quick.
        const ahead = snow.heightAt(
          position.x + Math.sin(state.heading) * 0.3,
          position.z + Math.cos(state.heading) * 0.3,
        );
        topSpeed = WALK * Math.max(0, Math.cos(turn)) * (1 - SLOG * Math.min(ahead / 0.5, 1));
      }
      state.speed += (topSpeed - state.speed) * 8 * STEP;
      position.x += (Math.sin(state.heading) * state.speed + shove.x) * STEP;
      position.z += (Math.cos(state.heading) * state.speed + shove.y) * STEP;
      shove.multiplyScalar(1 - 5 * STEP);
      keepClear(position, WALKER_RADIUS);
      // After two seconds of getting nowhere, give up rather than march on the spot.
      const covered = Math.hypot(position.x - lastPosition.x, position.z - lastPosition.z);
      const blocked = state.speed > 0.3 && covered < state.speed * STEP * 0.1;
      state.stuck = blocked ? state.stuck + STEP : 0;
      if (state.stuck > 2) state.hasGoal = false;
      lastPosition.copy(position);
      state.stride += ((state.speed * STEP) / STRIDE) * Math.PI;

      if (state.rise !== 0 || position.y > 0) {
        state.rise -= GRAVITY * STEP;
        position.y += state.rise * STEP;
        if (position.y <= 0) {
          // Landing: sit down hard and leave a crater.
          position.y = 0;
          state.rise = 0;
          snow.press(position.x, 0.2, position.z, 0.32);
          onPuff(position.x, position.z, 1);
        }
      }

      // Standing still presses nothing new, so it costs nothing. Snow piles up around you.
      if (placeFeet()) {
        snow.press(position.x, snow.floor() + position.y + BELLY.height, position.z, BELLY.radius);
      }
    },
  };
}
