import { useEffect, useRef, useState } from "react";
import { NoScript } from "../no-script";
import { PreviewButton, PreviewButtons, PreviewControls, PreviewSlider } from "../preview-controls";
import type { createSnowScene } from "./scene";

export function ToonSnow() {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createSnowScene> | null>(null);
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [depth, setDepth] = useState(0.3);
  const [snowfall, setSnowfall] = useState(0.15);
  useEffect(() => {
    let cancelled = false;
    import("./scene")
      .then(({ createSnowScene }) => {
        if (cancelled || !host.current) return;
        try {
          scene.current = createSnowScene(host.current);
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
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  return (
    <figure className="toon-snow">
      <div className="toon-snow-stage">
        <div className="toon-snow-canvas" ref={host} />
        {status && (
          <div className="toon-snow-status" role="status">
            {status}
          </div>
        )}
        <span className="toon-snow-hint">Tap to walk · Tap the snowman · Drag the snowball</span>
      </div>
      <PreviewControls label="Snow preview controls" disabled={!ready}>
        <PreviewSlider
          label="Depth"
          min={0.1}
          max={0.45}
          step={0.01}
          value={depth}
          onChange={(value) => {
            setDepth(value);
            scene.current?.setDepth(value);
          }}
        />
        <PreviewSlider
          label="Snowfall"
          min={0}
          max={1}
          step={0.01}
          value={snowfall}
          onChange={(value) => {
            setSnowfall(value);
            scene.current?.setSnowfall(value);
          }}
        />
        <PreviewButtons>
          <PreviewButton
            icon="mdi:arrow-up-bold"
            label="Jump"
            disabled={paused}
            onClick={() => scene.current?.jump()}
          />
          <PreviewButton
            icon="mdi:snowman"
            label="Throw a snowball"
            disabled={paused}
            onClick={() => scene.current?.throwSnowball()}
          />
          <PreviewButton
            icon="mdi:snowflake"
            label="Fresh snow"
            onClick={() => scene.current?.freshSnow()}
          />
          <PreviewButton
            icon={paused ? "mdi:play" : "mdi:pause"}
            label={paused ? "Play" : "Pause"}
            onClick={() => {
              scene.current?.setPaused(!paused);
              setPaused(!paused);
            }}
          />
          <PreviewButton
            icon="mdi:camera-retake-outline"
            label="Reset view"
            onClick={() => scene.current?.resetView()}
          />
        </PreviewButtons>
      </PreviewControls>
      <NoScript>
        <p>Enable JavaScript for the interactive snow preview. The shader code is below.</p>
      </NoScript>
    </figure>
  );
}
