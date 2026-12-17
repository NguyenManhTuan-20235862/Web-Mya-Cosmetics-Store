import { sql, type Kysely } from 'kysely';
import type { Schema } from '../../platform/db.js';
import { hasPermission, type Access } from '../identity/permissions.js';

export async function canReadBookingDemand(db: Kysely<Schema>, actor: Access, localEnabled: boolean) {
  if (!localEnabled || !hasPermission(actor, 'booking.view') || !hasPermission(actor, 'booking.view.others')) return false;
  const source = await sql<{ ready: boolean }>`
    select to_regclass('bookings') is not null and to_regclass('booking_lines') is not null as ready
  `.execute(db);
  return source.rows[0]?.ready === true;
}

// Only the OPEN business state counts; drafts and cancelled requests reserve no stock.
export const openBookingSums = sql`
  select line.product_id, sum(line.quantity_base)::numeric as booked
  from booking_lines line join bookings booking on booking.id = line.booking_id
  where booking.status = 'OPEN'
  group by line.product_id
`;

export async function lookupBookingDemand(db: Kysely<Schema>, ids: readonly string[]) {
  if (!ids.length) return new Map<string, string>();
  const result = await sql<{ product_id: string; total: string }>`
    select line.product_id, sum(line.quantity_base)::text as total
    from booking_lines line join bookings booking on booking.id = line.booking_id
    where booking.status = 'OPEN' and line.product_id = any(${ids}::uuid[])
    group by line.product_id
  `.execute(db);
  return new Map(result.rows.map(row => [row.product_id, row.total]));
}
