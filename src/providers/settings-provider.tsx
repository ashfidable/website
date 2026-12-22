import { applyCommunityTheme, isCommunityTheme, type CommunityTheme } from "@/lib/community-theme";
import { seasonOn, type Season } from "@/lib/seasons";
import { seasons } from "$content/index";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export const themeNames = [
  "dark",
  "light",
  "dusk",
  "forest",
  "ember",
  "halloween",
  "ocean",
  "rose",
  "mint",
  "lavender",
  "peach",
  "meadow",
  "sand",
] as const;
export type ThemeName = (typeof themeNames)[number];
export const themeLabels: Record<ThemeName, string> = {
  dark: "Circuit Dark",
  light: "Paper Light",
  dusk: "Violet Dusk",
  forest: "Deep Forest",
  ember: "Warm Ember",
  halloween: "Spooky Halloween",
  ocean: "Clear Ocean",
  rose: "Soft Rose",
  mint: "Alpine Mint",
  lavender: "Lavender Sky",
  peach: "Peach Horizon",
  meadow: "Sunny Meadow",
  sand: "Golden Sand",
};

/** The terminal, or the desktop (a home screen with apps on phones). */
export type Interface = "terminal" | "desktop";

type Settings = {
  interface: Interface;
  /** Until they have, the switch points itself out. */
  triedDesktop: boolean;
  theme: ThemeName;
  communityTheme: CommunityTheme | null;
  rounded: boolean;
  sound: boolean;
  hideSpoilers: boolean;
  shortcuts: boolean;
  decorations: boolean;
};
type SettingsContextValue = Settings & {
  /** What the site is dressed up for, if anything. */
  season: Season | undefined;
  changeTheme: (theme: ThemeName) => void;
  saveCommunityTheme: (theme: CommunityTheme) => void;
  setInterface: (value: Interface) => void;
  /** Show the terminal for now, without forgetting that the reader picked the desktop. */
  fallBackToTerminal: () => void;
  toggleRounded: () => void;
  toggleSound: () => void;
  toggleSpoilers: () => void;
  toggleShortcuts: () => void;
  toggleDecorations: () => void;
};

const defaults: Settings = {
  interface: "terminal",
  triedDesktop: false,
  theme: "dark",
  communityTheme: null,
  rounded: true,
  sound: true,
  hideSpoilers: true,
  shortcuts: true,
  decorations: true,
};
const SettingsContext = createContext<SettingsContextValue | null>(null);

function readSettings(): Settings {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = localStorage.getItem("settings");
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<Settings>;
      return {
        ...defaults,
        interface: parsed.interface === "desktop" ? "desktop" : "terminal",
        triedDesktop: parsed.triedDesktop === true || parsed.interface === "desktop",
        communityTheme: isCommunityTheme(parsed.communityTheme) ? parsed.communityTheme : null,
        rounded: parsed.rounded ?? defaults.rounded,
        sound: parsed.sound ?? defaults.sound,
        hideSpoilers: parsed.hideSpoilers ?? defaults.hideSpoilers,
        shortcuts: parsed.shortcuts ?? defaults.shortcuts,
        decorations: parsed.decorations ?? defaults.decorations,
        theme: themeNames.includes(parsed.theme as ThemeName)
          ? (parsed.theme as ThemeName)
          : defaults.theme,
      };
    }
  } catch {}
  return {
    ...defaults,
    theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  };
}

/** The Halloween theme is always spooky; otherwise the dates in site.config.json decide. */
function seasonFor({ theme, communityTheme, decorations }: Settings) {
  if (theme === "halloween" && !communityTheme) return "halloween";
  return decorations ? seasonOn(seasons, new Date()) : undefined;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => ({
    ...defaults,
  }));

  const [loaded, setLoaded] = useState(false);
  const [fellBack, setFellBack] = useState(false);
  const shown = fellBack ? "terminal" : settings.interface;
  useEffect(() => {
    const saved = readSettings();
    setSettings(saved);
    setLoaded(true);
  }, []);
  // Unknown until the visitor's own date and settings are read, like on the server.
  const season = loaded ? seasonFor(settings) : undefined;
  useEffect(() => {
    if (!loaded) return;
    if (season) document.documentElement.dataset.season = season;
    else delete document.documentElement.dataset.season;
    document.documentElement.dataset.interface = shown;
    if (settings.triedDesktop) delete document.documentElement.dataset.desktopNew;
    document.documentElement.dataset.theme = settings.communityTheme?.mode ?? settings.theme;
    applyCommunityTheme(settings.communityTheme);
    document.documentElement.dataset.rounded = String(settings.rounded);
    try {
      localStorage.setItem("settings", JSON.stringify(settings));
    } catch {
      // Preferences still work for this session when browser storage is unavailable.
    }
  }, [settings, loaded, season, shown]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ...settings,
      interface: shown,
      season,
      changeTheme: (theme) =>
        setSettings((current) => ({ ...current, theme, communityTheme: null })),
      saveCommunityTheme: (communityTheme) =>
        setSettings((current) => ({ ...current, communityTheme })),
      setInterface: (value) => {
        setFellBack(false);
        setSettings((current) => ({
          ...current,
          interface: value,
          triedDesktop: current.triedDesktop || value === "desktop",
        }));
      },
      fallBackToTerminal: () => setFellBack(true),
      toggleRounded: () => setSettings((current) => ({ ...current, rounded: !current.rounded })),
      toggleSound: () => setSettings((current) => ({ ...current, sound: !current.sound })),
      toggleShortcuts: () =>
        setSettings((current) => ({ ...current, shortcuts: !current.shortcuts })),
      toggleDecorations: () =>
        setSettings((current) => ({ ...current, decorations: !current.decorations })),
      toggleSpoilers: () =>
        setSettings((current) => ({ ...current, hideSpoilers: !current.hideSpoilers })),
    }),
    [settings, season, shown],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used inside SettingsProvider");
  return value;
}
