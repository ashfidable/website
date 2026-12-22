import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import vertexShader from "./snow.vert.glsl?raw";
import fragmentShader from "./snow.frag.glsl?raw";
import { CELLS, createSnow, SIZE, STEP } from "./snow";
import { createSnowball } from "./snowball";
import { createSnowman, SHOT_RADIUS } from "./snowman";
import { createWalker, WALKER_RADIUS } from "./walker";
import { LAMP, PINES, ROCKS, SNOWMAN } from "./world";

const VIEW = new THREE.Vector3(8.2, 7.2, 9.6);
const SUN = new THREE.Vector3(-4, 8, 5);
const SEGMENTS = 162;
const FLAKES = 140;
const PUFFS = 70;
// A press that moves fewer pixels than this is a tap, not a drag. Fingers wobble more.
const TAP = { mouse: 6, touch: 12 };
// A fingertip covers a lot of a phone screen, so a touch this many pixels off still counts.
const FINGER = 28;

// Keys steer relative to the camera: [right, forward].
const STEER: Record<string, [number, number]> = {
  KeyW: [0, 1],
  KeyS: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

export function createSnowScene(host: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    "Small character walking through deep snow among pine trees, leaving tracks, while a snowman throws snowballs",
  );
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.copy(VIEW);

  // Tones for every toon material: three flat steps of light.
  const tones = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat);
  tones.minFilter = tones.magFilter = THREE.NearestFilter;
  tones.needsUpdate = true;
  const toon = (color: number, flatShading = false) =>
    Object.assign(new THREE.MeshToonMaterial({ color, gradientMap: tones }), { flatShading });
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8fa6d8, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.copy(SUN).multiplyScalar(1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.002;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
  scene.add(sun);

  // The land the snow lies on: frozen earth over a slab of stone.
  add(new THREE.BoxGeometry(SIZE, 0.5, SIZE), toon(0x8a6650), scene, 0, -0.25).castShadow = false;
  add(
    new THREE.BoxGeometry(SIZE + 0.24, 0.4, SIZE + 0.24),
    toon(0x5f5a72),
    scene,
    0,
    -0.7,
  ).castShadow = false;

  const snowCap = toon(0xf4f8ff, true);
  const needles = [toon(0x2f8f6b, true), toon(0x3aa57a, true)];
  const bark = toon(0x7a4f38, true);
  for (const { x, z, scale } of PINES) {
    const pine = new THREE.Group();
    pine.position.set(x, 0, z);
    pine.scale.setScalar(scale);
    pine.rotation.y = x * 2;
    scene.add(pine);
    add(new THREE.CylinderGeometry(0.08, 0.11, 0.7, 6), bark, pine, 0, 0.35);
    // Three tiers of needles, each with snow resting on its upper half.
    for (const [index, [radius, tall, y]] of [
      [0.66, 0.85, 0.95],
      [0.5, 0.75, 1.42],
      [0.34, 0.62, 1.86],
    ].entries()) {
      add(new THREE.ConeGeometry(radius, tall, 7), needles[index % 2], pine, 0, y);
      const cap = add(new THREE.ConeGeometry(radius * 0.62, tall * 0.6, 7), snowCap, pine);
      cap.position.y = y + tall * 0.2 + 0.02;
    }
  }
  for (const { x, z, radius } of ROCKS) {
    const rock = add(new THREE.DodecahedronGeometry(radius * 1.25), toon(0x7d86a0, true), scene);
    rock.position.set(x, radius * 0.45, z);
    rock.rotation.set(x * 3, z * 2, 0);
    const cap = add(new THREE.DodecahedronGeometry(radius * 0.95), snowCap, scene);
    cap.position.set(x, radius * 1.05, z);
    cap.rotation.copy(rock.rotation);
    cap.scale.y = 0.55;
  }
  const lamp = new THREE.Group();
  lamp.position.set(LAMP.x, 0, LAMP.z);
  scene.add(lamp);
  add(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 6), toon(0x3b3550), lamp, 0, 0.75);
  add(new THREE.BoxGeometry(0.26, 0.05, 0.26), toon(0x3b3550), lamp, 0, 1.5);
  add(
    new THREE.BoxGeometry(0.2, 0.24, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }),
    lamp,
    0,
    1.64,
  );
  add(new THREE.ConeGeometry(0.22, 0.16, 4), toon(0x3b3550), lamp, 0, 1.84).rotation.y =
    Math.PI / 4;
  add(new THREE.ConeGeometry(0.17, 0.1, 4), snowCap, lamp, 0, 1.91).rotation.y = Math.PI / 4;

  // The walker: a round coat, a head, and two boots that step on their own.
  const body = new THREE.Group();
  scene.add(body);
  add(new THREE.CapsuleGeometry(0.17, 0.2, 4, 12), toon(0xe5484d), body, 0, 0.42);
  add(new THREE.TorusGeometry(0.115, 0.045, 6, 14), toon(0xffc94d), body, 0, 0.62).rotation.x =
    Math.PI / 2;
  add(new THREE.SphereGeometry(0.15, 14, 10), toon(0xffd2a8), body, 0, 0.76);
  add(
    new THREE.SphereGeometry(0.16, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    toon(0x2f7fb8),
    body,
    0,
    0.79,
  );
  add(new THREE.SphereGeometry(0.055, 8, 6), toon(0xf4f8ff), body, 0, 0.97);
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.022, 6, 4), toon(0x2b2233), body, side * 0.055, 0.76, 0.138);
  }
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.2, 0.56, 0);
    add(new THREE.CapsuleGeometry(0.045, 0.14, 3, 8), toon(0xe5484d), arm, 0, -0.1);
    add(new THREE.SphereGeometry(0.052, 8, 6), toon(0x2f7fb8), arm, 0, -0.21);
    body.add(arm);
    return arm;
  });
  const boots = [0, 1].map(() =>
    add(new THREE.BoxGeometry(0.12, 0.1, 0.19), toon(0x5a3a2a), scene),
  );

  const ball = add(new THREE.IcosahedronGeometry(1, 1), toon(0xf4f8ff, true), scene);

  // The snowman: three balls of snow, a hat, a scarf, and two twigs for arms.
  const snowmanBody = new THREE.Group();
  snowmanBody.position.set(SNOWMAN.x, 0, SNOWMAN.z);
  scene.add(snowmanBody);
  const packedSnow = toon(0xf4f8ff);
  const coal = toon(0x2b2233);
  add(new THREE.SphereGeometry(0.3, 16, 12), packedSnow, snowmanBody, 0, 0.26);
  add(new THREE.SphereGeometry(0.22, 16, 12), packedSnow, snowmanBody, 0, 0.66);
  add(
    new THREE.TorusGeometry(0.15, 0.045, 6, 16),
    toon(0xe5484d),
    snowmanBody,
    0,
    0.82,
  ).rotation.x = Math.PI / 2;
  for (const y of [0.6, 0.72]) {
    add(new THREE.SphereGeometry(0.022, 6, 4), coal, snowmanBody, 0, y, 0.215);
  }
  const snowmanHead = new THREE.Group();
  snowmanHead.position.y = 0.96;
  snowmanBody.add(snowmanHead);
  add(new THREE.SphereGeometry(0.17, 16, 12), packedSnow, snowmanHead);
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.024, 6, 4), coal, snowmanHead, side * 0.065, 0.04, 0.152);
  }
  add(
    new THREE.ConeGeometry(0.035, 0.16, 6),
    toon(0xff8a3d),
    snowmanHead,
    0,
    -0.01,
    0.23,
  ).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14), coal, snowmanHead, 0, 0.13);
  add(new THREE.CylinderGeometry(0.12, 0.13, 0.2, 14), coal, snowmanHead, 0, 0.24);
  const twigs = [-1, 1].map((side) => {
    const twig = new THREE.Group();
    twig.position.set(side * 0.18, 0.72, 0);
    add(
      new THREE.CylinderGeometry(0.014, 0.02, 0.36, 5),
      bark,
      twig,
      side * 0.16,
      0.06,
    ).rotation.z = -side * 1.2;
    snowmanBody.add(twig);
    return twig;
  });
  // The snowball it is about to throw.
  const inHand = add(ball.geometry, ball.material, twigs[0], -0.36, 0.14);
  inHand.scale.setScalar(SHOT_RADIUS);

  // A ring that shows where a tap sent the walker.
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.14, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff7a59, transparent: true }),
  );
  scene.add(marker);

  // Two sets of flecks: flakes that drift down, and puffs kicked up by feet.
  const fleck = (count: number) => {
    const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.03, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      count,
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const flakeMesh = fleck(FLAKES);
  const flakes = Array.from({ length: FLAKES }, (_, index) => ({
    position: new THREE.Vector3(
      (Math.random() - 0.5) * 7,
      Math.random() * 5,
      (Math.random() - 0.5) * 7,
    ),
    speed: 0.5 + Math.random() * 0.5,
    sway: index * 1.7,
  }));
  const puffMesh = fleck(PUFFS);
  const puffs = Array.from({ length: PUFFS }, () => ({
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    size: 0,
  }));
  let nextPuff = 0;
  const puff = (x: number, z: number, strength: number, y = snow.heightAt(x, z) + 0.05) => {
    for (let i = 0; i < 4 + strength * 22; i++) {
      const particle = puffs[nextPuff++ % PUFFS];
      const angle = Math.random() * Math.PI * 2;
      const out = (0.3 + Math.random() * 0.9) * (0.5 + strength);
      particle.position.set(x, y, z);
      particle.velocity.set(
        Math.cos(angle) * out,
        1 + Math.random() * 2 * strength,
        Math.sin(angle) * out,
      );
      particle.size = 0.7 + Math.random() * 1.1;
    }
  };

  const snow = createSnow();
  const walker = createWalker(snow, puff);
  const snowball = createSnowball(snow);
  const snowman = createSnowman(snow, walker, puff);
  const shotMeshes = snowman.shots.map(() => {
    const shot = add(ball.geometry, ball.material, scene);
    shot.scale.setScalar(SHOT_RADIUS);
    return shot;
  });
  const start = () => {
    snow.reset();
    snowman.reset();
    snowball.place(0.9, 0.2);
    // Walk in from the edge, so the first thing anyone sees is a track being made.
    walker.place(-1.1, 2.4, 2.4);
    walker.walkTo(-0.3, 0.7);
  };
  start();

  // Half floats blend smoothly between texels on every phone. Full floats don't.
  const snowMap = new THREE.DataTexture(
    snow.map,
    CELLS,
    CELLS,
    THREE.RedFormat,
    THREE.HalfFloatType,
  );
  snowMap.minFilter = snowMap.magFilter = THREE.LinearFilter;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    uSnow: { value: snowMap },
    uSize: { value: SIZE },
    uDepth: { value: snow.state.depth },
    uFallen: { value: 0 },
    uTime: { value: 0 },
    uSun: { value: SUN.clone().normalize() },
  };

  // One grid, folded: its outer ring of vertices is flagged with a negative
  // height, and the vertex shader drops those to the ground to make the walls.
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const shape = geometry.attributes.position;
  const last = SEGMENTS;
  const cell = SIZE / (last - 2);
  for (let j = 0; j <= last; j++) {
    for (let i = 0; i <= last; i++) {
      shape.setXYZ(
        j * (last + 1) + i,
        (Math.min(Math.max(i - 1, 0), last - 2) - (last - 2) / 2) * cell,
        i === 0 || j === 0 || i === last || j === last ? -1 : 0,
        (Math.min(Math.max(j - 1, 0), last - 2) - (last - 2) / 2) * cell,
      );
    }
  }
  const field = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, lights: true }),
  );
  field.receiveShadow = true;
  field.frustumCulled = false;
  scene.add(field);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, -0.4, 0);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.3;
  controls.update();
  // OrbitControls claims every touch, which traps anyone scrolling the page on a phone.
  // Give up-and-down swipes back to the browser. A sideways drag still orbits.
  canvas.style.touchAction = "pan-y";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let paused = reduceMotion;
  let previous = performance.now();
  let pending = 0;
  let time = 0;

  const pose = new THREE.Object3D();
  const stepFlecks = (dt: number) => {
    // The snowfall slider sets how many flakes are in the air.
    flakeMesh.count = Math.round(FLAKES * Math.min(snow.state.snowfall * 1.5, 1));
    pose.scale.setScalar(1);
    for (let index = 0; index < flakeMesh.count; index++) {
      const flake = flakes[index];
      flake.position.y -= flake.speed * dt;
      flake.position.x += Math.sin(time * 0.9 + flake.sway) * 0.25 * dt;
      if (flake.position.y < snow.heightAt(flake.position.x, flake.position.z)) {
        flake.position.set((Math.random() - 0.5) * 7, 5, (Math.random() - 0.5) * 7);
      }
      pose.position.copy(flake.position);
      pose.updateMatrix();
      flakeMesh.setMatrixAt(index, pose.matrix);
    }
    flakeMesh.instanceMatrix.needsUpdate = true;

    // Only puffs still in the air are drawn, so most of the time there are none.
    puffMesh.count = 0;
    for (const particle of puffs) {
      if (particle.size === 0) continue;
      particle.velocity.y -= 7 * dt;
      particle.position.addScaledVector(particle.velocity, dt);
      particle.size = Math.max(0, particle.size - dt * 1.6);
      const { x, y, z } = particle.position;
      if (particle.velocity.y < 0 && y < snow.heightAt(x, z)) particle.size = 0;
      pose.position.copy(particle.position);
      pose.scale.setScalar(particle.size);
      pose.updateMatrix();
      puffMesh.setMatrixAt(puffMesh.count++, pose.matrix);
    }
    if (puffMesh.count) puffMesh.instanceMatrix.needsUpdate = true;
  };

  const render = () => {
    const { heading, stride, speed } = walker.state;
    const striding = walker.position.y > 0 ? 0 : Math.min(speed, 1);
    body.position.set(
      walker.position.x,
      snow.floor() + walker.position.y + Math.abs(Math.sin(stride)) * 0.035 * striding,
      walker.position.z,
    );
    body.rotation.set(0.14 * striding, heading, Math.sin(stride) * 0.07 * striding, "YXZ");
    arms.forEach((arm, index) => {
      // Arms swing against the feet, and fly up during a jump.
      arm.rotation.x = Math.sin(stride + index * Math.PI) * -0.7 * striding;
      arm.rotation.z = (index ? 1 : -1) * (walker.position.y > 0 ? 2.2 : 0.18);
    });
    boots.forEach((boot, index) => {
      boot.position.copy(walker.feet[index]);
      boot.position.y += 0.05;
      boot.rotation.y = heading;
    });
    ball.position.copy(snowball.position);
    ball.quaternion.copy(snowball.rotation);
    ball.scale.setScalar(snowball.state.radius);

    // The snowman stands on the snow, watches the walker, and crouches before a throw.
    const { facing, windUp, wobble, dazed } = snowman.state;
    snowmanBody.position.y = snow.state.depth - 0.06;
    snowmanBody.rotation.set(wobble * 0.6, facing, wobble, "YXZ");
    snowmanBody.scale.y = 1 + Math.sin(time * 2.2) * 0.02 - windUp * 0.1;
    snowmanHead.rotation.z = Math.sin(time * 9) * 0.3 * Math.min(dazed, 1);
    twigs[0].rotation.set(-windUp * 0.9, 0, -windUp * 1.1);
    inHand.visible = windUp > 0;
    shotMeshes.forEach((mesh, index) => {
      mesh.visible = snowman.shots[index].flying;
      mesh.position.copy(snowman.shots[index].position);
    });
    marker.visible = walker.state.hasGoal;
    marker.position.set(
      walker.goal.x,
      snow.heightAt(walker.goal.x, walker.goal.y) + 0.02,
      walker.goal.y,
    );
    marker.material.opacity = 0.55 + Math.sin(time * 6) * 0.25;

    // The map only goes to the GPU again on a frame where something changed it.
    if (snow.state.changed) {
      snowMap.needsUpdate = true;
      snow.state.changed = false;
    }
    uniforms.uTime.value = time;
    uniforms.uDepth.value = snow.state.depth;
    uniforms.uFallen.value = snow.state.fallen;
    renderer.render(scene, camera);
  };

  const step = () => {
    time += STEP;
    walker.step();
    snowball.step(walker.position, WALKER_RADIUS);
    snowman.step();
    snow.settle();
  };
  // With motion reduced the preview opens paused, so finish the opening walk first.
  const skipWalk = () => {
    if (!reduceMotion) return;
    for (let i = 0; i < 180; i++) {
      step();
      stepFlecks(STEP);
    }
  };
  skipWalk();

  const resize = new ResizeObserver(() => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    // Pull back on narrow screens so the whole diorama stays in frame.
    camera.fov = camera.aspect < 1.4 ? 30 * (1.4 / camera.aspect) ** 0.8 : 30;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    render();
  });
  resize.observe(host);
  // The loop draws every frame while it runs, so orbiting only needs to while paused.
  const onOrbit = () => {
    if (paused) render();
  };
  controls.addEventListener("change", onOrbit);

  // A capture listener runs ahead of OrbitControls, so grabbing the snowball
  // can switch orbiting off for that drag and leave it on everywhere else.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();
  const centre = new THREE.Vector3();
  let dragging = false;
  // Where the pointer went down, and whether it has moved far enough to be a drag.
  let press: { x: number; y: number; moved: boolean } | null = null;
  const aim = (event: PointerEvent, height: number) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    ground.constant = -height;
    return raycaster.ray.intersectPlane(ground, hitPoint);
  };
  /** Is the pointer on this object? Call `aim` first. A finger only has to land near it. */
  const isOn = (event: PointerEvent, object: THREE.Object3D, lift = 0) => {
    if (raycaster.intersectObject(object).length) return true;
    if (event.pointerType !== "touch") return false;
    const rect = canvas.getBoundingClientRect();
    centre
      .copy(object.position)
      .setY(object.position.y + lift)
      .project(camera);
    const x = rect.left + ((centre.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - centre.y) / 2) * rect.height;
    return Math.hypot(event.clientX - x, event.clientY - y) < FINGER;
  };
  const onDown = (event: PointerEvent) => {
    // Only the first finger counts, so a second one can't drop or steal the ball.
    if (paused || event.button !== 0 || !event.isPrimary) return;
    press = { x: event.clientX, y: event.clientY, moved: false };
    aim(event, 0);
    if (!isOn(event, ball)) return;
    snowball.grab();
    controls.enabled = false;
    dragging = true;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(event.pointerId);
  };
  // The browser decides whether a touch scrolls the page at `touchstart`, which comes
  // right after `pointerdown`. A drag that began on the snowball must not scroll.
  const onTouchStart = (event: TouchEvent) => {
    if (dragging) event.preventDefault();
  };
  const onMove = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    if (press && !press.moved) {
      const slop = event.pointerType === "touch" ? TAP.touch : TAP.mouse;
      press.moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) >= slop;
      // It may still be a tap, so don't let OrbitControls turn the camera yet.
      if (!press.moved) event.stopPropagation();
    }
    if (dragging) {
      if (aim(event, snowball.position.y)) snowball.moveGrab(hitPoint.x, hitPoint.z);
    } else if (event.buttons === 0) {
      aim(event, 0);
      if (isOn(event, ball)) canvas.style.cursor = "grab";
      else canvas.style.cursor = isOn(event, snowmanBody) ? "pointer" : "";
    }
  };
  const onUp = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    if (dragging) {
      snowball.release();
      dragging = false;
      controls.enabled = true;
      canvas.style.cursor = "grab";
    }
    // A tap, not a drag: throw at the snowman, or send the walker to that spot.
    // A `pointercancel` is the browser taking the touch to scroll, so it is never a tap.
    if (event.type === "pointerup" && press && !press.moved) {
      const spot = aim(event, snow.state.depth);
      if (isOn(event, snowmanBody, 0.6)) {
        snowman.throwBack();
      } else if (spot && Math.max(Math.abs(spot.x), Math.abs(spot.z)) < SIZE / 2) {
        walker.walkTo(spot.x, spot.z);
      }
    }
    press = null;
  };
  canvas.addEventListener("pointerdown", onDown, true);
  canvas.addEventListener("touchstart", onTouchStart, { passive: false });
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  // Keys only steer while the preview has focus, so the page still scrolls normally.
  const held = new Set<string>();
  const forward = new THREE.Vector3();
  const steer = () => {
    let right = 0;
    let ahead = 0;
    for (const code of held) {
      right += STEER[code][0];
      ahead += STEER[code][1];
    }
    camera.getWorldDirection(forward).setY(0).normalize();
    walker.steer.set(forward.x * ahead - forward.z * right, forward.z * ahead + forward.x * right);
  };
  const onKey = (event: KeyboardEvent) => {
    // Leave shortcuts such as Cmd+F to the browser. A Mac sends no keyup for a letter
    // while Cmd is down, so let go of every key or the walker would never stop.
    if (event.metaKey || event.ctrlKey || event.altKey) {
      held.clear();
      return;
    }
    const down = event.type === "keydown";
    if (event.code === "Space") {
      if (down && !paused) walker.jump();
    } else if (event.code === "KeyF") {
      if (down && !paused) snowman.throwBack();
    } else if (event.code in STEER) {
      if (down) held.add(event.code);
      else held.delete(event.code);
    } else {
      return;
    }
    event.preventDefault();
  };
  const onBlur = () => held.clear();
  canvas.addEventListener("keydown", onKey);
  canvas.addEventListener("keyup", onKey);
  canvas.addEventListener("blur", onBlur);

  // Offscreen previews draw nothing. The browser already stops frames in hidden tabs.
  const animate = (now: number) => {
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    controls.update();
    if (paused) return;
    steer();
    pending += dt;
    while (pending >= STEP) {
      step();
      pending -= STEP;
    }
    stepFlecks(dt);
    render();
  };
  const observer = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.isIntersecting ? animate : null);
  });
  observer.observe(host);

  return {
    setDepth(value: number) {
      snow.setDepth(value);
      render();
    },
    setSnowfall(value: number) {
      snow.state.snowfall = value;
    },
    setPaused(value: boolean) {
      paused = value;
    },
    jump() {
      walker.jump();
    },
    throwSnowball() {
      snowman.throwBack();
    },
    freshSnow() {
      start();
      skipWalk();
      render();
    },
    resetView() {
      camera.position.copy(VIEW);
      controls.update();
      render();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      resize.disconnect();
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown, true);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("keyup", onKey);
      canvas.removeEventListener("blur", onBlur);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      tones.dispose();
      snowMap.dispose();
      renderer.dispose();
      // Free the GPU memory now rather than whenever the canvas is collected.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
