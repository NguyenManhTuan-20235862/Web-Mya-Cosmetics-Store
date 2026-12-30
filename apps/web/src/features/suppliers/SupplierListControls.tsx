import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';
import { WorkColumns } from '../../app/WorkColumns.js';
import { TableExport } from '../products/ProductCatalogExport.js';
import { supplierCode, supplierResult, type Supplier } from './supplier-directory.js';

export type Column = components['schemas']['SupplierColumnKey'];
type Preferences = components['schemas']['SupplierListColumns'];
type Export = components['schemas']['SupplierExportInput'];

export const columnLabels: Record<Column, string> = {
  code: 'Mã nhà cung cấp', name: 'Tên nhà cung cấp', phone: 'Điện thoại', groupName: 'Nhóm nhà cung cấp', email: 'Email',
  address: 'Địa chỉ', province: 'Khu vực', ward: 'Phường/Xã', companyName: 'Công ty',
  notes: 'Ghi chú', taxCode: 'Mã số thuế', identityNumber: 'Số CCCD/CMND', createdByName: 'Người tạo', createdAt: 'Ngày tạo',
  debtVnd: 'Nợ cần trả hiện tại', grossVnd: 'Tổng mua', netVnd: 'Tổng mua trừ trả hàng',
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
  return <WorkColumns title="Cấu hình cột nhà cung cấp" labels={columnLabels} available={allowedColumns(canManage, finance)} columns={columns}
    onSave={async next => cache.setQueryData<Preferences>(['supplier-list-columns', accountId, canManage, finance],
      supplierResult(await api.PUT('/api/v1/supplier-list-columns', { body: { columns: next ?? [] } }), 'Không lưu được cấu hình cột.'))} />;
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
