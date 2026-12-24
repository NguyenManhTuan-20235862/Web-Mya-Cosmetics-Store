export type SourceKind = 'POS' | 'DELIVERY';
export const sourceKinds: Record<SourceKind, string> = { POS: 'Tại quầy', DELIVERY: 'Giao hàng' };
export const paymentMethods = { CASH: 'Tiền mặt', BANK: 'Ngân hàng' } as const;
export const documentStatuses = { PROCESSING: 'Đang xử lý', COMPLETED: 'Hoàn thành', FAILED_DELIVERY: 'Không giao được', CANCELLED: 'Đã hủy' } as const;
export const documentTones = { PROCESSING: 'info', COMPLETED: 'success', FAILED_DELIVERY: 'error', CANCELLED: undefined } as const;
