import { useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { inPond, layout, type Palette, type Plant } from "./garden-layout";
import type { GardenUpdate } from "./garden-loop";
import type { Season } from "@/lib/seasons";
import { plants, type PlantName } from "./plants";

const PLANTS_KEY = "garden-plants";
const MAX_PLANTS = 80;
const flowers: PlantName[] = ["tulip", "daisy", "sunflower", "bluebell", "mushroom"];
const winter: PlantName[] = ["snowman", "present", "candy cane", "little fir"];

export function readPlants(): Plant[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PLANTS_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (plant): plant is Plant =>
        !!plant &&
        Object.hasOwn(plants, plant.name) &&
        [plant.x, plant.y, plant.born].every(Number.isFinite),
    );
  } catch {
    return [];
  }
}

export function savePlants(next: Plant[]) {
  try {
    localStorage.setItem(PLANTS_KEY, JSON.stringify(next));
  } catch {
    // The garden still grows for this visit when browser storage is unavailable.
  }
}

/** The garden is drawn on whole pixels: about 200 across on phones, up to 480 on wide screens. */
function grid() {
  const size = innerWidth < 640 ? 2 : Math.max(3, Math.round(innerWidth / 480));
  // Whole pixels of the screen, not of the page: on a zoomed page or a display between 2x and 3x,
  // some rows would come out fatter than others and show up as lines.
  const scale = Math.max(1, Math.round(size * devicePixelRatio)) / devicePixelRatio;
  return { scale, width: Math.ceil(innerWidth / scale), height: Math.ceil(innerHeight / scale) };
}

/** A random plant at a point given as shares of the screen. Nearest last, so it draws in front. */
export function addPlant(current: Plant[], x: number, y: number, season?: Season) {
  const { width, height } = grid();
  const wet = inPond(layout(width, height), x * width, y * height);
  const pick = (names: PlantName[]) => names[Math.floor(Math.random() * names.length)];
  // The pond freezes over at Christmas, so things stand on it too.
  const name =
    season === "christmas"
      ? pick(winter)
      : wet
        ? "lily"
        : season === "halloween" && Math.random() < 0.6
          ? "pumpkin"
          : pick(flowers);
  return [...current, { name, x, y, born: Date.now() } satisfies Plant]
    .slice(-MAX_PLANTS)
    .sort((a, b) => a.y - b.y);
}

function readPalette(): Palette {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const rgb = (variable: string): [number, number, number] => {
    context.fillStyle = styles.getPropertyValue(variable);
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  };
  return {
    base: rgb("--color-theme-primary"),
    accent: rgb("--color-theme-secondary"),
    dark: styles.colorScheme.includes("dark"),
    season: root.dataset.season as Season | undefined,
  };
}

/** Hands the canvas to a worker, or draws on the page in browsers that can't. */
function plantCanvas(canvas: HTMLCanvasElement) {
  const ready = () => (canvas.dataset.ready = "");
  if (typeof canvas.transferControlToOffscreen !== "function" || typeof Worker === "undefined") {
    const loop = import("./garden-loop").then(({ startGarden }) => startGarden(canvas, ready));
    const send = (message: GardenUpdate) =>
      void loop.then(
        (update) => update(message),
        () => {}, // Offline: the plain sky and grass behind the canvas stay.
      );
    return { send, stop: () => send({ running: false }) };
  }
  const worker = new Worker(new URL("./garden-worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ready;
  const offscreen = canvas.transferControlToOffscreen();
  worker.postMessage({ canvas: offscreen }, [offscreen]);
  return {
    send: (message: GardenUpdate) => worker.postMessage(message),
    stop: () => worker.terminate(),
  };
}

/** The wallpaper: a pixel garden in the theme's colours. Tapping the grass plants something. */
export function Garden({
  planted,
  covered,
  onPlant,
}: {
  planted: Plant[];
  /** Something fills the screen in front of it, so there's nothing to animate for. */
  covered: boolean;
  onPlant: (x: number, y: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const garden = useRef<ReturnType<typeof plantCanvas>>(undefined);

  useLayoutEffect(() => {
    // A canvas can only be handed over once, so each mount makes its own.
    const canvas = document.createElement("canvas");
    canvas.className = "os-garden-canvas";
    host.current!.appendChild(canvas);
    garden.current = plantCanvas(canvas);
    const build = () => {
      const { scale, width, height } = grid();
      if (!width || !height) return;
      canvas.style.width = `${width * scale}px`;
      canvas.style.height = `${height * scale}px`;
      garden.current?.send({ width, height, palette: readPalette() });
    };
    build();
    // Themes land on the root element, so follow it instead of racing the provider's effect.
    const observer = new MutationObserver(build);
    observer.observe(document.documentElement, {
      attributeFilter: ["data-theme", "data-season", "style"],
    });
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(build);
    };
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      garden.current?.stop();
      canvas.remove();
    };
  }, []);

  useEffect(() => garden.current?.send({ planted }), [planted]);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      garden.current?.send({ running: !covered && !document.hidden && !still.matches });
    update();
    document.addEventListener("visibilitychange", update);
    still.addEventListener("change", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      still.removeEventListener("change", update);
    };
  }, [covered]);

  const plant = (event: PointerEvent) => {
    const { scale, height, width } = grid();
    if (event.button !== 0 || event.clientY / scale < layout(width, height).horizon + 8) return;
    onPlant(event.clientX / innerWidth, event.clientY / innerHeight);
  };

  return (
    <div ref={host} aria-hidden="true" data-os-garden onPointerDown={plant} className="os-garden" />
  );
}
