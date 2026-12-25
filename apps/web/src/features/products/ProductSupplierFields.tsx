import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@mya/api-client';
export type SupplierChoice = { id: string; name: string };
export const supplierIds = (rows: SupplierChoice[]) => rows.map(row => row.id).sort();

export function ProductSupplierFields({ selected, onChange }: {
  selected: SupplierChoice[]; onChange: (rows: SupplierChoice[]) => void;
}) {
  const [q, setQ] = useState('');
  const query = useQuery({ queryKey: ['product-supplier-picker', q.trim()], gcTime: 0, retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await api.GET('/api/v1/product-suppliers', { params: { query: { q: q.trim() } }, signal });
      if (!data) throw new Error(error?.detail ?? 'Không tải được nhà cung cấp.');
      return data;
    },
  });
  return <fieldset className="product-info-locations work-wide">
    <legend>Nhà cung cấp</legend>
    {selected.map(row => <div className="product-info-picker" key={row.id}>
      <span>{row.name}</span>
      <button type="button" className="button secondary" aria-label={'Bỏ nhà cung cấp ' + row.name}
        onClick={() => onChange(selected.filter(value => value.id !== row.id))}>Bỏ</button>
    </div>)}
    <div className="product-info-suppliers"><label className="field">Tìm nhà cung cấp<input type="search" maxLength={100} value={q}
      onChange={event => setQ(event.target.value)} /></label>
    <label className="field">Thêm nhà cung cấp<select value="" disabled={!query.isSuccess || selected.length >= 100}
      onChange={event => {
        const match = query.data?.find(row => row.id === event.target.value);
        if (match && !selected.some(row => row.id === match.id)) onChange([...selected, match]);
      }}>
      <option value="">Chọn nhà cung cấp</option>
      {query.data?.filter(row => !selected.some(value => value.id === row.id)).map(row =>
        <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label></div>
    {query.isPending && <p>Đang tải nhà cung cấp…</p>}
    {query.isError && <button type="button" className="button secondary" onClick={() => void query.refetch()}>Tải lại nhà cung cấp</button>}
    {query.data?.length === 0 && <p className="dialog-description">Không có nhà cung cấp phù hợp.</p>}
  </fieldset>;
}
