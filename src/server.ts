import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

/**
 * Every page is readable before its JavaScript arrives, so let the styles and text have the
 * connection first. TanStack Start has no option for a preload's priority.
 */
export default createServerEntry({
  async fetch(request, options) {
    const response = await handler.fetch(request, options);
    if (!response.headers.get("content-type")?.startsWith("text/html")) return response;
    const html = await response.text();
    return new Response(
      html
        .replaceAll('<link rel="modulepreload"', '<link rel="modulepreload" fetchpriority="low"')
        .replace(
          '<script type="module" async=""',
          '<script type="module" async="" fetchpriority="low"',
        ),
      response,
    );
  },
});
