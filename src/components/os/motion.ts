export type Box = { left: number; top: number; width: number; height: number };

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Run at most once a frame with the latest arguments. `flush` applies a waiting call right away. */
export function perFrame<Args extends unknown[]>(run: (...args: Args) => void) {
  let frame = 0;
  let latest: Args | undefined;
  const flush = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (latest) run(...latest);
    latest = undefined;
  };
  const schedule = (...args: Args) => {
    latest = args;
    frame ||= requestAnimationFrame(flush);
  };
  return Object.assign(schedule, { flush });
}

export function boxOf(selector: string): Box | null {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box?.width ? box : null;
}

/** The transform that puts an element, laid out at `to`, visually at `from`. */
const offset = (from: Box, to: Box) =>
  `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;

/** Drop whatever is mid-flight, so a drag can take over. */
export function settle(element: HTMLElement) {
  // Kept here because asking the element for its animations makes the browser restyle the page.
  running.get(element)?.cancel();
  running.delete(element);
}
const running = new WeakMap<HTMLElement, Animation>();

/** Resolves to whether it got to finish; false means something newer took over. */
function play(
  element: HTMLElement,
  frames: Keyframe[],
  duration: number,
  { easing = EASE, leaving = false } = {},
) {
  settle(element);
  const animation = element.animate(frames, { duration, easing, fill: "both" });
  running.set(element, animation);
  return animation.finished.then(
    () => {
      // Whatever is leaving keeps its last frame until React removes it.
      if (!leaving) animation.cancel();
      return true;
    },
    () => false,
  );
}

const fade = (element: HTMLElement, from: number, to: number) =>
  play(element, [{ opacity: from }, { opacity: to }], 140, {
    easing: "ease-out",
    leaving: to === 0,
  });

/** Grow from the icon that opened it, or settle in place when there isn't one. */
export function openFrom(element: HTMLElement, origin: Box | null) {
  if (reducedMotion()) return fade(element, 0, 1);
  if (!origin)
    return play(
      element,
      [
        { transform: "translateY(12px) scale(0.96)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      260,
    );
  settle(element);
  const start = { transform: offset(origin, element.getBoundingClientRect()), opacity: 0 };
  return play(
    element,
    [start, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }],
    360,
  );
}

export function closeInto(element: HTMLElement, target: Box | null) {
  if (reducedMotion()) return fade(element, 1, 0);
  if (!target)
    return play(element, [{ opacity: 1 }, { transform: "scale(0.95)", opacity: 0 }], 160, {
      easing: "ease-out",
      leaving: true,
    });
  return play(
    element,
    [
      { opacity: 1 },
      { opacity: 1, offset: 0.5 },
      { transform: offset(target, element.getBoundingClientRect()), opacity: 0 },
    ],
    320,
    { leaving: true },
  );
}

/** Animate a layout that has already changed, starting from where the element was on screen. */
export function moveFrom(element: HTMLElement, from: Box) {
  settle(element);
  if (reducedMotion()) return Promise.resolve(true);
  return play(
    element,
    [{ transform: offset(from, element.getBoundingClientRect()) }, { transform: "none" }],
    300,
  );
}

/** A phone app zooms out of its icon: scaled to the icon's width and cropped to its shape. */
function zoomFrames(icon: Box, box: Box) {
  const scale = icon.width / box.width;
  const crop = Math.max(0, box.height - icon.height / scale);
  return {
    transform: `translate(${icon.left - box.left}px, ${icon.top - box.top}px) scale(${scale})`,
    clipPath: `inset(0 0 ${crop}px 0 round ${(icon.width * 0.26) / scale}px)`,
  };
}
const FULL = { transform: "none", clipPath: "inset(0 0 0 0 round 0px)" };

export function zoomIn(element: HTMLElement, icon: Box | null) {
  if (reducedMotion() || !icon) return fade(element, 0, 1);
  settle(element);
  const start = zoomFrames(icon, element.getBoundingClientRect());
  return play(
    element,
    [
      { ...start, opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { ...FULL, opacity: 1 },
    ],
    440,
  );
}

/** Starts from wherever a swipe left the app, so letting go never jumps. */
export function zoomOut(element: HTMLElement, icon: Box | null) {
  const { transform, clipPath } = getComputedStyle(element);
  element.style.transform = "";
  element.style.clipPath = "";
  if (reducedMotion() || !icon) return fade(element, 1, 0);
  const now = {
    transform,
    clipPath: clipPath === "none" ? FULL.clipPath : clipPath,
  };
  settle(element);
  const end = zoomFrames(icon, element.getBoundingClientRect());
  return play(
    element,
    [
      { ...now, opacity: 1 },
      { opacity: 1, offset: 0.55 },
      { ...end, opacity: 0 },
    ],
    380,
    { leaving: true },
  );
}

/** Push and pop: each side of the screen leads somewhere, and Back retraces it. */
export function slide(element: HTMLElement, side: "left" | "right", leaving: boolean) {
  if (reducedMotion()) return leaving ? fade(element, 1, 0) : fade(element, 0, 1);
  // The page underneath moves less than the one on top, so they read as stacked.
  const away = { transform: side === "right" ? "translateX(100%)" : "translateX(-28%)" };
  const here = { transform: "none" };
  return play(element, leaving ? [here, away] : [away, here], 380, { leaving });
}

export function springBack(element: HTMLElement) {
  const { transform, clipPath } = getComputedStyle(element);
  element.style.transform = "";
  element.style.clipPath = "";
  return play(element, [{ transform, clipPath }, FULL], 320);
}
