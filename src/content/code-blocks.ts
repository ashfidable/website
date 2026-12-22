import type { Plugin } from "vite-plus";
import { toHtml } from "rehype-expressive-code/hast";

const CODE_QUERY = "?code";
/** Highlighted HTML per post, filled when its MDX compiles and read by the `?code` module. */
const htmlByPost = new Map<string, string[]>();

const isElement = (node: any, tag: string, className?: string) =>
  node?.tagName === tag && (!className || [node.properties?.className].flat().includes(className));
/** Expressive Code emits its styles and scripts as JSX with `dangerouslySetInnerHTML`. */
const innerHtml = (node: any): string =>
  node.attributes.find((attribute: any) => attribute.name === "dangerouslySetInnerHTML").value.data
    .estree.body[0].expression.properties[0].value.value;
const isBlank = (node: any) => node.type === "text" && !node.value.trim();

/** Swap each token's inline colours for a shared class, and leave default-coloured text bare. */
function slimTokens(line: any, classes: Map<string, string>, plain: string) {
  const tokens = line.children.map((node: any) => {
    const style = node.tagName === "span" && node.properties.style;
    if (!style) return node;
    const text = node.children[0];
    if (style === plain || isBlank(text)) return text;
    if (!classes.has(style)) classes.set(style, `t${classes.size}`);
    return { ...node, properties: { className: [classes.get(style)] } };
  });
  const merged: any[] = [];
  for (const node of tokens) {
    const last = merged.at(-1);
    const beforeLast = merged.at(-2);
    const className = node.properties?.className?.[0];
    if (node.type === "text" && last?.type === "text") {
      merged[merged.length - 1] = { type: "text", value: last.value + node.value };
    } else if (className && last?.properties?.className?.[0] === className) {
      last.children[0].value += node.children[0].value;
    } else if (
      className &&
      last &&
      isBlank(last) &&
      beforeLast?.properties?.className?.[0] === className
    ) {
      beforeLast.children[0].value += last.value + node.children[0].value;
      merged.pop();
    } else {
      merged.push(node);
    }
  }
  line.children = merged;
}

const identifier = (name: string) => ({ type: "Identifier", name });
const literal = (value: string) => ({ type: "Literal", value, raw: JSON.stringify(value) });
const esm = (...body: any[]) => ({
  type: "mdxjsEsm",
  value: "",
  data: { estree: { type: "Program", sourceType: "module", body } },
});

/**
 * Moves Expressive Code's output out of the compiled post. The page already carries the
 * highlighted HTML, so shipping it again as JavaScript would double the download and
 * make hydration walk thousands of spans.
 */
export function rehypeCodeBlocks() {
  return (tree: any, file: { path: string }) => {
    const blocks: any[] = [];
    const visit = (parent: any) => {
      parent.children?.forEach((node: any, index: number) => {
        if (!isElement(node, "div", "expressive-code")) return visit(node);
        parent.children[index] = {
          type: "mdxJsxFlowElement",
          name: "CodeBlock",
          attributes: [
            {
              type: "mdxJsxAttribute",
              name: "index",
              value: {
                type: "mdxJsxAttributeValueExpression",
                value: String(blocks.length),
                data: {
                  estree: {
                    type: "Program",
                    sourceType: "module",
                    body: [
                      {
                        type: "ExpressionStatement",
                        expression: { type: "Literal", value: blocks.length },
                      },
                    ],
                  },
                },
              },
            },
          ],
          children: [],
        };
        blocks.push(node);
      });
    };
    visit(tree);
    if (blocks.length === 0) return;

    const classes = new Map<string, string>();
    let css = "";
    const clean = (node: any) => {
      node.children = node.children?.filter((child: any) => {
        // The copy and overflow scripts live in code-block.tsx.
        if (child.type !== "mdxJsxFlowElement") return true;
        if (child.name === "style") css += innerHtml(child);
        return false;
      });
      if (isElement(node, "div", "code")) {
        slimTokens(node, classes, plainStyle);
      } else if (isElement(node, "button")) {
        // The text to copy is read back from the lines.
        delete node.properties.dataCode;
        delete node.properties["data-code"];
      }
      node.children?.forEach(clean);
    };
    // Default-coloured tokens match the block's own foreground.
    const plainStyle = "--0:#E0DEF4;--1:#575279;";
    blocks.forEach(clean);

    css = css.replaceAll(":where(span[style^='--']:not([class]))", ":where(span[class^=t])");
    css += [...classes]
      .map(([style, name]) => `.expressive-code .${name}{${style.replace(/;$/, "")}}`)
      .join("");
    const html = blocks.map((block) => block.children.map((node: any) => toHtml(node)).join(""));
    html[0] = `<style>${css}</style>${html[0]}`;
    htmlByPost.set(file.path, html);

    tree.children.unshift(
      esm(
        {
          type: "ImportDeclaration",
          source: literal("$components/code-block"),
          specifiers: [
            {
              type: "ImportSpecifier",
              imported: identifier("codeBlocks"),
              local: identifier("codeBlocks"),
            },
          ],
        },
        {
          type: "ExportNamedDeclaration",
          specifiers: [],
          source: null,
          declaration: {
            type: "VariableDeclaration",
            kind: "const",
            declarations: [
              {
                type: "VariableDeclarator",
                id: identifier("CodeBlock"),
                init: {
                  type: "CallExpression",
                  optional: false,
                  callee: identifier("codeBlocks"),
                  arguments: [
                    {
                      type: "ArrowFunctionExpression",
                      params: [],
                      expression: true,
                      async: false,
                      generator: false,
                      body: {
                        type: "ImportExpression",
                        source: literal(`${file.path}${CODE_QUERY}`),
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ),
    );
  };
}

/** Serves a post's highlighted HTML as its own module. */
export function codeBlocksPlugin(): Plugin {
  return {
    name: "code-blocks",
    enforce: "pre",
    resolveId(source) {
      if (!source.endsWith(`.mdx${CODE_QUERY}`)) return null;
      return `\0${source.slice(0, -CODE_QUERY.length)}.code.js`;
    },
    load(id) {
      if (!id.startsWith("\0") || !id.endsWith(".mdx.code.js")) return null;
      const html = htmlByPost.get(id.slice(1, -".code.js".length));
      if (!html) this.error(`No highlighted code for ${id.slice(1)}`);
      return `export default ${JSON.stringify(html)}`;
    },
  };
}
