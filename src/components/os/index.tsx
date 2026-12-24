import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { site, socialLinks } from "$content/index";
import { useSettings } from "@/providers/settings-provider";
import { playAudio } from "@/utils/play-audio";
import { Icon } from "../icon";
import { InterfaceSwitch, switchInterface } from "../interface-switch";
import { Sprite } from "../site";
import { focusRing, latestPosts, latestSnippets } from "../terminal/data";
import { AppIcon, apps, GlyphTile, LinkTile, viewForPath, ViewIcon, type View } from "./apps";
import { addPlant, Garden, readPlants, savePlants } from "./garden";
import { spotOf, type Spot } from "./flight";
import { EASE, moveFrom, reducedMotion, type Box } from "./motion";
import { PhoneHome, PhoneScreens } from "./phone";
import type { Plant } from "./garden-layout";
import { Search } from "./search";
import { Hello, PostList, Status, ViewContent } from "./views";
import { keepReachable, layoutStyle, Window, type Layout, type Win } from "./window";
import "../../styles/os.css";

const CatHideout = lazy(() =>
  import("../cat-hideout").then((module) => ({ default: module.CatHideout })),
);

const PHONE = "(max-width: 639px), (max-height: 480px) and (pointer: coarse)";
function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(PHONE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000));
    };
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000));
    return () => clearTimeout(timer);
  }, []);
  return now;
}

/** Remembers what was last pressed, so windows can grow out of it. */
function useOrigin() {
  const press = useRef<{ spot: Spot; at: number } | null>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element).closest?.<HTMLElement>("a, button, [role=option]");
      const icon = target?.querySelector<HTMLElement>(".os-tile, .os-paper") ?? target;
      if (icon) press.current = { spot: spotOf(icon), at: Date.now() };
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  return useCallback(() => {
    const recent =
      press.current && Date.now() - press.current.at < 1500 ? press.current.spot : null;
    press.current = null;
    return recent?.width ? recent : null;
  }, []);
}

/** The dock's watering can pours when it's used. */
function tipCan() {
  if (reducedMotion()) return;
  document
    .querySelector("[data-watering-can] .os-tile > svg")
    ?.animate(
      [
        { transform: "none" },
        { transform: "rotate(-22deg) translateY(-3%)", offset: 0.4 },
        { transform: "none" },
      ],
      { duration: 420, easing: "ease-in-out" },
    );
}

let top = 1;

// Shares of the spare room, so each new window leaves the title bars of the last few showing.
const SPOTS = [
  [0.5, 0.3],
  [0.1, 0.9],
  [0.95, 0],
  [0.3, 0.6],
  [0.75, 1],
];

/** Start new windows clear of the widgets when there's space beside them. */
function placeWindow(view: View, count: number): Box {
  const left = innerWidth > 1180 ? 376 : 16;
  const room = { width: innerWidth - left - 16, height: innerHeight - 52 - 96 };
  const width = Math.min(view.size[0], room.width);
  const height = Math.min(view.size[1], room.height - 40);
  const [x, y] = SPOTS[count % SPOTS.length];
  return {
    width,
    height,
    left: left + (room.width - width) * x,
    top: 52 + (room.height - height) * y,
  };
}

/**
 * Windows render from the path rather than the router's outlet, because several pages are open at
 * once. Loaders, titles and history still run as usual.
 */
export function Desktop() {
  const settings = useSettings();
  const navigate = useNavigate();
  const phone = usePhone();
  const now = useNow();
  const origin = useOrigin();
  const pathname = useLocation({ select: (location) => location.pathname });
  const hash = useLocation({ select: (location) => location.hash });
  const view = useMemo(() => viewForPath(pathname, hash), [pathname, hash]);
  const playing = view?.app === "cats";
  const [wins, setWins] = useState<Win[]>([]);
  const [snap, setSnap] = useState<Layout>("normal");
  const [searching, setSearching] = useState(false);
  const [planted, setPlanted] = useState<Plant[]>(readPlants);
  const [news, setNews] = useState("");

  // The address bar is the source of truth: the focused window is whatever page this is.
  const go = (path: string, replace = false) => {
    const [to, target] = path.split("#");
    void navigate({ to: to as any, hash: target, replace, resetScroll: false });
  };

  useLayoutEffect(() => {
    if (phone || !view || playing) return;
    setWins((current) => {
      const open = current.find((win) => win.view.id === view.id);
      if (open?.z === top && !open.minimized && !open.closing && open.view === view) return current;
      const z = ++top;
      if (open)
        return current.map((win) =>
          win === open ? { ...win, view, z, minimized: false, closing: false } : win,
        );
      return [
        ...current,
        {
          view,
          z,
          minimized: false,
          closing: false,
          layout: "normal",
          box: placeWindow(view, current.length),
        },
      ];
    });
  }, [view, phone, playing]);

  const opened = useRef(view?.id);
  useEffect(() => {
    if (view && view.id !== opened.current) playAudio("/audio/sound_toggle_on.mp3", settings.sound);
    opened.current = view?.id;
  }, [view, settings.sound]);

  useEffect(() => {
    const refit = () =>
      setWins((current) => current.map((win) => ({ ...win, box: keepReachable(win.box) })));
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, []);

  const update = (id: string, change: Partial<Win>) =>
    setWins((current) => current.map((win) => (win.view.id === id ? { ...win, ...change } : win)));

  const showing = (win: Win) => !win.minimized && !win.closing;
  /** Hand focus to the next window down, or the desktop. */
  const leave = (id: string) => {
    if (view?.id !== id) return;
    const next = wins
      .filter((win) => win.view.id !== id && showing(win))
      .sort((a, b) => b.z - a.z)[0];
    go(next?.view.path ?? "/");
  };
  /** With no window left to take it, keyboard focus goes back to the dock instead of nowhere. */
  const focusDock = (id: string) => {
    if (wins.some((win) => win.view.id !== id && showing(win))) return;
    const app = wins.find((win) => win.view.id === id)?.view.app ?? "about";
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(`.os-dock [data-app-icon="${app}"]`)
        ?.focus({ preventScroll: true }),
    );
  };
  const close = (id: string) => {
    update(id, { closing: true });
    leave(id);
    focusDock(id);
  };
  const minimize = (id: string) => {
    update(id, { minimized: true });
    leave(id);
    focusDock(id);
  };
  const front = wins.find((win) => win.view.id === view?.id && showing(win));
  const showDesktop = () => {
    setWins((current) => current.map((win) => (win.closing ? win : { ...win, minimized: true })));
    go("/");
  };

  const arrange = (id: string, layout: Layout) => {
    const element = document.querySelector<HTMLElement>(`[data-os-window="${CSS.escape(id)}"]`);
    const before = element?.getBoundingClientRect();
    flushSync(() => update(id, { layout }));
    if (element && before) void moveFrom(element, before);
  };

  const plant = (x: number, y: number) => {
    const next = addPlant(planted, x, y, settings.season);
    setPlanted(next);
    savePlants(next);
    navigator.vibrate?.(8);
    setNews(`Planted a ${next.find((item) => !planted.includes(item))?.name}.`);
  };
  // Somewhere on the grass that the dock and the icons leave showing.
  const plantAnywhere = () => {
    const [from, to] = phone
      ? [innerHeight - 160, innerHeight - 104]
      : [0.76, 0.87].map((share) => share * innerHeight);
    tipCan();
    plant(0.06 + Math.random() * 0.88, (from + Math.random() * (to - from)) / innerHeight);
  };
  const clearGarden = useCallback(() => {
    setPlanted([]);
    savePlants([]);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        return setSearching((open) => !open);
      }
      if (event.key === "Escape" && playing) return go("/");
      if (event.metaKey || event.ctrlKey || event.altKey || !settings.shortcuts || searching)
        return;
      if (
        (event.target as Element).closest?.(
          "input:not([type=radio]), textarea, select, [contenteditable]",
        )
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        setSearching(true);
      }
      // The terminal's tab numbers: home, blog, snippets, tools, config.
      if (event.key === "1") showDesktop();
      const app = ["blog", "snippets", "tools", "settings"][Number(event.key) - 2];
      if (app) go(apps.find((item) => item.id === app)!.path);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const render = (item: View) => <ViewContent view={item} onClearGarden={clearGarden} />;

  return (
    <div data-os={phone ? "phone" : "desktop"} data-playing={playing} className="os">
      <Garden planted={planted} covered={phone && !!view && !playing} onPlant={plant} />
      <Suspense fallback={null}>{playing && <CatHideout active />}</Suspense>
      {phone ? (
        <>
          <div inert={!!view} className="contents">
            <PhoneHome now={now} onSearch={() => setSearching(true)} onPlant={plantAnywhere} />
          </div>
          <PhoneScreens
            view={playing ? null : view}
            origin={origin}
            onNavigate={go}
            render={render}
          />
        </>
      ) : (
        <>
          <MenuBar
            view={view}
            now={now}
            onSearch={() => setSearching(true)}
            onPlant={plantAnywhere}
            onShowDesktop={showDesktop}
            layout={front?.layout ?? null}
            onLayout={(layout) => front && arrange(front.view.id, layout)}
          />
          <div className="os-stage">
            <Widgets hint={!planted.length} />
            {wins.map((win) => (
              <Window
                key={win.view.id}
                win={win}
                focused={view?.id === win.view.id}
                origin={origin}
                onFocus={() => {
                  update(win.view.id, { z: ++top });
                  go(win.view.path, true);
                }}
                onClose={() => close(win.view.id)}
                onClosed={() =>
                  setWins((current) =>
                    current.filter((item) => item.view.id !== win.view.id || !item.closing),
                  )
                }
                onMinimize={() => minimize(win.view.id)}
                onLayout={(layout, box) => update(win.view.id, box ? { layout, box } : { layout })}
                onSnapPreview={setSnap}
              >
                {render(win.view)}
              </Window>
            ))}
            {snap !== "normal" && (
              <div aria-hidden="true" className="os-snap" style={layoutStyle[snap]} />
            )}
          </div>
          <Dock wins={wins} onRestore={(win) => go(win.view.path)} onPlant={plantAnywhere} />
        </>
      )}
      {playing && (
        <button type="button" onClick={() => go("/")} className={`os-stop ${focusRing}`}>
          Stop playing
        </button>
      )}
      <p role="status" className="sr-only">
        {news}
      </p>
      {searching && <Search onClose={() => setSearching(false)} onNavigate={go} />}
    </div>
  );
}

const Widgets = memo(function Widgets({ hint }: { hint: boolean }) {
  const { season } = useSettings();
  const newest = [...latestPosts, ...latestSnippets]
    .sort((a, b) => b.published_time.getTime() - a.published_time.getTime())
    .slice(0, 4);
  return (
    <div className="os-widgets">
      <section className="os-widget">
        <Hello />
        <p className="mt-3 text-sm leading-relaxed">
          Welcome to my digital garden. I write tutorials, game reviews, and break down how game
          mechanics work.
        </p>
        <Status />
      </section>
      <section className="os-widget">
        <h2 className="px-2 pb-1 text-sm font-semibold text-site-muted">Fresh from the garden</h2>
        <PostList posts={newest} compact />
      </section>
      {hint && (
        <p className="os-hint">
          Click the {season === "christmas" ? "snow" : "grass"} to plant something.
        </p>
      )}
    </div>
  );
});

function MenuBar({
  view,
  now,
  onSearch,
  onPlant,
  onShowDesktop,
  layout,
  onLayout,
}: {
  view: View | null;
  now: Date;
  onSearch: () => void;
  onPlant: () => void;
  onShowDesktop: () => void;
  /** How the front window is laid out, or null when there isn't one. */
  layout: Layout | null;
  onLayout: (layout: Layout) => void;
}) {
  const settings = useSettings();
  const menu = useRef<HTMLDivElement>(null);
  const item = (label: string, run: () => void, hint?: string) => (
    <button
      type="button"
      onClick={() => {
        menu.current?.hidePopover();
        run();
      }}
      className="os-menu-item"
    >
      {label}
      {hint && <kbd aria-hidden="true">{hint}</kbd>}
    </button>
  );
  return (
    <header className="os-menubar">
      <button
        type="button"
        popoverTarget="os-menu"
        className={`os-bar-button font-semibold ${focusRing}`}
      >
        <Sprite pixelScale={0.42} />
        {site.title}
      </button>
      <div ref={menu} id="os-menu" popover="auto" className="os-menu">
        <Link
          to="/"
          hash="about"
          onClick={() => menu.current?.hidePopover()}
          className="os-menu-item"
        >
          About Ashfid
        </Link>
        <Link to="/config" onClick={() => menu.current?.hidePopover()} className="os-menu-item">
          Settings
        </Link>
        <hr />
        {item("Plant something", onPlant)}
        {item("Show the desktop", onShowDesktop, settings.shortcuts ? "1" : undefined)}
        {layout && (
          // The same layouts as dragging a window to an edge, for anyone who'd rather not drag.
          <div role="group" aria-label={`Arrange ${view?.title}`}>
            <hr />
            {item("Fill the screen", () => onLayout("max"))}
            {item("Left half", () => onLayout("left"))}
            {item("Right half", () => onLayout("right"))}
            {layout !== "normal" && item("Restore size", () => onLayout("normal"))}
          </div>
        )}
        <hr />
        {item("Back to the terminal", () => void switchInterface("terminal", settings))}
      </div>
      <p className="truncate font-medium max-md:hidden">{view?.title}</p>
      <div className="ml-auto flex min-w-0 items-center gap-1">
        <button
          type="button"
          onClick={settings.toggleSound}
          aria-pressed={settings.sound}
          aria-label="Sound effects"
          title={settings.sound ? "Mute sound effects" : "Turn on sound effects"}
          className={`os-bar-button ${focusRing}`}
        >
          <Icon name={settings.sound ? "mdi:volume-high" : "mdi:volume-off"} className="text-lg" />
        </button>
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          title="Search ( / )"
          className={`os-bar-button ${focusRing}`}
        >
          <Icon name="mdi:magnify" className="text-lg" />
        </button>
        <InterfaceSwitch className="mx-1" />
        <time className="whitespace-nowrap px-2 font-medium tabular-nums">
          {now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}{" "}
          {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </time>
      </div>
    </header>
  );
}

const REACH = 130;
const SWELL = 0.24;

function Dock({
  wins,
  onRestore,
  onPlant,
}: {
  wins: Win[];
  onRestore: (win: Win) => void;
  onPlant: () => void;
}) {
  const dock = useRef<HTMLDivElement>(null);
  const items = useRef<{ element: HTMLElement; center: number; width: number }[]>([]);
  const frame = useRef(0);

  // Icons swell under the pointer. They're measured once on the way in and only ever transformed
  // after that, so moving across the dock never makes the page work out its layout again.
  const measure = () => {
    items.current = [...dock.current!.querySelectorAll<HTMLElement>(".os-dock-item")].map(
      (element) => ({
        element,
        center: element.offsetLeft + element.offsetWidth / 2,
        width: element.offsetWidth,
      }),
    );
  };
  const swell = (pointer: number | null) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const scales = items.current.map(({ center }) => {
        const distance = pointer === null ? REACH : Math.min(REACH, Math.abs(pointer - center));
        return Math.cos((distance / REACH) * (Math.PI / 2)) * SWELL;
      });
      items.current.forEach(({ element, width }, index) => {
        // Make room: everything to one side of a swollen icon moves over by half its growth.
        const shift = scales.reduce(
          (sum, grown, other) => sum + (Math.sign(index - other) * grown * width) / 2,
          0,
        );
        element.style.translate = `${shift.toFixed(2)}px`;
        element.style.setProperty("--swell", (1 + scales[index]).toFixed(3));
      });
      const grown = items.current.reduce((sum, item, index) => sum + scales[index] * item.width, 0);
      const width = dock.current?.offsetWidth || 1;
      dock.current?.style.setProperty("--stretch", (1 + grown / width).toFixed(4));
    });
  };
  const magnify = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    if (event.type === "pointerenter" || !items.current.length) measure();
    swell(event.clientX - dock.current!.offsetLeft);
  };
  useEffect(() => {
    measure();
    return () => cancelAnimationFrame(frame.current);
  }, [wins]);

  // Icons slide over to make room for a minimized window, and back when it leaves.
  const minimized = wins.filter((win) => win.minimized);
  const spots = useRef<{ width: number; lefts: Map<Element, number> } | null>(null);
  useLayoutEffect(() => {
    const tray = dock.current!;
    const width = tray.offsetWidth;
    // Measured from the middle, which stays put when the browser is resized.
    const lefts = new Map(
      [...tray.children].map((child) => [child, (child as HTMLElement).offsetLeft - width / 2]),
    );
    const before = spots.current;
    spots.current = { width, lefts };
    if (!before || before.width === width || reducedMotion()) return;
    // Added to whatever is still moving, so several windows leaving at once never make it jump.
    const slide = { duration: 360, easing: EASE, composite: "add" } as const;
    lefts.forEach((left, child) => {
      const moved = (before.lefts.get(child) ?? left) - left;
      if (moved)
        child.animate(
          [{ transform: `translateX(${moved}px)` }, { transform: "translateX(0)" }],
          slide,
        );
    });
    tray.animate([{ transform: `scaleX(${before.width / width})` }, { transform: "scaleX(1)" }], {
      ...slide,
      pseudoElement: "::before",
    });
  }, [minimized.length]);

  const running = (id: string) => wins.some((win) => win.view.app === id);
  const item = `os-dock-item ${focusRing}`;
  return (
    <nav aria-label="Dock" className="os-dock-row">
      <div
        ref={dock}
        onPointerEnter={magnify}
        onPointerMove={magnify}
        onPointerLeave={() => swell(null)}
        className="os-dock"
      >
        {apps.map((app) => (
          <Link
            key={app.id}
            to={app.path.split("#")[0] as any}
            hash={app.path.split("#")[1]}
            data-app-icon={app.id}
            data-label={app.name}
            data-running={running(app.id)}
            aria-label={app.name}
            className={item}
          >
            <AppIcon id={app.id} />
          </Link>
        ))}
        <button
          type="button"
          data-watering-can
          data-label="Plant something"
          aria-label="Plant something"
          onClick={onPlant}
          className={item}
        >
          <GlyphTile name="water" />
        </button>
        <span aria-hidden="true" className="os-dock-line" />
        {minimized.map((win) => (
          <button
            key={win.view.id}
            type="button"
            data-dock-window={win.view.id}
            data-label={win.view.title}
            aria-label={`Restore ${win.view.title}`}
            onClick={() => onRestore(win)}
            className={item}
          >
            <ViewIcon view={win.view} />
          </button>
        ))}
        {socialLinks.map((link) => (
          <a
            key={link.name}
            href={link.url}
            data-label={link.name}
            aria-label={link.name}
            className={item}
          >
            <LinkTile link={link} />
          </a>
        ))}
        <a
          href={site.supportUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-label="Buy me a coffee"
          aria-label="Buy me a coffee"
          className={item}
        >
          <GlyphTile name="coffee" />
        </a>
      </div>
    </nav>
  );
}
