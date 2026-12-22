import { useEffect, useRef } from "react";

/** One drawn pixel, the same size the desktop's garden uses. */
const SCALE = 3;
/** Pixel art moves in steps, which also keeps this next to free. */
const FRAME_MS = 100;
const MAX_DRIFT = 6;

type Flake = { x: number; y: number; speed: number; phase: number; big: boolean };

/** Snow behind the terminal, which slowly piles up along the top of the window. */
export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let drift: Float32Array = new Float32Array();
    let ledge = { left: 0, right: 0, top: Infinity };
    let color = "";
    let shade = "";
    let falling = "";
    let time = 0;
    let timer: ReturnType<typeof setInterval> | undefined;

    const measure = () => {
      const box = document.querySelector("section[data-terminal-window]")?.getBoundingClientRect();
      const next = box
        ? {
            left: Math.ceil(box.left / SCALE) + 1,
            right: Math.floor(box.right / SCALE) - 1,
            top: Math.round(box.top / SCALE),
          }
        : { left: 0, right: 0, top: Infinity };
      if (next.left === ledge.left && next.right === ledge.right && next.top === ledge.top) return;
      ledge = next;
      drift = Float32Array.from({ length: Math.max(0, ledge.right - ledge.left) }, (_, index) =>
        // It has been snowing for a while already.
        Math.max(1, 2 + Math.sin(index / 23) + Math.sin(index / 9) * 0.6),
      );
    };
    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = falling;
      for (const { x, y, big, phase } of flakes) {
        const left = Math.round(x + Math.sin(time * 0.7 + phase) * 4);
        context.globalAlpha = big ? 0.9 : 0.55;
        if (big) {
          context.fillRect(left - 1, Math.round(y), 3, 1);
          context.fillRect(left, Math.round(y) - 1, 1, 3);
        } else context.fillRect(left, Math.round(y), 1, 1);
      }
      context.globalAlpha = 1;
      drift.forEach((depth, index) => {
        const tall = Math.round(depth);
        if (!tall) return;
        context.fillStyle = color;
        context.fillRect(ledge.left + index, ledge.top - tall, 1, tall);
        context.fillStyle = shade;
        context.fillRect(ledge.left + index, ledge.top - 1, 1, 1);
      });
    };
    const land = (column: number) => {
      // Roll down to the lowest neighbour, so it heaps instead of making spikes.
      for (let step = 0; step < 4; step++) {
        if ((drift[column - 1] ?? Infinity) < drift[column] - 0.5) column--;
        else if ((drift[column + 1] ?? Infinity) < drift[column] - 0.5) column++;
        else break;
      }
      const edge = Math.min(column, drift.length - 1 - column);
      if (drift[column] < Math.min(MAX_DRIFT, 1 + edge)) drift[column] += 0.5;
    };
    const step = () => {
      time += FRAME_MS / 1000;
      for (const flake of flakes) {
        const before = flake.y;
        flake.y += flake.speed;
        const column = Math.round(flake.x + Math.sin(time * 0.7 + flake.phase) * 4) - ledge.left;
        const landed =
          column >= 0 &&
          column < drift.length &&
          before < ledge.top &&
          flake.y >= ledge.top - drift[column];
        if (landed) land(column);
        if (landed || flake.y > height) {
          flake.y = -2 - Math.random() * 8;
          flake.x = Math.random() * width;
        }
      }
      draw();
    };
    const recolor = () => {
      const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark");
      color = dark ? "#f4f8ff" : "#cfe1f6";
      shade = dark ? "#b9c8e8" : "#9fbde2";
      // White on white is no snow at all.
      falling = dark ? color : "#8fb0da";
    };
    const resize = () => {
      width = canvas.width = Math.ceil(innerWidth / SCALE);
      height = canvas.height = Math.ceil(innerHeight / SCALE);
      canvas.style.width = `${width * SCALE}px`;
      canvas.style.height = `${height * SCALE}px`;
      flakes = Array.from({ length: Math.round((width * height) / 1100) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.7 + Math.random() * 1.3,
        phase: Math.random() * 6,
        big: Math.random() > 0.8,
      }));
      measure();
      draw();
    };
    const run = () => {
      clearInterval(timer);
      timer = undefined;
      if (!document.hidden && !still.matches) timer = setInterval(step, FRAME_MS);
    };
    const retheme = () => {
      recolor();
      measure();
      draw();
    };

    recolor();
    resize();
    run();
    // The window comes and goes when it's minimized, and themes land on the root element.
    const observer = new MutationObserver(retheme);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme", "style"] });
    const panel = document.querySelector("[data-page-content]");
    if (panel) observer.observe(panel, { childList: true, subtree: false });
    const size = new ResizeObserver(() => {
      measure();
      draw();
    });
    const shell = document.querySelector("section[data-terminal-window]");
    if (shell) size.observe(shell);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", run);
    still.addEventListener("change", run);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      size.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", run);
      still.removeEventListener("change", run);
    };
  }, []);

  return <canvas ref={canvasRef} className="christmas-snow" />;
}
