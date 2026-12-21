import {sql,type Kysely} from 'kysely';

export async function up(db:Kysely<unknown>) {
  await sql`insert into permissions(code) values
    ('report.daily.view'),('report.daily.view.others'),('report.daily.money'),
    ('report.daily.export'),('report.daily.print'),('report.daily.cash')`.execute(db);
}

export async function down(db:Kysely<unknown>) {
  await sql`
    do $$ begin
      if exists(select 1 from user_permissions where permission_code like 'report.daily.%') then
        raise exception 'Revoke report grants explicitly before rolling back';
      end if;
    end $$;
    delete from permissions where code in ('report.daily.view','report.daily.view.others','report.daily.money',
      'report.daily.export','report.daily.print','report.daily.cash')
  `.execute(db);
}
