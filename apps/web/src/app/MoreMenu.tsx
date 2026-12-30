import { useId, useRef, type ReactNode } from 'react';
import { ListToolbarIcon, type ToolbarIconName } from './ListToolbarIcon.js';
import './filter-box.css';
import './more-menu.css';

/** Nút ba chấm mở danh sách thao tác phụ. Mục bên trong luôn được giữ lại để hộp thoại của mục không mất khi menu đóng. */
export function MoreMenu({ label, icon = 'more', keepOpen = false, children }: {
  label: string; icon?: ToolbarIconName;
  /** Bảng tùy chọn: bấm nút bên trong không đóng bảng. */
  keepOpen?: boolean; children: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  function place() {
    const box = panel.current, from = trigger.current?.getBoundingClientRect();
    if (!box?.offsetWidth || !from) return;
    const above = from.top - 4 - box.offsetHeight;
    box.style.left = Math.max(8, from.right - box.offsetWidth) + 'px';
    box.style.top = (above >= 8 ? above : from.bottom + 4) + 'px';
  }
  return <span className="more-menu" data-more-menu="">
    <button ref={trigger} type="button" className="button secondary" popoverTarget={id} aria-label={label} title={label}><ListToolbarIcon name={icon} /></button>
    <div ref={panel} id={id} popover="auto" role="group" aria-label={label} className="filter-popover more-menu-panel"
      // Đặt vị trí ngay trước khung hình đầu tiên để bảng không nháy ở góc màn hình.
      onBeforeToggle={event => { if (event.newState === 'open') requestAnimationFrame(place); }}
      onChange={event => { if (!keepOpen && event.target instanceof HTMLInputElement && event.target.type === 'file') panel.current?.hidePopover(); }}
      onClick={event => {
        if (!keepOpen && event.target instanceof Element && event.currentTarget.contains(event.target) && event.target.closest('button')) panel.current?.hidePopover();
      }}>{children}</div>
  </span>;
}

/** Mục đã ẩn cùng menu nên không nhận lại focus được; trả focus về nút ba chấm. */
export function focusMoreMenu(item: HTMLElement | null, event: Event) {
  const button = item?.closest('[data-more-menu]')?.querySelector<HTMLButtonElement>(':scope > button');
  if (!button) return;
  event.preventDefault();
  button.focus();
}
