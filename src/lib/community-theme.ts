export const paletteKeys = [
  "background",
  "foreground",
  "muted",
  "accent",
  "surface",
  "hover",
  "border",
  "input",
] as const;
export type Palette = Record<(typeof paletteKeys)[number], string>;
export type CommunityTheme = {
  id: string;
  name: string;
  source: string;
  mode: "dark" | "light";
  colors: Palette;
};
export const themeVariables: Record<string, keyof Palette> = {
  background: "background",
  "background-body": "background",
  "theme-primary": "background",
  "body-text": "foreground",
  "body-text-low-contrast": "muted",
  "heading-text": "accent",
  "heading-text-hover": "accent",
  "theme-secondary": "accent",
  link: "accent",
  "link-hover": "accent",
  "card-date-text": "accent",
  "border-highlight": "border",
  "border-highlight-hover": "accent",
  "input-ring-focus": "accent",
  "input-background": "input",
  "button-normal": "surface",
  "card-background": "surface",
  "card-background-hover": "hover",
  "code-background": "surface",
  "icon-hover": "accent",
  "blockquote-indicator": "accent",
};
export function isCommunityTheme(value: unknown): value is CommunityTheme {
  if (!value || typeof value !== "object") return false;
  const t = value as CommunityTheme;
  return (
    typeof t.id === "string" &&
    typeof t.name === "string" &&
    typeof t.source === "string" &&
    (t.mode === "dark" || t.mode === "light") &&
    !!t.colors &&
    paletteKeys.every(
      (key) => typeof t.colors[key] === "string" && /^#[\da-f]{6}$/i.test(t.colors[key]),
    )
  );
}
export function applyCommunityTheme(theme: CommunityTheme | null) {
  const root = document.documentElement;
  for (const [variable, key] of Object.entries(themeVariables)) {
    if (theme) root.style.setProperty(`--color-${variable}`, theme.colors[key]);
    else root.style.removeProperty(`--color-${variable}`);
  }
  if (theme) {
    root.style.setProperty("--color-background-image", "none");
    root.style.colorScheme = theme.mode;
  } else {
    root.style.removeProperty("--color-background-image");
    root.style.removeProperty("color-scheme");
  }
}
