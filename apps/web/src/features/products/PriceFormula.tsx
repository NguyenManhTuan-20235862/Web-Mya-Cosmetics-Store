import type { components } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';

type Manual = components['schemas']['PriceManualFormula'];
type Initial = components['schemas']['PriceInitialFormula'];
export type FormulaDraft = Omit<Manual, 'source'> & { source: Manual['source'] | 'OTHER_LIST' | 'NONE'; listId: string };
export const initialDraft: FormulaDraft = { source: 'COMMON', direction: 'INCREASE', mode: 'VND', value: '0', listId: '' };

export function manualFormula(draft: FormulaDraft): Manual | null {
  if (draft.source === 'OTHER_LIST' || draft.source === 'NONE' || !validValue(draft.value)) return null;
  return { source: draft.source, direction: draft.direction, mode: draft.mode, value: draft.value };
}
function validValue(value: string) {
  return /^\d{1,12}(?:\.\d{1,6})?$/.exec(value)?.[0] === value;
}
export function initialFormula(draft: FormulaDraft): Initial | null {
  if (draft.source === 'CURRENT' || draft.source === 'NONE' || !validValue(draft.value)) return null;
  const parts = { direction: draft.direction, mode: draft.mode, value: draft.value };
  if (draft.source === 'OTHER_LIST') return draft.listId ? { ...parts, source: draft.source, listId: draft.listId } : null;
  return { ...parts, source: draft.source };
}

const listPrefix = 'list:';
export function PriceFormulaFields({ draft, change, creation = false, lists = [] }: {
  draft: FormulaDraft; change: (next: FormulaDraft) => void; creation?: boolean;
  lists?: components['schemas']['SalePriceList'][];
}) {
  const off = draft.source === 'NONE';
  return <div className="price-formula-box">
    <div className="price-formula">
      <span aria-hidden="true">Giá mới =</span>
      <select aria-label="Nguồn giá" value={draft.source === 'OTHER_LIST' ? listPrefix + draft.listId : draft.source} onChange={event => {
        const value = event.target.value;
        change(value.startsWith(listPrefix) ? { ...draft, source: 'OTHER_LIST', listId: value.slice(listPrefix.length) }
          : { ...draft, source: value as FormulaDraft['source'], listId: '' });
      }}>
        {creation ? <option value="NONE">Chọn bảng giá</option> : <option value="CURRENT">Giá hiện tại</option>}
        <option value="COST">Giá vốn</option>
        <option value="LAST_RECEIPT">Giá nhập cuối</option>
        <option value="COMMON">Bảng giá chung</option>
        {creation && lists.map(row => <option key={row.id} value={listPrefix + row.id}>{row.name}</option>)}
      </select>
      <span className="price-formula-sign" role="group" aria-label="Cách tính">
        <button type="button" aria-label="Tăng" title="Tăng" disabled={off} aria-pressed={draft.direction === 'INCREASE'} onClick={() => change({ ...draft, direction: 'INCREASE' })}>+</button>
        <button type="button" aria-label="Giảm" title="Giảm" disabled={off} aria-pressed={draft.direction === 'DECREASE'} onClick={() => change({ ...draft, direction: 'DECREASE' })}>−</button>
      </span>
      <span className="price-formula-value">
        {draft.mode === 'VND'
          ? <MoneyInput aria-label="Giá trị" disabled={off} maxDigits={12} decimals={6} value={draft.value} onValueChange={value => change({ ...draft, value })} />
          : <input aria-label="Giá trị" disabled={off} inputMode="decimal" maxLength={19} value={draft.value} onChange={event => change({ ...draft, value: event.target.value.replace(',', '.') })} />}
        <span role="group" aria-label="Đơn vị công thức">
          <button type="button" disabled={off} aria-pressed={draft.mode === 'VND'} onClick={() => change({ ...draft, mode: 'VND' })}>VND</button>
          <button type="button" disabled={off} aria-label="Phần trăm" aria-pressed={draft.mode === 'PERCENT'} onClick={() => change({ ...draft, mode: 'PERCENT' })}>%</button>
        </span>
      </span>
    </div>
    {!off && !validValue(draft.value) && <p className="field-error" role="status">Nhập số không âm, tối đa 12 chữ số nguyên và 6 chữ số thập phân.</p>}
  </div>;
}
