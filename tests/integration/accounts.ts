import { randomUUID } from 'node:crypto';
import type { makeDb } from '../../apps/server/src/platform/db.js';

// Test capabilities only. Production Staff accounts start with no permissions.
const access = {
  ADMIN: [],
  EDITOR: ['product.view', 'product.create', 'product.edit', 'product.saleprice.view', 'price.edit',
    'supplier.view', 'product.ledger.view', 'purchase.view', 'purchase.create', 'purchase.complete', 'purchase.print'],
  READER: ['product.view', 'product.saleprice.view'],
  AUDITOR: ['product.view', 'product.ledger.view', 'purchase.view', 'purchase.view.others', 'purchase.print'],
  NONE: [],
};

export type Profile = keyof typeof access;
export async function testAccount(db: ReturnType<typeof makeDb>, profile: Profile, issuer = 'integration') {
  if (profile === 'ADMIN') {
    const owner = await db.selectFrom('users').select('id').where('role', '=', 'ADMIN').executeTakeFirst();
    if (owner) return owner;
  }
  const user = await db.insertInto('users').values({ issuer, subject: randomUUID(), display_name: profile,
    role: profile === 'ADMIN' ? 'ADMIN' : 'STAFF' }).returning('id').executeTakeFirstOrThrow();
  const codes = access[profile];
  if (codes.length) await db.insertInto('user_permissions').values(codes.map(permission_code => ({
    user_id: user.id, permission_code,
  }))).execute();
  return user;
}
