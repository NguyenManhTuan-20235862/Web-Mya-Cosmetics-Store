import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';
import { unitsKey, listUnits } from '../units/unit-catalog.js';
import './unit-setup.css';

type Unit = components['schemas']['ProductUnitSetting'];
type Setup = components['schemas']['ProductUnitSetup'];
type Conversion = NonNullable<Setup['conversions']>[number];
export type UnitDraft = { setup?: Setup; error?: string };
type Row = { key: string; unitId: string; name: string; factor: string; price: string; directSale: boolean; active: boolean; used: boolean; original?: Unit };
const whole = /^\d+$/u;
const priceMax = 999_999_999_999n;
const currency = new Intl.NumberFormat('vi-VN');

async function readUnits(id: string, signal: AbortSignal) {
  const { data, error } = await api.GET('/api/v1/products/{id}/units', { params: { path: { id } }, signal });
  if (!data) throw new Error(error?.detail ?? 'Không tải được đơn vị của SKU.');
  return data;
}

function compile(rows: Row[], base: boolean, originalBase: boolean, baseUnitId: string, canEditPrice: boolean): UnitDraft {
  const conversions: Conversion[] = [];
  const seen = new Set([baseUnitId]);
  for (const row of rows) {
    if (!row.unitId || seen.has(row.unitId)) return { error: 'Chọn đơn vị khác đơn vị cơ bản và không trùng.' };
    seen.add(row.unitId);
    const factor = Number(row.factor);
    if (!whole.test(row.factor) || factor < 2 || factor > 2_147_483_647) return { error: 'Hệ số quy đổi phải là số nguyên từ 2 đến 2.147.483.647.' };
    const patch: Conversion = { unitId: row.unitId };
    const old = row.original;
    if (!old || factor !== old.factor) patch.factor = factor;
    if (row.directSale !== (old?.directSale ?? true)) patch.directSale = row.directSale;
    if (row.active !== (old?.active ?? true)) patch.active = row.active;
    if (canEditPrice) {
      const price = row.price.trim();
      if (price && (!whole.test(price) || BigInt(price) > priceMax)) return { error: 'Giá bán đơn vị phải là số nguyên từ 0 đến 999.999.999.999 ₫.' };
      const next = price ? Number(price) : null;
      if (next !== (old?.salePriceVnd ?? null)) patch.salePriceVnd = next;
    }
    if (Object.keys(patch).length > 1) conversions.push(patch);
  }
  if (conversions.length || base !== originalBase) return {
    setup: { ...(base !== originalBase ? { baseDirectSale: base } : {}), ...(conversions.length ? { conversions } : {}) },
  };
  return {};
}

type Props = {
  baseUnitId: string; basePrice?: string | undefined; canEditPrice: boolean; canSeePrice: boolean;
  onChange: (draft: UnitDraft) => void; initial?: Unit[];
};
export function UnitSetupEditor({ baseUnitId, basePrice, canEditPrice, canSeePrice, onChange, initial = [] }: Props) {
  const [originalBase] = useState(() => initial.find(row => row.factor === 1)?.directSale ?? true);
  const [baseSale, setBaseSale] = useState(originalBase);
  const [rows, setRows] = useState<Row[]>(() => initial.filter(row => row.factor > 1).map(row => ({
    key: row.unitId, unitId: row.unitId, name: row.name, factor: String(row.factor),
    price: row.salePriceVnd == null ? '' : String(row.salePriceVnd), active: row.active,
    directSale: row.directSale, used: row.used, original: row,
  })));
  const options = useQuery({ queryKey: unitsKey, queryFn: listUnits, enabled: Boolean(baseUnitId), retry: false });
  const baseName = options.data?.find(unit => unit.id === baseUnitId)?.name ?? initial.find(row => row.factor === 1)?.name;
  const mayWritePrice = canEditPrice && canSeePrice;
  const compiled = compile(rows, baseSale, originalBase, baseUnitId, mayWritePrice);
  const saleHint = useId();
  function change(next: Row[], base = baseSale) {
    setRows(next);
    setBaseSale(base);
    onChange(compile(next, base, originalBase, baseUnitId, mayWritePrice));
  }
  function edit(key: string, fields: Partial<Row>) {
    change(rows.map(row => row.key === key ? { ...row, ...fields } : row));
  }
  return <fieldset className="unit-setup">
    <legend>Đơn vị quy đổi</legend>
    {!baseUnitId ? <p>Chọn đơn vị cơ bản trước khi thêm đơn vị quy đổi.</p> : <>
      <label className="unit-toggle"><input type="checkbox" checked={baseSale} aria-describedby={saleHint}
        onChange={event => change(rows, event.target.checked)} /> Bán trực tiếp theo đơn vị cơ bản</label>
      <p className="dialog-description" id={saleHint}>Đơn vị có tích “Bán trực tiếp” sẽ hiện khi bán hàng và đặt hàng. Bỏ tích thì không bán được theo đơn vị đó.</p>
      {rows.map((row, index) => {
        const label = String(index + 1);
        const guess = canSeePrice && basePrice && whole.test(basePrice) && whole.test(row.factor)
          ? BigInt(basePrice) * BigInt(row.factor) : undefined;
        return <fieldset key={row.key} className="unit-setup-entry">
          <legend>{row.original?.name ?? 'Đơn vị quy đổi ' + label}</legend>
          {!row.original && <label className="field">Chọn đơn vị quy đổi {label}<select value={row.unitId}
            onChange={event => edit(row.key, { unitId: event.target.value })}>
            <option value="">Chọn đơn vị</option>
            {options.data?.filter(unit => unit.id !== baseUnitId && (row.unitId === unit.id || !rows.some(other => other.unitId === unit.id)))
              .map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select></label>}
          <div className="unit-setup-fields">
            <label className="field">Hệ số {label}<input inputMode="numeric" value={row.factor} aria-label={'Hệ số ' + label}
              disabled={row.used} onChange={event => edit(row.key, { factor: event.target.value })} /></label>
            {canSeePrice && <label className="field">Giá bán quy đổi {label} (₫)<MoneyInput value={row.price} maxDigits={12}
              disabled={!mayWritePrice} onValueChange={price => edit(row.key, { price })} /></label>}
          </div>
          <p className="dialog-description">1 {row.original?.name ?? 'đơn vị quy đổi'} = {row.factor || '…'} {baseName ?? 'đơn vị cơ bản'}.
            {row.used ? ' Hệ số đã khóa vì có giao dịch.' : ''}</p>
          {guess !== undefined && guess <= priceMax && <p className="dialog-description">
            Giá gợi ý: {currency.format(guess)} ₫. {mayWritePrice && <button type="button" className="button secondary"
              onClick={() => edit(row.key, { price: String(guess) })}>Dùng giá gợi ý</button>}
          </p>}
          <label className="unit-toggle"><input type="checkbox" checked={row.directSale} aria-describedby={saleHint}
            onChange={event => edit(row.key, { directSale: event.target.checked })} /> Bán trực tiếp đơn vị {label}</label>
          {row.original ? <label className="unit-toggle"><input type="checkbox" checked={row.active}
            onChange={event => edit(row.key, { active: event.target.checked })} /> Đang sử dụng đơn vị {label}</label>
            : <button type="button" className="button secondary" onClick={() => change(rows.filter(other => other.key !== row.key))}>Bỏ đơn vị {label}</button>}
        </fieldset>;
      })}
      <button type="button" className="button secondary" disabled={!options.isSuccess || rows.length >= 50
        || !options.data.some(unit => unit.id !== baseUnitId && !rows.some(row => row.unitId === unit.id))}
        onClick={() => change([...rows, { key: crypto.randomUUID(), unitId: '', factor: '2', price: '', name: '', directSale: true, active: true, used: false }])}>
        Thêm đơn vị quy đổi
      </button>
      {options.isError && <button type="button" className="button secondary" onClick={() => void options.refetch()}>Tải lại đơn vị tính</button>}
      {compiled.error && <p className="status-error">{compiled.error}</p>}
    </>}
  </fieldset>;
}

export function ExistingUnitSetup({ productId, ...props }: Omit<Props, 'initial'> & { productId: string }) {
  const query = useQuery({ queryKey: ['products', 'unit-setup', productId],
    queryFn: ({ signal }) => readUnits(productId, signal), enabled: Boolean(props.baseUnitId), retry: false });
  if (!props.baseUnitId) return <p className="dialog-description">Gán đơn vị cơ bản trước để thêm đơn vị quy đổi.</p>;
  if (query.isPending) return <p>Đang tải đơn vị của SKU…</p>;
  if (query.isError) return <button className="button secondary" type="button" onClick={() => void query.refetch()}>Tải lại đơn vị của SKU</button>;
  return <UnitSetupEditor {...props} initial={query.data} />;
}

export function ProductUnitSummary({ productId, canSeePrice }: { productId: string; canSeePrice: boolean }) {
  const query = useQuery({ queryKey: ['products', 'unit-setup', productId],
    queryFn: ({ signal }) => readUnits(productId, signal), retry: false });
  const rows = query.data ?? [];
  if (!rows.some(row => row.factor > 1 || !row.directSale)) return null;
  const baseName = rows.find(row => row.factor === 1)?.name ?? 'đơn vị cơ bản';
  return <section className="unit-summary" aria-label="Đơn vị của hàng hóa">
    <h3>Đơn vị của hàng hóa</h3>
    <div className="work-inset"><table className="work-table" data-cards="">
      <thead><tr><th scope="col">Đơn vị</th><th scope="col">Quy đổi</th><th scope="col">Bán hàng</th>
        {canSeePrice && <th scope="col" className="numeric">Giá bán</th>}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.unitId}>
        <td className="work-lead">{row.name}</td>
        <td data-label="Quy đổi">{row.factor === 1 ? 'Đơn vị cơ bản' : currency.format(row.factor) + ' ' + baseName}</td>
        <td data-label="Bán hàng">{!row.active ? 'Ngừng dùng' : row.directSale ? 'Bán trực tiếp' : 'Không bán trực tiếp'}</td>
        {canSeePrice && <td className="numeric" data-label="Giá bán">{row.salePriceVnd == null ? '—' : currency.format(row.salePriceVnd) + ' ₫'}</td>}
      </tr>)}</tbody>
    </table></div>
  </section>;
}

export function DirectSaleBadge({ productId }: { productId: string }) {
  const query = useQuery({ queryKey: ['products', 'unit-setup', productId],
    queryFn: ({ signal }) => readUnits(productId, signal), retry: false });
  const rows = query.data?.filter(row => row.active) ?? [];
  if (!rows.length) return null;
  return <span className="work-badge">{rows.some(row => row.directSale) ? 'Bán trực tiếp' : 'Không bán trực tiếp'}</span>;
}
