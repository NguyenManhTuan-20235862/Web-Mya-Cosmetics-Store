import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql`
    create table store_logo_assets (
      id uuid primary key,
      content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
      byte_size integer not null check (byte_size between 1 and 2097152),
      sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
      ready boolean not null default false,
      created_at timestamptz not null default now()
    );
    alter table store_profile add column logo_asset_id uuid references store_logo_assets(id);
    alter table documents add column brand_logo_asset_id uuid references store_logo_assets(id),
      add constraint document_brand_logo_matches_snapshot check (
        ((snapshot #>> '{storeBrand,logoAssetId}')::uuid) is not distinct from brand_logo_asset_id
      );
  `.execute(db);
}

export async function down(db: Kysely<unknown>) {
  await sql`
    lock table store_profile,documents,store_logo_assets in access exclusive mode;
    do $$ begin
      if exists (select 1 from store_logo_assets) or exists (select 1 from documents where snapshot ? 'storeBrand') then
        raise exception 'Cannot remove stored logo assets or document branding';
      end if;
    end $$;
    alter table documents drop constraint document_brand_logo_matches_snapshot, drop column brand_logo_asset_id;
    alter table store_profile drop column logo_asset_id;
    drop table store_logo_assets;
  `.execute(db);
}
