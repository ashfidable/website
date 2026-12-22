/** As tall as the theme browser it stands in for, so nothing below moves when that arrives. */
export function ThemeBrowserLoading() {
  return (
    <p role="status" className="min-h-[13.5rem] pt-3 text-sm text-site-muted md:min-h-[12.25rem]">
      Loading themes…
    </p>
  );
}
