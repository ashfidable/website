import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { focusRing } from "../terminal/data";
import { ViewIcon, type View } from "./apps";
import { boxOf, closeInto, moveFrom, openFrom, perFrame, settle, type Box } from "./motion";
import { TitleSlot } from "./views";

export type Layout = "normal" | "max" | "left" | "right";
export type Win = { view: View; z: number; minimized: boolean; layout: Layout; box: Box };

const MENU_BAR = 40;
const EDGE = 10;
const MIN_WIDTH = 340;
const MIN_HEIGHT = 240;
const DRAG_THRESHOLD = 4;

/** Keep enough of the title bar on screen to grab it again. */
export function keepReachable(box: Box): Box {
  const width = Math.min(box.width, innerWidth - 16);
  return {
    width,
    height: Math.min(box.height, innerHeight - MENU_BAR - 16),
    left: Math.min(Math.max(box.left, 120 - width), innerWidth - 120),
    top: Math.min(Math.max(box.top, MENU_BAR), innerHeight - 120),
  };
}

export const layoutStyle: Record<Exclude<Layout, "normal">, CSSProperties> = {
  max: { left: 8, top: 44, width: "calc(100% - 16px)", height: "calc(100% - 140px)" },
  left: { left: 8, top: 44, width: "calc(50% - 12px)", height: "calc(100% - 140px)" },
  right: {
    left: "calc(50% + 4px)",
    top: 44,
    width: "calc(50% - 12px)",
    height: "calc(100% - 140px)",
  },
};

function layoutAt(x: number, y: number): Layout {
  if (y <= MENU_BAR - 4) return "max";
  if (x <= EDGE) return "left";
  if (x >= innerWidth - EDGE) return "right";
  return "normal";
}

const handles = [
  ["n", "inset-x-3 -top-1 h-2 cursor-ns-resize"],
  ["s", "inset-x-3 -bottom-1 h-2 cursor-ns-resize"],
  ["w", "inset-y-3 -left-1 w-2 cursor-ew-resize"],
  ["e", "inset-y-3 -right-1 w-2 cursor-ew-resize"],
  ["nw", "-left-1 -top-1 size-4 cursor-nwse-resize"],
  ["ne", "-right-1 -top-1 size-4 cursor-nesw-resize"],
  ["sw", "-bottom-1 -left-1 size-4 cursor-nesw-resize"],
  ["se", "-bottom-1 -right-1 size-4 cursor-nwse-resize"],
];

export function Window({
  win,
  focused,
  origin,
  onFocus,
  onClose,
  onMinimize,
  onLayout,
  onSnapPreview,
  children,
}: {
  win: Win;
  focused: boolean;
  /** Where it was opened from, read once when it mounts. */
  origin: () => Box | null;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onLayout: (layout: Layout, box?: Box) => void;
  onSnapPreview: (layout: Layout) => void;
  children: ReactNode;
}) {
  const frame = useRef<HTMLElement>(null);
  const from = useRef<Box | null>(null);
  const closing = useRef(false);
  const minimizedBefore = useRef(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { view, layout, box, minimized } = win;
  const dockTile = `[data-dock-window="${view.id}"]`;

  useLayoutEffect(() => {
    void openFrom(frame.current!, origin());
    frame.current!.focus({ preventScroll: true });
  }, []);

  // Whichever window comes to the front has the keyboard too, unless something in it already does.
  useEffect(() => {
    const element = frame.current!;
    if (focused && !minimized && !element.contains(document.activeElement))
      element.focus({ preventScroll: true });
  }, [focused]);

  // Minimized windows stay mounted, so a half-read post is where you left it.
  useLayoutEffect(() => {
    const element = frame.current!;
    if (minimized) {
      void closeInto(element, boxOf(dockTile)).then((done) => {
        if (done) element.dataset.stowed = "";
      });
    } else if (minimizedBefore.current) {
      delete element.dataset.stowed;
      void openFrom(element, from.current ?? origin());
      element.focus({ preventScroll: true });
    }
    from.current = null;
    minimizedBefore.current = minimized;
  }, [minimized]);

  useLayoutEffect(() => {
    if (from.current) void moveFrom(frame.current!, from.current);
    from.current = null;
  }, [layout, box]);

  const setLayout = (next: Layout, nextBox?: Box) => {
    from.current = frame.current!.getBoundingClientRect();
    onLayout(next, nextBox);
  };

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    void closeInto(frame.current!, null).then(onClose);
  };

  const drag = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as Element).closest("button, a")) return;
    const bar = event.currentTarget;
    const element = frame.current!;
    const start = { x: event.clientX, y: event.clientY };
    let origin = box;
    let current = box;
    let moving = false;
    let snap: Layout = "normal";
    bar.setPointerCapture(event.pointerId);

    // Moves are transforms until the window is let go, so dragging never lays the page out again.
    const move = perFrame((next: globalThis.PointerEvent) => {
      const x = next.clientX - start.x;
      const y = next.clientY - start.y;
      if (!moving) {
        if (Math.hypot(x, y) < DRAG_THRESHOLD) return;
        moving = true;
        settle(element);
        element.dataset.dragging = "";
        if (layout !== "normal") {
          // Pull a filled window loose without it slipping out from under the pointer.
          const filled = element.getBoundingClientRect();
          const grab = (start.x - filled.left) / filled.width;
          origin = { ...box, left: start.x - grab * box.width, top: filled.top };
          onLayout("normal", origin);
        }
      }
      current = { ...origin, left: origin.left + x, top: Math.max(MENU_BAR, origin.top + y) };
      element.style.transform = `translate(${current.left - origin.left}px, ${current.top - origin.top}px)`;
      const at = layoutAt(next.clientX, next.clientY);
      if (at !== snap) onSnapPreview((snap = at));
    });
    const end = () => {
      move.flush();
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", end);
      bar.removeEventListener("pointercancel", end);
      delete element.dataset.dragging;
      onSnapPreview("normal");
      if (!moving) return;
      if (snap === "normal") {
        const dropped = keepReachable(current);
        element.style.transform = "";
        element.style.left = `${dropped.left}px`;
        element.style.top = `${dropped.top}px`;
        onLayout("normal", dropped);
      } else {
        from.current = element.getBoundingClientRect();
        element.style.transform = "";
        onLayout(snap, keepReachable(origin));
      }
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  };

  const resize = (event: PointerEvent<HTMLElement>, edges: string) => {
    if (event.button !== 0) return;
    const handle = event.currentTarget;
    const element = frame.current!;
    const start = { x: event.clientX, y: event.clientY };
    const live = element.getBoundingClientRect();
    let current: Box = { left: live.left, top: live.top, width: live.width, height: live.height };
    const first = current;
    settle(element);
    handle.setPointerCapture(event.pointerId);
    const move = perFrame((next: globalThis.PointerEvent) => {
      const x = next.clientX - start.x;
      const y = next.clientY - start.y;
      const width = edges.includes("e")
        ? first.width + x
        : edges.includes("w")
          ? first.width - x
          : first.width;
      const height = edges.includes("s")
        ? first.height + y
        : edges.includes("n")
          ? Math.min(first.height - y, first.top + first.height - MENU_BAR)
          : first.height;
      current = {
        width: Math.max(MIN_WIDTH, width),
        height: Math.max(MIN_HEIGHT, height),
        left: first.left,
        top: first.top,
      };
      if (edges.includes("w")) current.left = first.left + first.width - current.width;
      if (edges.includes("n")) current.top = first.top + first.height - current.height;
      for (const key of ["left", "top", "width", "height"] as const)
        element.style[key] = `${current[key]}px`;
    });
    const end = () => {
      move.flush();
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      onLayout("normal", keepReachable(current));
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  const dot = `os-dot ${focusRing}`;
  return (
    <section
      ref={frame}
      tabIndex={-1}
      aria-label={view.title}
      data-os-window={view.id}
      data-focused={focused}
      aria-hidden={minimized || undefined}
      onPointerDownCapture={() => !focused && onFocus()}
      className="os-window"
      style={{ zIndex: win.z, ...(layout === "normal" ? box : layoutStyle[layout]) }}
    >
      <header
        className="os-titlebar"
        inert={minimized}
        onPointerDown={drag}
        onDoubleClick={(event) => {
          if (!(event.target as Element).closest("button, a"))
            setLayout(layout === "max" ? "normal" : "max");
        }}
      >
        <div className="os-dots">
          <button type="button" className={dot} onClick={close} aria-label="Close" title="Close">
            <svg viewBox="0 0 8 8" aria-hidden="true">
              <path d="M2 2l4 4m0-4L2 6" />
            </svg>
          </button>
          <button
            type="button"
            className={dot}
            onClick={onMinimize}
            aria-label="Minimize"
            title="Minimize"
          >
            <svg viewBox="0 0 8 8" aria-hidden="true">
              <path d="M1.75 4h4.5" />
            </svg>
          </button>
          <button
            type="button"
            className={dot}
            onClick={() => setLayout(layout === "max" ? "normal" : "max")}
            aria-label={layout === "max" ? "Restore size" : "Fill the screen"}
            title={layout === "max" ? "Restore size" : "Fill the screen"}
          >
            <svg viewBox="0 0 8 8" aria-hidden="true">
              <path d={layout === "max" ? "M1.75 4h4.5" : "M1.75 4h4.5M4 1.75v4.5"} />
            </svg>
          </button>
        </div>
        <p className="os-window-title">
          <ViewIcon view={view} className="os-icon-xs" />
          <span className="truncate">{view.title}</span>
        </p>
        <span ref={setSlot} className="os-title-slot" />
      </header>
      <div
        data-os-scroll
        data-scroll-restoration-id={`os-${view.id}`}
        tabIndex={minimized ? -1 : 0}
        role="region"
        aria-label={`${view.title} content`}
        className="os-scroll"
      >
        <TitleSlot.Provider value={slot}>{children}</TitleSlot.Provider>
      </div>
      {handles.map(([edges, className]) => (
        <span
          key={edges}
          aria-hidden="true"
          onPointerDown={(event) => resize(event, edges)}
          className={`absolute touch-none ${className}`}
        />
      ))}
    </section>
  );
}
