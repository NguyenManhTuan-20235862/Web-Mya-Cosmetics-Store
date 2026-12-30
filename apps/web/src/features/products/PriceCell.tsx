import { useEffect, useRef, useState } from 'react';
import { api, type components } from '@mya/api-client';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { MoneyInput } from '../../app/MoneyInput.js';
import { formatVnd } from '../../shared/vnd-format.js';
import type { PriceAction } from './PriceOperationDialog.js';

type Item = components['schemas']['SalePriceListItem'];
const priceText = (price: number | null) => price?.toString() ?? '';
const write = '/api/v1/price-lists/{id}/items/{productId}/{unitId}';

type PriceCellProps = {
  item: Item; listId: string; editable: boolean; hasFormula: boolean; reload: () => Promise<Item | undefined>;
  onSaved: (message: string) => void;
  /** Có nội dung khi dòng đã rời màn hình nên không tự báo lỗi được. */
  onFailed: (message?: string) => void;
  /** `launcher` nhận lại focus khi đóng hộp công thức. */
  onOperation: (action: PriceAction, launcher: HTMLElement | null) => void;
  label: string;
};
export function PriceCell({ item, listId, editable, hasFormula, reload, onSaved, onFailed, onOperation, label }: PriceCellProps) {
  const [price, setPrice] = useState(item.specialPriceVnd);
  const [seen, setSeen] = useState(item.specialPriceVnd);
  const [draft, setDraft] = useState(priceText(item.specialPriceVnd));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const [review, setReview] = useState(false);
  const [outside, setOutside] = useState<number | null>();
  const busy = useRef(false);
  const mounted = useRef(true);
  // Giá vừa gửi bị lỗi: rời ô lần nữa không tự gửi lại, phải bấm Enter hoặc Lưu giá.
  const failedDraft = useRef<string | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  // Danh sách tải lại: dòng chưa sửa nhận giá mới, dòng đang gõ giữ nguyên số và để máy chủ báo xung đột khi lưu.
  if (item.specialPriceVnd !== seen) {
    setSeen(item.specialPriceVnd);
    if (draft === priceText(price)) {
      setPrice(item.specialPriceVnd);
      setDraft(priceText(item.specialPriceVnd));
    } else setOutside(item.specialPriceVnd);
  }
  const member = price !== null;
  const legal = /^\d{1,12}$/.test(draft);
  const changed = legal && Number(draft) !== price;
  const edited = draft !== priceText(price) || saving || stale;
  function adopt(next: number | null) {
    setPrice(next);
    setDraft(priceText(next));
    setError('');
    setReview(false);
    setOutside(undefined);
    failedDraft.current = null;
  }
  async function save() {
    if (busy.current || stale || !editable) return;
    if (member ? !changed : item.commonPriceVnd === null) return;
    busy.current = true;
    setSaving(true);
    setError('');
    const fail = (message: string, mustReload: boolean) => {
      failedDraft.current = draft;
      setStale(mustReload);
      setReview(false);
      setError(message);
      onFailed(mounted.current ? undefined : 'Chưa lưu được giá của ' + item.sku + '. ' + message);
    };
    try {
      const result = await api.PUT(write, {
        params: { path: { id: listId, productId: item.productId, unitId: item.unitId } },
        body: price === null
          ? { action: 'add', expectedCommonPriceVnd: item.commonPriceVnd! }
          : { action: 'edit', expectedPriceVnd: price, priceVnd: Number(draft) },
      });
      if (!result.data) fail(result.error?.detail ?? 'Không lưu được giá.', result.response.status === 409);
      else {
        adopt(result.data.priceVnd);
        onSaved(member ? 'Đã lưu giá riêng cho ' + item.sku + '.' : 'Đã thêm ' + item.sku + ' vào bảng.');
        // A failed list refresh is reported above the table. The write already succeeded.
        void reload().catch(() => undefined);
      }
    } catch {
      fail('Chưa xác nhận được kết quả. Hãy tải lại.', true);
    } finally { busy.current = false; setSaving(false); }
  }
  async function reloadPrice() {
    const latest = await reload().catch(() => null);
    if (latest === null) return;
    const next = latest?.specialPriceVnd ?? null;
    setStale(false);
    if (next === null || Number(draft) === next) { adopt(next); return; }
    // Giữ số đang gõ; người dùng xem giá mới rồi mới quyết định thay.
    setPrice(next);
    setOutside(undefined);
    setError('');
    setReview(true);
  }
  return <td className="price-cell" data-label={label}>{!editable ? (member ? formatVnd(price, '') : '')
    : member ? <form className="price-cell-edit" onSubmit={event => { event.preventDefault(); void save(); }}>
      <MoneyInput aria-label={'Giá riêng ' + item.sku + ' · ' + item.unitName + ' · ' + label} maxDigits={12} signed inputMode="numeric"
        value={draft} readOnly={saving || stale} aria-invalid={draft !== '' && !legal ? true : undefined}
        onValueChange={next => { failedDraft.current = null; setDraft(next); }}
        onBlur={event => {
          // Chuyển sang cửa sổ khác thì ô vẫn đang được chọn, chưa phải rời ô.
          if (document.activeElement === event.currentTarget || draft === failedDraft.current) return;
          void save();
        }}
        onKeyDown={event => { if (event.key === 'Escape' && !saving && !stale) adopt(outside === undefined ? price : outside); }} />
      {/* Chỉ hiện khi đang ở trong ô, để bảng gọn. */}
      <div className="price-cell-pop">{edited
        ? <button key="save" type="submit" className="text-link" disabled={!changed || saving || stale}>Lưu giá</button>
        : <><span>Hoặc sử dụng</span> <button key="formula" type="button" className="text-link" disabled={stale} onClick={event => onOperation('formula', event.currentTarget.form?.querySelector("input") ?? null)}>Công thức</button></>}</div>
    </form>
    : <button type="button" className="price-cell-add" disabled={!hasFormula && item.commonPriceVnd === null || saving || stale}
      aria-label={(hasFormula ? 'Thêm theo công thức ' : 'Thêm theo giá chung ') + item.sku + ' · ' + label} title={hasFormula ? 'Thêm theo công thức' : item.commonPriceVnd === null ? 'Chưa có giá chung' : 'Thêm theo giá chung'}
      onClick={event => { if (hasFormula) onOperation('add', event.currentTarget); else void save(); }}><ListToolbarIcon name="plus" /></button>}
    {editable && member && draft !== '' && !legal && <p className="field-error" role="alert">{draft.startsWith('-') ? 'Giá không được âm.' : 'Nhập số đồng nguyên từ 0 đến 999.999.999.999.'}</p>}
    {review && <div className="price-cell-review"><p role="status">Giá đang lưu là {formatVnd(price)}. Bấm Lưu giá để thay bằng số bạn nhập.</p>
      <button type="button" className="button secondary" disabled={saving} onClick={() => adopt(price)}>Giữ giá đang lưu</button></div>}
    {error && <p className="status-error" role="alert">{error}</p>}
    {stale && error && <button type="button" className="button secondary" onClick={() => void reloadPrice()}>Tải lại giá</button>}
  </td>;
}
