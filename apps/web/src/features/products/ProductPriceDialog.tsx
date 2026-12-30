import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components, type paths } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { WorkRetry } from '../../app/WorkSearch.js';
import { listPriceLists, priceListKey } from './PriceListPicker.js';
import { returnFocus } from '../../app/return-focus.js';
import './price-lists.css';

type Unit = components['schemas']['ProductUnitSetting'];
type List = components['schemas']['SalePriceList'];
type Saved = components['schemas']['SpecialPrice'];
type Target = { productId: string; name: string; /** Bỏ trống thì cho chọn đơn vị trong hộp. */ unitId?: string | null };
type ProductPatch = NonNullable<paths['/api/v1/products/{id}']['patch']['requestBody']>['content']['application/json'];
const common = 'common';
const key = (list: string, unit: string) => list + '/' + unit;

/** Xem và sửa giá một mặt hàng ở giá chung và mọi bảng giá đang hiệu lực. Đặt ngoài form của màn gọi. */
export function ProductPriceDialog({ target, close, saved }: { target: Target; close: () => void; saved?: (message: string) => void }) {
  const [saving, setSaving] = useState(false);
  const data = useQuery({
    queryKey: ['product-price-dialog', target.productId], gcTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const params = { path: { id: target.productId } };
      const [lists, units, prices] = await Promise.all([listPriceLists(true, signal),
        api.GET('/api/v1/products/{id}/units', { params, signal }), api.GET('/api/v1/products/{id}/special-prices', { params, signal })]);
      if (!units.data) throw Error(units.error?.detail ?? 'Không tải được đơn vị bán.');
      if (!prices.data) throw Error(prices.error?.detail ?? 'Không tải được giá đã lưu.');
      return { lists, units: units.data, prices: prices.data };
    },
  });
  return <Dialog.Root open onOpenChange={open => { if (!open && !saving) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content {...returnFocus} className="dialog-content product-price-dialog">
        <Dialog.Title>Thiết lập giá cho {target.name}</Dialog.Title>
        <Dialog.Description className="sr-only">Sửa giá chung và giá ở các bảng giá đang hiệu lực.</Dialog.Description>
        {data.error ? <WorkRetry onRetry={() => void data.refetch()}>{data.error.message}</WorkRetry>
          : !data.data ? <p className="work-state" role="status">Đang tải giá…</p>
            : <PriceForm key={data.dataUpdatedAt} target={target} {...data.data} saving={saving} setSaving={setSaving} close={close}
                saved={saved} reload={() => void data.refetch()} />}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function PriceForm({ target, lists, units, prices, saving, setSaving, close, saved, reload }: {
  target: Target; lists: List[]; units: Unit[]; prices: Saved[]; saving: boolean; setSaving: (value: boolean) => void;
  close: () => void; saved?: ((message: string) => void) | undefined; reload: () => void;
}) {
  const cache = useQueryClient();
  const usable = units.filter(unit => unit.active);
  const choices = target.unitId === undefined ? usable
    : usable.filter(unit => target.unitId === null ? unit.factor === 1 : unit.unitId === target.unitId);
  const [unitId, setUnitId] = useState(choices[0]?.unitId ?? '');
  const [baseline] = useState(() => new Map<string, number | null>([
    ...units.map(unit => [key(common, unit.unitId), unit.salePriceVnd ?? null] as const),
    ...prices.map(row => [key(row.priceListId, row.unitId), row.priceVnd] as const)]));
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const unit = choices.find(row => row.unitId === unitId);
  const text = (id: string) => values[id] ?? baseline.get(id)?.toString() ?? '';
  const changed = Object.entries(values).filter(([id, value]) => value !== (baseline.get(id)?.toString() ?? ''));

  async function save() {
    if (saving || stale) return;
    if (!changed.length) { close(); return; }
    if (changed.some(([, value]) => !/^\d{1,12}$/u.test(value))) {
      setError('Nhập giá từ 0 đến 999.999.999.999 ₫. Giá đã lưu không xóa được, chỉ đổi sang giá khác.');
      return;
    }
    const body: ProductPatch = {};
    const conversions: { unitId: string; salePriceVnd: number }[] = [];
    const specialPrices: components['schemas']['SpecialPriceInput'][] = [];
    for (const [id, value] of changed) {
      const [listId = '', changedUnit = ''] = id.split('/');
      const priceVnd = Number(value);
      if (listId !== common) specialPrices.push({ priceListId: listId, unitId: changedUnit, priceVnd, expectedPriceVnd: baseline.get(id) ?? null });
      else if (units.find(row => row.unitId === changedUnit)?.factor === 1) body.salePriceVnd = priceVnd;
      else conversions.push({ unitId: changedUnit, salePriceVnd: priceVnd });
    }
    if (conversions.length) body.unitSetup = { conversions };
    if (specialPrices.length) body.specialPrices = specialPrices;
    setSaving(true); setError('');
    try {
      const result = await api.PATCH('/api/v1/products/{id}', { params: { path: { id: target.productId } }, body });
      if (!result.data) {
        setStale(result.response.status === 409);
        setError(result.error?.detail ?? 'Không lưu được giá.');
        return;
      }
      for (const queryKey of [['products'], ['product'], ['price-matrix'], ['price-list-items'], priceListKey]) void cache.invalidateQueries({ queryKey });
      saved?.('Đã lưu giá của ' + target.name + '.');
      close();
    } catch {
      setStale(true);
      setError('Chưa xác nhận được kết quả. Tải lại giá để kiểm tra.');
    } finally { setSaving(false); }
  }

  if (!unit) return <><p className="work-state">Đơn vị này không còn dùng nên chưa đặt được giá.</p>
    <div className="dialog-foot"><button type="button" className="button secondary" onClick={close}>Đóng</button></div></>;
  const priceRow = (listId: string, name: string, placeholder: string) => {
    const id = key(listId, unitId);
    return <tr key={id}><th scope="row">{name}</th><td className="numeric"><MoneyInput aria-label={'Giá bán ' + name} maxDigits={12} value={text(id)}
      placeholder={placeholder} onValueChange={value => { setValues(old => ({ ...old, [id]: value })); setError(''); }} /></td></tr>;
  };
  return <form className="work-form" noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
    <fieldset disabled={saving || stale}>
      {choices.length > 1 ? <label className="field">Đơn vị bán<select value={unitId} onChange={event => setUnitId(event.target.value)}>
        {choices.map(row => <option key={row.unitId} value={row.unitId}>{row.name}</option>)}</select></label>
        : <p className="work-hint">Đơn vị bán: {unit.name}</p>}
      <table className="work-table"><thead><tr><th scope="col">Tên bảng giá</th><th scope="col" className="numeric">Giá bán (₫)</th></tr></thead>
        <tbody>{priceRow(common, 'Bảng giá chung', 'Chưa có giá')}
          {unit.directSale && lists.map(list => priceRow(list.id, list.name, 'Chưa thuộc bảng'))}</tbody></table>
      {!unit.directSale && lists.length > 0 && <p className="work-hint">Đơn vị này không bán trực tiếp nên chỉ có giá chung.</p>}
    </fieldset>
    <div className="dialog-foot">
      {error && <p role="alert" className="status-error">{error}</p>}
      {stale && <button type="button" className="button secondary" onClick={reload}>Tải lại giá</button>}
      <button type="button" className="button secondary" disabled={saving} onClick={close}>Bỏ qua</button>
      <button type="submit" className="button" disabled={saving || stale}>{saving ? 'Đang lưu…' : 'Xong'}</button>
    </div>
  </form>;
}
