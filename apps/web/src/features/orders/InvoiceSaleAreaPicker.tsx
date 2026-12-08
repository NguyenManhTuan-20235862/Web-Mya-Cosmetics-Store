import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { saleSearch } from './invoice-sale-draft.js';
import { useSalePopupPosition } from './useSalePopupPosition.js';

const sampleAreas = [
  'Thành phố Hà Nội', 'Tỉnh Cao Bằng', 'Tỉnh Tuyên Quang', 'Tỉnh Điện Biên',
  'Tỉnh Lai Châu', 'Tỉnh Lào Cai', 'Tỉnh Sơn La', 'Thành phố Đà Nẵng',
  'Thành phố Hồ Chí Minh', 'Thành phố Cần Thơ',
];

export function InvoiceSaleAreaPicker({ value, onSelect }: { value: string; onSelect: (area: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const position = useSalePopupPosition(open, setOpen, input, popup);
  const listId = useId();
  const filter = saleSearch(query ?? '');
  const matches = sampleAreas.filter(area => saleSearch(area).includes(filter));

  useEffect(() => {
    if (open) popup.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  function openOptions() {
    setQuery(null);
    setActiveIndex(-1);
    setOpen(true);
  }

  function choose(area: string) {
    onSelect(area);
    setQuery(null);
    setOpen(false);
  }

  return (
    <label className="field sale-entry-field sale-area-field">
      <span>Khu vực</span>
      <input ref={input} role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? listId : undefined} aria-activedescendant={open && matches[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off" placeholder=" " maxLength={80} value={open && query !== null ? query : value}
        onFocus={openOptions} onClick={() => { if (!open) openOptions(); }} onBlur={() => setOpen(false)}
        onChange={event => {
          const text = event.target.value;
          if (!text && value) onSelect('');
          setQuery(text);
          setActiveIndex(-1);
          setOpen(true);
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) openOptions();
            const last = (open ? matches.length : sampleAreas.length) - 1;
            const offset = event.key === 'ArrowDown' ? 1 : -1;
            setActiveIndex(current => Math.max(0, Math.min(last, current < 0 && offset < 0 ? last : current + offset)));
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            const area = matches[activeIndex] ?? matches[0];
            if (area) choose(area);
          }
        }} />
      {open && position && createPortal(
        <div className="sale-area-popover" style={position} ref={popup} onMouseDown={event => event.preventDefault()}>
          <div id={listId} role="listbox" aria-label="Khu vực mẫu">
            {matches.map((area, index) => (
              <div key={area} id={`${listId}-${index}`} role="option" aria-selected={area === value}
                data-highlighted={index === activeIndex} onClick={() => choose(area)}>{area}</div>
            ))}
          </div>
          {!matches.length && <p role="status">Không tìm thấy khu vực</p>}
        </div>,
        document.body,
      )}
    </label>
  );
}
