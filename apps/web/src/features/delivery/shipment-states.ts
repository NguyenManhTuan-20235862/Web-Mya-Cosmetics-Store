import type {paths} from '@mya/api-client';

export type ShipmentState=paths['/api/v1/shipments/{id}']['get']['responses'][200]['content']['application/json']['state'];
export const labels:Record<ShipmentState,string>={PENDING:'Chờ xử lý',PICKING:'Đang lấy hàng',PICKUP_RETRY:'Chờ lấy lại',
  PICKED_UP:'Đã lấy hàng',IN_TRANSIT:'Đang giao hàng',DELIVERY_RETRY:'Chờ giao lại',DELIVERED:'Giao thành công',
  RETURN_PENDING:'Chờ chuyển hoàn',RETURNING:'Đang chuyển hoàn',RETURN_RETRY:'Chờ chuyển hoàn lại',
  RETURNED:'Đã chuyển hoàn',CANCELLED:'Đã hủy'};

export const alertLabels={failed:'Giao thất bại chưa xử lý',returnPending:'Đang chờ/chuyển hoàn',late:'Quá hạn'} as const;
