import { formatVnd, formatVndDecimal } from '../../shared/vnd-format.js';
import { api } from '@mya/api-client';

export const receiptPath = '/warehouse/receipts';
export const workspaceNewPath = receiptPath + '/new';
export const workspaceEditPath = (id: string) => receiptPath + '/' + encodeURIComponent(id) + '/edit';
export const isReceiptId = (value: string | null): value is string => !!value && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(value);
export const receiptPageSizes = [10, 20, 50, 100] as const;
export type ReceiptPageSize = typeof receiptPageSizes[number];
export type ReceiptStatus = 'DRAFT' | 'COMPLETED' | 'CANCELLED';
export type Discount = 'AMOUNT' | 'PERCENT';
export type ReceiptFilters = {
  q?: string; product?: string; supplier?: string; note?: string; lineNote?: string; status?: ReceiptStatus | ReceiptStatus[];
  from?: string; to?: string; creatorId?: string | string[]; receiverId?: string | string[]; starred?: '1';
};
export type ReceiptRow = {
  id: string; code: string; status: ReceiptStatus; supplier: string | null; supplierId: string | null; supplierCode: string | null;
  note: string; createdAt: string; completedAt: string | null; receiverName: string | null; createdByName: string | null;
  receiverId: string | null; itemCount: number; quantityTotal: number; totalMinor: string | null; documentId: string | null;
  updatedAt: string; returnCodes: string | null; merchandiseMinor: string | null; discountMinor: string | null; paidMinor: string | null;
  documentStatus: 'READY' | 'PENDING' | 'FAILED' | null; canComplete: boolean; canEdit?: boolean; canCancel?: boolean;
  canEditNote?: boolean; starred: boolean; version: number; workspace: boolean;
};
export type Person = { id: string; name: string; active?: boolean };
export type ReceiptPage = {
  items: ReceiptRow[]; page: number; pageSize: number; total: number; completedTotalMinor: string | null;
  people?: { creators: Person[]; receivers: Person[] };
};
export type ReceiptLine = {
  id: string; productId: string | null; currentSku?: string | null; productActive?: boolean | null; sku: string; name: string; unitId: string | null; unitName: string | null;
  unitFactor: number; quantity: number; unitPriceMinor: string | null; lineTotalMinor: string | null;
  lineDiscountMinor?: string | null; receiptDiscountMinor?: string | null;
  note?: string | null; discountType?: Discount | null; discountValue?: string | null;
};
export type ReceiptDetail = ReceiptRow & {
  lines: ReceiptLine[];
  cashVoucherCode?: string | null; discountType?: Discount | null; discountValue?: string | null; cancelReason?: string | null;
};
export type ReceiptColumn = 'code' | 'completedAt' | 'createdAt' | 'supplierCode' | 'supplier' | 'receiverName' |
  'createdByName' | 'itemCount' | 'totalMinor' | 'note' | 'status' | 'returnCodes' | 'updatedAt' | 'quantityTotal' |
  'merchandiseMinor' | 'discountMinor' | 'paidMinor';
export type DraftInput = {
  supplierId: string | null; receiverId?: string | null; note: string; discountType: Discount; discountValue: string;
  lines: { productId: string; unitId: string | null; quantity: number; unitPriceMinor: string | null;
    discountType: Discount; discountValue: string; note: string }[];
};
export type ReceiptSaved = Pick<ReceiptRow, 'id' | 'code' | 'status' | 'version'>;
export type PostingPreview = {
  id: string; version: number; supplierId: string; merchandiseVnd: string; discountVnd: string; payableVnd: string;
  lines: { id: string; quantityBase: number; grossVnd: string; discountVnd: string; allocatedDiscountVnd: string; netVnd: string }[];
  cashAccounts: Person[];
};
export class ReceiptProblem extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}
function parseResponse<T>(result: { data?: T; error?: unknown; response: Response }, fallback: string): T {
  if (result.data !== undefined) return result.data;
  const problem = result.error as { detail?: string; code?: string } | undefined;
  throw new ReceiptProblem(problem?.detail ?? fallback, result.response.status, problem?.code);
}

export const receiptApi = {
  async list(filters: ReceiptFilters & { page: number; pageSize: ReceiptPageSize }, signal?: AbortSignal): Promise<ReceiptPage> {
    return parseResponse(await api.GET('/api/v1/purchase-receipts/directory', { params: { query: filters }, signal: signal ?? null }),
      'Không tải được danh sách phiếu nhập.');
  },
  async read(id: string, signal?: AbortSignal): Promise<ReceiptDetail> {
    return parseResponse(await api.GET('/api/v1/purchase-receipts/{id}/workspace', { params: { path: { id } }, signal: signal ?? null }),
      'Không tải được chi tiết phiếu.');
  },
  async create(body: DraftInput, requestId: string): Promise<ReceiptSaved> {
    return parseResponse(await api.POST('/api/v1/purchase-receipts/workspace', { body: { ...body, requestId } }), 'Không lưu được phiếu tạm.');
  },
  async patch(id: string, body: DraftInput, expectedVersion: number): Promise<ReceiptSaved> {
    return parseResponse(await api.PATCH('/api/v1/purchase-receipts/{id}/workspace', {
      params: { path: { id } }, body: { ...body, expectedVersion },
    }), 'Không cập nhật được phiếu tạm.');
  },
  async cancel(id: string, expectedVersion: number, reason: string) {
    return parseResponse(await api.POST('/api/v1/purchase-receipts/{id}/cancel', {
      params: { path: { id } }, body: { expectedVersion, reason },
    }), 'Không hủy được phiếu tạm.');
  },
  async note(id: string, expectedVersion: number, note: string) {
    return parseResponse(await api.PATCH('/api/v1/purchase-receipts/{id}/note', {
      params: { path: { id } }, body: { expectedVersion, note },
    }), 'Không lưu được ghi chú.');
  },
  async preview(id: string, expectedVersion: number): Promise<PostingPreview> {
    return parseResponse(await api.POST('/api/v1/purchase-receipts/{id}/preview', {
      params: { path: { id } }, body: { expectedVersion },
    }), 'Không thể chuẩn bị hoàn thành phiếu.');
  },
  async post(id: string, body: { expectedVersion: number; operationId: string; paidVnd?: string; cashAccountId?: string }) {
    return parseResponse(await api.POST('/api/v1/purchase-receipts/{id}/post', {
      params: { path: { id } }, body,
    }), 'Không hoàn thành được phiếu nhập.');
  },
  async columns(signal?: AbortSignal) {
    return parseResponse(await api.GET('/api/v1/receipt-list-columns', { signal: signal ?? null }), 'Không tải được cấu hình cột.');
  },
  async saveColumns(columns: ReceiptColumn[]) {
    return parseResponse(await api.PUT('/api/v1/receipt-list-columns', { body: { columns } }), 'Không lưu được cấu hình cột.');
  },
  async star(id: string, starred: boolean) {
    return parseResponse(await api.PUT('/api/v1/purchase-receipts/{id}/favorite', {
      params: { path: { id } }, body: { starred },
    }), 'Không cập nhật được phiếu đánh dấu.');
  },
  exportFile: (format: 'csv' | 'xlsx', ids: string[], filters: ReceiptFilters) => api.POST('/api/v1/purchase-receipts/export', {
    parseAs: 'blob', body: ids.length ? { format, scope: 'selected', ids } : { format, scope: 'filtered', filters },
  }),
};

const dateTime = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
/** Ngày trước, giờ sau: 04/11/2026 14:06. */
export const receiptDateTime = { format: (value: Date) => dateTime.format(value).replace(/^(\S+) (\S+)$/u, '$2 $1') };
export const receiptMoney = formatVnd;
/** Đơn giá sau giảm = thành tiền / số lượng; thiếu số đã chốt thì để trống. */
export function unitCost(total: string | null | undefined, quantity: number) {
  if (total == null || !(quantity > 0) || !Number.isInteger(quantity)) return '—';
  const scaled = BigInt(total) * 1_000_000n / BigInt(quantity);
  return formatVndDecimal(scaled / 1_000_000n + '.' + String(scaled % 1_000_000n).padStart(6, '0'));
}
export const receiptStatus: Record<ReceiptStatus, string> = { DRAFT: 'Phiếu tạm', COMPLETED: 'Đã nhập hàng', CANCELLED: 'Đã hủy' };
export function isUncertain(error: unknown) {
  return !(error instanceof ReceiptProblem) || error.status >= 500 || error.status === 408;
}
