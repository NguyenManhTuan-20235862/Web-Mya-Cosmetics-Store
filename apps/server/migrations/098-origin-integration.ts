import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    alter table users add constraint origin_technical_actor_inactive check
      (issuer <> 'urn:mya:origin-service' or (not active and role = 'STAFF' and username is null));
    create function protect_origin_actor() returns trigger language plpgsql as $$
    begin
      if old.issuer = 'urn:mya:origin-service' and (new.issuer <> old.issuer or new.subject <> old.subject) then
        raise exception 'Technical actor identity is immutable';
      end if;
      return new;
    end $$;
    create trigger origin_actor_guard before update on users for each row execute function protect_origin_actor();
    create table origin_integration_clients (
      id uuid primary key default gen_random_uuid(), issuer text not null, client_id text not null,
      subject text not null, actor_id uuid not null unique references users(id), enabled boolean not null default false,
      unique(issuer,client_id), unique(issuer,subject)
    );
    create function check_origin_actor() returns trigger language plpgsql as $$
    begin
      if not exists(select 1 from users where id=new.actor_id and issuer='urn:mya:origin-service' and not active) then
        raise exception 'Invalid technical actor';
      end if;
      return new;
    end $$;
    create trigger origin_client_actor before insert or update on origin_integration_clients for each row execute function check_origin_actor();
    create table origin_integration_settings (
      singleton boolean primary key default true check(singleton),
      warehouse_id uuid references warehouses(id), low_stock_threshold integer not null default 5 check(low_stock_threshold>=0),
      enabled boolean not null default false, version bigint not null default 1 check(version>0)
    );
    insert into origin_integration_settings default values;
    create function origin_settings_version() returns trigger language plpgsql as $$
    begin
      if (new.warehouse_id,new.low_stock_threshold,new.enabled) is distinct from (old.warehouse_id,old.low_stock_threshold,old.enabled) then
        new.version=old.version+1;
      else new.version=old.version;
      end if;
      return new;
    end $$;
    create trigger origin_settings_revision before update on origin_integration_settings for each row execute function origin_settings_version();
    create table origin_product_mappings (
      origin_variant_id text primary key check(length(origin_variant_id) between 1 and 80),
      store_product_id uuid not null unique, created_at timestamptz not null default now()
    );
    create table origin_order_mappings (
      client_id uuid not null references origin_integration_clients(id), origin_order_id text not null check(origin_order_id ~ '^[A-Za-z0-9._:-]{1,80}$'),
      booking_id uuid not null unique references bookings(id), created_at timestamptz not null default now(),
      primary key(client_id,origin_order_id)
    );
    create table origin_idempotency_keys (
      client_id uuid not null references origin_integration_clients(id), request_key uuid not null,
      operation text not null check(operation in ('CREATE_ORDER','CANCEL_ORDER')),
      input_hash text not null check(input_hash ~ '^[a-f0-9]{64}$'), response jsonb not null,
      created_at timestamptz not null default now(), primary key(client_id,request_key)
    );
    create table origin_aggregate_versions (
      aggregate_kind text not null check(aggregate_kind in ('catalog','order')), aggregate_id uuid not null,
      version bigint not null check(version>0), primary key(aggregate_kind,aggregate_id)
    );
    create table origin_outbox (
      event_id uuid primary key default gen_random_uuid(),
      aggregate_kind text not null check(aggregate_kind in ('catalog','order')), aggregate_id uuid not null,
      version bigint not null check(version>0), event_type text not null,
      client_id uuid references origin_integration_clients(id), reason text not null, projection jsonb not null,
      occurred_at timestamptz not null default clock_timestamp(), sequence bigint unique, published_at timestamptz,
      unique(aggregate_kind,aggregate_id,version),
      check ((aggregate_kind='catalog' and client_id is null and event_type in ('catalog.changed','catalog.tombstone'))
        or (aggregate_kind='order' and client_id is not null and event_type='order.changed')),
      check ((sequence is null)=(published_at is null)), check(sequence>0)
    );
    create index origin_outbox_pending on origin_outbox(occurred_at,event_id) where sequence is null;
    create table origin_relay_state (singleton boolean primary key default true check(singleton), high_watermark bigint not null default 0 check(high_watermark>=0));
    insert into origin_relay_state default values;
    create table origin_rate_limits (
      client_id uuid not null references origin_integration_clients(id), bucket text not null check(bucket in ('catalog','orders','reconcile')),
      tokens numeric not null check(tokens>=0), updated_at timestamptz not null,
      primary key(client_id,bucket)
    );
  `.execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql`
    lock table origin_integration_clients, origin_product_mappings, origin_order_mappings, origin_idempotency_keys, origin_outbox, origin_aggregate_versions, origin_integration_settings in access exclusive mode;
    do $$ begin
      if exists(select 1 from origin_integration_clients) or exists(select 1 from origin_product_mappings)
        or exists(select 1 from origin_order_mappings) or exists(select 1 from origin_idempotency_keys)
        or exists(select 1 from origin_outbox) or exists(select 1 from origin_aggregate_versions)
        or exists(select 1 from origin_integration_settings where enabled or warehouse_id is not null or low_stock_threshold<>5)
        then raise exception 'Cannot discard populated Origin integration history'; end if;
    end $$;
    drop table origin_rate_limits,origin_outbox,origin_aggregate_versions,origin_relay_state,origin_idempotency_keys,origin_order_mappings,origin_product_mappings,origin_integration_settings,origin_integration_clients;
    drop function check_origin_actor();
    drop function origin_settings_version();
    drop trigger origin_actor_guard on users;
    drop function protect_origin_actor();
    alter table users drop constraint origin_technical_actor_inactive;
  `.execute(db);
}
