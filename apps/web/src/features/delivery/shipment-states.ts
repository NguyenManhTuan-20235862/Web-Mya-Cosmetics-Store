import type {paths} from '@mya/api-client';

export type ShipmentState=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json']['state'];
export const labels:Record<ShipmentState,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',
  PICKED_UP:'Đã lấy hàng',IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',
  RETURN_PENDING:'Chờ chuyển hoàn',RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',
  RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};

/** Trạng thái phải ghi lý do khi chuyển tới, khớp quy tắc của máy chủ. */
export const needsReason=(to:string)=>['PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY'].includes(to);

export const alertLabels={failed:'Giao thất bại chưa xử lý',returnPending:'Đang chờ/chuyển hoàn',late:'Quá hạn'} as const;

export function shipmentTone(state:ShipmentState) {
  if(state==='PENDING'||state==='CANCELLED')return undefined;
  if(state==='DELIVERED')return 'success';
  return ['PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY','RETURNED'].includes(state)?'error':'info';
}

/** Thứ tự các bước giao, dùng cho bảng và biểu đồ. */
export const stateOrder:readonly ShipmentState[]=['PENDING','PICKING','PICKED_UP','PICKUP_RETRY','IN_TRANSIT','DELIVERY_RETRY','DELIVERED','RETURN_PENDING','RETURNING','RETURN_RETRY','RETURNED','CANCELLED'];
const shade=(token:string,percent:number)=>`color-mix(in srgb, var(--mya-color-${token}) ${percent}%, var(--mya-color-surface))`;
/** Màu theo nghĩa: xám chờ hoặc hủy, xanh dương đang đi, xanh lá đã giao, cam phải làm lại, đỏ chuyển hoàn. */
export const stateColor:Record<ShipmentState,string>={PENDING:shade('text-muted',70),PICKING:shade('primary',35),PICKED_UP:shade('primary',60),IN_TRANSIT:shade('primary',100),
  DELIVERED:shade('posted-text',85),PICKUP_RETRY:shade('stock-low',60),DELIVERY_RETRY:shade('stock-low',100),
  RETURN_PENDING:shade('error-text',45),RETURNING:shade('error-text',65),RETURN_RETRY:shade('error-text',80),RETURNED:shade('error-text',100),CANCELLED:shade('text-muted',35)};
