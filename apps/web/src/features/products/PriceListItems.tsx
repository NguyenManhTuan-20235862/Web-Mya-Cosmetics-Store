import { MoneyInput } from '../../app/MoneyInput.js';
import { ListStepper } from '../../app/ListPagination.js';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { PriceOperationDialog, type PriceAction, type PriceOperationTarget } from './PriceOperationDialog.js';

type Item = components['schemas']['SalePriceListItem'];
type SalePriceList = components['schemas']['SalePriceList'];
type Notice = { message: string; unit: string; row?: string; failed?: boolean };
type Membership = 'all' | 'member' | 'candidate';
const lookup = '/api/v1/price-lists/{id}/items';
const rowKey = (item: Item) => item.productId + ':' + item.unitId;
const priceText = (price: number | null) => price?.toString() ?? '';
const write = '/api/v1/price-lists/{id}/items/{productId}/{unitId}';

export function PriceListItems({ list }: { list: SalePriceList }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [membership, setMembership] = useState<Membership>('all');
  const [page, setPage] = useState(1);
  const [operation, setOperation] = useState<{ action: PriceAction; target: PriceOperationTarget; launcher: HTMLElement | null } | null>(null);
  function launch(action: PriceAction, target: PriceOperationTarget) {
    setOperation({ action, target, launcher: document.activeElement instanceof HTMLElement ? document.activeElement : null });
  }
  function closeOperation() {
    const launcher=operation?.launcher;
    setOperation(null); requestAnimationFrame(() => launcher?.focus());
  }
  const cache = useQueryClient();
  const key = ['price-list-items', list.id];
  const result = useQuery({
    queryKey: [...key, q, membership, page], refetchOnWindowFocus: false, retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET(lookup, { params: { path: { id: list.id }, query: { q, membership, page } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được mặt hàng.');
      return data;
    },
  });
  const editable = list.active && Date.now() >= Date.parse(list.startsAt) && Date.now() < Date.parse(list.endsAt);
  return <section className="work-frame price-items" aria-label={'Mặt hàng bảng ' + list.name}>
    <div className="price-items-bar">
      <h2 className="price-lists-title">Mặt hàng: {list.name}</h2>
      <form onSubmit={event => { event.preventDefault(); setPage(1); setQ(search.trim()); }}>
        <label className="field">SKU hoặc tên hàng<input type="search" maxLength={100} value={search} onChange={e => setSearch(e.target.value)} /></label>
        <label className="field">Thành viên<select value={membership} onChange={e => { setMembership(e.target.value as Membership); setPage(1); }}>
          <option value="all">Tất cả</option><option value="member">Đã thuộc bảng</option><option value="candidate">Chưa thuộc bảng</option>
        </select></label>
        <button className="button secondary" type="submit">Lọc mặt hàng</button>
      </form>
      {editable && <div className="price-items-bulk">
        {membership !== 'member' && <button type="button" className="button secondary" disabled={result.isFetching}
          onClick={() => launch('add', { kind: 'all', q, membership })}>Thêm tất cả chưa thuộc bảng</button>}
        {membership !== 'candidate' && <button type="button" className="button secondary" disabled={result.isFetching}
          onClick={() => launch('formula', { kind: 'all', q, membership })}>Áp dụng công thức theo bộ lọc</button>}
      </div>}
      <p className="work-hint">Rời ô hoặc nhấn Enter để lưu, Esc để lấy lại giá cũ. Bỏ trống không xóa giá; nhập 0 để lưu giá 0.</p>
    </div>
    {!editable && <p className="work-notice" role="status">Bảng chưa có hiệu lực. Chỉ xem giá.</p>}
    {notice && <p className="work-notice" data-tone={notice.failed ? 'error' : 'success'} role={notice.failed ? 'alert' : 'status'}><span><span>{notice.message}</span>{notice.unit && ' Đơn vị ' + notice.unit + '.'}</span></p>}
    {operation && <PriceOperationDialog list={list} action={operation.action} target={operation.target} close={closeOperation}
      done={async count => { setNotice({ message: 'Đã cập nhật ' + count + ' dòng.', unit: '' }); await cache.invalidateQueries({queryKey:key}).catch(() => undefined); }} />}
    {result.isPending && <p className="work-state" role="status">Đang tải mặt hàng…</p>}
    {result.isError && <div className="work-notice" data-tone="error"><p role="alert">{result.error.message}</p>
      <button type="button" className="button secondary" disabled={result.isFetching}
        onClick={() => void result.refetch()}>Tải lại mặt hàng</button></div>}
    {result.data && <>
      <div className="work-scroll" role="region" aria-label="Danh sách giá" tabIndex={0}>
        {result.data.items.length === 0 ? <p className="work-state">Không có mặt hàng phù hợp.</p> : <table className="work-table" data-cards>
          <thead><tr><th scope="col">SKU / tên hàng</th><th scope="col">Đơn vị</th><th scope="col" className="numeric">Giá chung (₫)</th><th scope="col">Giá riêng (₫)</th></tr></thead>
          <tbody>{result.data.items.map(item => <PriceRow key={rowKey(item)}
            item={item} listId={list.id} editable={editable && item.active} hasFormula={!!list.formula}
            onOperation={action => launch(action, { kind: 'one', productId: item.productId, unitId: item.unitId })}
            onSaved={message => setNotice({ message, unit: item.unitName, row: rowKey(item) })}
            onFailed={message => setNotice(previous => message ? { message, unit: item.unitName, failed: true }
              : previous?.row === rowKey(item) ? null : previous)}
            reload={async () => {
              await cache.invalidateQueries({ queryKey: key }, { throwOnError: true });
              return cache.getQueryData<typeof result.data>([...key, q, membership, page])?.items.find(row => rowKey(row) === rowKey(item));
            }} />)}</tbody>
        </table>}
      </div>
      <ListStepper label="Phân trang mặt hàng" page={page} hasNext={result.data.hasNext} onPage={setPage} />
    </>}
  </section>;
}

type PriceCellProps = {
  item: Item; listId: string; editable: boolean; hasFormula: boolean; reload: () => Promise<Item | undefined>;
  onSaved: (message: string) => void;
  /** Có nội dung khi dòng đã rời màn hình nên không tự báo lỗi được. */
  onFailed: (message?: string) => void;
  onOperation: (action: PriceAction) => void;
  matrixLabel?: string;
};
function PriceRow(props: PriceCellProps) {
  const item=props.item;
  return <tr>
    <th scope="row" className="price-items-name"><small>{item.sku}</small>{item.name}{!item.active && <small> · Ngừng bán</small>}</th>
    <td data-label="Đơn vị">{item.unitName}</td>
    <td className="numeric" data-label="Giá chung (₫)">{item.commonPriceVnd === null ? 'Chưa có giá' : formatVnd(item.commonPriceVnd, '')}</td>
    <PriceCell {...props} />
  </tr>;
}

export function PriceCell({ item, listId, editable, hasFormula, reload, onSaved, onFailed, onOperation, matrixLabel }: PriceCellProps) {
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
  return <td className="price-items-own" data-matrix={matrixLabel ? '' : undefined} data-label={matrixLabel ?? "Giá riêng (₫)"}>{!editable ? (member ? formatVnd(price, '') : matrixLabel ? '' : 'Chưa thuộc bảng')
      : member ? <form className="price-items-edit" onSubmit={event => { event.preventDefault(); void save(); }}>
        <MoneyInput aria-label={'Giá riêng ' + item.sku + ' · ' + item.unitName + (matrixLabel ? ' · ' + matrixLabel : '')} maxDigits={12} signed inputMode="numeric"
          value={draft} readOnly={saving || stale} aria-invalid={draft !== '' && !legal ? true : undefined}
          onValueChange={next => { failedDraft.current = null; setDraft(next); }}
          onBlur={event => {
            // Chuyển sang cửa sổ khác thì ô vẫn đang được chọn, chưa phải rời ô.
            if (document.activeElement === event.currentTarget || draft === failedDraft.current) return;
            void save();
          }}
          onKeyDown={event => { if (event.key === 'Escape' && !saving && !stale) adopt(outside === undefined ? price : outside); }} />
        {/* So nhiều bảng thì mỗi ô chỉ đủ chỗ cho một nút: đang sửa là Lưu giá, còn lại là Công thức. */}
        {(!matrixLabel || edited) && <button key="save" type="submit" className="button secondary" title={matrixLabel && 'Lưu giá'} disabled={!changed || saving || stale}>
          {matrixLabel && <ListToolbarIcon name="check" />}<span>Lưu giá</span></button>}
        {(!matrixLabel || !edited) && <button key="formula" type="button" className="button secondary" title={matrixLabel && 'Công thức'} disabled={stale} onClick={() => onOperation('formula')}>
          {matrixLabel && <ListToolbarIcon name="formula" />}<span>Công thức</span></button>}
      </form>
      : hasFormula ? <button type="button" className="button secondary" disabled={saving || stale} aria-label="Thêm theo công thức" title={matrixLabel && 'Thêm theo công thức'}
        onClick={() => onOperation('add')}>{matrixLabel ? 'Thêm giá' : 'Thêm theo công thức'}</button>
      : <button type="button" className="button secondary" disabled={item.commonPriceVnd === null || saving || stale} aria-label="Thêm theo giá chung" title={matrixLabel && 'Thêm theo giá chung'}
        onClick={() => void save()}>{matrixLabel ? 'Thêm giá' : 'Thêm theo giá chung'}</button>}
      {editable && member && draft !== '' && !legal && <p className="field-error" role="alert">{draft.startsWith('-') ? 'Giá không được âm.' : 'Nhập số đồng nguyên từ 0 đến 999.999.999.999.'}</p>}
      {review && <div className="price-items-review"><p role="status">Giá đang lưu là {formatVnd(price)}. Bấm Lưu giá để thay bằng số bạn nhập.</p>
        <button type="button" className="button secondary" disabled={saving} onClick={() => adopt(price)}>Giữ giá đang lưu</button></div>}
      {error && <p className="status-error" role="alert">{error}</p>}
      {stale && error && <button type="button" className="button secondary" onClick={() => void reloadPrice()}>Tải lại giá</button>}
    </td>;
}
