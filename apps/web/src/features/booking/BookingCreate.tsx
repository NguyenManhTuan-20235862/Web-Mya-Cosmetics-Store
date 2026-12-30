import { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { DiscountControl, noDiscount, type DiscountRule } from '../orders/SalesDiscountControl.js';
import { SellerSelect } from '../orders/SellerSelect.js';
import { fetchCopyDraft } from '../orders/copy-draft.js';
import { listProductCatalogPage } from '../products/product-catalog.js';
import { BookingCustomerPicker, type BookingSelection } from './BookingCustomer.js';
import { BookingDraftUnitPicker, BookingStockHint } from './BookingStockHint.js';

type Booking = components['schemas']['BookingListItem'];
type Line = { id: string; rowId:string; note?:string; unitId?: string; unit?: string;unitFactor?:number|undefined;onHand?:number|null|undefined;baseUnitId?:string|undefined;baseUnitName?:string|null|undefined; sku: string; name: string; quantity: string;discount?:DiscountRule };
export type BookingCopy = { lines: Line[]; selection?: BookingSelection; message: string };

/** Chỉ chép khách và hàng; giá, giảm giá, cọc và địa chỉ giao chọn lại trên phiếu mới. */
export async function copyBooking(booking: Booking): Promise<BookingCopy> {
  const draft = await fetchCopyDraft('BOOKING', booking.id);
  if (draft.kind === 'RETURN') throw new Error('Không sao chép được phiếu đặt.');
  const lines = draft.lines.map(line => {
    const source = booking.lines.find(item => item.productId === line.productId&&item.unitId===line.unitId);
    if (!source) throw new Error('Phiếu đặt đã thay đổi. Tải lại rồi sao chép.');
    return { id: line.productId,rowId:crypto.randomUUID(), unitId: line.unitId, unit: source.unit,unitFactor:source.unitFactor??source.quantityBase/source.quantity,onHand:source.onHand,baseUnitName:source.baseUnitName, sku: source.sku, name: source.name, quantity: String(line.quantity) };
  });
  return { lines, ...(booking.customer && { selection: { customer: booking.customer } }),
    message: 'Đã chép khách và hàng từ ' + booking.code + ', giá theo bảng giá hiện tại. Phiếu mới chỉ được tạo khi bấm Lưu phiếu tạm.' };
}

/** Lập phiếu đặt cho tài khoản không có quyền vào trang Bán hàng. */
export function BookingCreate({ accountId, canViewCustomers, canReadContact, canCreateCustomer, copied, onClose, onSaved }: {
  accountId: string; canViewCustomers: boolean; canReadContact: boolean; canCreateCustomer: boolean; copied?: BookingCopy | undefined;
  onClose: () => void; onSaved: (booking: { id: string; code: string }) => Promise<unknown>;
}) {
  const panel = useId();
  const productInput = useRef<HTMLInputElement>(null), customerInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.key !== 'F3' && event.key !== 'F4')) return;
      if (document.activeElement?.closest('[role=dialog]')) return;
      const input = (event.key === 'F3' ? productInput : customerInput).current;
      if (!input || input.disabled) return;
      event.preventDefault(); input.focus();
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);
  const [selection, setSelection] = useState<BookingSelection | undefined>(copied?.selection);
  const [search, setSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [lines, setLines] = useState<Line[]>(copied?.lines ?? []);
  const [priceListId,setPriceListId]=useState(''),[expectedAt,setExpectedAt]=useState('');
  const priceLists=useQuery({queryKey:['booking-price-lists',accountId],queryFn:async()=>{const r=await api.GET('/api/v1/bookings/price-lists');if(!r.data)throw new Error(r.error?.detail??'Không tải được bảng giá.');return r.data.priceLists;}});
  const [sellerId,setSellerId]=useState('');
  const [note, setNote] = useState('');
  const [documentDiscount,setDocumentDiscount]=useState<DiscountRule>(noDiscount);
  const [requestId] = useState(() => crypto.randomUUID());
  const [failure, setFailure] = useState('');
  const picker = useQuery({
    queryKey: ['booking-picker', accountId, targetSearch], enabled: targetSearch.length > 0,
    queryFn: ({ signal }) => listProductCatalogPage({ q: targetSearch, page: 1, pageSize: 20,
      businessStatus: 'active', directSale: 'yes' }, signal),
  });
  const put = useMutation({
    mutationFn: async () => {
      const result = await api.POST('/api/v1/bookings', { body: {
        requestId, note,...(sellerId&&{sellerId}),...(priceListId&&{priceListId}),...(expectedAt&&{expectedAt:expectedAt+':00+07:00'}), lines: lines.map(line => ({ productId: line.id,...(lines.filter(r=>r.id===line.id).length>1&&{clientLineId:line.rowId}),...(line.note?.trim()&&{note:line.note.trim()}),...(line.unitId&&{unitId:line.unitId}), quantity: Number(line.quantity),...(line.discount&&line.discount.value!=='0'&&{discount:line.discount}) })),
        ...(documentDiscount.value!=='0'&&{documentDiscount}),
        ...(selection && { customerId: selection.customer.id }),
        ...(selection?.shippingAddressId && { shippingAddressId: selection.shippingAddressId }),
      } });
      if (!result.data) throw new Error(result.error?.detail ?? 'Không lưu được phiếu đặt.');
      return result.data;
    },
    onSuccess: onSaved,
    onError: error => setFailure(error.message),
  });
  const canSave = lines.length > 0 && lines.every(line => /^\d+$/u.test(line.quantity) &&
    Number(line.quantity) > 0 && Number(line.quantity) <= 1_000_000);
  return <div className="work-page booking-entry">
    <header className="work-bar">
      <button type="button" className="button secondary list-toolbar-icon-button" aria-label="Quay lại danh sách" title="Quay lại danh sách"
        disabled={put.isPending} onClick={() => { onClose(); }}><ListToolbarIcon name="back" /></button>
      <h1>Đặt hàng</h1>
      <form onSubmit={event => { event.preventDefault(); setTargetSearch(search.trim()); }} className="list-search" role="search">
        <label className="field list-search-field"><span className="sr-only">Tìm theo SKU hoặc tên</span><ListToolbarIcon name="search" />
          <input ref={productInput} value={search} placeholder="Tìm theo SKU hoặc tên hàng" aria-keyshortcuts="F3" title="F3: Tìm hàng" onChange={event => setSearch(event.target.value)} maxLength={100} />
        </label>
        <button type="submit" className="button secondary" disabled={!search.trim() || put.isPending}>Tìm hàng</button>
      </form>
    </header>
    <div className="work-body">
      <section className="work-frame" aria-label="Hàng trong phiếu đặt">
        {copied && <p className="work-notice" data-tone="success" role="status">{copied.message}</p>}
        {failure && <p className="work-notice" data-tone="error" role="alert">{failure}</p>}
        {targetSearch && <div className="booking-results">
          {picker.isPending && <p role="status">Đang tìm hàng…</p>}
          {picker.isError && <p role="alert">Không tải được hàng bán trực tiếp.</p>}
          {picker.data && picker.data.totalSkus > 0 && <ul aria-label="Kết quả tìm hàng">
            {picker.data.items.flatMap(group => group.skus).map(product => <li key={product.id}>
              <button type="button" disabled={put.isPending || lines.length >= 100}
                onClick={() => setLines(previous => [...previous, { id: product.id,rowId:crypto.randomUUID(), sku: product.sku, name: product.name, quantity: '1',unitFactor:1,onHand:product.onHand,baseUnitId:product.baseUnit?.id,baseUnitName:product.baseUnit?.name }])}>
                <ListToolbarIcon name="plus" /><span>Thêm {product.sku} · {product.name}<br/><BookingStockHint onHand={product.onHand} quantity="0" factor={1} baseUnit={product.baseUnit?.name}/></span>
              </button>
            </li>)}
          </ul>}
          {picker.data?.totalSkus === 0 && <p>Không có SKU đang kinh doanh và bán trực tiếp.</p>}
        </div>}
        <div className="work-scroll" tabIndex={0} role="region" aria-label="Bảng hàng trong phiếu đặt">
          {lines.length > 0 ? <table className="work-table booking-lines" data-cards="">
            <thead><tr><th scope="col">Mã hàng</th><th scope="col">Tên hàng</th><th scope="col" className="numeric">Số lượng</th>
              <th scope="col">Giảm giá</th><th scope="col"><span className="sr-only">Bỏ hàng</span></th></tr></thead>
            <tbody>{lines.map((line,index) => <tr key={line.rowId}>
              <td className="work-code" data-label="Mã hàng">{line.sku}</td><td className="work-text work-wide work-line-name">{line.name}{(line.unit??line.baseUnitName) && <span className="work-hint"> · {line.unit??line.baseUnitName}</span>}
                <div><BookingStockHint onHand={line.onHand} quantity={lines.filter(r=>r.id===line.id).every(r=>/^\d+$/u.test(r.quantity))?String(lines.filter(r=>r.id===line.id).reduce((n,r)=>n+BigInt(r.quantity)*BigInt(r.unitFactor??1),0n)):line.quantity} factor={1} baseUnit={line.baseUnitName}/></div>
                <div className="booking-line-extra"><BookingDraftUnitPicker accountId={accountId} productId={line.id} unitId={line.unitId} baseUnitId={line.baseUnitId} label={line.sku+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} disabled={put.isPending}
                  onChange={unit=>setLines(previous=>previous.map(current=>current.rowId===line.rowId?{...current,unitId:unit.unitId,unit:unit.name,unitFactor:unit.factor}:current))}/>
                  <input className="booking-line-note" aria-label={'Ghi chú dòng '+(index+1)} placeholder="Ghi chú dòng" value={line.note??''} maxLength={500} disabled={put.isPending} onChange={e=>setLines(rows=>rows.map(r=>r.rowId===line.rowId?{...r,note:e.target.value}:r))}/></div></td>
              <td className="numeric" data-label="Số lượng"><input form={panel} className="work-cell-input" type="number" value={line.quantity} required min={1} max={1_000_000}
                aria-label={'Số lượng ' + line.sku + ' (' + (line.unit ?? 'đơn vị cơ bản') + ')'+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} disabled={put.isPending}
                onChange={event => setLines(previous => previous.map(current => current.rowId === line.rowId ? { ...current, quantity: event.target.value } : current))} /></td>
              <td className="work-wide" data-label="Giảm giá"><DiscountControl text="" disabled={put.isPending} label={'Giảm giá dòng ' + line.sku+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} rule={line.discount ?? noDiscount}
                onChange={discount => setLines(previous => previous.map(row => row.rowId === line.rowId ? { ...row, discount } : row))} /></td>
              <td className="booking-remove-cell"><button type="button" className="button secondary booking-remove" disabled={put.isPending} aria-label={'Bỏ ' + line.name+(lines.filter(r=>r.id===line.id).length>1?' dòng '+(index+1):'')} title={'Bỏ ' + line.name}
                onClick={() => setLines(previous => previous.filter(current => current.rowId !== line.rowId))}><ListToolbarIcon name="trash" /></button></td>
            </tr>)}</tbody>
          </table> : <p className="work-state">Chưa có hàng. Tìm theo SKU hoặc tên rồi bấm để thêm vào phiếu.</p>}
        </div>
      </section>
      <section className="work-frame booking-side" aria-label="Thông tin phiếu đặt">
        <div className="booking-side-fields">
          {canViewCustomers ? <BookingCustomerPicker key={requestId} accountId={accountId} canReadContact={canReadContact}
            selection={selection} onChange={setSelection} busy={put.isPending} canCreateCustomer={canCreateCustomer} searchRef={customerInput} /> : <p>Khách lẻ</p>}
          <form id={panel} className="work-form" onSubmit={event => { event.preventDefault(); if (canSave) { setFailure(''); put.mutate(); } }}>
            <label className="field">Bảng giá<select value={priceListId} disabled={put.isPending} onChange={e=>setPriceListId(e.target.value)}><option value="">Bảng giá chung</option>{priceLists.data?.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>{priceLists.isError&&<p role="alert">{priceLists.error.message}</p>}
            <label className="field">Dự kiến giao<input type="datetime-local" value={expectedAt} disabled={put.isPending} onChange={e=>setExpectedAt(e.target.value)}/></label>
            <SellerSelect value={sellerId} change={setSellerId} disabled={put.isPending} />
            <DiscountControl disabled={put.isPending} label="Giảm giá toàn phiếu" rule={documentDiscount} onChange={setDocumentDiscount} />
            <label className="field">Ghi chú
              <textarea value={note} maxLength={500} disabled={put.isPending} onChange={event => setNote(event.target.value)} />
            </label>
          </form>
        </div>
        <div className="booking-side-foot">
          <p className="work-hint">Phiếu đặt không giữ hay trừ tồn. Lập hoặc mở phiếu đặt không ghi nhận thanh toán.</p>
          <button type="submit" form={panel} className="button" disabled={!canSave || put.isPending}>Lưu phiếu tạm</button>
        </div>
      </section>
    </div>
  </div>;
}
