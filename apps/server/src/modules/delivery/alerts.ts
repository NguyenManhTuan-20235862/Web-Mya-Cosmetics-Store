import {sql} from 'kysely';
import {z} from 'zod';

export const shipmentAlert=z.enum(['failed','returnPending','late']);
export type ShipmentAlert=z.infer<typeof shipmentAlert>;

/** The overview counters and directory/export drilldowns share the exact backlog predicates. */
export function alertCondition(alert:ShipmentAlert,asOf:Date) {
  switch(alert){
    case 'failed':return sql`s.state in ('DELIVERY_RETRY','RETURN_PENDING','RETURNING','RETURN_RETRY')`;
    case 'returnPending':return sql`s.state in ('RETURN_PENDING','RETURNING','RETURN_RETRY')`;
    case 'late':return sql`s.state not in ('DELIVERED','RETURNED','CANCELLED') and s.expected_at<${asOf}`;
  }
}
