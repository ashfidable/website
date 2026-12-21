import * as THREE from "three";
import { STEP, type Snow } from "./snow";
import { keepClear } from "./world";

const START = 0.26;
const BIGGEST = 0.5;
// Share of the snow it rolls over that sticks to it. That leaves little for a lip.
const STICK = 0.12;
const LIP = 0.15;
// Speed lost per second to the snow it ploughs through.
const FRICTION = 2.2;
const GRAB = 9;
const FASTEST = 5;

export type Snowball = ReturnType<typeof createSnowball>;

/** A ball you can shove or drag. It carves a groove and grows as it rolls. */
export function createSnowball(snow: Snow) {
  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const grabTarget = new THREE.Vector3();
  // `resting` turns false when the ball is put down, so it presses a first dent.
  const state = { radius: START, grabbed: false, resting: false };

  const before = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const roll = new THREE.Quaternion();

  return {
    position,
    rotation,
    state,
    place(x: number, z: number) {
      state.radius = START;
      state.grabbed = false;
      state.resting = false;
      position.set(x, snow.floor() + START, z);
      velocity.set(0, 0, 0);
    },
    grab() {
      state.grabbed = true;
      grabTarget.copy(position);
    },
    moveGrab(x: number, z: number) {
      grabTarget.set(x, 0, z);
    },
    release() {
      state.grabbed = false;
    },
    /** `pusher` is anything round that shoves the ball: here, the walker. */
    step(pusher: THREE.Vector3, pusherRadius: number) {
      if (state.grabbed) {
        velocity
          .copy(grabTarget)
          .sub(position)
          .setY(0)
          .multiplyScalar(GRAB)
          .clampLength(0, FASTEST);
      } else {
        velocity.multiplyScalar(1 - FRICTION * STEP);
      }

      before.copy(position);
      position.addScaledVector(velocity, STEP);

      // Whatever walks into the ball moves it out of the way.
      const reach = state.radius * 0.8 + pusherRadius;
      const dx = position.x - pusher.x;
      const dz = position.z - pusher.z;
      const distance = Math.hypot(dx, dz) || 1;
      const jumpedOver = pusher.y > state.radius * 2;
      if (distance < reach && !jumpedOver) {
        position.x += (dx / distance) * (reach - distance);
        position.z += (dz / distance) * (reach - distance);
      }
      keepClear(position, state.radius * 0.8);
      // If a tree stopped the ball, the pusher has to stop too.
      const blocked = reach - Math.hypot(position.x - pusher.x, position.z - pusher.z);
      if (blocked > 0 && !jumpedOver) {
        pusher.x -= (dx / distance) * blocked;
        pusher.z -= (dz / distance) * blocked;
      }

      // Its real speed is however far it actually got, so walls and shoves both count.
      // The limit is for a walker who lands on top of it, which moves it a long way at once.
      velocity.copy(position).sub(before).setY(0).divideScalar(STEP).clampLength(0, FASTEST);
      const moved = velocity.length() * STEP;
      if (moved > 0) {
        axis.set(velocity.z, 0, -velocity.x).normalize();
        rotation.premultiply(roll.setFromAxisAngle(axis, moved / state.radius));
      }

      position.y = snow.floor() + state.radius;
      // A ball at rest has made its dent already. Only a rolling one presses the snow.
      if (moved < 0.0005 && state.resting) return;
      state.resting = true;

      // Some of the snow it rolls over sticks, so the ball grows by that volume.
      const gathered = snow.press(position.x, position.y, position.z, state.radius, LIP);
      state.radius = Math.min(
        BIGGEST,
        Math.cbrt(state.radius ** 3 + (gathered * STICK * 3) / (4 * Math.PI)),
      );
    },
  };
}
