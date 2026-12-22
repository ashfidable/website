import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  lazy,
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
import { site, socialLinks } from "$content/index";
import { useSettings } from "@/providers/settings-provider";
import { playAudio } from "@/utils/play-audio";
import { Icon } from "../icon";
import { InterfaceSwitch, switchInterface } from "../interface-switch";
import { Sprite } from "../site";
import { focusRing, latestPosts, latestSnippets } from "../terminal/data";
import { Presence, PresenceBoundary } from "../terminal/presence";
import { AppIcon, apps, GlyphTile, PixelTile, viewForPath, ViewIcon, type View } from "./apps";
import { addPlant, Garden, readPlants, savePlants } from "./garden";
import { type Box } from "./motion";
import { PhoneHome, PhoneScreens } from "./phone";
import type { Plant } from "./garden-scene";
import { Search } from "./search";
import { Hello, PostList, ViewContent } from "./views";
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
  const press = useRef<{ box: Box; at: number } | null>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element).closest?.("a, button, [role=option]");
      const icon = target?.querySelector(".os-tile, .os-paper") ?? target;
      if (icon) press.current = { box: icon.getBoundingClientRect(), at: Date.now() };
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  return useCallback(() => {
    const recent = press.current && Date.now() - press.current.at < 1500 ? press.current.box : null;
    press.current = null;
    return recent?.width ? recent : null;
  }, []);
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
  const left = innerWidth > 1180 ? 356 : 16;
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

  // The address bar is the source of truth: the focused window is whatever page this is.
  const go = (path: string, replace = false) => {
    const [to, target] = path.split("#");
    void navigate({ to: to as any, hash: target, replace, resetScroll: false });
  };

  useLayoutEffect(() => {
    if (phone || !view || playing) return;
    setWins((current) => {
      const open = current.find((win) => win.view.id === view.id);
      if (open?.z === top && !open.minimized && open.view === view) return current;
      const z = ++top;
      if (open)
        return current.map((win) => (win === open ? { ...win, view, z, minimized: false } : win));
      return [
        ...current,
        { view, z, minimized: false, layout: "normal", box: placeWindow(view, current.length) },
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

  /** Hand focus to the next window down, or the desktop. */
  const leave = (id: string) => {
    if (view?.id !== id) return;
    const next = wins
      .filter((win) => win.view.id !== id && !win.minimized)
      .sort((a, b) => b.z - a.z)[0];
    go(next?.view.path ?? "/");
  };
  const close = (id: string) => {
    leave(id);
    setWins((current) => current.filter((win) => win.view.id !== id));
  };
  const minimize = (id: string) => {
    update(id, { minimized: true });
    leave(id);
  };
  const showDesktop = () => {
    setWins((current) => current.map((win) => ({ ...win, minimized: true })));
    go("/");
  };

  const plant = (x: number, y: number) => {
    const next = addPlant(
      planted,
      x,
      y,
      settings.theme === "halloween" && !settings.communityTheme,
    );
    setPlanted(next);
    savePlants(next);
    navigator.vibrate?.(8);
  };
  const plantAnywhere = () => plant(0.1 + Math.random() * 0.8, 0.76 + Math.random() * 0.12);
  const clearGarden = () => {
    setPlanted([]);
    savePlants([]);
  };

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
      <Garden planted={planted} onPlant={plant} />
      <Suspense fallback={null}>{playing && <CatHideout active />}</Suspense>
      {phone ? (
        <>
          <div inert={!!view} className="contents">
            <PhoneHome now={now} onSearch={() => setSearching(true)} />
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
          <Dock wins={wins} onRestore={(win) => go(win.view.path)} />
        </>
      )}
      {playing && (
        <button type="button" onClick={() => go("/")} className={`os-stop ${focusRing}`}>
          Stop playing
        </button>
      )}
      <Search open={searching} onOpenChange={setSearching} onNavigate={go} />
    </div>
  );
}

function Widgets({ hint }: { hint: boolean }) {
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
      </section>
      <section className="os-widget">
        <h2 className="px-2 pb-1 text-sm font-semibold text-site-muted">Fresh from the garden</h2>
        <PostList posts={newest} compact />
      </section>
      {hint && <p className="os-hint os-on-garden">Click the grass to plant something.</p>}
    </div>
  );
}

function MenuBar({
  view,
  now,
  onSearch,
  onPlant,
  onShowDesktop,
}: {
  view: View | null;
  now: Date;
  onSearch: () => void;
  onPlant: () => void;
  onShowDesktop: () => void;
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
        <hr />
        {item("Back to the terminal", () => void switchInterface("terminal", settings))}
      </div>
      <p className="truncate font-medium max-md:hidden">{view?.title}</p>
      <div className="ml-auto flex min-w-0 items-center gap-1">
        <p className="mr-2 flex min-w-0 max-w-72 items-center gap-2 text-site-muted max-lg:hidden">
          <PresenceBoundary>
            <Presence />
          </PresenceBoundary>
        </p>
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

function Dock({ wins, onRestore }: { wins: Win[]; onRestore: (win: Win) => void }) {
  const settings = useSettings();
  const dock = useRef<HTMLDivElement>(null);

  // Icons swell under the pointer. Sizes go straight to the DOM, so nothing rerenders per move.
  const magnify = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    for (const item of dock.current!.querySelectorAll<HTMLElement>(".os-dock-item")) {
      const box = item.getBoundingClientRect();
      const distance = Math.abs(event.clientX - (box.left + box.width / 2));
      const pull = Math.max(0, Math.cos((Math.min(distance, REACH) / REACH) * (Math.PI / 2)));
      item.style.setProperty("--grow", String(1 + pull * 0.4));
    }
  };
  const settle = () => {
    for (const item of dock.current!.querySelectorAll<HTMLElement>(".os-dock-item"))
      item.style.removeProperty("--grow");
  };

  const running = (id: string) => wins.some((win) => win.view.app === id);
  const minimized = wins.filter((win) => win.minimized);
  const item = `os-dock-item ${focusRing}`;
  return (
    <nav aria-label="Dock" className="os-dock-row">
      <div ref={dock} onPointerMove={magnify} onPointerLeave={settle} className="os-dock">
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
          data-app-icon="terminal"
          data-label="Terminal"
          aria-label="Terminal"
          onClick={() => void switchInterface("terminal", settings)}
          className={item}
        >
          <GlyphTile name="terminal" color="#1d1830" />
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
            <PixelTile color={link.name === "RSS" ? "#f0963c" : "#2b2440"}>
              <Icon name={link.icon} />
            </PixelTile>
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
          <GlyphTile name="coffee" color="#f7c9a9" />
        </a>
      </div>
    </nav>
  );
}
