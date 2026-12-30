import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './filter-box.css';

/** Ô bộ lọc mở ra bảng chọn nổi. Trình duyệt lo phần bấm ra ngoài, Escape và trả focus. */
export function FilterPopover({ label, labelledBy, className, placement = 'below', value, placeholder, icon, onOpen, children }: {
  label: string; labelledBy?: string | undefined; className?: string; placement?: 'below' | 'beside';
  value?: string | undefined; placeholder?: string; icon?: ReactNode;
  onOpen?: () => void; children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const place = useCallback(() => {
    const box = panel.current, from = trigger.current?.getBoundingClientRect();
    if (!box || !from || !box.offsetWidth) return;
    const edge = 8, { innerWidth, innerHeight } = window;
    box.style.minInlineSize = placement === 'below' ? from.width + 'px' : '';
    const beside = placement === 'beside' && from.right + 10 + box.offsetWidth <= innerWidth - edge;
    const left = beside ? from.right + 10 : from.left;
    let top = beside ? from.top - 8 : from.bottom + 4;
    if (!beside && top + box.offsetHeight > innerHeight - edge && from.top - 4 - box.offsetHeight >= edge) top = from.top - 4 - box.offsetHeight;
    box.style.left = Math.max(edge, Math.min(left, innerWidth - edge - box.offsetWidth)) + 'px';
    box.style.top = Math.max(edge, Math.min(top, innerHeight - edge - box.offsetHeight)) + 'px';
  }, [placement]);
  useLayoutEffect(() => { if (open) place(); });
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
    };
  }, [open, place]);
  return <>
    <button ref={trigger} type="button" className={'filter-box' + (className ? ' ' + className : '')} popoverTarget={id}
      aria-haspopup="dialog" aria-expanded={open} data-empty={!value || undefined}
      aria-labelledby={(labelledBy ?? id + '-label') + ' ' + id + '-value'}>
      {!labelledBy && <span id={id + '-label'} className="sr-only">{label}</span>}
      <span id={id + '-value'} className="filter-box-value">{value || placeholder}</span>{icon}
    </button>
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={label} className="filter-popover"
      onBeforeToggle={event => {
        const next = event.newState === 'open';
        if (next) onOpen?.();
        setOpen(next);
      }}
      onToggle={event => {
        if (event.newState !== 'open') return;
        place();
        event.currentTarget.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
      }}>
      {open && children(() => panel.current?.hidePopover())}
    </div>
  </>;
}
