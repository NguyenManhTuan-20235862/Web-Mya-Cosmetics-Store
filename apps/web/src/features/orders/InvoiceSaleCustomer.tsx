import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { formatInvoiceMoney, invoicePreviewCustomers, invoiceSelectFilters } from './invoice-preview-data.js';
import { InvoiceSaleAreaPicker } from './InvoiceSaleAreaPicker.js';
import { InvoiceSaleParcel } from './InvoiceSaleParcel.js';
import { saleSearch, type SaleDraft } from './invoice-sale-draft.js';

const sellers = invoiceSelectFilters.find(filter => filter.key === 'seller')!.options;

function SellerPicker({ seller, onSelect }: { seller: string; onSelect: (seller: string) => void }) {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const query = saleSearch(keyword);
  const options = sellers.filter(name => saleSearch(name).includes(query));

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

  function choose(name: string) {
    onSelect(name);
    closeAndFocus();
  }

  return (
    <div className="sale-seller-picker" ref={root} onBlur={event => {
      if (open && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        closeAndFocus();
      }
    }}>
      <button type="button" ref={toggle} className="sale-seller-toggle" aria-label={`Người bán ${seller}`}
        title="Chọn người bán" aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (!open) setKeyword('');
          setOpen(!open);
        }}>
        {seller} <ListToolbarIcon name="chevron" />
      </button>
      {open && (
        <section id={panelId} className="sale-suggestions sale-seller-options" aria-label="Danh sách người bán">
          <label className="sale-search-control">
            <ListToolbarIcon name="search" />
            <input type="search" aria-label="Tìm người bán" placeholder="Tìm người bán" autoFocus
              maxLength={100} value={keyword} onChange={event => setKeyword(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && options[0]) {
                  event.preventDefault();
                  choose(options[0]);
                }
              }} />
          </label>
          {options.length ? options.map(name => (
            <button type="button" key={name} aria-pressed={name === seller} onClick={() => choose(name)}>{name}</button>
          )) : <p role="status">Không tìm thấy người bán</p>}
        </section>
      )}
    </div>
  );
}

export function InvoiceSaleCustomer({ draft, patch, inputRef, headingRef, payable, shippingToggle }: {
  draft: SaleDraft; patch: (patch: Partial<SaleDraft>) => void;
  inputRef: RefObject<HTMLInputElement | null>; headingRef: RefObject<HTMLHeadingElement | null>; payable: number;
  shippingToggle: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const query = saleSearch(draft.customer);
  const matches = editing && query
    ? invoicePreviewCustomers.filter(({ code, name, phone }) => saleSearch(code + ' ' + name + ' ' + phone).includes(query))
    : [];
  const delivery = draft.mode === 'delivery';

  function chooseCustomer(customer: typeof invoicePreviewCustomers[number]) {
    patch({ customer: customer.name, recipient: customer.name, phone: customer.phone });
    setEditing(false);
    inputRef.current?.focus();
  }

  return (
    <section id="sale-customer-panel" className="sale-panel sale-customer" aria-labelledby="sale-customer-heading">
      <header className="sale-panel-heading">
        <h2 id="sale-customer-heading" ref={headingRef} tabIndex={delivery ? -1 : undefined}>
          {delivery ? 'Khách hàng & giao nhận' : 'Khách hàng'}
        </h2>
        {draft.mode !== 'quick' && <SellerPicker seller={draft.seller} onSelect={seller => patch({ seller })} />}
      </header>
      <div className="sale-customer-fields sale-scroll">
        <div className="sale-customer-search">
          <label className="sale-search-control">
            <ListToolbarIcon name="search" />
            <span className="sr-only">Tìm khách hàng</span>
            <input ref={inputRef} type="search" placeholder="Tìm khách hàng" maxLength={100}
              aria-keyshortcuts="F4" value={draft.customer} onChange={event => {
                patch({ customer: event.target.value });
                setEditing(true);
              }}
              onKeyDown={event => {
                if (event.key === 'Escape') setEditing(false);
                if (event.key === 'Enter' && matches[0]) chooseCustomer(matches[0]);
              }} />
            <kbd>F4</kbd>
          </label>
          {editing && query && <div className="sale-suggestions" aria-label="Kết quả tìm khách">
            {matches.length ? matches.map(customer => (
              <button key={customer.code} type="button" onClick={() => chooseCustomer(customer)}>
                <span><strong>{customer.name}</strong><small>{customer.code}</small></span>
                <span>{customer.phone}</span>
              </button>
            )) : <p role="status">Không tìm thấy khách hàng mẫu.</p>}
          </div>}
        </div>
        {delivery && <>
          <fieldset className="sale-fieldset sale-address-fields">
            <legend className="sr-only">Địa chỉ giao nhận</legend>
            <div className="sale-route-stop sale-route-pickup">
              <label className="field sale-entry-field"><span>Điểm lấy hàng</span>
                <select value={draft.pickup} aria-describedby={draft.pickup ? undefined : 'sale-pickup-hint'}
                  onChange={event => patch({ pickup: event.target.value })}>
                  <option value="">Chọn kho</option><option>Kho Mya · Hà Nội (mẫu)</option>
                </select>
              </label>
              {!draft.pickup && <p id="sale-pickup-hint" className="sale-pickup-hint">Chọn điểm lấy hàng để xem cước mẫu</p>}
            </div>
            <div className="sale-route-stop sale-route-recipient">
              <div className="sale-field-pair">
                <label className="field sale-entry-field"><span>Tên người nhận</span>
                  <input placeholder=" " autoComplete="off" value={draft.recipient} maxLength={100}
                    onChange={event => patch({ recipient: event.target.value })} />
                </label>
                <label className="field sale-entry-field"><span>Số điện thoại</span>
                  <input type="tel" placeholder=" " autoComplete="off" value={draft.phone} maxLength={24}
                    onChange={event => patch({ phone: event.target.value })} />
                </label>
              </div>
              <label className="field sale-entry-field">
                <span>Địa chỉ chi tiết<span className="sale-address-example" aria-hidden="true"> (Số nhà, ngõ, đường)</span></span>
                <input placeholder="Số nhà, ngõ, đường" autoComplete="off" value={draft.address} maxLength={200}
                  onChange={event => patch({ address: event.target.value })} />
              </label>
              <InvoiceSaleAreaPicker value={draft.area} onSelect={area => patch({ area })} />
              <label className="field sale-entry-field"><span>Phường/Xã</span>
                <input placeholder=" " value={draft.ward} maxLength={80} onChange={event => patch({ ward: event.target.value })} />
              </label>
            </div>
          </fieldset>
          <InvoiceSaleParcel draft={draft} patch={patch} shippingToggle={shippingToggle} />
        </>}
      </div>
      {delivery && <div className="sale-cod">
        <label className="sale-cod-switch">
          <span>Thu hộ tiền (COD)</span>
          <span className="sale-cod-toggle">
            <input type="checkbox" checked={draft.cod} onChange={event => patch({ cod: event.target.checked })} />
            <span className="sale-cod-track" aria-hidden="true" />
          </span>
        </label>
        <output aria-label="Số tiền thu hộ">{formatInvoiceMoney(draft.cod ? payable : 0)}</output>
      </div>}
    </section>
  );
}
