import { useState } from "react";
import { NoScript } from "../no-script";
import { PreviewButton, PreviewButtons, PreviewControls, PreviewSlider } from "../preview-controls";
import { usePreviewScene } from "../use-preview-scene";

export function ToonWater() {
  const { host, scene, status, ready, paused, togglePaused } = usePreviewScene(() =>
    import("./scene").then((module) => module.createWaterScene),
  );
  const [waves, setWaves] = useState(0.14);
  const [foam, setFoam] = useState(0.8);
  return (
    <figure className="toon-water">
      <div className="toon-water-stage">
        <div className="toon-water-canvas" ref={host} />
        {status && (
          <div className="toon-water-status" role="status">
            {status}
          </div>
        )}
        <span className="toon-water-hint">Throw the crate · Tap the water · Drag to orbit</span>
      </div>
      <PreviewControls label="Water preview controls" disabled={!ready}>
        <PreviewSlider
          label="Waves"
          min={0}
          max={0.3}
          step={0.01}
          value={waves}
          onChange={(value) => {
            setWaves(value);
            scene.current?.setWaves(value);
          }}
        />
        <PreviewSlider
          label="Foam"
          min={0}
          max={1}
          step={0.01}
          value={foam}
          onChange={(value) => {
            setFoam(value);
            scene.current?.setFoam(value);
          }}
        />
        <PreviewButtons>
          <PreviewButton
            icon="mdi:package-down"
            label="Drop crate"
            disabled={paused}
            onClick={() => scene.current?.drop()}
          />
          <PreviewButton
            icon={paused ? "mdi:play" : "mdi:pause"}
            label={paused ? "Play" : "Pause"}
            onClick={togglePaused}
          />
          <PreviewButton
            icon="mdi:camera-retake-outline"
            label="Reset view"
            onClick={() => scene.current?.resetView()}
          />
        </PreviewButtons>
      </PreviewControls>
      <NoScript>
        <p>Enable JavaScript for the interactive water preview. The shader code is below.</p>
      </NoScript>
    </figure>
  );
}
