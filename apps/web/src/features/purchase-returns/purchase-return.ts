import { api } from '@mya/api-client';

export const purchaseReturnPath = '/warehouse/purchase-returns';
export const newPurchaseReturnPath = purchaseReturnPath + '/new';
export const editPurchaseReturnPath = (id: string) => purchaseReturnPath + '/' + encodeURIComponent(id) + '/edit';
export type ReturnStatus = 'DRAFT' | 'RETURNED' | 'CANCELLED';
export const returnStatus: Record<ReturnStatus, string> = { DRAFT: 'Phiếu tạm', RETURNED: 'Đã trả hàng', CANCELLED: 'Đã hủy' };
export const returnPageSizes = [10, 20, 50, 100] as const;
export type PageSize = typeof returnPageSizes[number];
export const returnUuid = (value: string | null | undefined): value is string => !!value && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(value);
export type ReturnAccess = {
  accountId: string; admin: boolean; canCreate: boolean; canComplete: boolean; canPrint: boolean;
  canViewSupplier: boolean; canViewProduct: boolean;
};
export type ReturnFilters = {
  q?: string; source?: string; note?: string; product?: string; supplier?: string; lineNote?: string; status?: ReturnStatus | ReturnStatus[];
  from?: string; to?: string; creatorId?: string | string[]; receiverId?: string | string[]; starred?: '1'; supplierId?: string;
};
export type ReturnRow = {
  id: string; code: string; status: ReturnStatus; receiptId: string; receiptCode: string; supplierId: string | null;
  supplierCode?: string | null; supplier: string; note: string; createdAt: string; completedAt: string | null;
  createdByName: string | null; returnedByName?: string | null; creatorId: string; version: number; totalMinor: string | null;
  itemCount?: number; quantityTotal?: number; starred: boolean; canEdit: boolean; canCancel: boolean; canComplete: boolean;
};
export type ReturnLine = {
  id: string; receiptLineId: string; productId: string | null; sku: string; name: string; unitId?: string | null;
  unitName: string | null; unitFactor: number; quantity: number; quantityBase: number; netMinor: string | null;
  note: string; currentSku?: string | null;
};
export type ReturnDetail = ReturnRow & {
  lines: ReturnLine[]; documentStatus?: 'PENDING' | 'READY' | 'FAILED' | null; cancelReason?: string | null; canEditNote?: boolean; refund?: { voucherCode: string; amountMinor: string } | null;
};
export type SourceReceipt = { id: string; code: string; supplierId: string | null; supplier: string; completedAt: string };
export type SourceLine = {
  id: string; productId: string | null; sku: string; name: string; unitId: string | null; unitName: string | null;
  unitFactor: number; quantity: number; quantityBase: number; remainingQuantityBase: number; remainingQuantity?: number;
  onHand: number | null; netMinor: string | null; unitPriceMinor: string | null; originalUnitPriceMinor?: string | null; primaryImageId?: string | null; barcode?: string | null; active?: boolean | null;
};
export type SourceDetail = SourceReceipt & { lines: SourceLine[] };
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type ReturnPerson = { id: string; name: string; active?: boolean };
export type ReturnPage = Page<ReturnRow> & { completedTotalMinor?: string | null; people?: { creators: ReturnPerson[]; receivers?: ReturnPerson[] } };
export type ReturnSaved = Pick<ReturnRow, 'id' | 'code' | 'status' | 'version'>;
export type ReturnDraft = { lines: { receiptLineId: string; quantity: number; note?: string }[]; note?: string };
export type ReturnQuote = { totalMinor: string; lines: { receiptLineId: string; netMinor: string }[] };
export type ReturnQuoteLine = { receiptLineId: string; quantity: number };
export type ReturnPreview = { id: string; version: number; totalMinor: string; debtDeltaMinor?: string; lines: { id: string; receiptLineId: string; quantityBase: number; netMinor: string }[] };
export type ReturnColumn = 'code' | 'receiptCode' | 'completedAt' | 'createdAt' | 'supplier' | 'supplierCode' |
  'createdByName' | 'returnedByName' | 'note' | 'quantityTotal' | 'itemCount' | 'status' | 'totalMinor';
export class ReturnProblem extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}
export const isUncertainReturn = (error: unknown) => !(error instanceof ReturnProblem) || error.status >= 500 || error.status === 408;
function parseResult<T>(result: { response: Response; data?: T; error?: unknown }, message: string): T {
  if (result.data !== undefined) return result.data;
  const problem = result.error as { detail?: string; code?: string } | undefined;
  throw new ReturnProblem(problem?.detail ?? message, result.response.status, problem?.code);
}

export const purchaseReturns = {
  async list(filters: ReturnFilters & { page: number; pageSize: PageSize }, signal?: AbortSignal): Promise<ReturnPage> {
    return parseResult(await api.GET('/api/v1/purchase-returns', { params: { query: filters }, signal: signal ?? null }),
      'Không tải được danh sách phiếu trả.');
  },
  async detail(id: string, signal?: AbortSignal): Promise<ReturnDetail> {
    return parseResult(await api.GET('/api/v1/purchase-returns/{id}', { params: { path: { id } }, signal: signal ?? null }),
      'Không tải được phiếu trả.');
  },
  async sources(q: string, page: number, signal?: AbortSignal): Promise<Page<SourceReceipt>> {
    return parseResult(await api.GET('/api/v1/purchase-return-sources', {
      params: { query: { q, page, pageSize: 20 } }, signal: signal ?? null,
    }), 'Không tải được phiếu nhập gốc.');
  },
  async source(id: string, signal?: AbortSignal): Promise<SourceDetail> {
    return parseResult(await api.GET('/api/v1/purchase-return-sources/{id}', { params: { path: { id } }, signal: signal ?? null }),
      'Không mở được phiếu nhập gốc.');
  },
  async quote(id: string, lines: ReturnQuoteLine[], signal?: AbortSignal): Promise<ReturnQuote> {
    return parseResult(await api.POST('/api/v1/purchase-return-sources/{id}/preview', {
      params: { path: { id } }, body: { lines }, signal: signal ?? null,
    }), 'Không tính được thành tiền dự kiến.');
  },
  async create(body: ReturnDraft & { requestId: string; receiptId: string }): Promise<ReturnSaved> {
    return parseResult(await api.POST('/api/v1/purchase-returns', { body }), 'Không lưu được nháp.');
  },
  async save(id: string, body: ReturnDraft & { expectedVersion: number }): Promise<ReturnSaved> {
    return parseResult(await api.PATCH('/api/v1/purchase-returns/{id}', { params: { path: { id } }, body }), 'Không lưu được nháp.');
  },
  async cancel(id: string, expectedVersion: number, reason: string) {
    return parseResult(await api.POST('/api/v1/purchase-returns/{id}/cancel', { params: { path: { id } },
      body: { expectedVersion, reason } }), 'Không hủy được phiếu.');
  },
  async note(id: string, expectedVersion: number, note: string) {
    return parseResult(await api.PATCH('/api/v1/purchase-returns/{id}/note', { params: { path: { id } },
      body: { expectedVersion, note } }), 'Không sửa được ghi chú.');
  },
  async preview(id: string, expectedVersion: number): Promise<ReturnPreview> {
    return parseResult(await api.POST('/api/v1/purchase-returns/{id}/preview', { params: { path: { id } },
      body: { expectedVersion } }), 'Không thể chuẩn bị phiếu trả.');
  },
  async post(id: string, expectedVersion: number, operationId: string): Promise<ReturnSaved> {
    return parseResult(await api.POST('/api/v1/purchase-returns/{id}/post', { params: { path: { id } },
      body: { expectedVersion, operationId } }), 'Không hoàn thành được phiếu trả.');
  },
  async supplierHistory(id: string, page: number, signal?: AbortSignal): Promise<ReturnPage> {
    return parseResult(await api.GET('/api/v1/suppliers/{id}/purchase-returns', {
      params: { path: { id }, query: { page, pageSize: 20 } }, signal: signal ?? null,
    }), 'Không tải được lịch sử trả hàng.');
  },
  async columns(signal?: AbortSignal) {
    return parseResult(await api.GET('/api/v1/purchase-return-list-columns', { signal: signal ?? null }), 'Không tải được cấu hình cột.');
  },
  async saveColumns(columns: ReturnColumn[]) {
    return parseResult(await api.PUT('/api/v1/purchase-return-list-columns', { body: { columns } }), 'Không lưu được cấu hình cột.');
  },
  async star(id: string, starred: boolean) {
    return parseResult(await api.PUT('/api/v1/purchase-returns/{id}/favorite', { params: { path: { id } }, body: { starred } }),
      'Không cập nhật được dấu sao.');
  },
  exportFile: (format: 'xlsx' | 'csv', ids: string[], filters: ReturnFilters) => api.POST('/api/v1/purchase-returns/export', {
    parseAs: 'blob', body: ids.length ? { format, scope: 'selected', ids } : { format, scope: 'filtered', filters },
  }),
};
export const returnDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
export const formatReturnDate = (value: string | null) => value ? returnDate.format(new Date(value)) : '—';
export const sourceBalance = (line: SourceLine) => line.remainingQuantity ?? Math.floor(line.remainingQuantityBase / line.unitFactor);
