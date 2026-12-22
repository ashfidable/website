import { useLayoutEffect, useRef, type ComponentProps, type PointerEvent } from "react";

const isOutside = (event: PointerEvent<HTMLDialogElement>) => {
  const box = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
};

/** A native modal dialog, open while it's mounted. The browser traps focus and hands it back. */
export function Modal({ onClose, ...props }: ComponentProps<"dialog"> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // A press that starts inside and ends outside is a drag, not a dismissal.
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const onNativeClose = () => {
      if (!element.open) close.current();
    };
    // The page behind has its own use for Escape, and a search box would spend it on clearing itself.
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      element.close();
    };
    element.addEventListener("close", onNativeClose);
    element.addEventListener("keydown", onEscape);
    element.showModal();
    return () => {
      element.removeEventListener("close", onNativeClose);
      element.removeEventListener("keydown", onEscape);
      element.close();
    };
  }, []);

  return (
    <dialog
      {...props}
      ref={dialog}
      onPointerDown={(event) => {
        pressedOutside.current = isOutside(event);
      }}
      onPointerUp={(event) => {
        if (pressedOutside.current && isOutside(event)) event.currentTarget.close();
      }}
    />
  );
}
