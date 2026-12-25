import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { listUnits, unitsKey } from '../units/unit-catalog.js';
import './product-price-book.css';

export type SpecialPrice = components['schemas']['SpecialPriceInput'];
type UnitSetup = components['schemas']['ProductUnitSetup'];
type PriceList = components['schemas']['SalePriceList'];
type SalesUnit = { unitId: string; name: string; active: boolean; directSale: boolean };
const maxPrice = 999_999_999_999;
export const priceListKey = ['sale-price-lists'] as const;
const priceKey = (id?: string) => ['products','special-prices',id] as const;
const unitKey = (id?: string) => ['products','unit-setup',id] as const;
const mapKey = (listId: string, unitId: string) => listId + '/' + unitId;

export async function listPriceLists(activeOnly: boolean, signal?: AbortSignal) {
  const { data, error } = await api.GET('/api/v1/price-lists', { params: { query: { activeOnly: activeOnly ? 'true' : 'false' } }, signal: signal ?? null });
  if (!data) throw new Error(error?.detail ?? 'Không tải được bảng giá.');
  return data;
}

export function PriceListPicker({ productId, baseUnitId, unitSetup, draft, onChange }: {
  productId?: string | undefined; baseUnitId: string;
  unitSetup?: UnitSetup | undefined; draft?: SpecialPrice[] | undefined; onChange: (draft: SpecialPrice[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const lists = useQuery({ queryKey: [...priceListKey,'active'], queryFn: ({ signal }) => listPriceLists(true, signal),
    enabled: open, refetchOnMount: 'always', retry: false });
  const prices = useQuery({ queryKey: priceKey(productId), enabled: open && Boolean(productId), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    refetchOnMount: 'always', queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/products/{id}/special-prices', { params:{path:{id:productId!}}, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được giá riêng đã lưu.');
      return data;
    },
  });
  const skuUnits = useQuery({ queryKey: unitKey(productId), enabled: open && Boolean(productId), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    refetchOnMount: 'always', queryFn: async ({ signal }) => {
      const { data,error } = await api.GET('/api/v1/products/{id}/units', { params:{path:{id:productId!}}, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được đơn vị bán.');
      return data;
    },
  });
  const options = useQuery({ queryKey: unitsKey, queryFn: listUnits, enabled: open, retry: false });
  const units = new Map<string, SalesUnit>((skuUnits.data ?? []).map(row => [row.unitId, row]));
  if (!productId && baseUnitId) units.set(baseUnitId, { unitId:baseUnitId, name:'Đơn vị cơ bản', active:true, directSale:true });
  if (unitSetup?.baseDirectSale !== undefined && units.has(baseUnitId)) {
    units.set(baseUnitId, { ...units.get(baseUnitId)!, directSale:unitSetup.baseDirectSale });
  }
  for (const change of unitSetup?.conversions ?? []) {
    const old = units.get(change.unitId);
    units.set(change.unitId, {
      unitId:change.unitId, name:old?.name ?? 'Đơn vị quy đổi',
      active:change.active ?? old?.active ?? true, directSale:change.directSale ?? old?.directSale ?? true,
    });
  }
  const eligible = [...units.values()].filter(row => row.active && row.directSale).map(row => ({
    ...row, name:options.data?.find(unit => unit.id === row.unitId)?.name ?? row.name,
  }));
  const loadError = lists.error ?? prices.error ?? skuUnits.error ?? options.error;
  const waiting = !lists.data || !options.data || (Boolean(productId) && (!prices.data || !skuUnits.data));
  return <div className="book-picker">
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild><button type="button" className="button secondary" disabled={!baseUnitId}>Chọn bảng giá</button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>Chọn bảng giá</Dialog.Title>
          <Dialog.Description>Bảng phụ không đổi Giá bán chung. Ô trống không ghi giá riêng; nhập 0 để lưu giá 0.</Dialog.Description>
          {loadError ? <div><p role="alert" className="status-error">{loadError.message}</p>
            <button type="button" className="button secondary" onClick={() => {
              void lists.refetch(); void options.refetch(); if(productId){void prices.refetch(); void skuUnits.refetch();}
            }}>Tải lại bảng giá</button></div>
            : waiting || !lists.data ? <p role="status">Đang tải bảng giá…</p>
              : <PriceBookDraft lists={lists.data} units={eligible} original={prices.data ?? []} draft={draft ?? []}
                  onDone={value => { onChange(value);setOpen(false); }} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {!!draft?.length && <p className="dialog-description">{draft.length} giá riêng đang chờ lưu hàng hóa.</p>}
  </div>;
}

function PriceBookDraft({ lists, units, original, draft, onDone }: {
  lists: PriceList[]; units: SalesUnit[]; original: Omit<SpecialPrice,'expectedPriceVnd'>[];
  draft: SpecialPrice[]; onDone: (draft: SpecialPrice[]) => void;
}) {
  const [baseline] = useState(() => new Map(original.map(row=>[mapKey(row.priceListId,row.unitId),row.priceVnd])));
  const [pending] = useState(() => new Map(draft.map(row=>[mapKey(row.priceListId,row.unitId),row])));
  const [touched,setTouched] = useState<Record<string,boolean>>({});
  const [unitId,setUnitId] = useState(units[0]?.unitId ?? '');
  const [values,setValues] = useState<Record<string,string>>(() => Object.fromEntries(
    [...original,...draft].map(row => [mapKey(row.priceListId,row.unitId),String(row.priceVnd)])));
  const [error,setError] = useState('');
  function done() {
    const entries: SpecialPrice[]=[];
    for (const unit of units) for (const list of lists) {
      const key=mapKey(list.id,unit.unitId);
      const previous=pending.get(key);
      if (!touched[key]) {
        if (previous) entries.push(previous);
        continue;
      }
      const raw=values[key]?.trim() ?? '';
      if (!raw) continue;
      if (!/^\d{1,12}$/u.test(raw) || Number(raw)>maxPrice) {
        setError('Giá bán phải là số nguyên từ 0 đến 999.999.999.999 ₫.'); return;
      }
      const expectedPriceVnd=baseline.get(key)??null;
      const priceVnd=Number(raw);
      if (priceVnd !== expectedPriceVnd) entries.push({priceListId:list.id,unitId:unit.unitId,priceVnd,expectedPriceVnd});
    }
    if (entries.length>100) {setError('Lưu tối đa 100 giá trong một lượt.');return;}
    onDone(entries);
  }
  return <div className="form-fields dialog-form">
    <p>{lists.length} bảng giá đang hiệu lực.</p>
    {!lists.length && <p>Chưa có bảng giá phụ hiệu lực. Tạo bảng ở Thiết lập giá trước.</p>}
    {!units.length && <p>Chưa có đơn vị đang dùng và được bán trực tiếp.</p>}
    {!!units.length && <label className="field">Đơn vị áp dụng<select aria-label="Đơn vị áp dụng" value={unitId}
      onChange={event=>setUnitId(event.target.value)}>{units.map(unit=><option key={unit.unitId} value={unit.unitId}>{unit.name}</option>)}</select></label>}
    {unitId && lists.map(list => {
      const key=mapKey(list.id,unitId);
      return <label key={key} className="field">Giá bảng {list.name}
        <MoneyInput aria-label={'Giá bảng '+list.name} maxDigits={12} value={values[key] ?? ''}
          onValueChange={value=>{setValues({ ...values,[key]:value });setTouched({ ...touched,[key]:true });setError('');}} />
      </label>;
    })}
    {[...pending].some(([key,row]) => row.expectedPriceVnd !== (baseline.get(key) ?? null) && !touched[key]) &&
      <p role="status">Giá đã lưu đã thay đổi. Xem lại và nhập lại giá muốn lưu hoặc để trống để giữ giá hiện tại.</p>}
    <p className="dialog-description">Để trống không xóa giá đã lưu. Xong chỉ giữ nháp; bấm Lưu hàng hóa mới ghi vào bảng.</p>
    <div className="dialog-foot">
      {error && <p role="alert" className="status-error">{error}</p>}
      <Dialog.Close asChild><button className="button secondary" type="button">Bỏ qua</button></Dialog.Close>
      <button className="button" type="button" onClick={done}>Xong</button>
    </div>
  </div>;
}
