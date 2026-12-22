import { useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { useSettings } from "@/providers/settings-provider";
import {
  createScene,
  drawScene,
  HORIZON,
  type Palette,
  type Plant,
  type Scene,
} from "./garden-scene";
import { pixelated, plants, type PlantName } from "./pixel-art";

const PLANTS_KEY = "garden-plants";
const MAX_PLANTS = 80;
const FRAME_MS = 110;
const flowers: PlantName[] = ["tulip", "daisy", "sunflower", "bluebell", "mushroom"];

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

/** A random plant at a point given as shares of the screen. Nearest last, so it draws in front. */
export function addPlant(current: Plant[], x: number, y: number, spooky: boolean) {
  const name =
    spooky && Math.random() < 0.6 ? "pumpkin" : flowers[Math.floor(Math.random() * flowers.length)];
  return [...current, { name, x, y, born: Date.now() }]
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
    spooky: root.dataset.theme === "halloween",
  };
}

/** The wallpaper: a pixel garden in the theme's colours. Tapping the grass plants something. */
export function Garden({
  planted,
  onPlant,
}: {
  planted: Plant[];
  onPlant: (x: number, y: number) => void;
}) {
  const { theme, communityTheme } = useSettings();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene>(undefined);
  const plantedRef = useRef(planted);
  plantedRef.current = planted;

  // A layout effect, so the first paint (and the switch transition) already has the garden in it.
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const build = () => {
      // Whole pixels only: about 240 across on phones and up to 480 on wide screens.
      const scale = innerWidth < 640 ? 2 : Math.max(3, Math.round(innerWidth / 480));
      const width = Math.ceil(innerWidth / scale);
      const height = Math.ceil(innerHeight / scale);
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width * scale}px`;
      canvas.style.height = `${height * scale}px`;
      sceneRef.current = createScene(width, height, readPalette());
      drawScene(canvas.getContext("2d")!, sceneRef.current, plantedRef.current, 0);
    };
    build();
    // Themes land on the root element, so follow it instead of racing the provider's effect.
    const observer = new MutationObserver(build);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme", "style"] });
    window.addEventListener("resize", build);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", build);
    };
  }, [theme, communityTheme]);

  useEffect(() => {
    const context = canvasRef.current!.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      if (sceneRef.current)
        drawScene(context, sceneRef.current, plantedRef.current, still.matches ? 0 : now / 1000);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const plant = (event: PointerEvent) => {
    const y = event.clientY / innerHeight;
    if (event.button === 0 && y > HORIZON + 0.03) onPlant(event.clientX / innerWidth, y);
  };

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-os-garden
      onPointerDown={plant}
      className="absolute left-0 top-0 max-w-none"
      style={pixelated}
    />
  );
}
