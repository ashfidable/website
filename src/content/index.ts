import { createElement, type ComponentType } from "react";
import type { MDXComponents } from "mdx/types";
import config from "virtual:site-config";
import type { SiteConfig, PostFrontmatter } from "./schema";
import type { Heading } from "./headings";

type MdxModule = {
  default: ComponentType<{ components?: MDXComponents }>;
  frontmatter: PostFrontmatter;
  /** Only posts with highlighted code have one. */
  CodeBlock?: { load: () => Promise<void> };
};

export type Tool = SiteConfig["tools"][number];
export type Post = PostFrontmatter & {
  id: string;
  slug: string;
  kind: "blog" | "snippets";
  readingTime?: string;
  headings: Heading[];
  Content: MdxModule["default"];
};

const postMetadata = import.meta.glob("./posts/**/*.mdx", {
  eager: true,
  query: "?metadata",
  import: "default",
}) as Record<string, { frontmatter: PostFrontmatter; readingTime?: string; headings: Heading[] }>;
const postLoaders = import.meta.glob<MdxModule>("./posts/**/*.mdx");
const loadedContent = new Map<string, MdxModule>();
const loadingContent = new Map<string, Promise<MdxModule>>();

function loadContent(path: string) {
  let pending = loadingContent.get(path);
  if (!pending) {
    pending = postLoaders[path]()
      .then((module) => {
        loadedContent.set(path, module);
        return module;
      })
      .catch((error) => {
        loadingContent.delete(path);
        throw error;
      });
    loadingContent.set(path, pending);
  }
  return pending;
}

async function loadWithCode(path: string) {
  await (await loadContent(path)).CodeBlock?.load();
}

export const { site, terminal, seasons, socialLinks, categories, tools, skills } = config;

export const posts: Post[] = Object.entries(postMetadata).map(([path, module]) => {
  const relative = path.replace("./posts/", "").replace(/\.mdx$/, "");
  const [kind, ...slugParts] = relative.split("/");
  if (kind !== "blog" && kind !== "snippets") throw new Error(`Unknown post kind: ${kind}`);

  return {
    id: relative,
    slug: slugParts.join("/"),
    kind,
    readingTime: module.readingTime,
    headings: module.headings,
    Content: (props) => {
      const module = loadedContent.get(path);
      if (!module) throw loadWithCode(path);
      return createElement(module.default, props);
    },
    ...module.frontmatter,
    published_time: new Date(module.frontmatter.published_time),
    last_modified_time: module.frontmatter.last_modified_time
      ? new Date(module.frontmatter.last_modified_time)
      : undefined,
  };
});

export const blogPosts = posts.filter((post) => post.kind === "blog");
export const snippets = posts.filter((post) => post.kind === "snippets");

export function getCategory(id: string) {
  return categories.find((category) => category.id === id);
}

export function getPost(kind: Post["kind"], slug: string) {
  return posts.find((post) => post.kind === kind && post.slug === slug);
}

export function postPath(post: Post) {
  return `/${post.kind}/${post.slug}`;
}

/** Resolve the article before its route renders, on both the server and the client. */
export async function loadPost(kind: Post["kind"], slug: string) {
  const post = getPost(kind, slug);
  if (post) await loadWithCode(`./posts/${post.id}.mdx`);
  return post;
}

/** Hydration keeps the server's highlighted code, so only the article itself is needed. */
export async function loadPostForHydration(kind: Post["kind"], slug: string) {
  const post = getPost(kind, slug);
  if (post) await loadContent(`./posts/${post.id}.mdx`);
}
