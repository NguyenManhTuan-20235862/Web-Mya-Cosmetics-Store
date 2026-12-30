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
