import type { ComponentType } from "react";
import { useSettings, type Interface } from "@/providers/settings-provider";
import { playAudio } from "@/utils/play-audio";
import { Icon } from "./icon";
import { focusRing } from "./terminal/data";
import { calmTransition } from "./terminal/ui";

// The desktop is its own chunk, so readers who stay in the terminal never download it.
let loaded: ComponentType | undefined;
export const loadedDesktop = () => loaded;
export async function loadDesktop() {
  loaded ??= (await import("./os")).Desktop;
  return loaded;
}
// Visitors who picked the desktop before shouldn't wait for the page to start up first.
if (typeof document !== "undefined" && document.documentElement.dataset.interface === "desktop")
  loadDesktop().catch(() => {});

/** Morph between the terminal window and the terminal's icon on the desktop. */
export async function switchInterface(
  next: Interface,
  settings: { interface: Interface; sound: boolean; setInterface: (value: Interface) => void },
) {
  if (next === settings.interface) return;
  // Load first, so the transition has something to morph into.
  if (next === "desktop") {
    try {
      await loadDesktop();
    } catch {
      return; // Offline or mid-deploy: stay in the terminal, which still works.
    }
  }
  playAudio("/audio/fly_in_out.mp3", settings.sound);
  calmTransition("interface", () => settings.setInterface(next));
}

/** One switch, shown in both places, that swaps the terminal for the desktop and back. */
export function InterfaceSwitch({ className = "" }: { className?: string }) {
  const settings = useSettings();
  const desktop = settings.interface === "desktop";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={desktop}
      aria-label="Desktop mode"
      title={desktop ? "Back to the terminal" : "Switch to desktop mode"}
      data-js-only
      data-interface-switch
      onPointerEnter={() => void loadDesktop().catch(() => {})}
      onClick={() => void switchInterface(desktop ? "terminal" : "desktop", settings)}
      className={`interface-switch ${className} ${focusRing}`}
    >
      <span aria-hidden="true" className="interface-switch-knob" />
      <Icon name="mdi:console-line" className="relative" />
      <Icon name="mdi:monitor" className="relative max-sm:hidden" />
      <Icon name="mdi:cellphone" className="relative sm:hidden" />
    </button>
  );
}
