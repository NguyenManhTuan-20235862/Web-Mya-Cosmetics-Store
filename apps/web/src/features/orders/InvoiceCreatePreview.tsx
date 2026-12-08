import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, useLocation } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { formatInvoiceMoney, invoicePreviewProducts } from './invoice-preview-data.js';
import { invoiceListPath } from './invoice-preview-paths.js';
import { InvoiceSaleCustomer } from './InvoiceSaleCustomer.js';
import { InvoiceSaleDiscount } from './InvoiceSaleDiscount.js';
import { newSaleDraft, saleModes, saleSearch, saleTotals, type SaleDraft, type SaleProduct } from './invoice-sale-draft.js';
import './invoice-create-preview.css';

function nextQuantity(raw: number) {
  return Number.isFinite(raw) ? Math.min(999, Math.max(1, Math.trunc(raw))) : 1;
}

export default function InvoiceCreatePreview() {
  const { search } = useLocation();
  const [drafts, setDrafts] = useState([newSaleDraft(1)]);
  const [activeId, setActiveId] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [showShipping, setShowShipping] = useState(false);
  const [hidePartners, setHidePartners] = useState(false);
  const nextId = useRef(2);
  const productInput = useRef<HTMLInputElement>(null);
  const customerInput = useRef<HTMLInputElement>(null);
  const customerHeading = useRef<HTMLHeadingElement>(null);
  const shippingHeading = useRef<HTMLHeadingElement>(null);
  const customerFocus = useRef<'heading' | 'search' | null>(null);
  const active = drafts.find(draft => draft.id === activeId) ?? drafts[0]!;
  const delivery = active.mode === 'delivery';
  const partnersHidden = delivery && hidePartners;
  const hasDeliveryAddress = Boolean(active.pickup && active.address.trim() && active.area && active.ward.trim());
  const query = saleSearch(keyword);
  const suggestions = query ? invoicePreviewProducts.filter(product => saleSearch(product.sku + ' ' + product.name).includes(query)) : [];
  const { quantity, subtotal, discountAmount, payable } = saleTotals(active);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || (event.key !== 'F3' && event.key !== 'F4')) return;
      event.preventDefault();
      if (event.key === 'F3') {
        productInput.current?.focus();
      } else if (customerInput.current?.getClientRects().length) {
        customerInput.current.focus();
      } else {
        customerFocus.current = 'search';
        setShowShipping(false);
      }
    }
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  useEffect(() => {
    if (showShipping) {
      shippingHeading.current?.focus();
    } else if (customerFocus.current) {
      const target = customerFocus.current === 'search' ? customerInput : customerHeading;
      customerFocus.current = null;
      target.current?.focus();
    }
  }, [showShipping]);

  function patchDraft(patch: Partial<SaleDraft> | ((draft: SaleDraft) => Partial<SaleDraft>)) {
    setDrafts(current => current.map(draft => draft.id === active.id
      ? { ...draft, ...(typeof patch === 'function' ? patch(draft) : patch) } : draft));
  }

  function selectDraft(id: number) {
    setActiveId(id);
    setKeyword('');
    setShowShipping(false);
  }

  function addDraft() {
    const id = nextId.current++;
    setDrafts(current => [...current, newSaleDraft(id)]);
    selectDraft(id);
    productInput.current?.focus();
  }

  function closeDraft(id: number) {
    if (drafts.length < 2) return;
    const remaining = drafts.filter(draft => draft.id !== id);
    setDrafts(remaining);
    if (id === active.id) selectDraft(remaining.at(-1)!.id);
    productInput.current?.focus();
  }

  function addProduct(product: SaleProduct) {
    patchDraft(({ lines }) => ({
      lines: lines.some(line => line.product.sku === product.sku)
        ? lines.map(line => line.product.sku === product.sku ? { ...line, quantity: nextQuantity(line.quantity + 1) } : line)
        : [...lines, { product, quantity: 1 }],
    }));
    setKeyword('');
    productInput.current?.focus();
  }

  function setQuantity(sku: string, quantity: number) {
    patchDraft(({ lines }) => ({
      lines: lines.map(line => line.product.sku === sku ? { ...line, quantity: nextQuantity(quantity) } : line),
    }));
  }

  function removeProduct(sku: string) {
    patchDraft(({ lines }) => ({ lines: lines.filter(line => line.product.sku !== sku) }));
    productInput.current?.focus();
  }

  return (
    <main className="sale-preview" data-partners-hidden={partnersHidden}>
      <header className="sale-top">
        <div className="sale-heading">
          <Link to={{ pathname: invoiceListPath, search }} className="sale-back" aria-label="Về danh sách hóa đơn" title="Về danh sách hóa đơn">
            <ListToolbarIcon name="back" />
          </Link>
          <div><h1>Lập hóa đơn bán</h1><p>Mya Cosmetics · Dữ liệu mẫu</p></div>
        </div>
        <div className="sale-product-search" onKeyDown={event => {
          if (event.key === 'Escape' && query) {
            event.preventDefault();
            setKeyword('');
            productInput.current?.focus();
          }
        }}>
          <label className="sale-search-control">
            <ListToolbarIcon name="search" />
            <span className="sr-only">Tìm hàng hóa</span>
            <input ref={productInput} type="search" placeholder="Tìm hàng hóa theo mã hoặc tên" value={keyword}
              aria-keyshortcuts="F3" maxLength={100} onChange={event => setKeyword(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && suggestions[0]) addProduct(suggestions[0]);
              }} />
            <kbd>F3</kbd>
          </label>
          {query && <section className="sale-suggestions" aria-label="Kết quả tìm hàng">
            {suggestions.length ? suggestions.map(product => (
              <button key={product.sku} type="button" onClick={() => addProduct(product)}>
                <span><strong>{product.name}</strong><small>{product.sku}</small></span>
                <span>{formatInvoiceMoney(product.price)}</span>
              </button>
            )) : <p role="status">Không tìm thấy hàng hóa.</p>}
          </section>}
        </div>
        <div className="sale-draft-control">
          <div className="sale-drafts" role="group" aria-label="Hóa đơn đang mở">
            {drafts.map(({ id }) => <div key={id} className="sale-draft" data-active={id === active.id}>
              <button type="button" aria-pressed={id === active.id} onClick={() => selectDraft(id)}>Hóa đơn {id}</button>
              {drafts.length > 1 && <button type="button" aria-label={`Đóng hóa đơn ${id}`} onClick={() => closeDraft(id)}>
                <ListToolbarIcon name="close" />
              </button>}
            </div>)}
          </div>
          <button type="button" className="sale-add-draft" onClick={addDraft} title="Thêm hóa đơn nháp" aria-label="Thêm hóa đơn nháp">
            <ListToolbarIcon name="plus" />
          </button>
        </div>
      </header>
      <div className="sale-workspace">
        <section className="sale-panel sale-cart" aria-labelledby="sale-cart-heading">
          <header className="sale-panel-heading"><h2 id="sale-cart-heading">Giỏ hàng</h2><span>{quantity} sản phẩm</span></header>
          <div className="sale-scroll sale-cart-lines">
            <div className="sale-cart-columns" aria-hidden="true">
              <span>Hàng hóa</span><span>Số lượng</span><span>Thành tiền</span><span />
            </div>
            {active.lines.length ? <ul aria-label="Sản phẩm trong hóa đơn">
              {active.lines.map(({ product, quantity }) => (
                <li key={product.sku} className="sale-cart-line">
                  <div><strong>{product.name}</strong><small>{product.sku} · {formatInvoiceMoney(product.price)}</small></div>
                  <label><span className="sr-only">Số lượng {product.sku}</span>
                    <input type="number" min="1" max="999" value={quantity}
                      onChange={event => setQuantity(product.sku, event.target.valueAsNumber)} />
                  </label>
                  <strong className="sale-line-amount">{formatInvoiceMoney(product.price * quantity)}</strong>
                  <button type="button" className="sale-remove" aria-label={`Bỏ ${product.sku}`}
                    onClick={() => removeProduct(product.sku)}><ListToolbarIcon name="close" /></button>
                </li>
              ))}
            </ul> : <div className="sale-empty">
              <strong>Giỏ hàng đang trống</strong>
              <button className="button secondary" type="button" onClick={() => productInput.current?.focus()}>
                <ListToolbarIcon name="search" /> Tìm hàng hóa
              </button>
            </div>}
          </div>
          <div className="sale-totals">
            <label className="field">Ghi chú đơn hàng
              <textarea rows={2} value={active.note} maxLength={500}
                onChange={event => patchDraft({ note: event.target.value })} />
            </label>
            <dl>
              <div><dt>Tổng tiền hàng</dt><dd>{formatInvoiceMoney(subtotal)}</dd></div>
              <div><dt>Giảm giá</dt><dd>
                <InvoiceSaleDiscount key={active.id} discount={active.discount} amount={discountAmount}
                  onChange={discount => patchDraft({ discount })} />
              </dd></div>
              <div className="sale-total-due"><dt>Khách cần trả</dt><dd><output aria-label="Khách cần trả">{formatInvoiceMoney(payable)}</output></dd></div>
            </dl>
          </div>
        </section>
        <div className="sale-checkout" data-delivery={delivery} data-view={showShipping ? 'shipping' : 'customer'}>
          <InvoiceSaleCustomer key={active.id} draft={active} patch={patchDraft} inputRef={customerInput}
            headingRef={customerHeading} payable={payable}
            shippingToggle={
              <button type="button" className="sale-parcel-icon-button sale-partners-toggle" aria-controls="sale-payment-panel"
                aria-expanded={!partnersHidden} aria-label={partnersHidden ? 'Hiện đối tác giao hàng' : 'Ẩn đối tác giao hàng'}
                title={partnersHidden ? 'Hiện đối tác giao hàng' : 'Ẩn đối tác giao hàng'}
                onClick={() => {
                  setHidePartners(hidden => !hidden);
                  setShowShipping(false);
                }}>
                <ListToolbarIcon name="doubleChevron" />
              </button>
            } />
          <section id="sale-payment-panel" className="sale-panel sale-payment" aria-labelledby="sale-payment-heading"
            hidden={partnersHidden}>
            <header className="sale-panel-heading">
              <h2 id="sale-payment-heading" ref={shippingHeading} tabIndex={delivery ? -1 : undefined}>
                {delivery ? 'Vận chuyển & thanh toán' : 'Thanh toán'}
              </h2>
            </header>
            <div className="sale-payment-content sale-scroll">
              {delivery && <>
                <div className="sale-carriers" role="group" aria-label="Hình thức giao">
                  <button type="button" aria-pressed={active.carrier === 'partner'} onClick={() => patchDraft({ carrier: 'partner' })}>Đối tác vận chuyển</button>
                  <button type="button" aria-pressed={active.carrier === 'self'} onClick={() => patchDraft({ carrier: 'self' })}>Tự giao hàng</button>
                </div>
                <div className="sale-delivery-status">
                  <strong>{active.carrier === 'self' ? 'Mya tự giao' : 'Cước vận chuyển'}</strong>
                  <p>{active.carrier === 'self' ? 'Cửa hàng tự sắp xếp giao hàng cho người nhận.'
                    : hasDeliveryAddress ? 'Đã nhập địa chỉ lấy và giao hàng. Phí bên dưới là dữ liệu mẫu.'
                      : 'Chọn điểm lấy hàng và nhập địa chỉ người nhận.'}</p>
                </div>
              </>}
              {(!delivery || !active.cod) && <label className="field sale-payment-method">Phương thức thanh toán
                <select value={active.payment} onChange={event => patchDraft({ payment: event.target.value })}>
                  <option>Tiền mặt</option><option>Chuyển khoản</option><option>Thẻ</option>
                </select>
              </label>}
            </div>
          </section>
          <div className="sale-payment-action" role="group" aria-label="Thao tác thanh toán">
            {!partnersHidden && <>
              <dl className="sale-payment-summary">
                <div><dt>Tiền hàng sau giảm giá</dt><dd>{formatInvoiceMoney(payable)}</dd></div>
                {delivery && <div><dt>Phí giao hàng (mẫu)</dt><dd>{formatInvoiceMoney(0)}</dd></div>}
                <div className="sale-payment-total"><dt>Tổng thanh toán</dt><dd>{formatInvoiceMoney(payable)}</dd></div>
              </dl>
              {!active.lines.length && <p>Thêm sản phẩm để xem trước thanh toán.</p>}
            </>}
            <div className="sale-payment-buttons">
              {delivery && !partnersHidden && <button type="button" className="button secondary sale-delivery-toggle"
                aria-controls={showShipping ? 'sale-customer-panel' : 'sale-payment-panel'}
                onClick={() => {
                  if (showShipping) customerFocus.current = 'heading';
                  setShowShipping(!showShipping);
                }}>
                {showShipping ? 'Quay lại' : 'Giao hàng'}
              </button>}
              <Dialog.Root>
                <Dialog.Trigger className="button" disabled={!active.lines.length}>Thanh toán thử</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="dialog-overlay" />
                  <Dialog.Content className="dialog-content">
                    <Dialog.Title>Xem trước thanh toán</Dialog.Title>
                    <Dialog.Description>Hóa đơn {active.id} · {delivery && active.cod ? 'Thu hộ (COD)' : active.payment} · {formatInvoiceMoney(payable)}</Dialog.Description>
                    <p className="sale-dialog-note">Đây là bản xem thử. Dữ liệu chỉ tồn tại trên màn hình.</p>
                    <div className="actions"><Dialog.Close className="button">Quay lại hóa đơn</Dialog.Close></div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </div>
          </div>
        </div>
      </div>
      <footer className="sale-footer">
        <div className="sale-modes" role="group" aria-label="Chế độ bán">
          {(Object.keys(saleModes) as SaleDraft['mode'][]).map(mode =>
            <button key={mode} type="button" aria-pressed={active.mode === mode}
              onClick={() => {
                patchDraft({ mode });
                setShowShipping(false);
              }}>{saleModes[mode]}</button>)}
        </div>
      </footer>
    </main>
  );
}
