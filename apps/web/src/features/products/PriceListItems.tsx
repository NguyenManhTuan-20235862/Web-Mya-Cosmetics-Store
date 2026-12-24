import { MoneyInput } from '../../app/MoneyInput.js';
import { formatVnd } from '../../shared/vnd-format.js';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { PriceOperationDialog, type PriceAction, type PriceOperationTarget } from './PriceOperationDialog.js';

type Item = components['schemas']['SalePriceListItem'];
type SalePriceList = components['schemas']['SalePriceList'];
type Membership = 'all' | 'member' | 'candidate';
const lookup = '/api/v1/price-lists/{id}/items';
const write = '/api/v1/price-lists/{id}/items/{productId}/{unitId}';

export function PriceListItems({ list }: { list: SalePriceList }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState<{ message: string; unit: string } | null>(null);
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
      <p className="work-hint">Giá bảng phụ không đổi giá chung hoặc giá website. Bỏ trống không xóa giá; nhập 0 để lưu giá 0.</p>
    </div>
    {!editable && <p className="work-notice" role="status">Bảng chưa có hiệu lực. Chỉ xem giá.</p>}
    {notice && <p className="work-notice" data-tone="success" role="status"><span><span>{notice.message}</span>{notice.unit && ' Đơn vị ' + notice.unit + '.'}</span></p>}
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
          <tbody>{result.data.items.map(item => <PriceRow key={[item.productId, item.unitId, item.commonPriceVnd, item.specialPriceVnd].join(':')}
            item={item} listId={list.id} editable={editable && item.active} hasFormula={!!list.formula}
            onOperation={action => launch(action, { kind: 'one', productId: item.productId, unitId: item.unitId })}
            onNotice={message => setNotice(message ? { message, unit: item.unitName } : null)}
            reload={() => cache.invalidateQueries({ queryKey: key }, { throwOnError: true })} />)}</tbody>
        </table>}
      </div>
      <div className="price-items-pages">
        <button type="button" className="button secondary" disabled={page === 1 || result.isFetching} onClick={() => setPage(page - 1)}>Trang trước</button>
        <span>Trang {page}</span>
        <button type="button" className="button secondary" disabled={!result.data.hasNext || result.isFetching} onClick={() => setPage(page + 1)}>Trang sau</button>
      </div>
    </>}
  </section>;
}

function PriceRow({ item, listId, editable, hasFormula, reload, onNotice, onOperation }: {
  item: Item; listId: string; editable: boolean; hasFormula: boolean; reload: () => Promise<void>; onNotice: (message: string | null) => void;
  onOperation: (action: PriceAction) => void;
}) {
  const [draft, setDraft] = useState(item.specialPriceVnd?.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const member = item.specialPriceVnd !== null;
  const legal = /^\d{1,12}$/.test(draft);
  async function save() {
    if (saving || stale || !editable) return;
    if (item.specialPriceVnd !== null && (!legal || Number(draft) === item.specialPriceVnd)) return;
    if (!member && item.commonPriceVnd === null) return;
    setSaving(true);
    onNotice(null);
    setError('');
    try {
      const result = await api.PUT(write, {
        params: { path: { id: listId, productId: item.productId, unitId: item.unitId } },
        body: item.specialPriceVnd === null
          ? { action: 'add', expectedCommonPriceVnd: item.commonPriceVnd! }
          : { action: 'edit', expectedPriceVnd: item.specialPriceVnd, priceVnd: Number(draft) },
      });
      if (!result.data) {
        setStale(result.response.status === 409);
        setError(result.error?.detail ?? 'Không lưu được giá.');
      } else {
        setStale(true);
        onNotice(member ? 'Đã lưu giá riêng cho ' + item.sku + '.' : 'Đã thêm ' + item.sku + ' vào bảng.');
        // A failed list refresh is reported above the table. The write already succeeded.
        await reload().catch(() => undefined);
      }
    } catch {
      setStale(true);
      setError('Chưa xác nhận được kết quả. Hãy tải lại.');
    } finally { setSaving(false); }
  }
  return <tr>
    <th scope="row" className="price-items-name"><small>{item.sku}</small>{item.name}{!item.active && <small> · Ngừng bán</small>}</th>
    <td data-label="Đơn vị">{item.unitName}</td>
    <td className="numeric" data-label="Giá chung (₫)">{item.commonPriceVnd === null ? 'Chưa có giá' : formatVnd(item.commonPriceVnd, '')}</td>
    <td className="price-items-own" data-label="Giá riêng (₫)">{!editable ? (member ? formatVnd(item.specialPriceVnd, '') : 'Chưa thuộc bảng')
      : member ? <form className="price-items-edit" onSubmit={event => { event.preventDefault(); void save(); }}>
        <MoneyInput aria-label={'Giá riêng ' + item.sku + ' · ' + item.unitName} maxDigits={12}
          value={draft} disabled={saving || stale} onValueChange={setDraft}
          onKeyDown={event => { if (event.key === 'Escape') setDraft(item.specialPriceVnd?.toString() ?? ''); }} />
        <button type="submit" className="button secondary" disabled={!legal || Number(draft) === item.specialPriceVnd || saving || stale}>Lưu giá</button>
        <button type="button" className="button secondary" disabled={saving || stale} onClick={() => onOperation('formula')}>Công thức</button>
      </form>
      : hasFormula ? <button type="button" className="button secondary" disabled={saving || stale}
        onClick={() => onOperation('add')}>Thêm theo công thức</button>
      : <button type="button" className="button secondary" disabled={item.commonPriceVnd === null || saving || stale}
        onClick={() => void save()}>Thêm theo giá chung</button>}
      {editable && member && draft !== '' && !legal && <p>Nhập số đồng nguyên từ 0 đến 999.999.999.999.</p>}
      {error && <p className="status-error" role="alert">{error}</p>}
      {stale && error && <button type="button" className="button secondary" onClick={() => {
        void reload().then(() => {
          setStale(false); setError(''); setDraft(item.specialPriceVnd?.toString() ?? '');
        }).catch(() => undefined);
      }}>Tải lại giá</button>}
    </td>
  </tr>;
}
