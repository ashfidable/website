import { useEffect, useRef, useState } from "react";

type Scene = { setPaused: (paused: boolean) => void; dispose: () => void };

/**
 * Runs a WebGL preview, and only downloads it once the reader has scrolled it into view:
 * three.js outweighs the rest of the page.
 */
export function usePreviewScene<T extends Scene>(load: () => Promise<(host: HTMLDivElement) => T>) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<T | null>(null);
  const loader = useRef(load);
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loader
          .current()
          .then((create) => {
            if (cancelled || !host.current) return;
            try {
              scene.current = create(host.current);
              setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
              setReady(true);
            } catch {
              setStatus("The preview needs WebGL. You can still read the shaders below.");
            }
          })
          .catch(() => {
            if (!cancelled)
              setStatus("The preview could not load. Refresh to try again; the shaders are below.");
          });
      },
      { threshold: 0.25 },
    );
    if (host.current) observer.observe(host.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  function togglePaused() {
    scene.current?.setPaused(!paused);
    setPaused(!paused);
  }

  return { host, scene, status, ready, paused, togglePaused };
}
