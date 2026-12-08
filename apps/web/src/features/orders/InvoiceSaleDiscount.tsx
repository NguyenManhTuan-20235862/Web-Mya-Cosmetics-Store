import { useEffect, useId, useRef, useState } from 'react';
import { formatInvoiceMoney } from './invoice-preview-data.js';
import { saleDiscountLimits, type SaleDiscount } from './invoice-sale-draft.js';

const units = [['vnd', 'VND'], ['percent', '%']] as const;

export function InvoiceSaleDiscount({ discount, amount, onChange }: {
  discount: SaleDiscount; amount: number; onChange: (value: SaleDiscount) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { unit } = discount;
  const formatted = formatInvoiceMoney(amount);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function closeAndFocus() {
    setOpen(false);
    toggle.current?.focus();
  }

  return (
    <div className="sale-discount-control" ref={root}
      onBlur={event => {
        if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          closeAndFocus();
        }
      }}>
      <button type="button" className="sale-discount-toggle" ref={toggle}
        aria-label={`Sửa giảm giá ${formatted}`} aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(previous => !previous)}>
        {formatted}
      </button>
      {open && <section id={panelId} className="sale-discount-popup" aria-label="Chỉnh giảm giá">
        <label htmlFor={`${panelId}-value`}>Giảm giá</label>
        <input id={`${panelId}-value`} ref={input} type="number" aria-label="Giá trị giảm giá" autoFocus
          min="0" max={saleDiscountLimits[unit]} step={unit === 'percent' ? 'any' : 1}
          inputMode={unit === 'percent' ? 'decimal' : 'numeric'} placeholder="0" value={discount[unit]}
          onChange={event => {
            const { value, valueAsNumber } = event.target;
            const limited = Math.min(saleDiscountLimits[unit], Math.max(0, valueAsNumber));
            const normalized = unit === 'vnd' ? Math.trunc(limited) : limited;
            const text = Number.isFinite(normalized) && normalized !== valueAsNumber ? String(normalized) : value;
            onChange({ ...discount, [unit]: text });
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              closeAndFocus();
            }
          }} />
        <div className="sale-discount-units" role="group" aria-label="Đơn vị giảm giá">
          {units.map(([next, label]) => <button key={next} type="button" aria-pressed={unit === next}
            onClick={() => {
              onChange({ ...discount, unit: next });
              input.current?.focus();
            }}>{label}</button>)}
        </div>
      </section>}
    </div>
  );
}
