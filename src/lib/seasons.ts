import type { SiteConfig } from "@/content/schema";

export type Season = keyof SiteConfig["seasons"];

/** The season a date falls in. Ranges are MM-DD, include both ends, and may run over New Year. */
export function seasonOn(seasons: SiteConfig["seasons"], date: Date): Season | undefined {
  const day = [date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return (Object.keys(seasons) as Season[]).find((name) => {
    const { start, end } = seasons[name];
    return start <= end ? day >= start && day <= end : day >= start || day <= end;
  });
}
