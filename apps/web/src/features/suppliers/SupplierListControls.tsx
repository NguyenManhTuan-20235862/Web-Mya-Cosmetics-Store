import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { useState } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { useSubmitOnce } from '../attributes/catalog-form.js';
import { supplierCode, supplierResult, type Supplier } from './supplier-directory.js';

export type Column = components['schemas']['SupplierColumnKey'];
type Preferences = components['schemas']['SupplierListColumns'];
type Export = components['schemas']['SupplierExportInput'];

export const columnLabels: Record<Column, string> = {
  code: 'Mã nhà cung cấp', name: 'Tên nhà cung cấp', groupName: 'Nhóm', createdAt: 'Ngày tạo',
  phone: 'Điện thoại', email: 'Email', address: 'Địa chỉ', notes: 'Ghi chú',
  companyName: 'Tên công ty', taxCode: 'Mã số thuế', identityNumber: 'Số CCCD/CMND',
  province: 'Khu vực', ward: 'Phường/Xã', createdByName: 'Người tạo',
  grossVnd: 'Tổng mua', netVnd: 'Mua trừ trả hàng', debtVnd: 'Nợ ghi nhận',
};
const basicColumns: Column[] = ['code', 'name', 'groupName', 'createdAt'];
const allColumns = Object.keys(columnLabels) as Column[];
export const moneyColumns = ['grossVnd', 'netVnd', 'debtVnd'] as const;
export type MoneyColumn = typeof moneyColumns[number];
export const isMoneyColumn = (column: Column): column is MoneyColumn => (moneyColumns as readonly Column[]).includes(column);
export const allowedColumns = (canManage: boolean, finance = false) => canManage ? allColumns.filter(column => finance || !isMoneyColumn(column)) : basicColumns;
export const defaultColumns = (canManage: boolean, finance = false): Column[] =>
  canManage ? ['code', 'name', 'groupName', 'phone', 'createdAt', ...(finance ? moneyColumns : [])] : [...basicColumns];
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export function columnValue(row: Supplier, column: Column) {
  if (column === 'code') return supplierCode(row);
  if (column === 'createdAt') return row.createdAt ? date.format(new Date(row.createdAt)) : '—';
  return isMoneyColumn(column) ? '—' : row[column] || '—';
}

export function useSupplierColumns(accountId: string, canManage: boolean, finance: boolean) {
  return useQuery({
    queryKey: ['supplier-list-columns', accountId, canManage, finance] as const,
    queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/supplier-list-columns', { signal }),
      'Không tải được cấu hình cột.'),
  });
}

export function SupplierColumnsControl({ columns, accountId, canManage, finance }: { columns: Column[]; accountId: string; canManage: boolean; finance: boolean }) {
  const cache = useQueryClient();
  const guard = useSubmitOnce();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Column[]>([]);
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: async (next: Column[]) => supplierResult(await api.PUT('/api/v1/supplier-list-columns', { body: { columns: next } }),
      'Không lưu được cấu hình cột.'),
    onSuccess: result => {
      cache.setQueryData<Preferences>(['supplier-list-columns', accountId, canManage, finance], result);
      setSaved(true); setOpen(false);
    },
  });
  return <><Dialog.Root open={open} onOpenChange={value => {
    if (save.isPending) return;
    if (value) { setDraft([...columns]); save.reset(); setSaved(false); }
    setOpen(value);
  }}>
    <Dialog.Trigger asChild><button className="button secondary list-toolbar-icon-button" type="button"
      aria-label="Cấu hình cột" title="Cấu hình cột"><ListToolbarIcon name="columns" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content supplier-editor">
        <Dialog.Title>Cấu hình cột nhà cung cấp</Dialog.Title>
        <Dialog.Description>Chọn cột và thứ tự hiển thị cho tài khoản của bạn.</Dialog.Description>
        <form onSubmit={event => {
          event.preventDefault();
          if (draft.length && !save.isPending) guard(() => save.mutateAsync(draft));
        }}>
          <fieldset className="form-fields dialog-form supplier-column-options" disabled={save.isPending}>
            <legend>Cột hiển thị</legend>
            {allowedColumns(canManage, finance).map(value => <label key={value}>
              <input type="checkbox" checked={draft.includes(value)} onChange={event =>
                setDraft(current => event.target.checked ? [...current, value] : current.filter(key => key !== value))} />
              {columnLabels[value]}
            </label>)}
          </fieldset>
          {draft.length > 0 && <ol className="supplier-column-order" aria-label="Thứ tự cột">
            {draft.map((column, index) => <li key={column}><span>{columnLabels[column]}</span>
              <div className="supplier-actions">
                {([-1, 1] as const).map(offset => <button key={offset} type="button" className="button secondary"
                  aria-label={(offset < 0 ? 'Đưa lên: ' : 'Đưa xuống: ') + columnLabels[column]}
                  disabled={save.isPending || index + offset < 0 || index + offset >= draft.length} onClick={() => {
                    const next = [...draft];
                    [next[index], next[index + offset]] = [next[index + offset]!, next[index]!];
                    setDraft(next);
                  }}>{offset < 0 ? 'Lên' : 'Xuống'}</button>)}
                </div>
              </li>)}
          </ol>}
          {save.isError && <p className="status-error" role="alert">{save.error.message}</p>}
          <div className="dialog-foot">
            <Dialog.Close asChild><button type="button" className="button secondary" disabled={save.isPending}>Bỏ qua</button></Dialog.Close>
            <button type="button" className="button secondary" disabled={save.isPending}
              onClick={() => guard(() => save.mutateAsync([]))}>Khôi phục mặc định</button>
            <button type="submit" className="button" disabled={save.isPending || !draft.length}>{save.isPending ? 'Đang lưu…' : 'Lưu cột'}</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>{saved && <span role="status" className="sr-only">Đã cập nhật cấu hình cột.</span>}</>;
}

export function SupplierExport({ ids, filters, disabled }: { ids: string[]; filters: NonNullable<Export['filters']>; disabled: boolean }) {
  return <TableExport title="Xuất danh sách nhà cung cấp" prefix="NhaCungCap"
    description={ids.length ? 'Xuất đúng ' + ids.length + ' nhà cung cấp đã chọn, theo các cột đang bật.'
      : 'Không có dòng được chọn. Xuất toàn bộ kết quả khớp bộ lọc, tối đa 50.000 dòng, theo các cột đang bật.'}
    disabled={disabled} success="Đã tạo tệp danh sách nhà cung cấp."
    request={format => api.POST('/api/v1/suppliers/export', {
      body: ids.length ? { format, scope: 'selected', ids, ...((filters.from!==undefined||filters.to!==undefined||filters.grossMinVnd!==undefined||filters.grossMaxVnd!==undefined||filters.debtMinVnd!==undefined||filters.debtMaxVnd!==undefined) && { filters }) } : { format, scope: 'filtered', filters }, parseAs: 'blob',
    })} />;
}
