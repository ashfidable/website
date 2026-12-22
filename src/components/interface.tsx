import { useEffect, useState, type ReactNode } from "react";
import { useSettings } from "@/providers/settings-provider";
import { loadDesktop, loadedDesktop } from "./interface-switch";
import { TerminalShell } from "./terminal/shell";

/** The terminal, which is what gets prerendered, or the desktop once a reader has picked it. */
export function Interface({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const [, setReady] = useState(false);
  const wantsDesktop = settings.interface === "desktop";
  const Desktop = loadedDesktop();

  // A saved choice: globals.css hides the prerendered terminal until this arrives.
  useEffect(() => {
    if (!wantsDesktop || loadedDesktop()) return;
    loadDesktop().then(
      () => setReady(true),
      () => settings.setInterface("terminal"),
    );
  }, [wantsDesktop]);

  if (wantsDesktop && Desktop) return <Desktop />;
  return <TerminalShell>{children}</TerminalShell>;
}
