import { sql, type Transaction } from 'kysely';
import type { Schema } from './db.js';
import { Problem } from './problem.js';

type Prefix = 'SP' | 'PN' | 'THN' | 'KK' | 'DH' | 'HD' | 'TH' | 'VD' | 'PT' | 'PC' | 'KH' | 'NCC' | 'NV' | 'NCD';

async function reserve(trx: Transaction<Schema>, prefix: Prefix, count: number) {
  const row = await trx.updateTable('document_counters')
    .set({ last_number: sql<string>`last_number + ${count}` })
    .where('prefix', '=', prefix)
    .where(sql<boolean>`last_number + ${count} < power(10::numeric, 62)`)
    .returning('last_number').executeTakeFirst();
  if (!row) throw new Problem(409, 'COUNTER_UNAVAILABLE', 'Không thể cấp mã ' + prefix);
  return BigInt(row.last_number);
}

function formatCode(prefix: Prefix, number: bigint) {
  return prefix + number.toString().padStart(6, '0');
}

export async function nextDocumentCode(trx: Transaction<Schema>, prefix: Exclude<Prefix, 'SP'>) {
  return formatCode(prefix, await reserve(trx, prefix, 1));
}

export async function allocateSkus(trx: Transaction<Schema>, inputs: readonly string[]) {
  const manual = new Set(inputs.filter(Boolean));
  const needed = inputs.filter(sku => !sku).length;
  // Serialize manual SP codes with automatic allocations in the same range.
  if (!needed && !inputs.some(sku => /^SP[0-9]{6,}$/.test(sku))) return [...inputs];
  const counter = await trx.selectFrom('document_counters').select('last_number')
    .where('prefix', '=', 'SP').forUpdate().executeTakeFirst();
  if (!counter) throw new Problem(409, 'COUNTER_UNAVAILABLE', 'Không thể cấp mã SP');
  if (!needed) return [...inputs];
  const available: string[] = [];
  const start = BigInt(counter.last_number);
  let cursor = start;
  while (available.length < needed) {
    // Look ahead across blocks of manually assigned codes without consuming unused numbers.
    const count = Math.max(needed - available.length, 64);
    const batch = Array.from({ length: count }, (_, i) => formatCode('SP', cursor + BigInt(i + 1)));
    const taken = await trx.selectFrom('products').select('sku').where('sku', 'in', batch).execute();
    const occupied = new Set(taken.map(row => row.sku));
    for (const code of batch) {
      cursor++;
      if (!manual.has(code) && !occupied.has(code)) available.push(code);
      if (available.length === needed) break;
    }
  }
  await reserve(trx, 'SP', Number(cursor - start));
  let next = 0;
  return inputs.map(sku => sku || available[next++]!);
}
