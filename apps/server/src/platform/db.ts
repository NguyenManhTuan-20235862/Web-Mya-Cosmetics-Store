import { Kysely, PostgresDialect, type Generated, type ColumnType } from 'kysely';
import pg from 'pg';

type Timestamp = ColumnType<Date, Date | undefined, Date>;
type Json = ColumnType<unknown, string, string>;
export interface Schema {
  warehouses: { id: Generated<string>; code: string; name: string; active: Generated<boolean> };
  users: { id: Generated<string>; issuer: string; subject: string; display_name: string; role: Role; active: Generated<boolean> };
  sessions: { token_hash: string; user_id: string; expires_at: Date };
  oidc_flows: { state_hash: string; verifier: string; nonce: string; expires_at: Date };
  units: { id: Generated<string>; name: string; normalized_name: string };
  product_groups: { id: Generated<string>; name: string; created_at: Timestamp };
  products: { id: Generated<string>; sku: string; name: string; product_group_id: string | null; base_unit_id: string | null; active: Generated<boolean>; created_at: Timestamp;
    barcode: Generated<string | null>; sale_price_vnd: Generated<string | null>; variant_key: Generated<string | null>;
    description: Generated<string>; order_note: Generated<string>; invoice_note: Generated<string>;
    min_stock: Generated<number>; max_stock: Generated<number> };
  product_attributes: { id: Generated<string>; name: string; normalized_name: string };
  product_variant_values: { product_id: string; attribute_id: string; value: string };
  stock_balances: { warehouse_id: string; product_id: string; on_hand: Generated<number>; reserved: Generated<number>; version: Generated<number> };
  purchase_receipts: { id: Generated<string>; code: string; status: 'DRAFT' | 'COMPLETED'; warehouse_id: string; supplier_name: string; note: string; created_by: string; created_at: Timestamp; completed_at: Date | null };
  purchase_receipt_lines: { id: Generated<string>; receipt_id: string; product_id: string; sku_snapshot: string; name_snapshot: string; quantity: number; unit_price_minor: string };
  stock_movements: { id: Generated<string>; warehouse_id: string; product_id: string; receipt_line_id: string; kind: 'RECEIPT'; delta: number; quantity_before: number; quantity_after: number; occurred_at: Timestamp };
  documents: { id: Generated<string>; receipt_id: string; snapshot: Json; status: 'PENDING' | 'READY' | 'FAILED'; object_key: string | null; sha256: string | null; created_at: Timestamp };
  jobs: { id: Generated<string>; document_id: string; status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED'; attempts: Generated<number>; run_at: Timestamp; lease_until: Date | null; claim_token: string | null; last_error: string | null };
  product_list_column_preferences: { user_id: string; visible_columns: string[] };
  product_favorites: { user_id: string; product_id: string };
  audit_logs: { id: Generated<string>; actor_id: string; action: string; entity_id: string; details: Json; created_at: Timestamp };
}
export type Role = 'ADMIN' | 'WAREHOUSE' | 'ORDERS' | 'ACCOUNTING';
export const makeDb = (connectionString: string) =>
  new Kysely<Schema>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString, max: 10, connectionTimeoutMillis: 5_000 }) }) });
