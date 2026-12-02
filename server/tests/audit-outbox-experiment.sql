-- Local comparison only. This is not an application migration.
create table app_private.audit_outbox (like public.tenant_admin_actions including defaults including constraints);
alter table app_private.audit_outbox add primary key(id),
  add foreign key(tenant_id) references public.tenants(id) on delete restrict,
  add foreign key(target_user_id) references public.user_accounts(user_id) on delete restrict,
  add foreign key(created_by) references public.user_accounts(user_id) on delete restrict,
  add foreign key(action) references app_private.account_action_types(code);
create index audit_outbox_operation on app_private.audit_outbox(operation_id);
create table app_private.audit_outbox_batches (
  operation_id uuid primary key,
  available_at timestamptz not null default clock_timestamp(),
  failures integer not null default 0
);
alter table app_private.audit_outbox enable row level security;
alter table app_private.audit_outbox_batches enable row level security;
revoke all on app_private.audit_outbox,app_private.audit_outbox_batches from public,anon,authenticated,service_role,ct_api;
grant insert(tenant_id,target_user_id,action,categories,details,reason,content_key) on app_private.audit_outbox to ct_api;
create policy queue_scope on app_private.audit_outbox for insert to ct_api
  with check(tenant_id=app_private.command_scope());
create trigger attribute_command before insert on app_private.audit_outbox for each row execute function app_private.attribute_command();
create trigger validate_command_details before insert on app_private.audit_outbox for each row execute function app_private.validate_command_details();

create function app_private.register_audit_outbox_batch() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into app_private.audit_outbox_batches(operation_id) values(new.operation_id) on conflict do nothing;
  return new;
end $$;
revoke all on function app_private.register_audit_outbox_batch() from public,anon,authenticated,service_role,ct_api;
create trigger register_batch after insert on app_private.audit_outbox for each row execute function app_private.register_audit_outbox_batch();

create function app_private.publish_audit_outbox_batch()
returns table(status text, event_count integer, lag_ms double precision, failure_code text)
language plpgsql security definer set search_path='' as $$
declare batch uuid; published integer; lag double precision;
begin
  select b.operation_id into batch from app_private.audit_outbox_batches b
    where b.available_at<=clock_timestamp() order by b.available_at,b.operation_id for update skip locked limit 1;
  if batch is null then return query select 'idle'::text,0,0::double precision,null::text; return; end if;
  begin
    insert into public.tenant_admin_actions(id,tenant_id,action,target_user_id,content_key,created_at,created_by,operation_id,details,reason,categories)
      select id,tenant_id,action,target_user_id,content_key,created_at,created_by,operation_id,details,reason,categories
      from app_private.audit_outbox where operation_id=batch;
    get diagnostics published = row_count;
    select max(extract(epoch from clock_timestamp()-created_at)*1000)::double precision into lag
      from app_private.audit_outbox where operation_id=batch;
    delete from app_private.audit_outbox where operation_id=batch;
    delete from app_private.audit_outbox_batches where operation_id=batch;
    return query select 'published'::text,published,lag,null::text;
  exception when others then
    update app_private.audit_outbox_batches b set failures=b.failures+1,
      available_at=clock_timestamp()+make_interval(secs=>least(30,power(2,least(b.failures,5))::integer))
      where b.operation_id=batch;
    return query select 'failed'::text,0,0::double precision,sqlstate::text;
  end;
end $$;
revoke all on function app_private.publish_audit_outbox_batch() from public,anon,authenticated,service_role,ct_api;
grant execute on function app_private.publish_audit_outbox_batch() to ct_audit_bench_worker;
grant usage on schema app_private to ct_audit_bench_worker;
