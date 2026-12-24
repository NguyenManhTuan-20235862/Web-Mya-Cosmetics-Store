import type { components } from '@mya/api-client';
import { MoneyInput } from '../../app/MoneyInput.js';

type Manual = components['schemas']['PriceManualFormula'];
type Initial = components['schemas']['PriceInitialFormula'];
export type FormulaDraft = Omit<Manual, 'source'> & { source: Manual['source'] | 'OTHER_LIST'; listId: string };
export const initialDraft: FormulaDraft = { source: 'COMMON', direction: 'INCREASE', mode: 'VND', value: '0', listId: '' };

export function manualFormula(draft: FormulaDraft): Manual | null {
  if (draft.source === 'OTHER_LIST' || !validValue(draft.value)) return null;
  return { source: draft.source, direction: draft.direction, mode: draft.mode, value: draft.value };
}
function validValue(value: string) {
  return /^\d{1,12}(?:\.\d{1,6})?$/.exec(value)?.[0] === value;
}
export function initialFormula(draft: FormulaDraft): Initial | null {
  if (draft.source === 'CURRENT' || !validValue(draft.value)) return null;
  const parts = { direction: draft.direction, mode: draft.mode, value: draft.value };
  if (draft.source === 'OTHER_LIST') return draft.listId ? { ...parts, source: draft.source, listId: draft.listId } : null;
  return { ...parts, source: draft.source };
}

export function PriceFormulaFields({ draft, change, creation = false, lists = [] }: {
  draft: FormulaDraft; change: (next: FormulaDraft) => void; creation?: boolean;
  lists?: components['schemas']['SalePriceList'][];
}) {
  return <div className="form-fields">
    <div className="form-row">
      <label className="field">Nguồn giá<select value={draft.source}
        onChange={e => change({ ...draft, source: e.target.value as FormulaDraft['source'] })}>
        {!creation && <option value="CURRENT">Giá hiện tại</option>}
        <option value="COST">Giá vốn</option>
        <option value="LAST_RECEIPT">Giá nhập cuối</option>
        <option value="COMMON">Giá chung</option>
        {creation && <option value="OTHER_LIST">Bảng giá khác</option>}
      </select></label>
      {draft.source === 'OTHER_LIST' && creation && <label className="field">Bảng giá nguồn<select value={draft.listId}
        onChange={e => change({ ...draft, listId: e.target.value })}>
        <option value="">Chọn bảng giá</option>
        {lists.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>}
      <label className="field">Cách tính<select value={draft.direction}
        onChange={e => change({ ...draft, direction: e.target.value as Manual['direction'] })}>
        <option value="INCREASE">Tăng</option><option value="DECREASE">Giảm</option>
      </select></label>
    </div>
    <div className="form-row">
      <label className="field">Giá trị{draft.mode === 'VND'
        ? <MoneyInput maxDigits={12} decimals={6} value={draft.value} onValueChange={value => change({ ...draft, value })} />
        : <input inputMode="decimal" maxLength={19} value={draft.value} onChange={e => change({ ...draft, value: e.target.value.replace(',', '.') })} />}</label>
      <label className="field">Đơn vị công thức<select value={draft.mode}
        onChange={e => change({ ...draft, mode: e.target.value as Manual['mode'] })}>
        <option value="VND">VND</option><option value="PERCENT">%</option>
      </select></label>
    </div>
    {!validValue(draft.value) && <p role="status">Nhập số không âm, tối đa 12 chữ số nguyên và 6 chữ số thập phân.</p>}
    <p className="dialog-description">Làm tròn đến đồng gần nhất. Thiếu giá nguồn hoặc giá âm sẽ từ chối toàn bộ thao tác.</p>
  </div>;
}
