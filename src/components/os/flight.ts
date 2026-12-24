import { fade, play, reducedMotion, running, settle, type Box } from "./motion";

/** A place on screen, with a copy of the icon drawn there if there is one. */
export type Spot = Box & { icon?: HTMLElement };

export function spotOf(element: HTMLElement): Spot {
  const { left, top, width, height } = element.getBoundingClientRect();
  const spot = { left, top, width, height };
  if (!element.matches(".os-tile, .os-paper")) return spot;
  const icon = element.cloneNode(true) as HTMLElement;
  // The size comes from where the icon sits, which the copy is about to leave.
  icon.style.setProperty("--size", getComputedStyle(element).getPropertyValue("--size"));
  icon.style.opacity = "";
  return { ...spot, icon };
}

/** What's visible of a window: the middle of it, and its size. */
type Pose = { x: number; y: number; width: number; height: number };
const CHANNELS = ["x", "y", "width", "height"] as const;
const poseOf = ({ left, top, width, height }: Box): Pose => ({
  x: left + width / 2,
  y: top + height / 2,
  width,
  height,
});
const STILL: Pose = { x: 0, y: 0, width: 0, height: 0 };

/**
 * Seconds to respond, and how much it's damped (1 never overshoots). Across and down run at
 * different speeds, so windows curve: up and out of the dock, then over and down into it.
 */
type Feel = { across: number; down: number; size: number; damping: number; seconds: number };
const OPEN: Feel = { across: 0.44, down: 0.37, size: 0.41, damping: 0.84, seconds: 0.48 };
const CLOSE: Feel = { across: 0.33, down: 0.41, size: 0.37, damping: 1, seconds: 0.42 };

function spring(from: number, to: number, velocity: number, response: number, feel: Feel) {
  const speed = (2 * Math.PI) / response;
  const { damping, seconds } = feel;
  const start = from - to;
  const wobble = speed * Math.sqrt(1 - damping * damping);
  const at = (time: number) => {
    const decay = Math.exp(-damping * speed * time);
    if (!wobble) return decay * (start + (velocity + speed * start) * time);
    const swing = (velocity + damping * speed * start) / wobble;
    return decay * (start * Math.cos(wobble * time) + swing * Math.sin(wobble * time));
  };
  // Springs never quite arrive. Spread what's left over the way there, so this one does.
  const left = at(seconds);
  return (time: number) => to + at(time) - left * (time / seconds) ** 3;
}

function path(from: Pose, to: Pose, velocity: Pose, feel: Feel) {
  const response = { x: feel.across, y: feel.down, width: feel.size, height: feel.size };
  const springs = CHANNELS.map((key) =>
    spring(from[key], to[key], velocity[key], response[key], feel),
  );
  return (time: number): Pose => {
    const [x, y, width, height] = springs.map((at) => at(time));
    return { x, y, width: Math.max(1, width), height: Math.max(1, height) };
  };
}

/** 0 to 1 as `value` goes from one edge to the other, in either direction. */
const ramp = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

const SHADOW = 100;

/** How a window laid out at `full` looks at `pose`: scaled to cover it, and cropped to its shape. */
function draw(pose: Pose, full: Box, home: Spot, corner: number) {
  const { width, height } = pose;
  const left = pose.x - width / 2;
  const top = pose.y - height / 2;
  const scale = Math.max(width / full.width, height / full.height);
  const sides = (full.width - width / scale) / 2;
  const bottom = full.height - height / scale;
  // 0 when it's the icon, 1 when it's the window.
  const grown = ramp(width, home.width, full.width);
  // Clipping would cut the shadow off, so the clip starts out wide enough for it.
  const slack = SHADOW * ramp(grown, 0.7, 1);
  // Corners only swell to the icon's as it shows through, or the window would turn into a pebble.
  const bend = ramp(grown, 0.55, 0.1);
  const round = corner && (corner * (1 - bend) + width * 0.26 * bend) / scale;
  return {
    frame: {
      transform: `translate(${left - sides * scale - full.left}px, ${top - full.top}px) scale(${scale})`,
      // The icon has covered it by the end; without one, it dissolves into what it came from.
      opacity: ramp(grown, 0, home.icon ? 0.04 : 0.3),
    },
    clip: {
      clipPath: `inset(${-slack}px ${sides - slack}px ${bottom - slack}px round ${round}px)`,
    },
    icon: (size: number) => ({
      transform: `translate(${left}px, ${top}px) scale(${width / size}, ${height / size})`,
      opacity: ramp(grown, 0.42, 0.1),
    }),
  };
}

type Flight = {
  leaving: boolean;
  home: Spot;
  /** Where it is and how fast it's going, or null once it has landed. */
  now: () => { pose: Pose; velocity: Pose } | null;
  finished: Promise<boolean>;
};
const flights = new WeakMap<HTMLElement, Flight>();

/** Resolves to whether it landed; false means something newer took over. */
function fly(element: HTMLElement, home: Spot, leaving: boolean, land?: () => void) {
  const before = flights.get(element)?.now();
  const shown = poseOf(element.getBoundingClientRect());
  settle(element);
  const full = element.getBoundingClientRect();
  const corner = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;

  // Turning round halfway carries on from where it is, at the speed it was going.
  const start = before?.pose ?? (leaving ? shown : poseOf(home));
  const end = poseOf(leaving ? home : full);
  const feel = leaving ? CLOSE : OPEN;
  const at = path(start, end, before?.velocity ?? STILL, feel);
  const steps = Math.ceil(feel.seconds * 60);
  const drawn = Array.from({ length: steps + 1 }, (_, step) =>
    draw(at((step / steps) * feel.seconds), full, home, corner),
  );

  const timing: KeyframeAnimationOptions = { duration: feel.seconds * 1000, fill: "both" };
  // Apart, because only the clip needs the main thread; the rest stays smooth when that's busy.
  const animation = element.animate(
    drawn.map((step) => step.frame),
    timing,
  );
  const animations = [
    animation,
    element.animate(
      drawn.map((step) => step.clip),
      timing,
    ),
  ];
  const { icon } = home;
  if (icon) {
    const size = parseFloat(icon.style.getPropertyValue("--size"));
    icon.classList.add("os-ghost");
    element.insertAdjacentElement("afterend", icon);
    animations.push(
      icon.animate(
        drawn.map((step) => step.icon(size)),
        timing,
      ),
    );
  }
  element.dataset.flying = "";

  let landed = false;
  const clear = () => {
    icon?.remove();
    delete element.dataset.flying;
  };
  const cancel = () => {
    clear();
    animations.forEach((item) => item.cancel());
    flights.delete(element);
  };
  const finished = animation.finished.then(
    () => {
      landed = true;
      // On the way out it keeps its last frame until React puts it away.
      if (leaving) clear();
      else settle(element);
      land?.();
      return true;
    },
    () => false,
  );
  running.set(element, { cancel });
  flights.set(element, {
    leaving,
    home,
    finished,
    now: () => {
      if (landed) return null;
      const time = Math.min(Number(animation.currentTime ?? 0) / 1000, feel.seconds);
      const pose = at(time);
      const last = at(Math.max(0, time - 0.004));
      const velocity = { ...STILL };
      for (const key of CHANNELS) velocity[key] = (pose[key] - last[key]) / 0.004;
      return { pose, velocity };
    },
  });
  return finished;
}

/** Grow out of the icon that opened it, or settle in place when there isn't one. */
export function openFrom(element: HTMLElement, origin: Spot | null) {
  if (reducedMotion()) return fade(element, 0, 1);
  const flight = flights.get(element);
  if (flight && !flight.leaving) return flight.finished;
  // On its way to the dock, or put away there, it comes back from the same place.
  const home = flight?.now() ? flight.home : (origin ?? flight?.home);
  if (home) return fly(element, home, false);
  return play(
    element,
    [
      { transform: "translateY(12px) scale(0.96)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    260,
  );
}

/** Shrink into an icon in the dock, turning into it on the way. */
export function closeInto(element: HTMLElement, tile: HTMLElement | null) {
  if (reducedMotion()) return fade(element, 1, 0);
  if (!tile)
    return play(element, [{ opacity: 1 }, { transform: "scale(0.95)", opacity: 0 }], 160, {
      easing: "ease-out",
      leaving: true,
    });
  const home = spotOf(tile);
  // A minimized window's icon is new to the dock, so its place stays empty until this lands.
  const arriving = !!tile.closest("[data-dock-window]");
  if (arriving) tile.style.opacity = "0";
  return fly(element, home, true, () => bounce(tile)).finally(() => {
    if (arriving) tile.style.opacity = "";
  });
}

/** The dock takes the weight of whatever landed on it. */
const bounce = (tile: HTMLElement) =>
  tile.animate(
    [
      { transform: "none", easing: "ease-out" },
      { transform: "scale(1.07, 0.88)", offset: 0.25, easing: "ease-in-out" },
      { transform: "translateY(-3px) scale(0.98, 1.04)", offset: 0.6, easing: "ease-in-out" },
      { transform: "none" },
    ],
    340,
  );
