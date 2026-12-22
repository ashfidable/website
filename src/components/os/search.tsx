import * as Dialog from "@radix-ui/react-dialog";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { postPath, tools } from "$content/index";
import { themeLabels, themeNames, useSettings } from "@/providers/settings-provider";
import { Icon } from "../icon";
import { switchInterface } from "../interface-switch";
import { formatDate, latestPosts, latestSnippets } from "../terminal/data";
import { filterEntries, minutes } from "../terminal/ui";
import { AppIcon, apps, GlyphTile, PostIcon } from "./apps";

type Result = { id: string; label: string; hint: string; icon: ReactNode; run: () => void };

/** The terminal's prompt, for people with a mouse: posts, tools, apps and themes in one box. */
export function Search({
  open,
  onOpenChange,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (path: string) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="os-search-overlay" />
        <Dialog.Content aria-describedby={undefined} className="os-search">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <SearchBox onDone={() => onOpenChange(false)} onNavigate={onNavigate} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchBox({
  onDone,
  onNavigate,
}: {
  onDone: () => void;
  onNavigate: (path: string) => void;
}) {
  const settings = useSettings();
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const needle = text.trim().toLowerCase();
  const matches = (...words: string[]) => words.join(" ").toLowerCase().includes(needle);

  const posts = needle
    ? filterEntries([...latestPosts, ...latestSnippets], needle)
    : [...latestPosts, ...latestSnippets]
        .sort((a, b) => b.published_time.getTime() - a.published_time.getTime())
        .slice(0, 3);
  const results: Result[] = [
    ...apps
      .filter((app) => matches(app.name))
      .map((app) => ({
        id: app.id,
        label: app.name,
        hint: "App",
        icon: <AppIcon id={app.id} className="os-icon-sm" />,
        run: () => onNavigate(app.path),
      })),
    ...posts.map((post) => ({
      id: post.id,
      label: post.title,
      hint: `${formatDate(post.published_time)} · ${minutes(post)}`,
      icon: <PostIcon post={post} className="os-paper-sm" />,
      run: () => onNavigate(postPath(post)),
    })),
    ...(needle
      ? [
          ...themeNames
            .filter((theme) => matches("theme", theme, themeLabels[theme]))
            .map((theme) => ({
              id: `theme-${theme}`,
              label: themeLabels[theme],
              hint: "Theme",
              icon: <span data-theme={theme} className="os-swatch os-swatch-sm" />,
              run: () => settings.changeTheme(theme),
            })),
          ...tools
            .filter((tool) => matches(tool.title, tool.description, ...tool.categories))
            .map((tool) => ({
              id: `tool-${tool.id}`,
              label: tool.title,
              hint: "Tool",
              icon: (
                <span className="os-tool-icon os-tool-icon-sm">
                  <Icon name={tool.icon} />
                </span>
              ),
              run: () => void window.open(tool.url, "_blank", "noopener"),
            })),
        ]
      : []),
    ...(matches("terminal")
      ? [
          {
            id: "terminal",
            label: "Terminal",
            hint: "Leave the desktop",
            icon: <GlyphTile name="terminal" color="#1d1830" className="os-icon-sm" />,
            run: () => void switchInterface("terminal", settings),
          },
        ]
      : []),
  ];

  const pick = (result?: Result) => {
    if (!result) return;
    onDone();
    result.run();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      return pick(results[active]);
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !results.length) return;
    event.preventDefault();
    const next = (active + step + results.length) % results.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="os-search-field">
        <Icon name="mdi:magnify" className="shrink-0 text-2xl text-site-muted" />
        <input
          type="search"
          role="combobox"
          aria-label="Search posts, tools, apps and themes"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={results.length ? `${id}-${active}` : undefined}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search posts, tools, themes"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <Dialog.Close className="os-search-close">Cancel</Dialog.Close>
      </div>
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Results" className="os-results">
        {results.map((result, index) => (
          <li
            key={result.id}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
            onClick={() => pick(result)}
            className="os-result"
          >
            {result.icon}
            <span className="min-w-0 flex-1 truncate font-medium">{result.label}</span>
            <span className="shrink-0 text-sm text-site-muted max-sm:hidden">{result.hint}</span>
          </li>
        ))}
      </ul>
      {!results.length && (
        <p role="status" className="px-5 pb-5 text-site-muted">
          Nothing matches “{text.trim()}”. Try a shorter word.
        </p>
      )}
    </>
  );
}
