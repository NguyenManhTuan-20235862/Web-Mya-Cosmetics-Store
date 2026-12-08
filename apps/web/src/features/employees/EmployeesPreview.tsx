import { useId, useRef, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'react-router';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { EmployeeLookupDialog, EmployeePreviewForm } from './EmployeePreviewForm.js';
import { employeeLookupLabels, employeeSearchKey, initialLookups, payrollOptions, sampleEmployees, type EmployeeFields, type EmployeeLookup, type EmployeeRecord } from './employee-preview-data.js';
import './employees-preview.css';

const lookupKinds = ['department', 'position'] as const;
const employeeColumns = ['Mã nhân viên', 'Mã chấm công', 'Tên nhân viên', 'Số điện thoại', 'Số CMND/CCCD', 'Nợ và tạm ứng', 'Ghi chú'] as const;
const formatMoney = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format;

export default function EmployeesPreview() {
  const [params, setParams] = useSearchParams();
  const [employees, setEmployees] = useState(sampleEmployees);
  const [lookups, setLookups] = useState(initialLookups);
  const [dialog, setDialog] = useState<'create' | EmployeeLookup | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersHidden, setFiltersHidden] = useState(false);
  const filterId = useId();
  const opener = useRef<HTMLElement | null>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const nextCode = useRef(sampleEmployees.length + 1);
  const query = employeeSearchKey(params.get('q') ?? '');
  const status = params.get('status') === 'inactive' ? 'inactive' : 'active';
  const visible = employees.filter(employee => employee.status === status &&
    employeeSearchKey(employee.code + ' ' + employee.name).includes(query) &&
    lookupKinds.every(key => !params.get(key) || params.get(key) === employee[key]));

  function setFilter(key: string, value: string) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: key === 'q' });
  }

  function openDialog(kind: NonNullable<typeof dialog>, event: MouseEvent<HTMLButtonElement>) {
    opener.current = event.currentTarget;
    setDialog(kind);
  }

  function saveEmployee(fields: EmployeeFields) {
    const existing = new Set(employees.map(employee => employee.code.toUpperCase()));
    let code = fields.code.toUpperCase();
    if (existing.has(code)) return 'Mã nhân viên đã được sử dụng.';
    while (!code || existing.has(code)) code = 'NV' + String(nextCode.current++).padStart(6, '0');
    const employee: EmployeeRecord = { ...fields, code, timekeepingCode: '', outstanding: 0, status: 'active' };
    setEmployees(current => [employee, ...current]);
    setParams({});
    if (opener.current?.closest('.employee-empty')) {
      opener.current = createButton.current;
    }
    setDialog(null);
  }

  function saveLookup(kind: EmployeeLookup, value: string) {
    const key = value.toLocaleLowerCase('vi');
    if (lookups[kind].some(option => option.toLocaleLowerCase('vi') === key)) return false;
    setLookups(current => ({ ...current, [kind]: [...current[kind], value] }));
    setDialog(null);
    return true;
  }

  return <div className="employee-preview list-layout viewport-workspace" data-desktop-filters-hidden={filtersHidden}>
    <header className="page-heading employee-heading">
      <h1>Danh sách nhân viên</h1>
      <p>Đã sử dụng <strong>{employees.length}</strong> nhân viên <span aria-hidden="true">·</span> Dữ liệu mẫu
        <button type="button" className="employee-text-action employee-upgrade" disabled title="Nâng gói chỉ hiển thị trong bản xem thử">Nâng gói</button>
      </p>
    </header>
    <div className="list-toolbar" data-preview="true">
      <div className="list-search employee-search">
        <label className="field list-search-field">
          <span className="sr-only">Tìm nhân viên</span><ListToolbarIcon name="search" />
          <input type="search" value={params.get('q') ?? ''} maxLength={100} placeholder="Tìm theo mã, tên nhân viên"
            onChange={event => setFilter('q', event.currentTarget.value)} />
        </label>
      </div>
      <button className="button secondary list-filter-toggle" type="button" aria-controls={filterId} aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen(value => !value)}>Bộ lọc</button>
      <div className="list-toolbar-actions" role="group" aria-label="Thao tác nhân viên">
        <button ref={createButton} className="button" type="button" onClick={event => openDialog('create', event)}>
          <ListToolbarIcon name="plus" /> Nhân viên
        </button>
        <button className="button secondary" type="button" disabled title="Duyệt yêu cầu chỉ hiển thị trong bản xem thử">
          <ListToolbarIcon name="note" /> Duyệt yêu cầu
        </button>
        <button className="button secondary list-toolbar-icon-button" type="button" disabled aria-label="Thao tác khác">
          <ListToolbarIcon name="more" />
        </button>
        <button className="button secondary list-toolbar-icon-button" type="button" disabled aria-label="Hiển thị cột">
          <ListToolbarIcon name="columns" />
        </button>
      </div>
    </div>
    <div className="list-filter-slot">
      <button className="button secondary list-desktop-filter-toggle" type="button" aria-controls={filterId}
        aria-label={filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'} aria-expanded={!filtersHidden} onClick={() => setFiltersHidden(value => !value)}>
        <span className="list-filter-chevron" aria-hidden="true" />
      </button>
      <aside id={filterId} className="list-filter-panel employee-filter-panel" aria-label="Bộ lọc nhân viên" data-expanded={filtersOpen}>
        <fieldset className="employee-status-filter">
          <legend>Trạng thái</legend>
          <label><input type="radio" name="employee-status" checked={status === 'active'} onChange={() => setFilter('status', '')} /> Đang làm việc</label>
          <label><input type="radio" name="employee-status" checked={status === 'inactive'} onChange={() => setFilter('status', 'inactive')} /> Đã nghỉ</label>
        </fieldset>
        {lookupKinds.map(key => {
          const label = employeeLookupLabels[key];
          return <div key={key} className="field">
            <div className="employee-filter-heading">
              <label htmlFor={filterId + '-' + key}>{label}</label>
              <button type="button" className="employee-text-action" aria-label={'Tạo mới ' + label.toLocaleLowerCase('vi')}
                onClick={event => openDialog(key, event)}>Tạo mới</button>
            </div>
            <select id={filterId + '-' + key} value={params.get(key) ?? ''} onChange={event => setFilter(key, event.currentTarget.value)}>
              <option value="">{'Chọn ' + label.toLocaleLowerCase('vi')}</option>
              {lookups[key].map(item => <option key={item}>{item}</option>)}
            </select>
          </div>;
        })}
      </aside>
    </div>
    <section className="employee-results" aria-label="Kết quả tìm nhân viên">
      <EmployeeTable rows={visible} />
      {visible.length === 0 && (
        <div className="employee-empty">
          <div className="employee-empty-message">
            <div className="employee-empty-icon"><ListToolbarIcon name="user" /></div>
            <p role="status">{employees.length ? 'Không có nhân viên phù hợp.' : 'Gian hàng chưa có nhân viên.'}</p>
            {employees.length === 0 && <button type="button" className="employee-text-action" onClick={event => openDialog('create', event)}>Thêm nhân viên đầu tiên</button>}
          </div>
          {employees.length === 0 && <button className="button secondary employee-initialize" type="button" onClick={event => openDialog('create', event)}>
            <ListToolbarIcon name="settings" /> Khởi tạo
          </button>}
        </div>
      )}
    </section>
    {dialog === 'create' ? <EmployeePreviewForm lookups={lookups} onSave={saveEmployee} opener={opener} onClose={() => setDialog(null)} />
      : dialog && <EmployeeLookupDialog kind={dialog} onSave={value => saveLookup(dialog, value)} opener={opener} onClose={() => setDialog(null)} />}
  </div>;
}

function EmployeeTable({ rows }: { rows: EmployeeRecord[] }) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const detailId = useId();
  const checkedCount = rows.filter(row => checked.has(row.code)).length;
  const all = rows.length > 0 && checkedCount === rows.length;

  function select(codes: string[], isChecked: boolean) {
    setChecked(current => {
      const next = new Set(current);
      for (const code of codes) {
        if (isChecked) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }

  function toggleDetail(code: string) {
    setExpandedCode(current => current === code ? null : code);
  }

  return <div className="table-scroll employee-table-scroll" data-empty={!rows.length} role="region" aria-label="Bảng nhân viên có thể cuộn" tabIndex={0}>
    <table className="data-table employee-table" aria-label="Danh sách nhân viên">
      <thead><tr>
        <th scope="col" className="employee-check-cell"><label className="employee-check">
          <input type="checkbox" aria-label="Chọn tất cả nhân viên" checked={all} disabled={!rows.length}
            ref={input => { if (input) input.indeterminate = checkedCount > 0 && !all; }}
            onChange={event => select(rows.map(row => row.code), event.currentTarget.checked)} />
        </label></th>
        {employeeColumns.map(column => <th key={column} scope="col" className={column === 'Nợ và tạm ứng' ? 'numeric' : undefined}>{column}</th>)}
      </tr></thead>
      {rows.map(row => {
        const expanded = expandedCode === row.code;
        return <tbody key={row.code} data-expanded={expanded}>
          <tr className="employee-row" data-checked={checked.has(row.code)} onClick={event => {
            if (event.target instanceof Element && !event.target.closest('button, input, label')) toggleDetail(row.code);
          }}>
            <td className="employee-check-cell"><label className="employee-check">
              <input type="checkbox" aria-label={'Chọn ' + row.code} checked={checked.has(row.code)}
                onChange={event => select([row.code], event.currentTarget.checked)} />
            </label></td>
            <td><button className="employee-code" type="button" aria-expanded={expanded} aria-controls={expanded ? detailId : undefined}
              onClick={() => toggleDetail(row.code)}>{row.code}<ListToolbarIcon name="chevron" /></button></td>
            <td>{row.timekeepingCode || '—'}</td><td>{row.name}</td>
            <td>{row.phone}</td><td>{row.identityNumber || '—'}</td><td className="numeric">{formatMoney(row.outstanding)}</td><td>{row.note || '—'}</td>
          </tr>
          {expanded && <tr><td className="employee-detail-cell" colSpan={employeeColumns.length + 1}>
            <EmployeeDetail id={detailId} employee={row} />
          </td></tr>}
        </tbody>;
      })}
    </table>
  </div>;
}

function EmployeeDetail({ id, employee }: { id: string; employee: EmployeeRecord }) {
  const status = employee.status === 'active' ? 'Đang làm việc' : 'Đã nghỉ';
  const enabledPayroll = payrollOptions.filter(({ key }) => employee.payroll[key].enabled).map(({ name }) => name);
  const dateText = (date: string) => date.split('-').reverse().join('/');
  return <section id={id} className="employee-detail" aria-label={'Chi tiết ' + employee.code}>
    <header className="employee-detail-heading">
      <div className="employee-detail-avatar"><ListToolbarIcon name="user" /></div>
      <div>
        <h2>{employee.name}</h2>
        <p>{employee.code} <span aria-hidden="true">·</span> {status}</p>
      </div>
    </header>
    <EmployeeDetailFields fields={[
      ['Phòng ban', employee.department], ['Chức danh', employee.position], ['Ngày bắt đầu làm việc', dateText(employee.startDate)],
      ['Số điện thoại', employee.phone], ['Email', employee.email], ['Tài khoản đăng nhập', employee.login],
      ['Ghi chú', employee.note],
    ]} />
    <details className="employee-detail-section">
      <summary>Thông tin cá nhân</summary>
      <EmployeeDetailFields fields={[
        ['Số CMND/CCCD', employee.identityNumber], ['Ngày sinh', dateText(employee.birthDate)],
        ['Giới tính', employee.gender === 'female' ? 'Nữ' : employee.gender === 'male' ? 'Nam' : ''],
        ['Địa chỉ', [employee.address, employee.ward, employee.city].filter(Boolean).join(', ')], ['Facebook', employee.facebook],
      ]} />
    </details>
    <details className="employee-detail-section">
      <summary>Thông tin ngân hàng</summary>
      <EmployeeDetailFields fields={[
        ['Ngân hàng', employee.bank], ['Số tài khoản', employee.bankAccount], ['Chủ tài khoản', employee.accountHolder],
      ]} />
    </details>
    <details className="employee-detail-section">
      <summary>Thiết lập lương</summary>
      <EmployeeDetailFields fields={[
        ['Loại lương', employee.salaryType], ['Mẫu lương', employee.salaryTemplate], ['Khoản đã bật', enabledPayroll.join(', ')],
      ]} />
    </details>
  </section>;
}

function EmployeeDetailFields({ fields }: { fields: [label: string, value: string][] }) {
  return <dl className="employee-detail-fields">{fields.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd data-empty={!value}>{value || 'Chưa có'}</dd></div>
  ))}</dl>;
}
