-- =============================================================================
-- MaintenaX (NovaSuite Africa) — Extension Auth & RBAC (5 Rôles Officiels)
-- Complète supabase/schema.sql avec les rôles système, client_id et fonctions Auth
-- =============================================================================

-- 1. Ajout du rattachement optionnel client_id sur public.users pour le rôle Client
alter table public.users
  add column if not exists client_id uuid;

alter table public.users
  drop constraint if exists fk_users_client_same_company;

alter table public.users
  add constraint fk_users_client_same_company
  foreign key (client_id, company_id)
  references public.clients(id, company_id)
  on delete set null;

create index if not exists idx_users_client_id
  on public.users(company_id, client_id)
  where client_id is not null;

-- 2. Seed idempotent des 5 rôles officiels MaintenaX
insert into public.roles (company_id, code, name, description, permissions, is_system)
values
  (
    null,
    'super_admin',
    'Super Admin NovaSuite',
    'Opérateur plateforme NovaSuite Africa : gestion globale des entreprises clientes et abonnements SaaS.',
    '[
      "platform:manage",
      "companies:read",
      "companies:write",
      "companies:suspend",
      "subscriptions:read",
      "subscriptions:manage",
      "roles:read",
      "roles:manage",
      "users:read",
      "users:manage",
      "payments:read",
      "notifications:send"
    ]'::jsonb,
    true
  ),
  (
    null,
    'company_admin',
    'Admin Entreprise',
    'Administrateur principal d’une entreprise locataire : accès complet aux équipes, clients, contrats, actifs et facturation.',
    '[
      "company:manage",
      "roles:read",
      "roles:manage",
      "users:read",
      "users:manage",
      "clients:read",
      "clients:write",
      "clients:delete",
      "equipments:read",
      "equipments:write",
      "equipments:delete",
      "equipments:update_meter",
      "interventions:read",
      "interventions:write",
      "interventions:assign",
      "interventions:execute",
      "interventions:close",
      "interventions:delete",
      "contracts:read",
      "contracts:write",
      "contracts:delete",
      "invoices:read",
      "invoices:write",
      "invoices:delete",
      "payments:read",
      "payments:write",
      "subscriptions:read",
      "subscriptions:manage",
      "inventory:read",
      "inventory:write",
      "inventory:consume",
      "inventory:delete",
      "notifications:send"
    ]'::jsonb,
    true
  ),
  (
    null,
    'technical_manager',
    'Responsable Technique',
    'Superviseur maintenance : pilote les équipements, affecte les interventions, suit les contrats SLA et les stocks.',
    '[
      "users:read",
      "clients:read",
      "clients:write",
      "equipments:read",
      "equipments:write",
      "equipments:delete",
      "equipments:update_meter",
      "interventions:read",
      "interventions:write",
      "interventions:assign",
      "interventions:close",
      "contracts:read",
      "contracts:write",
      "inventory:read",
      "inventory:write",
      "notifications:send"
    ]'::jsonb,
    true
  ),
  (
    null,
    'technician',
    'Technicien',
    'Intervenant terrain : consulte les équipements assignés, exécute les interventions et consomme les pièces détachées.',
    '[
      "clients:read",
      "equipments:read",
      "equipments:update_meter",
      "interventions:read",
      "interventions:write",
      "interventions:execute",
      "contracts:read",
      "inventory:read",
      "inventory:consume"
    ]'::jsonb,
    true
  ),
  (
    null,
    'client',
    'Client',
    'Accès portail client B2B : consultation limitée à ses propres équipements, demandes d’intervention, contrats et factures.',
    '[
      "equipments:read_own",
      "interventions:read_own",
      "interventions:request",
      "contracts:read_own",
      "invoices:read_own",
      "payments:read_own"
    ]'::jsonb,
    true
  )
on conflict (code) where company_id is null
do update set
  name = excluded.name,
  description = excluded.description,
  permissions = excluded.permissions;

-- 3. Fonctions d'aide Auth & RBAC (SECURITY DEFINER sans récursion)
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.users u
    join public.roles r on r.id = u.role_id
    where u.id = auth.uid()
      and u.is_active = true
      and r.code = 'super_admin'
  );
$$;

create or replace function public.current_client_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.client_id
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
  limit 1;
$$;

create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.users u
    join public.roles r on r.id = u.role_id
    where u.id = auth.uid()
      and u.is_active = true
      and (
        r.code in ('super_admin', 'company_admin')
        or r.permissions ? required_permission
      )
  );
$$;

revoke all on function public.is_super_admin() from public;
grant execute on function public.is_super_admin() to authenticated;

revoke all on function public.current_client_id() from public;
grant execute on function public.current_client_id() to authenticated;

-- 4. Extension des politiques RLS pour Super Admin NovaSuite & rôle Client
create policy "companies_super_admin_all"
  on public.companies for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "subscriptions_super_admin_all"
  on public.subscriptions for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "equipments_client_read_own"
  on public.equipments for select to authenticated
  using (
    company_id = public.current_company_id()
    and client_id = public.current_client_id()
    and public.has_permission('equipments:read_own')
  );

create policy "interventions_client_read_own"
  on public.interventions for select to authenticated
  using (
    company_id = public.current_company_id()
    and client_id = public.current_client_id()
    and public.has_permission('interventions:read_own')
  );

create policy "interventions_client_request"
  on public.interventions for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and client_id = public.current_client_id()
    and public.has_permission('interventions:request')
  );

create policy "contracts_client_read_own"
  on public.contracts for select to authenticated
  using (
    company_id = public.current_company_id()
    and client_id = public.current_client_id()
    and public.has_permission('contracts:read_own')
  );

create policy "invoices_client_read_own"
  on public.invoices for select to authenticated
  using (
    company_id = public.current_company_id()
    and client_id = public.current_client_id()
    and public.has_permission('invoices:read_own')
  );
