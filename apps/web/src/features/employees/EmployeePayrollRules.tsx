import { useId, useRef, useState, type ReactNode } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { payrollInputName, payrollOptions, type PayrollKind } from './employee-preview-data.js';

type PayrollOption = typeof payrollOptions[number];
const payrollColumns = {
  bonus: ['Loại hình', 'Doanh thu', 'Thưởng'],
  commission: ['Loại hình', 'Doanh thu', 'Hoa hồng thụ hưởng'],
  allowance: ['Tên phụ cấp', 'Loại phụ cấp', 'Mức phụ cấp'],
  deduction: ['Tên giảm trừ', 'Loại giảm trừ', 'Khoản giảm trừ'],
} as const;
const allowanceTypes = { 'Ăn trưa': 'Theo tháng', 'Đi lại': 'Theo tháng', 'Điện thoại': 'Theo tháng' } as const;
const deductionTypes = ['Đi muộn', 'Về sớm', 'Vi phạm nội quy'];

export function EmployeePayrollRules() {
  return payrollOptions.map(option => <RuleSection key={option.key} option={option} />);
}

function RuleSection({ option }: { option: PayrollOption }) {
  const [enabled, setEnabled] = useState(false);
  const [rows, setRows] = useState([1]);
  const nextId = useRef(2);
  const addButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { key, name, hint, addLabel } = option;
  return (
    <section className="employee-form-card employee-rule-section" aria-labelledby={id + '-title'} data-enabled={enabled}>
      <label className="employee-payroll-switch">
        <span><strong id={id + '-title'}>{name}</strong><small id={id + '-hint'}>{hint}</small></span>
        <input type="checkbox" role="switch" name={'payroll.' + key} checked={enabled}
          aria-labelledby={id + '-title'} aria-describedby={id + '-hint'} aria-controls={id + '-rules'}
          onChange={event => setEnabled(event.currentTarget.checked)} />
      </label>
      <fieldset id={id + '-rules'} className="employee-rule-content" hidden={!enabled} disabled={!enabled}
        aria-label={'Thiết lập ' + name.toLocaleLowerCase('vi')}>
        {key === 'bonus' && (
          <div className="employee-rule-settings">
            <RuleSelect label="Loại thưởng" name="payroll.bonus.type" options={['Theo doanh thu cá nhân', 'Theo doanh thu nhóm']} />
            <RuleSelect label="Hình thức" name="payroll.bonus.mode" options={['Tính theo mức tổng doanh thu', 'Tính lũy tiến theo mốc doanh thu']} />
          </div>
        )}
        <div className="employee-rule-grid" data-rule={key}>
          <div className="employee-rule-columns" aria-hidden="true">
            {payrollColumns[key].map(column => <span key={column}>{column}</span>)}<span />
          </div>
          {rows.map((row, index) => (
            <div className="employee-rule-row" key={row} role="group" aria-label={'Dòng ' + (index + 1)}>
              <input type="hidden" name={'payroll.' + key + '.rows'} value={row} />
              <RuleFields kind={key} row={row} />
              <button className="button secondary employee-rule-remove" type="button" aria-label={'Xóa dòng ' + (index + 1)}
                onClick={() => { setRows(current => current.filter(id => id !== row)); addButton.current?.focus(); }}>
                <ListToolbarIcon name="trash" />
              </button>
            </div>
          ))}
        </div>
        <button className="employee-text-action employee-rule-add" ref={addButton} type="button" onClick={() => {
          const row = nextId.current++;
          setRows(current => [...current, row]);
        }}><ListToolbarIcon name="plus" />{addLabel}</button>
      </fieldset>
    </section>
  );
}

function RuleFields({ kind, row }: { kind: PayrollKind; row: number }) {
  const field = (name: string) => payrollInputName(kind, row, name);
  if (kind === 'allowance') return <AllowanceRule row={row} />;
  if (kind === 'deduction') return <>
    <RuleSelect label="Tên giảm trừ" name={field('name')} placeholder="Chọn loại giảm trừ" options={['Chuyên cần', 'Nội quy']} />
    <div className="employee-rule-deduction-type">
      <RuleSelect label="Loại giảm trừ" name={field('reason')} options={deductionTypes} />
      <RuleReadonly label="Cách áp dụng" name={field('basis')} value="Theo số lần" />
    </div>
    <RuleAmount label="Khoản giảm trừ" name={field('amount')} suffix="₫" />
  </>;
  return <>
    <div className="employee-rule-description"><span>Loại hình</span><p>Tư vấn bán hàng</p></div>
    <RuleAmount label="Doanh thu từ" name={field('threshold')} prefix="Từ" />
    {kind === 'bonus'
      ? <RuleAmount label="Thưởng theo phần trăm doanh thu" name={field('rate')} suffix="% Doanh thu" max={100} />
      : <RuleSelect label="Hoa hồng thụ hưởng" name={field('table')} placeholder="Chọn bảng hoa hồng"
          options={['Bảng hoa hồng bán hàng', 'Bảng hoa hồng dịch vụ']} />}
  </>;
}

function AllowanceRule({ row }: { row: number }) {
  const [selected, setSelected] = useState('');
  const field = (name: string) => payrollInputName('allowance', row, name);
  const basis = allowanceTypes[selected as keyof typeof allowanceTypes] ?? '';
  return <>
    <RuleSelect label="Tên phụ cấp" name={field('name')} placeholder="Chọn loại phụ cấp"
      options={Object.keys(allowanceTypes)} onChange={setSelected} />
    <RuleReadonly label="Loại phụ cấp" name={field('basis')} value={basis} disabled={!basis} />
    <RuleAmount label="Mức phụ cấp" name={field('amount')} suffix="₫" disabled={!basis} />
  </>;
}

function RuleField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="employee-rule-field"><span className="employee-rule-label">{label}</span>{children}</label>;
}

function RuleSelect({ label, name, options, placeholder, onChange }: {
  label: string; name: string; options: readonly string[]; placeholder?: string; onChange?: (value: string) => void;
}) {
  return <RuleField label={label}>
    <select name={name} aria-label={label} defaultValue={placeholder ? '' : options[0]}
      onChange={onChange ? event => onChange(event.currentTarget.value) : undefined}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </RuleField>;
}

function RuleReadonly({ label, name, value, disabled }: { label: string; name: string; value: string; disabled?: boolean }) {
  return <RuleField label={label}><input name={name} aria-label={label} value={value} readOnly disabled={disabled} /></RuleField>;
}

function RuleAmount({ label, name, prefix, suffix, max, disabled }: {
  label: string; name: string; prefix?: string; suffix?: string; max?: number; disabled?: boolean;
}) {
  return <RuleField label={label}>
    <span className="employee-rule-amount">
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <input name={name} aria-label={label} type="number" inputMode={max === undefined ? 'numeric' : 'decimal'}
        min={0} max={max} step={max === undefined ? 1 : 'any'} defaultValue={0} disabled={disabled} />
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </span>
  </RuleField>;
}

