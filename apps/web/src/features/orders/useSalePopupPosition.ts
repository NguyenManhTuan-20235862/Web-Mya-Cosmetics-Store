import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

export function useSalePopupPosition(
  open: boolean,
  setOpen: (open: boolean) => void,
  anchor: RefObject<HTMLElement | null>,
  popup: RefObject<HTMLElement | null>,
  preferredWidth?: number,
) {
  const [position, setPosition] = useState<CSSProperties>();

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const bounds = anchor.current?.getBoundingClientRect();
      const panel = anchor.current?.closest('.sale-customer-fields')?.getBoundingClientRect();
      const visibleTop = Math.max(0, panel?.top ?? 0);
      const visibleBottom = Math.min(window.innerHeight, panel?.bottom ?? window.innerHeight);
      if (!bounds || !bounds.width || bounds.bottom <= visibleTop || bounds.top >= visibleBottom) {
        setOpen(false);
        return;
      }

      const gap = 4;
      const inset = 8;
      const below = window.innerHeight - bounds.bottom - gap - inset;
      const above = bounds.top - gap - inset;
      const openAbove = below < 144 && above > below;
      const width = Math.min(preferredWidth ?? bounds.width, window.innerWidth - 2 * inset);
      setPosition({
        left: Math.max(inset, Math.min(bounds.left, window.innerWidth - width - inset)),
        width,
        maxHeight: Math.min(240, openAbove ? above : below),
        ...(openAbove ? { bottom: window.innerHeight - bounds.top + gap } : { top: bounds.bottom + gap }),
      });
    }

    function updateOnScroll(event: Event) {
      if (event.target instanceof Node && popup.current?.contains(event.target)) return;
      place();
    }

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', updateOnScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', updateOnScroll, true);
    };
  }, [open, setOpen, anchor, popup, preferredWidth]);

  return position;
}
