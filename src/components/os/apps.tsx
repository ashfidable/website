import type { ReactNode } from "react";
import { getCategory, getPost, type Post } from "$content/index";
import { Sprite } from "../site";
import { Icon } from "../icon";
import { PixelArt, type PixelName } from "./pixel-art";

export type AppId = "about" | "blog" | "snippets" | "tools" | "settings" | "cats";
export type App = {
  id: AppId;
  name: string;
  /** Apps without a page of their own hang off the home page's hash, so Back still works. */
  path: string;
  tile: string;
  size: [number, number];
};

export const apps: App[] = [
  { id: "about", name: "About", path: "/#about", tile: "#7c5cd6", size: [620, 640] },
  { id: "blog", name: "Blog", path: "/blog", tile: "#ffb84d", size: [720, 560] },
  { id: "snippets", name: "Snippets", path: "/snippets", tile: "#3f7de0", size: [720, 560] },
  { id: "tools", name: "Tools", path: "/tools", tile: "#5cc9a7", size: [820, 600] },
  { id: "settings", name: "Settings", path: "/config", tile: "#6b7590", size: [700, 640] },
  { id: "cats", name: "Cats", path: "/#cats", tile: "#ffd9a0", size: [0, 0] },
];
export const appById = (id: AppId) => apps.find((app) => app.id === id)!;

/** What a path shows. Every post is its own window, the way every document is. */
export type View = {
  id: string;
  title: string;
  path: string;
  app: AppId | null;
  post?: Post;
  size: [number, number];
};

export function viewForPath(pathname: string, hash = ""): View | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") {
    const app = apps.find((item) => item.path === `/#${hash}`);
    return app ? { ...app, title: app.name, app: app.id } : null;
  }
  const [, section, slug] = path.split("/");
  if ((section === "blog" || section === "snippets") && slug) {
    const post = getPost(section, decodeURIComponent(slug));
    if (post) return { id: post.id, title: post.title, path, app: section, post, size: [820, 720] };
  }
  const app = apps.find((item) => path === item.path);
  if (app) return { ...app, title: app.name, app: app.id };
  if (section === "tools" && slug) {
    const tools = appById("tools");
    return { ...tools, title: tools.name, path, app: "tools" };
  }
  return { id: "missing", title: "Not found", path, app: null, size: [460, 300] };
}

export function PixelTile({
  color,
  children,
  className = "",
}: {
  color: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`os-tile ${className}`}
      style={{ "--tile": color } as object}
    >
      {children}
    </span>
  );
}

export function AppIcon({ id, className }: { id: AppId; className?: string }) {
  return (
    <PixelTile color={appById(id).tile} className={className}>
      {id === "about" ? (
        <span className="os-tile-face">
          <Sprite pixelScale="var(--face, 1)" />
        </span>
      ) : (
        <PixelArt name={id} />
      )}
    </PixelTile>
  );
}

export function GlyphTile({
  name,
  color,
  className,
}: {
  name: PixelName;
  color: string;
  className?: string;
}) {
  return (
    <PixelTile color={color} className={className}>
      <PixelArt name={name} />
    </PixelTile>
  );
}

/** A post's own icon: its category on a sheet of paper. */
export function PostIcon({ post, className = "" }: { post: Post; className?: string }) {
  return (
    <span aria-hidden="true" className={`os-paper ${className}`}>
      <Icon name={getCategory(post.category)?.icon} />
    </span>
  );
}

export function ViewIcon({ view, className }: { view: View; className?: string }) {
  if (view.post) return <PostIcon post={view.post} className={className} />;
  return view.app ? <AppIcon id={view.app} className={className} /> : null;
}
