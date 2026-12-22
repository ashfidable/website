import { Link } from "@tanstack/react-router";
import {
  lazy,
  memo,
  Suspense,
  useContext,
  useRef,
  useState,
  createContext,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  categories,
  getCategory,
  postPath,
  site,
  socialLinks,
  tools,
  type Post,
} from "$content/index";
import { LikeCelebration } from "@/features/post-likes/like-celebration";
import { usePostLikes } from "@/features/post-likes/use-post-likes";
import { themeLabels, themeNames, useSettings } from "@/providers/settings-provider";
import { playAudio } from "@/utils/play-audio";
import { Icon } from "../icon";
import { switchInterface } from "../interface-switch";
import { LinkPreviews } from "../link-preview";
import { mdxComponents } from "../mdx";
import { Sprite } from "../site";
import { focusRing, formatDate, latestPosts, latestSnippets, sortedSkills } from "../terminal/data";
import { Presence, PresenceBoundary } from "../terminal/presence";
import { Contents, LikeButton, Stars } from "../terminal/post";
import { ThemeBrowserLoading } from "../terminal/theme-browser-loading";
import { Supporters } from "../terminal/supporters";
import { minutes, NewPostBadge } from "../terminal/ui";
import { PostIcon, type View } from "./apps";

const ThemeBrowser = lazy(() => import("../terminal/theme-browser"));

/** Where a post puts its like button: the title bar of the window it's in. */
export const TitleSlot = createContext<HTMLElement | null>(null);

function Page({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <div className="os-page">
      <header className="mb-5">
        <h1 className="os-title">{title}</h1>
        <p className="mt-1 text-site-muted">{about}</p>
      </header>
      {children}
    </div>
  );
}

function PostMeta({ post }: { post: Post }) {
  return (
    <span className="text-sm text-site-muted">
      <time dateTime={post.published_time.toISOString()}>{formatDate(post.published_time)}</time>
      {" · "}
      {minutes(post)}
    </span>
  );
}

export function PostList({ posts, compact = false }: { posts: Post[]; compact?: boolean }) {
  return (
    <ul className={compact ? "space-y-0.5" : "space-y-1"}>
      {posts.map((post) => (
        <li key={post.id}>
          <Link to={postPath(post) as any} className={`os-row ${focusRing}`}>
            <PostIcon post={post} className={compact ? "os-paper-sm" : ""} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className={`min-w-0 font-semibold ${compact ? "truncate" : ""}`}>
                  {post.title}
                </span>
                {(post.id === latestPosts[0]?.id || post.id === latestSnippets[0]?.id) && (
                  <NewPostBadge post={post} />
                )}
              </span>
              {!compact && (
                <span className="mt-0.5 line-clamp-2 text-sm text-site-muted">
                  {post.description}
                </span>
              )}
              <PostMeta post={post} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ToolsView({ path }: { path: string }) {
  const category = path.split("/")[2];
  const used = categories.filter((item) => tools.some((tool) => tool.categories.includes(item.id)));
  const shown = category ? tools.filter((tool) => tool.categories.includes(category)) : tools;
  return (
    <Page title="Tools" about="Apps and services I use, or have used, every day.">
      <nav aria-label="Filter tools" className="mb-5 flex flex-wrap gap-2">
        {[{ id: "", name: "All", icon: "" }, ...used].map((item) => (
          <Link
            key={item.id}
            to={(item.id ? `/tools/${item.id}` : "/tools") as any}
            resetScroll={false}
            activeOptions={{ exact: true }}
            aria-current={item.id === (category ?? "") ? "page" : undefined}
            className={`os-chip ${focusRing}`}
          >
            <Icon name={item.icon} />
            {item.name}
          </Link>
        ))}
      </nav>
      <ul className="grid grid-cols-1 gap-2 @md:grid-cols-2 @5xl:grid-cols-3">
        {shown.map((tool) => (
          <li key={tool.id}>
            <a
              href={tool.url}
              target="_blank"
              rel="external nofollow noopener noreferrer"
              className={`os-row h-full items-center ${focusRing}`}
            >
              <span className="os-tool-icon">
                <Icon name={tool.icon} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{tool.title}</span>
                <span className="line-clamp-2 text-sm text-site-muted">{tool.description}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}

function Toggle({
  label,
  about,
  on,
  onChange,
}: {
  label: string;
  about: string;
  on: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className={`os-setting ${focusRing}`}
    >
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-site-muted">{about}</span>
      </span>
      <span aria-hidden="true" className="os-toggle" />
    </button>
  );
}

function SettingsView({ onClearGarden }: { onClearGarden: () => void }) {
  const settings = useSettings();
  const [browsing, setBrowsing] = useState(false);
  const click = (enabled = settings.sound) => playAudio("/audio/sound_toggle_on.mp3", enabled);
  return (
    <Page title="Settings" about="Changes save on this device as you make them.">
      <h2 className="os-heading">Theme</h2>
      <div
        role="radiogroup"
        aria-label="Theme"
        className="grid grid-cols-2 gap-3 @sm:grid-cols-3 @xl:grid-cols-4"
      >
        {themeNames.map((theme) => (
          <label key={theme} className="cursor-pointer text-sm">
            <input
              type="radio"
              name="os-theme"
              value={theme}
              checked={!settings.communityTheme && settings.theme === theme}
              onChange={() => {
                settings.changeTheme(theme);
                click();
              }}
              className="peer sr-only"
            />
            <span data-theme={theme} aria-hidden="true" className="os-swatch">
              <span className="os-swatch-window" />
            </span>
            <span className="mt-1.5 block text-center peer-checked:font-semibold">
              {themeLabels[theme]}
            </span>
          </label>
        ))}
      </div>
      <button
        type="button"
        aria-expanded={browsing}
        onClick={() => setBrowsing(!browsing)}
        className={`os-button mt-4 ${focusRing}`}
      >
        {browsing
          ? "Hide community themes"
          : settings.communityTheme
            ? `Using ${settings.communityTheme.name}. Browse more`
            : "Browse community themes"}
      </button>
      {browsing && (
        <Suspense fallback={<ThemeBrowserLoading />}>
          <ThemeBrowser />
        </Suspense>
      )}

      <h2 className="os-heading mt-8">Preferences</h2>
      <div className="os-group">
        <Toggle
          label="Sound effects"
          about="Small clicks when things open and change"
          on={settings.sound}
          onChange={() => {
            settings.toggleSound();
            click(!settings.sound);
          }}
        />
        <Toggle
          label="Rounded corners"
          about="Turn off for square windows"
          on={settings.rounded}
          onChange={() => {
            settings.toggleRounded();
            click();
          }}
        />
        <Toggle
          label="Holiday decorations"
          about="Snow at Christmas and ghosts at Halloween"
          on={settings.decorations}
          onChange={() => {
            settings.toggleDecorations();
            click();
          }}
        />
        <Toggle
          label="Hide spoilers"
          about="Cover spoiler images in game reviews"
          on={settings.hideSpoilers}
          onChange={() => {
            settings.toggleSpoilers();
            click();
          }}
        />
        <Toggle
          label="Keyboard shortcuts"
          about="/ to search, 1 for the desktop, 2 to 5 for apps"
          on={settings.shortcuts}
          onChange={() => {
            settings.toggleShortcuts();
            click();
          }}
        />
      </div>

      <h2 className="os-heading mt-8">Garden</h2>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onClearGarden} className={`os-button ${focusRing}`}>
          Clear what you planted
        </button>
        <button
          type="button"
          onClick={() => void switchInterface("terminal", settings)}
          className={`os-button ${focusRing}`}
        >
          Back to the terminal
        </button>
      </div>
    </Page>
  );
}

export function Hello({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="os-portrait">
        <Sprite pixelScale={1.5} playing />
      </span>
      <div className="min-w-0">
        <h1 className="os-title">Ashfid</h1>
        <p className="text-[0.8125rem] text-site-muted">Software engineer · game dev</p>
        {children}
      </div>
    </div>
  );
}

/** What Ashfid is up to on Discord. It answers back when clicked, like in the terminal. */
export function Status() {
  return (
    <p className="os-status">
      <PresenceBoundary>
        <Presence />
      </PresenceBoundary>
    </p>
  );
}

function AboutView() {
  return (
    <div className="os-page">
      <Hello />
      <Status />
      <p className="mt-5 max-w-[60ch] text-[1.0625rem] leading-relaxed">
        Welcome to my digital garden. I write tutorials, game reviews, and break down how game
        mechanics work. No over-engineering, just fun.
      </p>
      <p className="mt-4 flex flex-wrap gap-2">
        {[
          ...socialLinks,
          { name: "Buy me a coffee", url: site.supportUrl, icon: "simple-icons:buymeacoffee" },
        ].map((link) => (
          <a key={link.name} href={link.url} className={`os-chip ${focusRing}`}>
            <Icon name={link.icon} />
            {link.name}
          </a>
        ))}
      </p>
      <h2 className="os-heading mt-8">What I work with</h2>
      <dl className="grid gap-6 @md:grid-cols-3">
        {sortedSkills.map((skill) => (
          <div key={skill.id}>
            <dt className="mb-2 text-sm text-site-muted">{skill.title}</dt>
            <dd className="grid grid-cols-2 gap-2 @md:grid-cols-1">
              {skill.entries.map((entry) => (
                <span key={entry.name} className="inline-flex items-center gap-2">
                  <Icon name={entry.icon} className="shrink-0 text-lg" />
                  {entry.name}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <h2 className="os-heading mt-8">Supporters</h2>
      <Supporters />
    </div>
  );
}

function Reader({ post }: { post: Post }) {
  const likes = usePostLikes(`${post.category}:${post.slug}`);
  const slot = useContext(TitleSlot);
  const anchor = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const category = getCategory(post.category);
  const siblings = post.kind === "blog" ? latestPosts : latestSnippets;
  const Content = post.Content;
  return (
    <article ref={anchor} data-terminal-post className="os-page os-reader">
      <LikeCelebration state={likes} anchor={anchor} />
      {slot && createPortal(<LikeButton state={likes} compact />, slot)}
      <header className="mb-6">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-site-heading">
          <Icon name={category?.icon} />
          {category?.name}
        </p>
        <h1 className="os-title os-title-lg mt-2">{post.title}</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-site-muted">{post.description}</p>
        <p className="mt-3 text-sm text-site-muted">
          <PostMeta post={post} />
          {post.last_modified_time && ` · updated ${formatDate(post.last_modified_time)}`}
        </p>
        {post.review && (
          <p className="mt-3 flex flex-wrap gap-x-3 text-sm">
            <Stars rating={post.review.rating} />
            <span className="text-site-muted">
              {post.review.platform} · {post.review.playtime_hours}h · {post.review.status}
            </span>
          </p>
        )}
      </header>
      {post.headings.length > 0 && (
        <details className="os-contents" open={innerWidth >= 640}>
          <summary className={focusRing}>Contents</summary>
          <Contents headings={post.headings} />
        </details>
      )}
      {/* The window opens straight away; the rest arrives with the article, so nothing jumps. */}
      <Suspense fallback={<p className="mt-8 text-site-muted">Loading…</p>}>
        <div ref={body} data-post-body className="mt-8 break-words leading-[1.75]">
          <Content components={mdxComponents} />
        </div>
        <LinkPreviews container={body} />
        <footer className="mt-12 print:hidden">
          <p className="mb-6 flex flex-wrap items-center gap-3 text-site-muted">
            Enjoyed it? <LikeButton state={likes} />
          </p>
          <h2 className="os-heading">{post.kind === "blog" ? "More posts" : "More snippets"}</h2>
          <PostList posts={siblings.filter((item) => item.id !== post.id).slice(0, 3)} />
        </footer>
      </Suspense>
    </article>
  );
}

/** What goes inside a window, or fills the screen on a phone. */
/** Memoised: moving a window mustn't render the article inside it again. */
export const ViewContent = memo(function ViewContent({
  view,
  onClearGarden,
}: {
  view: View;
  onClearGarden: () => void;
}) {
  if (view.post) return <Reader post={view.post} />;
  switch (view.app) {
    case "about":
      return <AboutView />;
    case "blog":
      return (
        <Page title="Blog" about="Thoughts, reviews and deep dives.">
          <PostList posts={latestPosts} />
        </Page>
      );
    case "snippets":
      return (
        <Page title="Snippets" about="Small, copy-paste-ready bits of code.">
          <PostList posts={latestSnippets} />
        </Page>
      );
    case "tools":
      return <ToolsView path={view.path} />;
    case "settings":
      return <SettingsView onClearGarden={onClearGarden} />;
    default:
      return (
        <div className="os-page">
          <title>Page not found | Ashfid</title>
          <h1 className="os-title">Nothing grows here</h1>
          <p className="mt-2 text-site-muted">
            There’s no page at {view.path}. It may have moved, or the link has a typo.
          </p>
          <Link to="/blog" className={`os-button mt-5 ${focusRing}`}>
            Browse the blog
          </Link>
        </div>
      );
  }
});
