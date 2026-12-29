import { useState } from 'react';
import {matchesReportOption} from '../shared/report-option-search.js';

export type CheckOption = { id: string; label: string; searchText?:string|null };
const searchFrom = 9;

/** Lọc theo nhiều giá trị: mở ra thành danh sách ô đánh dấu, có ô tìm khi danh sách dài. */
export function CheckList({ label, options, value, onChange, max = 100, disabled = false, reportSearch=false }: {
  label: string; options: readonly CheckOption[]; value: readonly string[]; onChange: (value: string[]) => void;
  max?: number; disabled?: boolean; reportSearch?:boolean;
}) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLocaleLowerCase('vi');
  const missing = value.filter(id => !options.some(option => option.id === id)).map(id => ({ id, label: 'Lựa chọn không còn trong danh mục' }));
  const matches = [...missing, ...options].filter(option => reportSearch?matchesReportOption(option,query):!term || option.label.toLocaleLowerCase('vi').includes(term));
  return <details className="work-picks">
    <summary>{label}{value.length > 0 && <span className="work-count" aria-label={'đã chọn ' + value.length}>{value.length}</span>}</summary>
    {(reportSearch||options.length >= searchFrom) && <input type="search" aria-label={'Tìm trong ' + label} placeholder="Tìm" value={query}
      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} onChange={event => setQuery(event.target.value)} />}
    <div className="work-picks-list" role="group" aria-label={label}>
      {!matches.length && <span className="work-hint">Không có lựa chọn.</span>}
      {matches.map(option => {
        const checked = value.includes(option.id);
        return <label key={option.id} className="work-choice"><input type="checkbox" checked={checked} disabled={disabled || !checked && value.length >= max}
          onChange={() => onChange(checked ? value.filter(id => id !== option.id) : [...value, option.id])} /><span>{option.label}</span></label>;
      })}
    </div>
    {value.length > 0 && <button type="button" className="text-link" disabled={disabled} onClick={() => onChange([])}>Bỏ chọn {label.toLocaleLowerCase('vi')}</button>}
  </details>;
}
