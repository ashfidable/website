import type { ReactNode } from "react";

/**
 * Something to read when JavaScript is off. With it on, the browser keeps what's inside as plain
 * text, so rendering the children there again wouldn't match and the whole page would be rebuilt.
 */
export function NoScript({ children }: { children: ReactNode }) {
  if (import.meta.env.SSR) return <noscript>{children}</noscript>;
  return <noscript suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />;
}
