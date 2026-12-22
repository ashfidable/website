import { startGarden, type GardenMessage } from "./garden-loop";

// The garden draws here, so a busy page never holds it up and it never holds up the page.
let send: ReturnType<typeof startGarden> | undefined;
self.onmessage = ({ data }: MessageEvent<GardenMessage>) => {
  if ("canvas" in data) send = startGarden(data.canvas, () => self.postMessage("ready"));
  else send?.(data);
};
