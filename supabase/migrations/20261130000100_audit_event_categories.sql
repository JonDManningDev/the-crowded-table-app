begin;

lock table public.tenant_admin_actions, app_private.tenant_admin_action_categories in access exclusive mode;

alter table public.tenant_admin_actions add column categories text[];
alter table public.tenant_admin_actions disable trigger immutable_audit;
update public.tenant_admin_actions a
set categories = case
  when exists (select from app_private.tenant_admin_action_categories c where c.action_id=a.id)
    then array(select c.category from app_private.tenant_admin_action_categories c where c.action_id=a.id order by c.category)
  when a.action in ('tenants.insert','tenants.delete','tenants.archive','tenants.restore')
    then array['community_lifecycle']
  when a.action in ('tenants.update','tenant_settings.insert','tenant_settings.update','tenant_settings.delete',
    'tenant_website_content_overrides.insert','tenant_website_content_overrides.update','tenant_website_content_overrides.delete')
    then array['community_configuration']
end;
alter table public.tenant_admin_actions enable trigger immutable_audit;

-- Fail the migration on any unexpected unclassified legacy action.
alter table public.tenant_admin_actions alter column categories set not null;
alter table public.tenant_admin_actions add constraint audit_categories_valid check (
  array_ndims(categories)=1 and cardinality(categories)>0
  and array_position(categories,null) is null
  and categories <@ array['community_account','staff_account','community_lifecycle','community_configuration']
  and cardinality(categories) =
    ('community_account'=any(categories))::int + ('staff_account'=any(categories))::int
    + ('community_lifecycle'=any(categories))::int + ('community_configuration'=any(categories))::int
);
grant select(categories), insert(categories) on public.tenant_admin_actions to ct_api;
drop table app_private.tenant_admin_action_categories;

commit;
