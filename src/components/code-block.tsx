import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";

type CodeModule = { default: string[] };

/** The block's source, read back from its highlighted lines. */
function readCode(block: HTMLElement) {
  return [...block.querySelectorAll(".ec-line")]
    .filter((line) => !line.closest("summary"))
    .map((line) => line.textContent.replace(/\n$/, ""))
    .join("\n");
}

async function copy({ target, currentTarget }: MouseEvent<HTMLElement>) {
  const button = (target as Element).closest<HTMLElement>(".copy button");
  const status = button?.parentElement?.querySelector("[aria-live]");
  if (!button || !status || status.childElementCount) return;
  try {
    await navigator.clipboard.writeText(readCode(currentTarget));
  } catch {
    return;
  }
  const feedback = document.createElement("div");
  feedback.className = "feedback";
  feedback.textContent = button.dataset.copied ?? "Copied!";
  status.appendChild(feedback);
  requestAnimationFrame(() => feedback.classList.add("show"));
  setTimeout(() => feedback.classList.remove("show"), 1500);
  setTimeout(() => feedback.remove(), 2000);
}

/**
 * A post's highlighted code. The HTML is a separate download that a prerendered page never
 * needs, because hydration keeps the markup the server sent.
 */
export function codeBlocks(importCode: () => Promise<CodeModule>) {
  let blocks: string[] | undefined;
  let pending: Promise<void> | undefined;

  function load() {
    pending ??= importCode().then(
      (module) => {
        blocks = module.default;
      },
      (error) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  }

  function CodeBlock({ index }: { index: number }) {
    const root = useRef<HTMLDivElement>(null);
    const [html, setHtml] = useState(blocks?.[index] ?? "");
    useLayoutEffect(() => {
      if (root.current?.hasChildNodes()) return;
      load().then(
        () => setHtml(blocks?.[index] ?? ""),
        () => {},
      );
    }, [index]);
    return (
      <div
        ref={root}
        className="expressive-code"
        onClick={copy}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return Object.assign(CodeBlock, { load });
}
