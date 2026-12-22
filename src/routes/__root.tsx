import { paletteKeys, themeVariables } from "@/lib/community-theme";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useLocation,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Interface } from "@/components/interface";
import { SeasonBackground } from "@/components/season-background";
import { SettingsProvider, useSettings } from "@/providers/settings-provider";
import { seasons } from "$content/index";
import { playAudio } from "@/utils/play-audio";
import appCss from "../styles/globals.css?url";

// `data-fresh` lasts until the terminal hydrates; see terminal.css.
const settingsScript = `(function(){document.documentElement.dataset.fresh='';try{var t=['dark','light','dusk','forest','ember','halloween','ocean','rose','mint','lavender','peach','meadow','sand'];var d={theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',rounded:true,sound:true,hideSpoilers:true};var s=localStorage.getItem('settings');if(s)d=Object.assign(d,JSON.parse(s));if(t.indexOf(d.theme)<0)d.theme='dark';document.documentElement.dataset.theme=d.theme;document.documentElement.dataset.rounded=String(d.rounded);var y=new Date(),w=${JSON.stringify(seasons)},m=('0'+(y.getMonth()+1)).slice(-2)+'-'+('0'+y.getDate()).slice(-2);var n=d.theme==='halloween'&&!d.communityTheme?'halloween':d.decorations!==false&&Object.keys(w).find(function(k){var a=w[k].start,z=w[k].end;return a<=z?m>=a&&m<=z:m>=a||m<=z});if(n)document.documentElement.dataset.season=n;if(d.interface==='desktop')document.documentElement.dataset.interface='desktop';else if(!d.triedDesktop)document.documentElement.dataset.desktopNew='';var c=d.communityTheme;if(c&&typeof c.id==='string'&&typeof c.name==='string'&&typeof c.source==='string'&&(c.mode==='light'||c.mode==='dark')&&c.colors&&${JSON.stringify(paletteKeys)}.every(function(k){return typeof c.colors[k]==='string'&&/^#[0-9a-f]{6}$/i.test(c.colors[k])})){var r=document.documentElement;r.dataset.theme=c.mode;r.style.colorScheme=c.mode;r.style.setProperty('--color-background-image','none');var v=${JSON.stringify(themeVariables)};Object.keys(v).forEach(function(k){r.style.setProperty('--color-'+k,c.colors[v[k]])})}}catch(e){document.documentElement.dataset.theme='dark';document.documentElement.dataset.rounded='true'}})()`;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "generator", content: "TanStack Start" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/images/apple-touch-icon.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/images/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/images/favicon-16x16.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "sitemap", href: "/sitemap-index.xml" },
    ],
  }),
  component: App,
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <div className="p-8">
      <title>Page not found | Ashfid</title>
      <h1 className="text-2xl font-bold text-site-heading">Page not found</h1>
      <Link to="/" className="underline">
        Return home
      </Link>
    </div>
  ),
});

function App() {
  return (
    <>
      <NavigationSound />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex h-full min-h-0 min-w-0 flex-col text-base"
      >
        <div data-page-content className="flex min-h-0 flex-col px-4">
          <Interface>
            <Outlet />
          </Interface>
        </div>
      </main>
    </>
  );
}

function NavigationSound() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { sound, interface: mode } = useSettings();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (pathname === previousPathname.current) return;
    previousPathname.current = pathname;
    // Focusing a window also changes the path; the desktop plays its own sounds.
    if (!document.startViewTransition || mode === "desktop") return;
    playAudio("/audio/sound_toggle_on.mp3", sound);
  }, [pathname, sound, mode]);

  return null;
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <Document>{children}</Document>
    </SettingsProvider>
  );
}

function Document({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-rounded="true"
      data-terminal="true"
      suppressHydrationWarning
    >
      <head>
        {/* Must be within the first 1024 bytes, so it goes before the long settings script. */}
        <meta charSet="utf-8" />
        <script dangerouslySetInnerHTML={{ __html: settingsScript }} />
        <HeadContent />
      </head>
      <body className="min-h-screen w-full text-site-foreground">
        <SeasonBackground />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-site-card focus:p-3 focus:text-site-heading focus:outline-2 focus:outline-site-ring"
        >
          Skip to content
        </a>
        <div data-site-shell data-chrome="app" className="mx-auto w-full">
          {children}
        </div>
        <Scripts />
      </body>
    </html>
  );
}
