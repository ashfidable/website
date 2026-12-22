import type { Palette, Plant } from "./garden-layout";
import { createScene, drawScene, type Context, type Scene } from "./garden-scene";

export type GardenMessage = { canvas: OffscreenCanvas } | GardenUpdate;
export type GardenUpdate =
  | { width: number; height: number; palette: Palette }
  | { planted: Plant[] }
  | { running: boolean };

/** Pixel art moves in steps, so nine frames a second is the look as well as the budget. */
const FRAME_MS = 110;

// Older Safari has workers that can draw but not requestAnimationFrame inside them.
const requestFrame: typeof requestAnimationFrame =
  typeof requestAnimationFrame === "function"
    ? (run) => requestAnimationFrame(run)
    : (run) => setTimeout(() => run(performance.now()), 16) as unknown as number;

/** Runs the wallpaper on a canvas, in a worker or on the page where there isn't one. */
export function startGarden(canvas: OffscreenCanvas | HTMLCanvasElement, onReady: () => void) {
  const context = canvas.getContext("2d", { alpha: false }) as Context;
  let scene: Scene | undefined;
  let planted: Plant[] = [];
  let running = true;
  let frame = 0;
  let last = 0;
  let time = 14; // Anything but zero, so a garden that never moves still has its clouds out.
  let announced = false;

  const draw = (now: number) => {
    if (!scene) return;
    last = now;
    if (running) time = now / 1000;
    drawScene(context, scene, planted, time);
    if (!announced) onReady();
    announced = true;
  };
  // In step with the display: frames sent at any other moment make the page miss one of its own.
  const loop = (now: number) => {
    frame = 0;
    if (now - last >= FRAME_MS) draw(now);
    // Paused gardens still show new plants growing.
    if (running || planted.some((plant) => Date.now() - plant.born < 1200)) wake();
  };
  const wake = () => {
    frame ||= requestFrame(loop);
  };

  return (message: GardenUpdate) => {
    if ("planted" in message) planted = message.planted;
    else if ("running" in message) running = message.running;
    else {
      const { width, height, palette } = message;
      scene = createScene(width, height, palette);
      canvas.width = width;
      canvas.height = height;
      draw(performance.now());
    }
    last = 0;
    wake();
  };
}
