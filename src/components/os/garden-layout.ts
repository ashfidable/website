import type { Season } from "@/lib/seasons";
import type { PlantName } from "./plants";
import type { Rgb } from "./surface";

export type Plant = { name: PlantName; x: number; y: number; born: number };
export type Palette = { base: Rgb; accent: Rgb; dark: boolean; season?: Season };

/** Where things stand, for any screen. Pure, so planting can ask what's under the pointer. */
export function layout(width: number, height: number) {
  const narrow = width < height;
  const horizon = Math.round(height * (narrow ? 0.75 : 0.68));
  const ground = height - horizon;
  return {
    narrow,
    horizon,
    sun: narrow
      ? { x: Math.round(width * 0.6), y: Math.round(height * 0.075), r: 13 }
      : { x: Math.round(width * 0.63), y: Math.round(height * 0.25), r: 17 },
    // On phones it fills the gap at the end of the icon grid.
    house: { x: Math.round(width * (narrow ? 0.75 : 0.68)), y: horizon + 7 },
    pond: narrow
      ? { x: width * 0.2, y: horizon + ground * 0.3, rx: width * 0.17, ry: ground * 0.09 }
      : { x: width * 0.2, y: horizon + ground * 0.44, rx: width * 0.13, ry: ground * 0.16 },
  };
}

export const inPond = ({ pond }: ReturnType<typeof layout>, x: number, y: number, grow = 0) =>
  Math.hypot((x - pond.x) / (pond.rx + grow), (y - pond.y) / (pond.ry + grow * 0.6)) < 1;
