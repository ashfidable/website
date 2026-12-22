import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { site, socialLinks } from "$content/index";
import { Icon } from "../icon";
import { InterfaceSwitch } from "../interface-switch";
import { focusRing, latestPosts, latestSnippets } from "../terminal/data";
import { AppIcon, appById, apps, GlyphTile, LinkTile, type AppId, type View } from "./apps";
import { boxOf, perFrame, slide, springBack, zoomIn, zoomOut, type Box } from "./motion";
import { PixelClock } from "./pixel-art";
import { Hello, PostList, Status, TitleSlot } from "./views";

const dock: AppId[] = ["blog", "snippets"];

/** Posts sit on top of their list; everything else opens from the home screen. */
const parentOf = (view: View) => (view.post ? `/${view.post.kind}` : "/");
const iconFor = (view: View) => boxOf(`[data-os-home] [data-app-icon="${view.app}"]`);

export function PhoneHome({
  now,
  onSearch,
  onPlant,
}: {
  now: Date | null;
  onSearch: () => void;
  onPlant: () => void;
}) {
  const newest = [...latestPosts, ...latestSnippets]
    .sort((a, b) => b.published_time.getTime() - a.published_time.getTime())
    .slice(0, 2);
  const time = now?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  return (
    <div data-os-home className="os-home">
      <div className="os-home-scroll">
        <div className="flex items-start justify-between gap-4">
          <div className="os-on-garden">
            <PixelClock time={time ?? "00:00"} className={`h-[42px] ${time ? "" : "opacity-0"}`} />
            <time className="mt-2 block font-semibold">
              {now?.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) ??
                "\u00a0"}
            </time>
          </div>
          <InterfaceSwitch />
        </div>
        <section className="os-widget mt-5">
          <Hello>
            <p className="mt-1 text-[0.8125rem]">Welcome to my digital garden.</p>
          </Hello>
          <Status />
        </section>
        <section className="os-widget mt-3">
          <h2 className="sr-only">Latest</h2>
          <PostList posts={newest} compact />
        </section>
        <nav aria-label="Apps" className="os-app-grid">
          {apps
            .filter((app) => !dock.includes(app.id))
            .map((app) => (
              <Link
                key={app.id}
                to={app.path.split("#")[0] as any}
                hash={app.path.split("#")[1]}
                className={`os-app ${focusRing}`}
              >
                <span data-app-icon={app.id}>
                  <AppIcon id={app.id} />
                </span>
                {app.name}
              </Link>
            ))}
          {socialLinks.map((link) => (
            <a key={link.name} href={link.url} className={`os-app ${focusRing}`}>
              <LinkTile link={link} />
              {link.name}
            </a>
          ))}
          <a href={site.supportUrl} className={`os-app ${focusRing}`}>
            <GlyphTile name="coffee" />
            Coffee
          </a>
        </nav>
      </div>
      <nav aria-label="Dock" className="os-phone-dock">
        {dock.map((id) => (
          <Link
            key={id}
            to={appById(id).path as any}
            aria-label={appById(id).name}
            data-app-icon={id}
            className={`os-app ${focusRing}`}
          >
            <AppIcon id={id} />
          </Link>
        ))}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          className={`os-app ${focusRing}`}
        >
          <GlyphTile name="search" />
        </button>
        <button
          type="button"
          data-watering-can
          onClick={onPlant}
          aria-label="Plant something"
          className={`os-app ${focusRing}`}
        >
          <GlyphTile name="water" />
        </button>
      </nav>
    </div>
  );
}

type Move = "zoom" | "push" | "pop";
type Layer = { view: View; move: Move; leaving: boolean };

function moveBetween(from: View | null, to: View | null): Move {
  if (!from || !to) return "zoom";
  if (to.path === parentOf(from)) return "pop";
  return "push";
}

/** The open app over the home screen, plus the one on its way out. */
export function PhoneScreens({
  view,
  origin,
  onNavigate,
  render,
}: {
  view: View | null;
  origin: () => Box | null;
  onNavigate: (path: string) => void;
  render: (view: View) => ReactNode;
}) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const shown = useRef<View | null>(null);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = view;
    const move = moveBetween(before, view);
    setLayers((current) => {
      const others = current
        .filter((layer) => layer.view.id !== view?.id)
        .map((layer) => (layer.leaving ? layer : { ...layer, leaving: true, move }));
      const open = current.find((layer) => layer.view.id === view?.id);
      if (!view) return others;
      const next = { view, leaving: false, move: open && !open.leaving ? open.move : move };
      // Going back slides the old page off the top; everything else arrives above it.
      return move === "pop" ? [next, ...others] : [...others, next];
    });
  }, [view]);

  return layers.map((layer) => (
    <PhoneScreen
      key={layer.view.id}
      layer={layer}
      origin={origin}
      onNavigate={onNavigate}
      onGone={() =>
        setLayers((current) =>
          current.filter((item) => item.view.id !== layer.view.id || !item.leaving),
        )
      }
    >
      {render(layer.view)}
    </PhoneScreen>
  ));
}

function PhoneScreen({
  layer: { view, move, leaving },
  origin,
  onNavigate,
  onGone,
  children,
}: {
  layer: Layer;
  origin: () => Box | null;
  onNavigate: (path: string) => void;
  onGone: () => void;
  children: ReactNode;
}) {
  const screen = useRef<HTMLElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const swiped = useRef(false);
  const parent = view.post ? appById(view.post.kind) : null;

  useLayoutEffect(() => {
    const element = screen.current!;
    if (leaving) {
      const exit =
        move === "zoom"
          ? zoomOut(element, iconFor(view))
          : slide(element, move === "push" ? "left" : "right", true);
      void exit.then((done) => {
        if (!done) return;
        onGone();
        // Hand the keyboard and screen reader back to the icon this came from.
        if (move === "zoom" && !document.activeElement?.closest("[data-os-window]"))
          document
            .querySelector<HTMLElement>(
              `[data-os-home] a:has([data-app-icon="${view.app}"]), [data-os-home] a[data-app-icon="${view.app}"]`,
            )
            ?.focus({ preventScroll: true });
      });
      return;
    }
    if (move === "zoom") void zoomIn(element, origin() ?? iconFor(view));
    else void slide(element, move === "push" ? "right" : "left", false);
    element.focus({ preventScroll: true });
  }, [leaving]);

  // Swipe up from the bar to go home. The app follows the finger until it's let go.
  const swipe = (event: PointerEvent<HTMLElement>) => {
    const bar = event.currentTarget;
    const element = screen.current!;
    const start = { x: event.clientX, y: event.clientY };
    let last = { y: event.clientY, at: event.timeStamp };
    let velocity = 0;
    let up = 0;
    swiped.current = false;
    bar.setPointerCapture(event.pointerId);
    const move = (next: globalThis.PointerEvent) => {
      const elapsed = next.timeStamp - last.at;
      if (elapsed > 0) velocity = (last.y - next.clientY) / elapsed;
      last = { y: next.clientY, at: next.timeStamp };
      up = Math.max(0, start.y - next.clientY);
      follow(next);
    };
    const follow = perFrame((next: globalThis.PointerEvent) => {
      const scale = Math.max(0.4, 1 - up / innerHeight);
      const x = (next.clientX - start.x) * Math.min(1, up / 80);
      const left = (innerWidth * (1 - scale)) / 2 + x;
      const top = innerHeight * (1 - scale) - up * 0.35;
      element.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
      element.style.clipPath = `inset(0 0 0 0 round ${Math.min(44, up / 2)}px)`;
    });
    const end = (next: globalThis.PointerEvent) => {
      follow.flush();
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", end);
      bar.removeEventListener("pointercancel", end);
      if (up < 6) return; // A tap: the click handler takes it from here.
      swiped.current = true;
      // Judge by where the flick was heading, not just where it stopped.
      if (next.type === "pointerup" && up + velocity * 180 > innerHeight * 0.16) onNavigate("/");
      else void springBack(element);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  };

  return (
    <section
      ref={screen}
      tabIndex={-1}
      aria-label={view.title}
      data-os-window
      data-focused="true"
      aria-hidden={leaving || undefined}
      // Not `inert`: that restyles every element of a long post at the moment it starts to move.
      onClickCapture={(event) => {
        if (!leaving) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className="os-screen"
    >
      <header className="os-screen-bar">
        <Link to={parentOf(view) as any} className={`os-back ${focusRing}`}>
          <Icon name="mdi:chevron-left" className="text-2xl" />
          {parent?.name ?? "Home"}
        </Link>
        <span ref={setSlot} className="os-title-slot" />
      </header>
      <div
        data-os-scroll
        data-scroll-restoration-id={`os-${view.id}`}
        className="os-scroll"
        role="region"
        tabIndex={0}
        aria-label={`${view.title} content`}
      >
        <TitleSlot.Provider value={slot}>{children}</TitleSlot.Provider>
      </div>
      <button
        type="button"
        aria-label="Home"
        onPointerDown={swipe}
        onClick={() => !swiped.current && onNavigate("/")}
        className="os-home-bar"
      >
        <span aria-hidden="true" />
      </button>
    </section>
  );
}
