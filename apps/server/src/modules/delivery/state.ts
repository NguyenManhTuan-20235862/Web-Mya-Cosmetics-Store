import type {State} from './directory.js';

export const routes:Readonly<Record<State,readonly State[]>>={
  PENDING:['PICKING'],PICKING:['PICKED_UP','PICKUP_RETRY'],PICKUP_RETRY:['PICKING'],
  PICKED_UP:['IN_TRANSIT'],IN_TRANSIT:['DELIVERED','DELIVERY_RETRY','RETURN_PENDING'],DELIVERY_RETRY:['IN_TRANSIT','RETURN_PENDING'],
  DELIVERED:[],RETURN_PENDING:['RETURNING'],RETURNING:['RETURN_RETRY'],RETURN_RETRY:['RETURNING'],
  RETURNED:[],CANCELLED:[],
};
export const beforePickup=(state:State)=>state==='PENDING'||state==='PICKING'||state==='PICKUP_RETRY';
export const requiresReason=(to:State)=>['PICKUP_RETRY','DELIVERY_RETRY','RETURN_PENDING','RETURN_RETRY'].includes(to);
