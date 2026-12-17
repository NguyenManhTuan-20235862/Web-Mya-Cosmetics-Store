import { useQuery } from '@tanstack/react-query';
import { api, type components } from '@mya/api-client';

export type Supplier = components['schemas']['SupplierDirectoryRecord'];
export type Group = components['schemas']['SupplierDirectoryGroup'];
export type CreateSupplier = components['schemas']['SupplierCreateInput'];
export type UpdateSupplier = components['schemas']['SupplierPatchInput'];
export type PageSize = components['schemas']['SupplierDirectoryPage']['pageSize'];

type Scope = readonly [string, boolean];
type Filters = { page: number; pageSize: PageSize; q?: string; notes?: string; groupId?: string };

export function supplierKeys(accountId: string, canManage: boolean) {
  const scope: Scope = [accountId, canManage];
  return {
    lists: ['supplier-directory', ...scope, 'list'] as const,
    list: (filters: Filters) => ['supplier-directory', ...scope, 'list', filters] as const,
    detail: (id: string) => ['supplier-directory', ...scope, 'detail', id] as const,
    groups: ['supplier-directory', ...scope, 'groups'] as const,
  };
}
export type SupplierKeys = ReturnType<typeof supplierKeys>;

export class SupplierError extends Error {
  constructor(readonly status: number, readonly code: string, detail: string) {
    super(detail);
  }
}

export function supplierResult<T>(result: { response: Response; data?: T; error?: unknown }, fallback: string): T {
  if (result.data !== undefined) return result.data;
  const error = result.error as { detail?: unknown; code?: unknown } | undefined;
  const status = result.response.status;
  throw new SupplierError(status, typeof error?.code === 'string' ? error.code : '',
    typeof error?.detail === 'string' ? error.detail : fallback);
}

export const useSupplierGroups = (keys: SupplierKeys) => useQuery({
  queryKey: keys.groups, retry: false,
  queryFn: async ({ signal }) => supplierResult(await api.GET('/api/v1/supplier-groups', { signal }), 'Không tải được nhóm nhà cung cấp.'),
});

export const supplierCode = (row: Supplier) => row.code ?? 'Chưa đối soát';
