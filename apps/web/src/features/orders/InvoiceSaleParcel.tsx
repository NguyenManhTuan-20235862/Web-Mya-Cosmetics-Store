import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import type { SaleDraft } from './invoice-sale-draft.js';
import { useSalePopupPosition } from './useSalePopupPosition.js';

const dimensions = [['length', 'Dài'], ['width', 'Rộng'], ['height', 'Cao']] as const;
const weightUnits = ['gram', 'kg'] as const;
const sizeUnits = ['cm', 'mm'] as const;

function ParcelUnitPicker({ label, value, options, onSelect }: {
  label: string;
  value: string;
  options: readonly string[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const listId = useId();
  const position = useSalePopupPosition(open, setOpen, button, popup, 112);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !button.current?.contains(target) && !popup.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function openOptions() {
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  }

  function choose(unit: string) {
    onSelect(unit);
    setOpen(false);
  }

  return (
    <>
      <button ref={button} type="button" role="combobox" className="sale-parcel-unit"
        aria-label={`${label} ${value}`} aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => {
          if (open) setOpen(false);
          else {
            button.current?.focus();
            openOptions();
          }
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
              openOptions();
            } else {
              const offset = event.key === 'ArrowDown' ? 1 : -1;
              setActive(index => (index + offset + options.length) % options.length);
            }
          } else if (open && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            const unit = options[active];
            if (unit) choose(unit);
          } else if (open && event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
          }
        }}>
        {value} <ListToolbarIcon name="chevron" />
      </button>
      {open && position && createPortal(
        <div className="sale-area-popover sale-parcel-units" id={listId} ref={popup}
          role="listbox" aria-label={label} style={position} onMouseDown={event => event.preventDefault()}>
          {options.map((option, index) => (
            <div id={`${listId}-${index}`} key={option} role="option" aria-selected={value === option}
              data-highlighted={index === active} onClick={() => choose(option)}>
              {option} {value === option && <ListToolbarIcon name="check" />}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export function InvoiceSaleParcel({ draft, patch, shippingToggle }: {
  draft: SaleDraft; patch: (patch: Partial<SaleDraft>) => void; shippingToggle: ReactNode;
}) {
  const count = useRef<HTMLInputElement>(null);

  return (
    <fieldset className="sale-fieldset sale-parcel-fields">
      <legend className="sr-only">Thông tin kiện hàng</legend>
      <div className="sale-parcel-row sale-parcel-count-row">
        {shippingToggle}
        <span className="sale-parcel-icon"><ListToolbarIcon name="parcel" /></span>
        <div className="sale-parcel-count">
          <label className="field sale-entry-field sale-parcel-value">
            <input ref={count} type="number" aria-label="Số kiện" min="1" value={draft.parcels}
              onChange={event => patch({ parcels: event.target.value })} />
          </label>
          <span aria-hidden="true">kiện</span>
          <button type="button" className="sale-parcel-icon-button" aria-label="Sửa số kiện" title="Sửa số kiện"
            onClick={() => count.current?.focus()}>
            <ListToolbarIcon name="pencil" />
          </button>
        </div>
      </div>
      <div className="sale-parcel-row">
        <div className="sale-parcel-measurements">
          <label className="field sale-entry-field sale-parcel-value">
            <input type="number" aria-label="Khối lượng" min="0" step="any" value={draft.weight}
              onChange={event => patch({ weight: event.target.value })} />
          </label>
          <ParcelUnitPicker label="Đơn vị khối lượng" value={draft.weightUnit} options={weightUnits}
            onSelect={weightUnit => patch({ weightUnit })} />
          <div className="sale-package-dimensions">
            {dimensions.map(([key, label], index) => (
              <div className="sale-dimension" key={key}>
                {index > 0 && <span aria-hidden="true">×</span>}
                <label className="field sale-entry-field sale-parcel-value">
                  <input type="number" aria-label={label} min="0" step="any" value={draft[key]}
                    onChange={event => patch({ [key]: event.target.value })} />
                </label>
              </div>
            ))}
            <ParcelUnitPicker label="Đơn vị kích thước" value={draft.sizeUnit} options={sizeUnits}
              onSelect={sizeUnit => patch({ sizeUnit })} />
          </div>
        </div>
      </div>
      <div className="sale-parcel-row">
        <span className="sale-parcel-icon"><ListToolbarIcon name="note" /></span>
        <label className="field sale-entry-field"><span>Ghi chú cho bưu tá</span>
          <input placeholder=" " value={draft.courierNote} maxLength={250}
            onChange={event => patch({ courierNote: event.target.value })} />
        </label>
      </div>
    </fieldset>
  );
}
