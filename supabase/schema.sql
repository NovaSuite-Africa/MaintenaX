-- =============================================================================
-- MaintenaX (NovaSuite Africa) — Schéma de Base de Données Multi-Tenant Supabase
-- PostgreSQL 15+ / Supabase Auth + Row-Level Security (RLS)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 0. FONCTION UTILITAIRE DE TIMESTAMPS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. COMPANIES (Racine Multi-Tenant)
-- -----------------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  legal_name text,
  tax_id text,
  country_code char(2) not null default 'SN',
  currency char(3) not null default 'XOF',
  timezone text not null default 'Africa/Dakar',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_companies_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. ROLES (Modèle RBAC : rôles système globaux + rôles personnalisés par entreprise)
-- -----------------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  permissions jsonb not null default '[]'::jsonb check (jsonb_typeof(permissions) = 'array'),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_roles_system_scope check (
    (is_system = true and company_id is null) or
    (is_system = false and company_id is not null)
  )
);

create unique index uq_roles_system_code
  on public.roles(code) where company_id is null;

create unique index uq_roles_company_code
  on public.roles(company_id, code) where company_id is not null;

create index idx_roles_company_id on public.roles(company_id);

create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. USERS (Profils utilisateurs rattachés à auth.users, une entreprise et un rôle)
-- -----------------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete restrict,
  email text not null,
  full_name text not null,
  phone text,
  job_title text,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_users_company_email unique (company_id, email),
  constraint uq_users_id_company unique (id, company_id)
);

create index idx_users_company_id on public.users(company_id);
create index idx_users_role_id on public.users(role_id);

create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. CLIENTS (Clients B2B / Sites industriels gérés par l'entreprise locataire)
-- -----------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  industry text,
  contact_name text,
  contact_email text,
  contact_phone text,
  address text,
  city text,
  country_code char(2) not null default 'SN',
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_clients_company_code unique (company_id, code),
  constraint uq_clients_id_company unique (id, company_id)
);

create index idx_clients_company_id on public.clients(company_id);

create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. EQUIPMENTS (Actifs industriels hiérarchiques isolés par entreprise)
-- -----------------------------------------------------------------------------
create table public.equipments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid,
  parent_equipment_id uuid,
  asset_tag text not null,
  name text not null,
  category text not null,
  manufacturer text,
  model text,
  serial_number text,
  location text,
  criticality text not null default 'medium' check (criticality in ('low', 'medium', 'high', 'critical')),
  status text not null default 'operational' check (
    status in ('operational', 'degraded', 'under_maintenance', 'out_of_service', 'decommissioned')
  ),
  installed_at date,
  warranty_expires_at date,
  meter_reading numeric(12,2) not null default 0 check (meter_reading >= 0),
  meter_unit text default 'hours',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_equipments_company_tag unique (company_id, asset_tag),
  constraint uq_equipments_id_company unique (id, company_id),
  constraint fk_equipments_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null,
  constraint fk_equipments_parent_same_company
    foreign key (parent_equipment_id, company_id) references public.equipments(id, company_id) on delete set null
);

create index idx_equipments_company_id on public.equipments(company_id);
create index idx_equipments_client_id on public.equipments(company_id, client_id);
create index idx_equipments_parent_id on public.equipments(company_id, parent_equipment_id);

create trigger trg_equipments_updated_at
  before update on public.equipments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. CONTRACTS (Contrats SLA & maintenance préventive clients)
-- -----------------------------------------------------------------------------
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null,
  contract_number text not null,
  title text not null,
  contract_type text not null check (contract_type in ('preventive', 'corrective', 'full_service', 'sla')),
  status text not null default 'draft' check (status in ('draft', 'active', 'suspended', 'expired', 'terminated')),
  starts_at date not null,
  ends_at date not null,
  sla_response_hours integer check (sla_response_hours > 0),
  sla_resolution_hours integer check (sla_resolution_hours > 0),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'quarterly', 'annual', 'one_off')),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  currency char(3) not null default 'XOF',
  auto_renew boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_contracts_dates check (ends_at >= starts_at),
  constraint uq_contracts_company_number unique (company_id, contract_number),
  constraint uq_contracts_id_company unique (id, company_id),
  constraint fk_contracts_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete restrict
);

create index idx_contracts_company_id on public.contracts(company_id);
create index idx_contracts_client_id on public.contracts(company_id, client_id);

create trigger trg_contracts_updated_at
  before update on public.contracts
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. INTERVENTIONS (Ordres de travail curatifs, préventifs et inspections)
-- -----------------------------------------------------------------------------
create table public.interventions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  reference text not null,
  client_id uuid,
  equipment_id uuid not null,
  contract_id uuid,
  assigned_technician_id uuid,
  created_by_user_id uuid not null,
  intervention_type text not null check (
    intervention_type in ('corrective', 'preventive', 'inspection', 'calibration', 'emergency')
  ),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'open' check (
    status in ('open', 'scheduled', 'in_progress', 'on_hold', 'completed', 'cancelled')
  ),
  title text not null,
  description text,
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_interventions_company_ref unique (company_id, reference),
  constraint uq_interventions_id_company unique (id, company_id),
  constraint fk_interventions_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null,
  constraint fk_interventions_equipment_same_company
    foreign key (equipment_id, company_id) references public.equipments(id, company_id) on delete restrict,
  constraint fk_interventions_contract_same_company
    foreign key (contract_id, company_id) references public.contracts(id, company_id) on delete set null,
  constraint fk_interventions_tech_same_company
    foreign key (assigned_technician_id, company_id) references public.users(id, company_id) on delete set null,
  constraint fk_interventions_creator_same_company
    foreign key (created_by_user_id, company_id) references public.users(id, company_id) on delete restrict
);

create index idx_interventions_company_status on public.interventions(company_id, status);
create index idx_interventions_equipment on public.interventions(company_id, equipment_id);
create index idx_interventions_technician on public.interventions(company_id, assigned_technician_id);

create trigger trg_interventions_updated_at
  before update on public.interventions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. INVENTORY (Stocks & pièces détachées par entreprise)
-- -----------------------------------------------------------------------------
create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  compatible_equipment_id uuid,
  sku text not null,
  name text not null,
  category text,
  warehouse_location text,
  unit text not null default 'unit',
  quantity_on_hand numeric(12,2) not null default 0 check (quantity_on_hand >= 0),
  minimum_threshold numeric(12,2) not null default 0 check (minimum_threshold >= 0),
  unit_cost_cents bigint not null default 0 check (unit_cost_cents >= 0),
  currency char(3) not null default 'XOF',
  supplier_name text,
  last_restocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_inventory_company_sku unique (company_id, sku),
  constraint uq_inventory_id_company unique (id, company_id),
  constraint fk_inventory_equipment_same_company
    foreign key (compatible_equipment_id, company_id) references public.equipments(id, company_id) on delete set null
);

create index idx_inventory_company_id on public.inventory(company_id);

create trigger trg_inventory_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. INVOICES (Facturation client rattachée aux contrats et interventions)
-- -----------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null,
  contract_id uuid,
  intervention_id uuid,
  invoice_number text not null,
  status text not null default 'draft' check (
    status in ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'void')
  ),
  issued_at date,
  due_at date,
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  total_cents bigint generated always as (subtotal_cents + tax_cents) stored,
  currency char(3) not null default 'XOF',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_invoices_company_number unique (company_id, invoice_number),
  constraint uq_invoices_id_company unique (id, company_id),
  constraint fk_invoices_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete restrict,
  constraint fk_invoices_contract_same_company
    foreign key (contract_id, company_id) references public.contracts(id, company_id) on delete set null,
  constraint fk_invoices_intervention_same_company
    foreign key (intervention_id, company_id) references public.interventions(id, company_id) on delete set null
);

create index idx_invoices_company_status on public.invoices(company_id, status);
create index idx_invoices_client on public.invoices(company_id, client_id);

create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. SUBSCRIPTIONS (Abonnement SaaS de l'entreprise à MaintenaX)
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  plan_code text not null check (plan_code in ('starter', 'growth', 'enterprise')),
  status text not null default 'trialing' check (
    status in ('trialing', 'active', 'past_due', 'canceled', 'paused')
  ),
  billing_interval text not null default 'monthly' check (billing_interval in ('monthly', 'annual')),
  price_cents bigint not null default 0 check (price_cents >= 0),
  currency char(3) not null default 'XOF',
  seat_limit integer not null default 5 check (seat_limit > 0),
  equipment_limit integer not null default 100 check (equipment_limit > 0),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null,
  trial_ends_at timestamptz,
  external_provider text check (external_provider in ('stripe', 'paystack', 'flutterwave', 'wave', 'manual')),
  external_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_subscriptions_id_company unique (id, company_id)
);

create index idx_subscriptions_company_id on public.subscriptions(company_id);

create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. PAYMENTS (Encaissements factures clients et paiements d'abonnements SaaS)
-- -----------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid,
  subscription_id uuid,
  recorded_by_user_id uuid,
  payment_reference text not null,
  direction text not null default 'inbound_client' check (
    direction in ('inbound_client', 'saas_subscription')
  ),
  method text not null check (method in ('bank_transfer', 'mobile_money', 'card', 'cash', 'check')),
  provider text,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  amount_cents bigint not null check (amount_cents > 0),
  currency char(3) not null default 'XOF',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_payments_target check (
    (invoice_id is not null and subscription_id is null) or
    (invoice_id is null and subscription_id is not null)
  ),
  constraint uq_payments_company_ref unique (company_id, payment_reference),
  constraint fk_payments_invoice_same_company
    foreign key (invoice_id, company_id) references public.invoices(id, company_id) on delete restrict,
  constraint fk_payments_subscription_same_company
    foreign key (subscription_id, company_id) references public.subscriptions(id, company_id) on delete restrict,
  constraint fk_payments_user_same_company
    foreign key (recorded_by_user_id, company_id) references public.users(id, company_id) on delete set null
);

create index idx_payments_company_id on public.payments(company_id);
create index idx_payments_invoice_id on public.payments(company_id, invoice_id);
create index idx_payments_subscription_id on public.payments(company_id, subscription_id);

create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 12. NOTIFICATIONS (Alertes temps réel & multi-canal isolées par destinataire)
-- -----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  recipient_user_id uuid not null,
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'sms', 'push', 'whatsapp')),
  category text not null check (
    category in ('intervention', 'preventive', 'inventory_alert', 'contract', 'billing', 'system')
  ),
  title text not null,
  body text not null,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint fk_notifications_recipient_same_company
    foreign key (recipient_user_id, company_id) references public.users(id, company_id) on delete cascade
);

create index idx_notifications_recipient_unread
  on public.notifications(company_id, recipient_user_id, read_at)
  where read_at is null;

-- =============================================================================
-- FONCTIONS DE SÉCURITÉ MULTI-TENANT & RBAC (SECURITY DEFINER SANS RÉCURSION)
-- =============================================================================

create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.company_id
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
        r.code = 'tenant_admin'
        or r.permissions ? required_permission
      )
  );
$$;

revoke all on function public.current_company_id() from public;
grant execute on function public.current_company_id() to authenticated;

revoke all on function public.has_permission(text) from public;
grant execute on function public.has_permission(text) to authenticated;

-- =============================================================================
-- ACTIVATION ROW-LEVEL SECURITY (RLS) SUR LES 12 TABLES
-- =============================================================================

alter table public.companies enable row level security;
alter table public.roles enable row level security;
alter table public.users enable row level security;
alter table public.clients enable row level security;
alter table public.equipments enable row level security;
alter table public.contracts enable row level security;
alter table public.interventions enable row level security;
alter table public.inventory enable row level security;
alter table public.invoices enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : COMPANIES
-- -----------------------------------------------------------------------------
create policy "companies_select_own"
  on public.companies for select to authenticated
  using (id = public.current_company_id());

create policy "companies_update_admin"
  on public.companies for update to authenticated
  using (id = public.current_company_id() and public.has_permission('company:manage'))
  with check (id = public.current_company_id() and public.has_permission('company:manage'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : ROLES
-- -----------------------------------------------------------------------------
create policy "roles_select_system_or_company"
  on public.roles for select to authenticated
  using (company_id is null or company_id = public.current_company_id());

create policy "roles_manage_custom_company"
  on public.roles for all to authenticated
  using (
    company_id = public.current_company_id()
    and is_system = false
    and public.has_permission('roles:manage')
  )
  with check (
    company_id = public.current_company_id()
    and is_system = false
    and public.has_permission('roles:manage')
  );

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : USERS
-- -----------------------------------------------------------------------------
create policy "users_select_same_company"
  on public.users for select to authenticated
  using (company_id = public.current_company_id());

create policy "users_insert_admin"
  on public.users for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('users:manage'));

create policy "users_update_self_or_admin"
  on public.users for update to authenticated
  using (
    company_id = public.current_company_id()
    and (id = auth.uid() or public.has_permission('users:manage'))
  )
  with check (
    company_id = public.current_company_id()
    and (id = auth.uid() or public.has_permission('users:manage'))
  );

create policy "users_delete_admin"
  on public.users for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('users:manage'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : CLIENTS
-- -----------------------------------------------------------------------------
create policy "clients_select_company"
  on public.clients for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('clients:read'));

create policy "clients_write_company"
  on public.clients for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('clients:write'));

create policy "clients_update_company"
  on public.clients for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('clients:write'))
  with check (company_id = public.current_company_id() and public.has_permission('clients:write'));

create policy "clients_delete_company"
  on public.clients for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('clients:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : EQUIPMENTS
-- -----------------------------------------------------------------------------
create policy "equipments_select_company"
  on public.equipments for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('equipments:read'));

create policy "equipments_insert_company"
  on public.equipments for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('equipments:write'));

create policy "equipments_update_company"
  on public.equipments for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('equipments:write'))
  with check (company_id = public.current_company_id() and public.has_permission('equipments:write'));

create policy "equipments_delete_company"
  on public.equipments for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('equipments:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : CONTRACTS
-- -----------------------------------------------------------------------------
create policy "contracts_select_company"
  on public.contracts for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('contracts:read'));

create policy "contracts_insert_company"
  on public.contracts for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('contracts:write'));

create policy "contracts_update_company"
  on public.contracts for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('contracts:write'))
  with check (company_id = public.current_company_id() and public.has_permission('contracts:write'));

create policy "contracts_delete_company"
  on public.contracts for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('contracts:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : INTERVENTIONS
-- -----------------------------------------------------------------------------
create policy "interventions_select_company"
  on public.interventions for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('interventions:read'));

create policy "interventions_insert_company"
  on public.interventions for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('interventions:write'));

create policy "interventions_update_company"
  on public.interventions for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('interventions:write'))
  with check (company_id = public.current_company_id() and public.has_permission('interventions:write'));

create policy "interventions_delete_company"
  on public.interventions for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('interventions:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : INVENTORY
-- -----------------------------------------------------------------------------
create policy "inventory_select_company"
  on public.inventory for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('inventory:read'));

create policy "inventory_insert_company"
  on public.inventory for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('inventory:write'));

create policy "inventory_update_company"
  on public.inventory for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('inventory:write'))
  with check (company_id = public.current_company_id() and public.has_permission('inventory:write'));

create policy "inventory_delete_company"
  on public.inventory for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('inventory:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : INVOICES
-- -----------------------------------------------------------------------------
create policy "invoices_select_company"
  on public.invoices for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('invoices:read'));

create policy "invoices_insert_company"
  on public.invoices for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('invoices:write'));

create policy "invoices_update_company"
  on public.invoices for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('invoices:write'))
  with check (company_id = public.current_company_id() and public.has_permission('invoices:write'));

create policy "invoices_delete_company"
  on public.invoices for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('invoices:delete'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : SUBSCRIPTIONS (Lecture admin/billing ; mutations via service_role)
-- -----------------------------------------------------------------------------
create policy "subscriptions_select_company"
  on public.subscriptions for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('billing:read'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : PAYMENTS
-- -----------------------------------------------------------------------------
create policy "payments_select_company"
  on public.payments for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('payments:read'));

create policy "payments_insert_company"
  on public.payments for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('payments:write'));

create policy "payments_update_company"
  on public.payments for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('payments:write'))
  with check (company_id = public.current_company_id() and public.has_permission('payments:write'));

-- -----------------------------------------------------------------------------
-- POLITIQUES RLS : NOTIFICATIONS (Isolation stricte par entreprise ET destinataire)
-- -----------------------------------------------------------------------------
create policy "notifications_select_recipient"
  on public.notifications for select to authenticated
  using (
    company_id = public.current_company_id()
    and recipient_user_id = auth.uid()
  );

create policy "notifications_update_read_recipient"
  on public.notifications for update to authenticated
  using (
    company_id = public.current_company_id()
    and recipient_user_id = auth.uid()
  )
  with check (
    company_id = public.current_company_id()
    and recipient_user_id = auth.uid()
  );

create policy "notifications_insert_company"
  on public.notifications for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and public.has_permission('notifications:send')
  );

create policy "notifications_delete_recipient"
  on public.notifications for delete to authenticated
  using (
    company_id = public.current_company_id()
    and recipient_user_id = auth.uid()
  );
