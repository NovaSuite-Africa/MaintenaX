-- =============================================================================
-- MaintenaX (NovaSuite Africa) — Migration Complète Multi-Tenant Supabase (Sécurisée)
-- PostgreSQL 15+ / Supabase Auth + Row-Level Security (RLS) + Triggers d'Intégrité
-- Valeurs par défaut : Guinée, Conakry, GNF, Africa/Conakry.
-- IMPORTANT : Exécuter manuellement dans Supabase SQL Editor sur une base vide.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 0. UTILITAIRES DE TIMESTAMPS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. COMPANIES (Racine multi-tenant + branding + défauts Guinée / GNF / Conakry)
-- -----------------------------------------------------------------------------
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  legal_name text,
  logo_url text,
  signature_data_url text,
  stamp_data_url text,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  website text not null default '',
  country text not null default 'Guinée',
  city text not null default 'Conakry',
  tax_number text not null default '',
  rccm text not null default '',
  language text not null default 'fr' check (language in ('fr', 'en', 'ar', 'pt', 'es')),
  currency char(3) not null default 'GNF' check (currency in ('GNF', 'XOF', 'XAF', 'USD', 'EUR', 'GBP')),
  timezone text not null default 'Africa/Conakry',
  mobile_money jsonb not null default '{
    "orangeMoneyNumber": "",
    "mtnMoMoNumber": "",
    "waveMerchantId": "",
    "bankTransferDetails": ""
  }'::jsonb,
  notification_settings jsonb not null default '{
    "emailEnabled": true,
    "resendFromEmail": "notifications@maintenax.africa",
    "pushEnabled": true,
    "whatsappEnabled": false,
    "whatsappBusinessNumber": "",
    "notifyOnAssignment": true,
    "notifyOnCompletion": true,
    "notifyOnInvoice": true
  }'::jsonb,
  erp_system text not null default 'Aucun' check (erp_system in ('Sage X3', 'QuickBooks Online', 'Odoo ERP', 'Aucun')),
  erp_webhook_url text not null default '',
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_companies_updated_at on public.companies;
create trigger trg_companies_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. ROLES (RBAC : rôles globaux système + rôles personnalisés par entreprise)
-- -----------------------------------------------------------------------------
create table if not exists public.roles (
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
  ),
  -- Empêcher les rôles personnalisés d'usurper un code système privilégié
  constraint chk_roles_reserved_codes check (
    is_system = true
    or lower(trim(code)) not in ('super_admin', 'company_admin', 'technical_manager', 'technician', 'client')
  ),
  -- Empêcher les rôles personnalisés de contenir des permissions plateforme/abonnement
  constraint chk_roles_no_platform_perms check (
    is_system = true
    or not (
      permissions ?| array[
        'platform:manage',
        'companies:read',
        'companies:write',
        'companies:suspend',
        'subscriptions:manage'
      ]
    )
  )
);

create unique index if not exists uq_roles_system_code
  on public.roles(code) where company_id is null;

create unique index if not exists uq_roles_company_code
  on public.roles(company_id, lower(code)) where company_id is not null;

create unique index if not exists uq_roles_id_company
  on public.roles(id, company_id);

create index if not exists idx_roles_company_id on public.roles(company_id);

drop trigger if exists trg_roles_updated_at on public.roles;
create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. PROFILES (Profils utilisateurs 1:1 avec auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  job_title text,
  avatar_url text,
  preferred_language text not null default 'fr' check (preferred_language in ('fr', 'en', 'ar', 'pt', 'es')),
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles(lower(email));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. CLIENTS (Clients B2B / Sites industriels isolés par entreprise)
-- -----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  industry text not null default '',
  city text not null default 'Conakry',
  country text not null default 'Guinée',
  address text not null default '',
  tax_id text not null default '',
  status text not null default 'Actif' check (status in ('Actif', 'Sous surveillance', 'Inactif')),
  contact_name text not null default '',
  contact_role text not null default '',
  contact_email text not null default '',
  contact_phone text not null default '',
  total_revenue_ytd_xof bigint not null default 0 check (total_revenue_ytd_xof >= 0),
  open_balance_xof bigint not null default 0 check (open_balance_xof >= 0),
  sla_score_pct numeric(5,2) not null default 100 check (sla_score_pct >= 0 and sla_score_pct <= 100),
  account_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_clients_company_code unique (company_id, code),
  constraint uq_clients_id_company unique (id, company_id)
);

create index if not exists idx_clients_company_id on public.clients(company_id);
create index if not exists idx_clients_company_status on public.clients(company_id, status);

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. COMPANY_USERS (Membres, rôles RBAC, techniciens terrain et contacts clients)
-- -----------------------------------------------------------------------------
create table if not exists public.company_users (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete no action deferrable initially deferred,
  client_id uuid,
  email text not null,
  full_name text not null,
  job_title text not null default '',
  specialty text not null default '',
  zone text not null default 'Conakry',
  tech_status text not null default 'Disponible' check (tech_status in ('Disponible', 'En intervention', 'Hors service')),
  utilization_pct integer not null default 0 check (utilization_pct >= 0 and utilization_pct <= 100),
  sla_rate_pct numeric(5,2) not null default 100 check (sla_rate_pct >= 0 and sla_rate_pct <= 100),
  current_assignment text not null default 'Poste prêt',
  current_coords jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_company_users_company_email unique (company_id, email),
  constraint uq_company_users_id_company unique (id, company_id),
  -- PostgreSQL 15+ : ON DELETE SET NULL (client_id) ne rend jamais company_id NULL
  constraint fk_company_users_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null (client_id)
);

create unique index if not exists uq_company_users_company_user
  on public.company_users(company_id, user_id) where user_id is not null;

create index if not exists idx_company_users_company_id on public.company_users(company_id);
create index if not exists idx_company_users_user_id on public.company_users(user_id) where user_id is not null;
create index if not exists idx_company_users_role_id on public.company_users(role_id);
create index if not exists idx_company_users_email on public.company_users(lower(email));

drop trigger if exists trg_company_users_updated_at on public.company_users;
create trigger trg_company_users_updated_at
  before update on public.company_users
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. EQUIPMENT (Actifs industriels hiérarchiques isolés par entreprise)
-- -----------------------------------------------------------------------------
create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid,
  parent_equipment_id uuid,
  asset_tag text not null,
  name text not null,
  category text not null,
  location text not null default '',
  criticality text not null default 'Moyenne' check (criticality in ('Critique', 'Élevée', 'Moyenne', 'Faible')),
  status text not null default 'Opérationnel' check (
    status in ('Opérationnel', 'En maintenance', 'Dégradé', 'Hors service')
  ),
  meter_reading text not null default '0 h',
  last_service_date text not null default '',
  manufacturer text,
  model text,
  serial_number text,
  install_date text,
  warranty_until text,
  next_preventive_date text,
  site_coords jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_equipment_company_tag unique (company_id, asset_tag),
  constraint uq_equipment_id_company unique (id, company_id),
  constraint fk_equipment_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null (client_id),
  constraint fk_equipment_parent_same_company
    foreign key (parent_equipment_id, company_id) references public.equipment(id, company_id) on delete set null (parent_equipment_id)
);

create index if not exists idx_equipment_company_id on public.equipment(company_id);
create index if not exists idx_equipment_client_id on public.equipment(company_id, client_id);
create index if not exists idx_equipment_parent_id on public.equipment(company_id, parent_equipment_id);
create index if not exists idx_equipment_status on public.equipment(company_id, status);

drop trigger if exists trg_equipment_updated_at on public.equipment;
create trigger trg_equipment_updated_at
  before update on public.equipment
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. CONTRACTS (Contrats SLA & maintenance préventive clients)
-- -----------------------------------------------------------------------------
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid,
  contract_number text not null,
  client_name text not null default '',
  scope text not null default '',
  tier text not null default 'Silver' check (tier in ('Gold 24/7', 'Silver', 'Bronze')),
  monthly_value_xof bigint not null default 0 check (monthly_value_xof >= 0),
  sla_compliance_pct numeric(5,2) not null default 100 check (sla_compliance_pct >= 0 and sla_compliance_pct <= 100),
  renewal_date text not null default '',
  days_until_renewal integer not null default 365,
  status text not null default 'Actif' check (status in ('Actif', 'À renouveler', 'En attente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_contracts_company_number unique (company_id, contract_number),
  constraint uq_contracts_id_company unique (id, company_id),
  constraint fk_contracts_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null (client_id)
);

create index if not exists idx_contracts_company_id on public.contracts(company_id);
create index if not exists idx_contracts_client_id on public.contracts(company_id, client_id);
create index if not exists idx_contracts_status on public.contracts(company_id, status);

drop trigger if exists trg_contracts_updated_at on public.contracts;
create trigger trg_contracts_updated_at
  before update on public.contracts
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. INTERVENTIONS (Cycle complet 7 étapes + GPS + médias + signature client)
-- -----------------------------------------------------------------------------
create table if not exists public.interventions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  reference text not null,
  client_id uuid,
  equipment_id uuid,
  contract_id uuid,
  assigned_company_user_id uuid,
  created_by_user_id uuid references public.profiles(id) on delete set null,
  title text not null,
  client_name text not null default '',
  site_city text not null default 'Conakry',
  equipment_name text not null default '',
  asset_tag text not null default '',
  intervention_type text not null default 'Corrective' check (
    intervention_type in ('Corrective', 'Préventive', 'Inspection', 'Urgence')
  ),
  priority text not null default 'Normale' check (priority in ('Urgente', 'Haute', 'Normale', 'Basse')),
  status text not null default 'Ouverte' check (
    status in ('Ouverte', 'Planifiée', 'En cours', 'En attente pièce', 'Clôturée')
  ),
  stage text not null default 'nouvelle' check (
    stage in ('nouvelle', 'assignation', 'en_route', 'intervention', 'rapport', 'signature', 'facturation')
  ),
  technician_name text not null default 'Non affecté',
  sla_deadline text not null default 'Sous 24h',
  scheduled_date text not null default to_char((now() at time zone 'Africa/Conakry')::date, 'YYYY-MM-DD'),
  scheduled_hour integer not null default 9 check (scheduled_hour >= 0 and scheduled_hour <= 23),
  estimated_duration_hours numeric(5,2) not null default 2 check (estimated_duration_hours > 0),
  scheduled_slot text not null default 'À dispatcher',
  estimated_revenue_xof bigint not null default 0 check (estimated_revenue_xof >= 0),
  diagnosis text not null default '',
  actions_taken text not null default '',
  recommendations text not null default '',
  equipment_final_state text not null default 'Opérationnel' check (
    equipment_final_state in ('Opérationnel', 'Sous surveillance', 'À l’arrêt')
  ),
  hourly_rate_xof bigint not null default 25000 check (hourly_rate_xof >= 0),
  labor_hours numeric(6,2) not null default 0 check (labor_hours >= 0),
  parts_used jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  site_coordinates jsonb,
  arrival_coords jsonb,
  gps_checked_in_at text,
  signature_data_url text,
  signature_hash text,
  signer_name text,
  signed_at text,
  audit_trail jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_interventions_company_ref unique (company_id, reference),
  constraint uq_interventions_id_company unique (id, company_id),
  constraint fk_interventions_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null (client_id),
  constraint fk_interventions_equipment_same_company
    foreign key (equipment_id, company_id) references public.equipment(id, company_id) on delete set null (equipment_id),
  constraint fk_interventions_contract_same_company
    foreign key (contract_id, company_id) references public.contracts(id, company_id) on delete set null (contract_id),
  constraint fk_interventions_tech_same_company
    foreign key (assigned_company_user_id, company_id) references public.company_users(id, company_id) on delete set null (assigned_company_user_id)
);

create index if not exists idx_interventions_company_status on public.interventions(company_id, status);
create index if not exists idx_interventions_company_stage on public.interventions(company_id, stage);
create index if not exists idx_interventions_client on public.interventions(company_id, client_id);
create index if not exists idx_interventions_equipment on public.interventions(company_id, equipment_id);
create index if not exists idx_interventions_technician on public.interventions(company_id, assigned_company_user_id);

drop trigger if exists trg_interventions_updated_at on public.interventions;
create trigger trg_interventions_updated_at
  before update on public.interventions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. INVENTORY (Stocks & pièces détachées par entreprise)
-- -----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  compatible_equipment_id uuid,
  sku text not null,
  name text not null,
  category text not null default 'Pièces détachées',
  warehouse_location text not null default 'Magasin central',
  unit text not null default 'unité',
  quantity_on_hand numeric(12,2) not null default 0 check (quantity_on_hand >= 0),
  minimum_threshold numeric(12,2) not null default 2 check (minimum_threshold >= 0),
  unit_cost_xof bigint not null default 0 check (unit_cost_xof >= 0),
  currency char(3) not null default 'GNF',
  supplier_name text not null default '',
  last_restocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_inventory_company_sku unique (company_id, sku),
  constraint uq_inventory_id_company unique (id, company_id),
  constraint fk_inventory_equipment_same_company
    foreign key (compatible_equipment_id, company_id) references public.equipment(id, company_id) on delete set null (compatible_equipment_id)
);

create index if not exists idx_inventory_company_id on public.inventory(company_id);
create index if not exists idx_inventory_low_stock on public.inventory(company_id, quantity_on_hand, minimum_threshold);

drop trigger if exists trg_inventory_updated_at on public.inventory;
create trigger trg_inventory_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. INVOICES & QUOTATIONS (Factures et devis clients)
-- -----------------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null,
  contract_id uuid,
  intervention_id uuid,
  invoice_number text not null,
  contract_ref text not null default '',
  status text not null default 'Émise' check (
    status in ('Brouillon', 'Émise', 'Payée', 'En retard', 'Annulée')
  ),
  issued_at text not null default '',
  due_at text not null default '',
  subtotal_xof bigint not null default 0 check (subtotal_xof >= 0),
  tax_xof bigint not null default 0 check (tax_xof >= 0),
  total_xof bigint not null default 0 check (total_xof >= 0),
  currency char(3) not null default 'GNF',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_invoices_company_number unique (company_id, invoice_number),
  constraint uq_invoices_id_company unique (id, company_id),
  -- DEFERRABLE INITIALLY DEFERRED permet la suppression en cascade de l'entreprise tout en bloquant la suppression directe d'un client facturé
  constraint fk_invoices_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete no action deferrable initially deferred,
  constraint fk_invoices_contract_same_company
    foreign key (contract_id, company_id) references public.contracts(id, company_id) on delete set null (contract_id),
  constraint fk_invoices_intervention_same_company
    foreign key (intervention_id, company_id) references public.interventions(id, company_id) on delete set null (intervention_id)
);

create index if not exists idx_invoices_company_status on public.invoices(company_id, status);
create index if not exists idx_invoices_client on public.invoices(company_id, client_id);

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null,
  quote_number text not null,
  client_name text not null,
  title text not null,
  issued_at text not null default '',
  valid_until text not null default '',
  subtotal_xof bigint not null default 0 check (subtotal_xof >= 0),
  tax_xof bigint not null default 0 check (tax_xof >= 0),
  total_xof bigint not null default 0 check (total_xof >= 0),
  status text not null default 'Envoyé' check (status in ('Brouillon', 'Envoyé', 'Accepté')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_quotations_company_number unique (company_id, quote_number),
  constraint fk_quotations_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete no action deferrable initially deferred
);

create index if not exists idx_quotations_company_id on public.quotations(company_id);

drop trigger if exists trg_quotations_updated_at on public.quotations;
create trigger trg_quotations_updated_at
  before update on public.quotations
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. SAAS PLANS & SUBSCRIPTIONS (Plans plateforme + abonnements locataires)
-- -----------------------------------------------------------------------------
create table if not exists public.saas_plans (
  code text primary key check (code in ('starter', 'growth', 'enterprise')),
  name text not null,
  target_audience text not null,
  monthly_price_xof bigint not null check (monthly_price_xof >= 0),
  annual_monthly_price_xof bigint not null check (annual_monthly_price_xof >= 0),
  seat_limit integer not null check (seat_limit > 0),
  equipment_limit integer not null check (equipment_limit > 0),
  client_portal_included boolean not null default false,
  custom_rbac_included boolean not null default false,
  sla_support text not null,
  highlights jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_saas_plans_updated_at on public.saas_plans;
create trigger trg_saas_plans_updated_at
  before update on public.saas_plans
  for each row execute function public.set_updated_at();

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  plan_code text not null references public.saas_plans(code) on delete restrict,
  status text not null default 'trialing' check (
    status in ('trialing', 'active', 'past_due', 'suspended', 'canceled')
  ),
  billing_interval text not null default 'monthly' check (billing_interval in ('monthly', 'annual')),
  monthly_price_xof bigint not null default 0 check (monthly_price_xof >= 0),
  currency char(3) not null default 'GNF',
  seat_limit integer not null default 10 check (seat_limit > 0),
  equipment_limit integer not null default 150 check (equipment_limit > 0),
  trial_days_remaining integer not null default 14,
  trial_ends_at text not null default '',
  next_billing_date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_subscriptions_id_company unique (id, company_id)
);

create index if not exists idx_subscriptions_company_id on public.subscriptions(company_id);
create index if not exists idx_subscriptions_status on public.subscriptions(status);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11b. PAYMENT_WEBHOOK_EVENTS (Preuves serveur vérifiées par HMAC / API prestataire)
-- -----------------------------------------------------------------------------
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  provider text not null check (
    provider in ('orange_money', 'mtn_momo', 'wave', 'stripe', 'cinetpay', 'paystack', 'bank_transfer')
  ),
  provider_transaction_id text not null,
  event_type text not null,
  provider_status text not null,
  expected_amount_xof bigint not null check (expected_amount_xof >= 0),
  received_amount_xof bigint not null check (received_amount_xof >= 0),
  currency char(3) not null default 'GNF',
  verification_method text not null check (
    verification_method in ('hmac_webhook', 'provider_api_poll', 'hmac_and_api_reconciled')
  ),
  signature_verified boolean not null default false,
  api_reconciled boolean not null default false,
  signature_header text,
  raw_payload jsonb not null default '{}'::jsonb,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint chk_webhook_cryptographic_or_api_proof check (
    signature_verified = true or api_reconciled = true
  ),
  constraint chk_webhook_amount_covers_expected check (
    received_amount_xof >= expected_amount_xof
  ),
  constraint uq_payment_webhook_provider_tx unique (provider, provider_transaction_id),
  constraint uq_payment_webhook_id_company unique (id, company_id)
);

create index if not exists idx_payment_webhook_events_company_id
  on public.payment_webhook_events(company_id, verified_at desc);

-- -----------------------------------------------------------------------------
-- 12. PAYMENTS (Encaissements vérifiés : factures clients & abonnements SaaS)
-- -----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid,
  subscription_id uuid,
  webhook_event_id uuid,
  recorded_by_user_id uuid references public.profiles(id) on delete set null,
  verified_by_user_id uuid references public.profiles(id) on delete set null,
  payment_reference text not null,
  company_name text not null default '',
  plan_code text,
  billing_interval text,
  direction text not null default 'saas_subscription' check (
    direction in ('inbound_client', 'saas_subscription')
  ),
  method text not null,
  provider text not null default 'manual_admin' check (
    provider in ('manual_admin', 'orange_money', 'mtn_momo', 'wave', 'stripe', 'cinetpay', 'paystack', 'bank_transfer')
  ),
  provider_transaction_id text,
  provider_confirmed boolean not null default false,
  provider_confirmed_at timestamptz,
  provider_payload jsonb not null default '{}'::jsonb,
  status text not null default 'En attente' check (status in ('Payé', 'En attente', 'Échoué', 'Remboursé')),
  amount_xof bigint not null check (amount_xof >= 0),
  currency char(3) not null default 'GNF',
  paid_at text not null default '',
  period_label text not null default '',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_payments_target check (
    (direction = 'inbound_client' and invoice_id is not null and subscription_id is null)
    or (direction = 'saas_subscription' and subscription_id is not null and invoice_id is null)
  ),
  -- Un paiement 'Payé' exige soit un événement webhook vérifié (HMAC/API) lié, soit une validation par administrateur financier autorisé
  constraint chk_payments_paid_verified check (
    status <> 'Payé' or provider_confirmed = true or verified_by_user_id is not null
  ),
  constraint chk_payments_provider_proof check (
    provider_confirmed = false
    or (
      provider <> 'manual_admin'
      and provider_transaction_id is not null
      and webhook_event_id is not null
    )
  ),
  constraint uq_payments_company_ref unique (company_id, payment_reference),
  -- Empêche la suppression d'une facture, d'un abonnement ou d'une preuve webhook lié à un paiement (tout en autorisant la cascade entreprise)
  constraint fk_payments_invoice_same_company
    foreign key (invoice_id, company_id) references public.invoices(id, company_id) on delete no action deferrable initially deferred,
  constraint fk_payments_subscription_same_company
    foreign key (subscription_id, company_id) references public.subscriptions(id, company_id) on delete no action deferrable initially deferred,
  constraint fk_payments_webhook_same_company
    foreign key (webhook_event_id, company_id) references public.payment_webhook_events(id, company_id) on delete no action deferrable initially deferred
);

create unique index if not exists uq_payments_provider_tx
  on public.payments(provider, provider_transaction_id)
  where provider_transaction_id is not null;

create index if not exists idx_payments_company_id on public.payments(company_id);
create index if not exists idx_payments_invoice_id on public.payments(company_id, invoice_id);
create index if not exists idx_payments_subscription_id on public.payments(company_id, subscription_id);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 13. NOTIFICATIONS (Centre de notifications multicanal in-app / email / push)
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  recipient_user_id uuid references public.profiles(id) on delete cascade,
  recipient_role text not null default 'all',
  recipient_label text not null default '',
  channel text not null default 'in_app' check (channel in ('in_app', 'email', 'push', 'whatsapp')),
  category text not null default 'system',
  title text not null,
  body text not null,
  delivery_status text not null default 'sent' check (
    delivery_status in ('sent', 'resend_ready', 'queued', 'future_preview')
  ),
  related_ref text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_company_created
  on public.notifications(company_id, created_at desc);

create index if not exists idx_notifications_unread
  on public.notifications(company_id, read_at) where read_at is null;

-- -----------------------------------------------------------------------------
-- 14. AUDIT_LOGS (Historique technique, facturation, sécurité et traçabilité)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid,
  actor_user_id uuid references public.profiles(id) on delete set null,
  actor_name text not null default '',
  category text not null default 'Intervention' check (
    category in ('Intervention', 'Facturation', 'Contrat', 'Préventif', 'Sécurité', 'Système')
  ),
  action text not null default 'event',
  entity_type text not null default 'general',
  entity_id text,
  reference text not null default '',
  equipment_tag text,
  summary text not null,
  outcome text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint fk_audit_logs_client_same_company
    foreign key (client_id, company_id) references public.clients(id, company_id) on delete set null (client_id)
);

create index if not exists idx_audit_logs_company_created
  on public.audit_logs(company_id, created_at desc);
create index if not exists idx_audit_logs_client
  on public.audit_logs(company_id, client_id);

-- =============================================================================
-- SEED IDEMPOTENT DES 5 RÔLES SYSTÈME ET DES 3 PLANS SAAS
-- =============================================================================
insert into public.roles (company_id, code, name, description, permissions, is_system)
values
  (
    null,
    'super_admin',
    'Super Admin NovaSuite',
    'Opérateur plateforme NovaSuite Africa : gestion globale des entreprises, plans, paiements SaaS et journaux d’audit.',
    '["platform:manage","companies:read","companies:write","companies:suspend","subscriptions:read","subscriptions:manage","roles:read","roles:manage","users:read","users:manage","payments:read","payments:write","notifications:send"]'::jsonb,
    true
  ),
  (
    null,
    'company_admin',
    'Admin Entreprise',
    'Administrateur principal d’une entreprise locataire : gestion complète des équipes, clients, équipements, contrats, stocks et facturation.',
    '["company:manage","roles:read","roles:manage","users:read","users:manage","clients:read","clients:write","clients:delete","equipments:read","equipments:write","equipments:delete","equipments:update_meter","interventions:read","interventions:write","interventions:assign","interventions:execute","interventions:close","interventions:delete","contracts:read","contracts:write","contracts:delete","invoices:read","invoices:write","invoices:delete","payments:read","payments:write","subscriptions:read","subscriptions:manage","inventory:read","inventory:write","inventory:consume","inventory:delete","notifications:send"]'::jsonb,
    true
  ),
  (
    null,
    'technical_manager',
    'Directeur des Opérations',
    'Superviseur maintenance : pilote les équipements, affecte les interventions, suit les contrats SLA, la carte GPS et les stocks.',
    '["users:read","clients:read","clients:write","equipments:read","equipments:write","equipments:delete","equipments:update_meter","interventions:read","interventions:write","interventions:assign","interventions:close","contracts:read","contracts:write","inventory:read","inventory:write","notifications:send"]'::jsonb,
    true
  ),
  (
    null,
    'technician',
    'Technicien Terrain',
    'Intervenant terrain : consulte ses missions, exécute les interventions, capture GPS/médias/signatures et consomme les pièces.',
    '["clients:read","equipments:read","equipments:update_meter","interventions:read","interventions:write","interventions:execute","contracts:read","inventory:read","inventory:consume"]'::jsonb,
    true
  ),
  (
    null,
    'client',
    'Client B2B',
    'Accès portail client : consultation limitée à ses équipements, demandes d’intervention, contrats et factures.',
    '["equipments:read_own","interventions:read_own","interventions:request","contracts:read_own","invoices:read_own","payments:read_own"]'::jsonb,
    true
  )
on conflict (code) where company_id is null
do update set
  name = excluded.name,
  description = excluded.description,
  permissions = excluded.permissions;

insert into public.saas_plans (
  code, name, target_audience, monthly_price_xof, annual_monthly_price_xof,
  seat_limit, equipment_limit, client_portal_included, custom_rbac_included,
  sla_support, highlights
)
values
  (
    'starter',
    'Starter',
    'Pour les PME techniques et équipes terrain',
    95000,
    76000,
    10,
    150,
    false,
    false,
    'Email 24h ouvrées',
    '["Jusqu’à 10 utilisateurs & techniciens","150 équipements industriels suivis","Workflow intervention en 7 étapes & signature","Facturation client et export CSV"]'::jsonb
  ),
  (
    'growth',
    'Growth',
    'Pour les sociétés multi-sites & prestataires B2B',
    240000,
    192000,
    40,
    1000,
    true,
    true,
    'Support prioritaire 4h + WhatsApp Ops',
    '["Jusqu’à 40 utilisateurs multi-rôles","1 000 équipements & contrats SLA","Portail Client B2B isolé inclus","Matrice RBAC & gestion des pièces détachées"]'::jsonb
  ),
  (
    'enterprise',
    'Enterprise',
    'Pour les groupes industriels & filiales multi-pays',
    590000,
    472000,
    250,
    10000,
    true,
    true,
    'Ingénieur dédié SLA 99,9 %',
    '["250+ utilisateurs & rôles personnalisés","10 000 équipements & télémétrie IoT","Isolation multi-entreprises RLS dédiée","Accompagnement déploiement & audit sécurité"]'::jsonb
  )
on conflict (code) do nothing;

-- =============================================================================
-- FONCTIONS DE SÉCURITÉ MULTI-TENANT, AUTH & PROVISIONING (SECURITY DEFINER)
-- =============================================================================

-- Détecte uniquement un appel backend de confiance (service_role JWT) ou SQL Editor (postgres/supabase_admin)
-- Note : utilise session_user (jamais current_user, qui vaut le propriétaire en SECURITY DEFINER).
create or replace function public.is_trusted_service_role()
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_jwt_role text;
  v_claims_raw text;
begin
  v_jwt_role := nullif(current_setting('request.jwt.claim.role', true), '');
  if v_jwt_role is null then
    v_claims_raw := nullif(current_setting('request.jwt.claims', true), '');
    if v_claims_raw is not null and left(trim(v_claims_raw), 1) = '{' then
      v_jwt_role := v_claims_raw::jsonb ->> 'role';
    end if;
  end if;

  if v_jwt_role = 'service_role' then
    return true;
  end if;

  if session_user in ('postgres', 'supabase_admin') and auth.uid() is null and coalesce(v_jwt_role, '') = '' then
    return true;
  end if;

  return false;
exception
  when others then
    return false;
end;
$$;

create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select cu.company_id
  from public.company_users cu
  join public.profiles p on p.id = cu.user_id
  where cu.user_id = auth.uid()
    and cu.is_active = true
    and p.is_active = true
  order by cu.created_at asc
  limit 1;
$$;

create or replace function public.current_client_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select cu.client_id
  from public.company_users cu
  join public.profiles p on p.id = cu.user_id
  where cu.user_id = auth.uid()
    and cu.company_id = public.current_company_id()
    and cu.is_active = true
    and p.is_active = true
  order by cu.created_at asc
  limit 1;
$$;

create or replace function public.is_company_active(p_company_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.companies c
    where c.id = coalesce(p_company_id, public.current_company_id())
      and c.status = 'active'
  );
$$;

-- Vérifie strictement le rôle système super_admin (is_system = true et company_id IS NULL)
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.company_users cu
    join public.profiles p on p.id = cu.user_id
    join public.roles r on r.id = cu.role_id
    where cu.user_id = auth.uid()
      and cu.is_active = true
      and p.is_active = true
      and r.is_system = true
      and r.company_id is null
      and r.code = 'super_admin'
  );
$$;

-- Vérifie strictement le rôle système company_admin pour l'entreprise ciblée
create or replace function public.is_company_admin(p_company_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.company_users cu
    join public.profiles p on p.id = cu.user_id
    join public.roles r on r.id = cu.role_id
    where cu.user_id = auth.uid()
      and cu.company_id = coalesce(p_company_id, public.current_company_id())
      and cu.is_active = true
      and p.is_active = true
      and r.is_system = true
      and r.company_id is null
      and r.code = 'company_admin'
  );
$$;

create or replace function public.is_client_user()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.company_users cu
    join public.profiles p on p.id = cu.user_id
    join public.roles r on r.id = cu.role_id
    where cu.user_id = auth.uid()
      and cu.company_id = public.current_company_id()
      and cu.is_active = true
      and p.is_active = true
      and (
        (r.is_system = true and r.code = 'client')
        or cu.client_id is not null
      )
  );
$$;

-- Vérifie que la permission appartient à la bonne entreprise et exclut toute usurpation de rôle/permission plateforme
create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.company_users cu
    join public.profiles p on p.id = cu.user_id
    join public.roles r on r.id = cu.role_id
    where cu.user_id = auth.uid()
      and cu.company_id = public.current_company_id()
      and cu.is_active = true
      and p.is_active = true
      and (
        (r.is_system = true and r.company_id is null)
        or (r.is_system = false and r.company_id = cu.company_id)
      )
      and (
        (r.is_system = true and r.code = 'super_admin')
        or (
          r.is_system = true
          and r.code = 'company_admin'
          and required_permission not in (
            'platform:manage', 'companies:read', 'companies:write', 'companies:suspend'
          )
        )
        or (
          r.permissions ? required_permission
          and not (
            r.is_system = false
            and required_permission in (
              'platform:manage', 'companies:read', 'companies:write', 'companies:suspend', 'subscriptions:manage'
            )
          )
        )
      )
  );
$$;

-- =============================================================================
-- TRIGGERS DE SÉCURITÉ, ANTI-ÉLÉVATION & INTÉGRITÉ PAR RÔLE
-- =============================================================================

-- 1. Protection des rôles (empêche l'élévation de privilèges via création/modification de rôles personnalisés)
create or replace function public.enforce_roles_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_perm text;
  v_valid_perms text[] := array[
    'platform:manage','companies:read','companies:write','companies:suspend',
    'subscriptions:read','subscriptions:manage',
    'company:manage','roles:read','roles:manage','users:read','users:manage',
    'clients:read','clients:write','clients:delete',
    'equipments:read','equipments:read_own','equipments:write','equipments:delete','equipments:update_meter',
    'interventions:read','interventions:read_own','interventions:request','interventions:write',
    'interventions:assign','interventions:execute','interventions:close','interventions:delete',
    'contracts:read','contracts:read_own','contracts:write','contracts:delete',
    'inventory:read','inventory:write','inventory:consume','inventory:delete',
    'invoices:read','invoices:read_own','invoices:write','invoices:delete',
    'payments:read','payments:read_own','payments:write',
    'notifications:send'
  ];
  v_platform_perms text[] := array[
    'platform:manage','companies:read','companies:write','companies:suspend','subscriptions:manage'
  ];
begin
  if tg_op = 'DELETE' then
    if old.is_system = true or old.company_id is null then
      if not public.is_trusted_service_role() and not public.is_super_admin() then
        raise exception 'Sécurité : impossible de supprimer un rôle système.';
      end if;
    elsif not public.is_trusted_service_role() and not public.is_super_admin() then
      if old.company_id <> public.current_company_id() or not public.has_permission('roles:manage') then
        raise exception 'Sécurité : permission refusée pour supprimer ce rôle.';
      end if;
    end if;
    return old;
  end if;

  -- Valider que toutes les permissions du tableau sont reconnues
  for v_perm in select jsonb_array_elements_text(new.permissions) loop
    if not (v_perm = any(v_valid_perms)) then
      raise exception 'Sécurité : permission inconnue "%".', v_perm;
    end if;
    if new.is_system = false and (v_perm = any(v_platform_perms)) then
      raise exception 'Sécurité : un rôle personnalisé d''entreprise ne peut pas contenir la permission plateforme "%".', v_perm;
    end if;
  end loop;

  if tg_op = 'UPDATE' then
    if new.company_id is distinct from old.company_id or new.is_system is distinct from old.is_system then
      raise exception 'Sécurité : la portée (company_id / is_system) d''un rôle est immuable.';
    end if;
  end if;

  -- Seuls service_role ou super_admin peuvent créer/modifier un rôle système
  if new.is_system = true or new.company_id is null then
    if not public.is_trusted_service_role() and not public.is_super_admin() then
      raise exception 'Sécurité : seuls les Super Admins plateforme peuvent gérer les rôles système.';
    end if;
    return new;
  end if;

  -- Rôle personnalisé d'entreprise (is_system = false)
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.company_id is distinct from public.current_company_id()
     or not public.has_permission('roles:manage')
     or not public.is_company_active(new.company_id) then
    raise exception 'Sécurité : permission refusée ou entreprise cible invalide.';
  end if;

  -- Un utilisateur ne peut pas modifier son propre rôle pour s'octroyer plus de privilèges
  if tg_op = 'UPDATE' and exists (
    select 1
    from public.company_users cu
    where cu.user_id = auth.uid()
      and cu.company_id = new.company_id
      and cu.role_id = new.id
      and cu.is_active = true
  ) and not public.is_company_admin(new.company_id) then
    raise exception 'Sécurité : un utilisateur ne peut pas modifier les permissions de son propre rôle.';
  end if;

  -- Sauf Admin Entreprise ou Super Admin, impossible d'accorder une permission que l'appelant ne détient pas lui-même
  if not public.is_company_admin(new.company_id) then
    for v_perm in select jsonb_array_elements_text(new.permissions) loop
      if not public.has_permission(v_perm) then
        raise exception 'Sécurité : élévation de privilèges bloquée (permission "%" non détenue).', v_perm;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_roles_security on public.roles;
create trigger trg_enforce_roles_security
  before insert or update or delete on public.roles
  for each row execute function public.enforce_roles_security();

-- 2. Protection de company_users (isolation des rôles par entreprise + anti-escalade)
create or replace function public.enforce_company_users_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_new_role record;
  v_old_role record;
  v_perm text;
  v_is_bootstrap boolean := false;
begin
  if tg_op = 'DELETE' then
    if public.is_trusted_service_role() or public.is_super_admin() then
      return old;
    end if;

    if old.company_id is distinct from public.current_company_id()
       or not public.has_permission('users:manage')
       or not public.is_company_active(old.company_id) then
      raise exception 'Sécurité : permission refusée pour retirer ce membre.';
    end if;

    if old.user_id = auth.uid() then
      raise exception 'Sécurité : vous ne pouvez pas supprimer votre propre rattachement.';
    end if;

    select * into v_old_role from public.roles where id = old.role_id;
    if v_old_role.is_system = true and v_old_role.code = 'super_admin' then
      raise exception 'Sécurité : impossible de supprimer un Super Admin plateforme.';
    end if;
    if v_old_role.is_system = true and v_old_role.code = 'company_admin'
       and not public.is_company_admin(old.company_id) then
      raise exception 'Sécurité : seul un Admin Entreprise peut supprimer un autre Admin Entreprise.';
    end if;

    return old;
  end if;

  -- Vérifier que le rôle cible existe et appartient soit à la plateforme (is_system=true), soit à la MÊME entreprise
  select * into v_new_role from public.roles where id = new.role_id;
  if not found then
    raise exception 'Sécurité : rôle introuvable.';
  end if;

  if not (
    (v_new_role.is_system = true and v_new_role.company_id is null)
    or (v_new_role.is_system = false and v_new_role.company_id = new.company_id)
  ) then
    raise exception 'Sécurité : le rôle attribué (%) n''appartient pas à l''entreprise cible.', v_new_role.code;
  end if;

  -- Cohérence stricte entre le rôle client et client_id (empêche toute confusion hybride client/staff)
  if v_new_role.is_system = true and v_new_role.code = 'client' and new.client_id is null then
    raise exception 'Sécurité : un compte Client B2B doit obligatoirement être rattaché à un client_id.';
  end if;

  if not (v_new_role.is_system = true and v_new_role.code = 'client') and new.client_id is not null then
    raise exception 'Sécurité : seul le rôle client peut être associé à un client_id.';
  end if;

  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  -- Autoriser uniquement le rattachement d'une invitation pré-créée par handle_new_auth_user() après confirmation d'email
  if tg_op = 'UPDATE'
     and old.user_id is null
     and new.user_id is not null
     and old.role_id = new.role_id
     and old.company_id = new.company_id
     and old.is_active = new.is_active
     and old.client_id is not distinct from new.client_id
     and session_user in ('supabase_auth_admin', 'postgres', 'supabase_admin')
     and pg_trigger_depth() >= 2
     and current_setting('maintenax.internal_auth_sync', true) = new.user_id::text then
    return new;
  end if;

  -- Autoriser uniquement le bootstrap initial d'un tout premier admin lors de provision_tenant_workspace()
  if tg_op = 'INSERT'
     and v_new_role.is_system = true
     and v_new_role.code = 'company_admin'
     and new.user_id = auth.uid()
     and current_setting('maintenax.provisioning_company_id', true) = new.company_id::text
     and not exists (select 1 from public.company_users cu2 where cu2.company_id = new.company_id) then
    v_is_bootstrap := true;
    return new;
  end if;

  -- Interdiction absolue pour tout non-super-admin d'attribuer le rôle super_admin
  if v_new_role.is_system = true and v_new_role.code = 'super_admin' then
    raise exception 'Sécurité : attribution du rôle super_admin strictement interdite.';
  end if;

  if tg_op = 'INSERT' then
    if new.company_id is distinct from public.current_company_id()
       or not public.has_permission('users:manage')
       or not public.is_company_active(new.company_id) then
      raise exception 'Sécurité : permission users:manage requise dans cette entreprise.';
    end if;

    if v_new_role.is_system = true and v_new_role.code = 'company_admin'
       and not public.is_company_admin(new.company_id) then
      raise exception 'Sécurité : seul un Admin Entreprise peut nommer un autre Admin Entreprise.';
    end if;

    if not public.is_company_admin(new.company_id) then
      for v_perm in select jsonb_array_elements_text(v_new_role.permissions) loop
        if not public.has_permission(v_perm) then
          raise exception 'Sécurité : impossible d''attribuer un rôle contenant une permission non détenue (%).', v_perm;
        end if;
      end loop;
    end if;

    return new;
  end if;

  -- TG_OP = 'UPDATE'
  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : le changement d''entreprise (company_id) est interdit.';
  end if;

  select * into v_old_role from public.roles where id = old.role_id;

  -- Empêcher quiconque (y compris company_admin ou users:manage) de modifier son propre rôle, statut actif, user_id ou client_id
  if old.user_id = auth.uid() or new.user_id = auth.uid() then
    if new.role_id is distinct from old.role_id
       or new.is_active is distinct from old.is_active
       or new.client_id is distinct from old.client_id
       or new.user_id is distinct from old.user_id
       or lower(new.email) is distinct from lower(old.email) then
      raise exception 'Sécurité : un utilisateur ne peut modifier son propre rôle, statut actif, client ou rattachement.';
    end if;

    -- Si l'utilisateur n'a pas users:manage, restreindre aux seuls champs terrain/profil autorisés
    if not public.has_permission('users:manage') then
      if (v_old_role.is_system = true and v_old_role.code = 'client') or old.client_id is not null then
        raise exception 'Sécurité : un compte client ne peut pas modifier son profil membre.';
      end if;
      if new.utilization_pct is distinct from old.utilization_pct
         or new.sla_rate_pct is distinct from old.sla_rate_pct then
        raise exception 'Sécurité : seuls les responsables autorisés peuvent modifier les indicateurs SLA et de charge.';
      end if;
    end if;

    return new;
  end if;

  -- Modification d'un autre membre
  if old.company_id is distinct from public.current_company_id()
     or not public.has_permission('users:manage')
     or not public.is_company_active(old.company_id) then
    raise exception 'Sécurité : permission users:manage requise pour modifier un membre.';
  end if;

  if (v_old_role.is_system = true and v_old_role.code = 'super_admin') then
    raise exception 'Sécurité : impossible de modifier un Super Admin plateforme.';
  end if;

  if (
    (v_old_role.is_system = true and v_old_role.code = 'company_admin')
    or (v_new_role.is_system = true and v_new_role.code = 'company_admin')
  ) and not public.is_company_admin(old.company_id) then
    raise exception 'Sécurité : seul un Admin Entreprise peut modifier un autre Admin Entreprise.';
  end if;

  if not public.is_company_admin(old.company_id) then
    for v_perm in select jsonb_array_elements_text(v_new_role.permissions) loop
      if not public.has_permission(v_perm) then
        raise exception 'Sécurité : impossible d''attribuer la permission "%" non détenue.', v_perm;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_self_escalation on public.company_users;
drop trigger if exists trg_enforce_company_users_security on public.company_users;
create trigger trg_enforce_company_users_security
  before insert or update or delete on public.company_users
  for each row execute function public.enforce_company_users_security();

-- 3. Protection de companies (seul super_admin modifie status/slug)
create or replace function public.enforce_companies_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.slug is distinct from old.slug
     or new.status is distinct from old.status then
    raise exception 'Sécurité : seul un Super Admin plateforme peut modifier l''identifiant, le slug ou le statut d''une entreprise.';
  end if;

  if old.status <> 'active' then
    raise exception 'Sécurité : cette entreprise est actuellement % et ne peut être modifiée.', old.status;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_companies_security on public.companies;
create trigger trg_enforce_companies_security
  before update on public.companies
  for each row execute function public.enforce_companies_security();

-- 4. Protection de profiles (empêche un utilisateur désactivé de se réactiver ou altérer email)
create or replace function public.enforce_profiles_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or lower(new.email) is distinct from lower(old.email)
     or new.is_active is distinct from old.is_active then
    raise exception 'Sécurité : la modification de l''identifiant, de l''email ou du statut actif du profil est réservée à l''administration.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_profiles_security on public.profiles;
create trigger trg_enforce_profiles_security
  before update on public.profiles
  for each row execute function public.enforce_profiles_security();

-- 5. Protection de clients (seuls les rôles finance/admin modifient les soldes financiers)
create or replace function public.enforce_clients_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : company_id est immuable.';
  end if;

  if (
    new.total_revenue_ytd_xof is distinct from old.total_revenue_ytd_xof
    or new.open_balance_xof is distinct from old.open_balance_xof
  ) and not (
    public.has_permission('invoices:write')
    or public.has_permission('payments:write')
    or public.has_permission('company:manage')
  ) then
    raise exception 'Sécurité : votre rôle ne permet pas de modifier les soldes financiers d''un client.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_clients_security on public.clients;
create trigger trg_enforce_clients_security
  before update on public.clients
  for each row execute function public.enforce_clients_security();

-- 6. Protection d'equipment (technicien limité à meter_reading, status, last_service_date)
create or replace function public.enforce_equipment_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : company_id est immuable.';
  end if;

  if not public.has_permission('equipments:write') then
    -- Seuls les utilisateurs ayant equipments:update_meter peuvent mettre à jour les relevés et l'état opérationnel
    if not public.has_permission('equipments:update_meter') then
      raise exception 'Sécurité : permission refusée sur cet équipement.';
    end if;

    if new.client_id is distinct from old.client_id
       or new.parent_equipment_id is distinct from old.parent_equipment_id
       or new.asset_tag is distinct from old.asset_tag
       or new.name is distinct from old.name
       or new.category is distinct from old.category
       or new.location is distinct from old.location
       or new.criticality is distinct from old.criticality
       or new.manufacturer is distinct from old.manufacturer
       or new.model is distinct from old.model
       or new.serial_number is distinct from old.serial_number
       or new.install_date is distinct from old.install_date
       or new.warranty_until is distinct from old.warranty_until
       or new.next_preventive_date is distinct from old.next_preventive_date
       or new.site_coords is distinct from old.site_coords then
      raise exception 'Sécurité : votre rôle autorise uniquement la mise à jour du compteur, de l''état et de la date de service.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_equipment_security on public.equipment;
create trigger trg_enforce_equipment_security
  before update on public.equipment
  for each row execute function public.enforce_equipment_security();

-- 7. Protection d'inventory (technicien avec inventory:consume ne peut que décrémenter le stock)
create or replace function public.enforce_inventory_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : company_id est immuable.';
  end if;

  if not public.has_permission('inventory:write') then
    if not public.has_permission('inventory:consume') then
      raise exception 'Sécurité : permission refusée sur les stocks.';
    end if;

    if new.compatible_equipment_id is distinct from old.compatible_equipment_id
       or new.sku is distinct from old.sku
       or new.name is distinct from old.name
       or new.category is distinct from old.category
       or new.warehouse_location is distinct from old.warehouse_location
       or new.unit is distinct from old.unit
       or new.minimum_threshold is distinct from old.minimum_threshold
       or new.unit_cost_xof is distinct from old.unit_cost_xof
       or new.currency is distinct from old.currency
       or new.supplier_name is distinct from old.supplier_name
       or new.last_restocked_at is distinct from old.last_restocked_at then
      raise exception 'Sécurité : votre rôle ne permet pas de modifier la fiche ou le coût unitaire des pièces.';
    end if;

    if new.quantity_on_hand > old.quantity_on_hand then
      raise exception 'Sécurité : la permission inventory:consume autorise uniquement le prélèvement de pièces (diminution de stock).';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_inventory_security on public.inventory;
create trigger trg_enforce_inventory_security
  before update on public.inventory
  for each row execute function public.enforce_inventory_security();

-- 8. Protection d'interventions (séparation client / technicien / planificateur / clôture)
create or replace function public.enforce_interventions_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Client créant une demande d'intervention (interventions:request uniquement)
    if not public.has_permission('interventions:write') then
      if not public.has_permission('interventions:request') then
        raise exception 'Sécurité : permission refusée pour créer une intervention.';
      end if;
      if new.client_id is distinct from public.current_client_id() then
        raise exception 'Sécurité : un client ne peut créer une demande que pour son propre compte.';
      end if;
      if new.equipment_id is not null and not exists (
        select 1 from public.equipment e
        where e.id = new.equipment_id
          and e.company_id = new.company_id
          and e.client_id = new.client_id
      ) then
        raise exception 'Sécurité : cet équipement n''appartient pas à votre compte client.';
      end if;
      if new.contract_id is not null and not exists (
        select 1 from public.contracts c
        where c.id = new.contract_id
          and c.company_id = new.company_id
          and c.client_id = new.client_id
      ) then
        raise exception 'Sécurité : ce contrat n''appartient pas à votre compte client.';
      end if;
      new.status := 'Ouverte';
      new.stage := 'nouvelle';
      new.assigned_company_user_id := null;
      new.technician_name := 'Non affecté';
      new.hourly_rate_xof := 0;
      new.labor_hours := 0;
      new.estimated_revenue_xof := 0;
      new.created_by_user_id := auth.uid();
      return new;
    end if;

    if new.assigned_company_user_id is not null and not public.has_permission('interventions:assign') then
      raise exception 'Sécurité : permission interventions:assign requise pour affecter un technicien.';
    end if;

    return new;
  end if;

  -- TG_OP = 'UPDATE'
  if new.company_id is distinct from old.company_id or new.reference is distinct from old.reference then
    raise exception 'Sécurité : company_id et la référence d''intervention sont immuables.';
  end if;

  -- Un intervenant sans droit de planification (interventions:assign) ne peut modifier que les interventions qui lui sont affectées
  if not public.has_permission('interventions:assign')
     and not public.has_permission('company:manage') then
    if old.assigned_company_user_id is null or not exists (
      select 1
      from public.company_users cu
      where cu.id = old.assigned_company_user_id
        and cu.company_id = old.company_id
        and cu.user_id = auth.uid()
        and cu.is_active = true
    ) then
      raise exception 'Sécurité : vous ne pouvez modifier que les interventions qui vous sont affectées.';
    end if;
  end if;

  if (
    new.assigned_company_user_id is distinct from old.assigned_company_user_id
    or new.technician_name is distinct from old.technician_name
    or new.scheduled_date is distinct from old.scheduled_date
    or new.scheduled_hour is distinct from old.scheduled_hour
    or new.scheduled_slot is distinct from old.scheduled_slot
  ) and not public.has_permission('interventions:assign') then
    raise exception 'Sécurité : permission interventions:assign requise pour planifier ou réaffecter.';
  end if;

  if (
    (new.status = 'Clôturée' and old.status is distinct from 'Clôturée')
    or (new.stage = 'facturation' and old.stage is distinct from 'facturation')
  ) and not public.has_permission('interventions:close') then
    raise exception 'Sécurité : permission interventions:close requise pour clôturer ou passer en facturation.';
  end if;

  if (
    new.client_id is distinct from old.client_id
    or new.contract_id is distinct from old.contract_id
    or new.hourly_rate_xof is distinct from old.hourly_rate_xof
    or new.estimated_revenue_xof is distinct from old.estimated_revenue_xof
  ) and not (
    public.has_permission('invoices:write')
    or public.has_permission('interventions:assign')
    or public.has_permission('company:manage')
  ) then
    raise exception 'Sécurité : votre rôle ne permet pas de modifier les paramètres commerciaux ou clients.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_interventions_security on public.interventions;
create trigger trg_enforce_interventions_security
  before insert or update on public.interventions
  for each row execute function public.enforce_interventions_security();

-- 9. Protection des paiements (aucune confirmation sans preuve webhook vérifiée ou admin financier autorisé)
create or replace function public.enforce_payments_integrity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_invoice record;
  v_sub record;
  v_evt record;
begin
  if tg_op = 'DELETE' then
    if old.status = 'Payé' and not public.is_trusted_service_role() then
      raise exception 'Sécurité : un paiement validé est immuable et ne peut être supprimé.';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.direction = 'inbound_client' then
      select * into v_invoice
      from public.invoices
      where id = new.invoice_id and company_id = new.company_id;
      if not found then
        raise exception 'Sécurité : facture introuvable pour cette entreprise.';
      end if;
      if v_invoice.status = 'Annulée' then
        raise exception 'Sécurité : impossible d''enregistrer un paiement sur une facture annulée.';
      end if;
    else
      select * into v_sub
      from public.subscriptions
      where id = new.subscription_id and company_id = new.company_id;
      if not found then
        raise exception 'Sécurité : abonnement introuvable pour cette entreprise.';
      end if;
    end if;

    if new.provider_confirmed = true then
      if not public.is_trusted_service_role() then
        raise exception 'Sécurité : la confirmation prestataire (provider_confirmed) est réservée au serveur webhook vérifié.';
      end if;
      if new.webhook_event_id is null then
        raise exception 'Sécurité : un identifiant de transaction seul est insuffisant ; webhook_event_id vérifié requis.';
      end if;
      select * into v_evt
      from public.payment_webhook_events
      where id = new.webhook_event_id
        and company_id = new.company_id;
      if not found then
        raise exception 'Sécurité : événement webhook vérifié introuvable pour cette entreprise.';
      end if;
      if not (v_evt.signature_verified = true or v_evt.api_reconciled = true) then
        raise exception 'Sécurité : l''événement webhook n''a pas de preuve cryptographique ou API valide.';
      end if;
      if v_evt.provider <> new.provider or v_evt.provider_transaction_id <> new.provider_transaction_id then
        raise exception 'Sécurité : incohérence entre le paiement et la preuve webhook enregistrée.';
      end if;
      if v_evt.received_amount_xof < new.amount_xof or v_evt.currency <> new.currency then
        raise exception 'Sécurité : montant ou devise reçu(e) insuffisant(e) par rapport au paiement.';
      end if;
      return new;
    end if;

    if public.is_trusted_service_role() then
      return new;
    end if;

    -- Un utilisateur authentifié ne peut jamais définir provider_confirmed_at ni lier un webhook forgé
    if new.provider_confirmed_at is not null or new.webhook_event_id is not null then
      raise exception 'Sécurité : les métadonnées webhook sont réservées au serveur backend vérifié.';
    end if;

    -- Les paiements d'abonnement SaaS au statut Payé sont réservés au Super Admin ou au webhook prestataire vérifié
    if new.direction = 'saas_subscription' and new.status = 'Payé' and not public.is_super_admin() then
      raise exception 'Sécurité : seul un prestataire de paiement vérifié ou un Super Admin peut valider un paiement SaaS.';
    end if;

    if new.status = 'Payé' then
      if new.direction = 'inbound_client'
         and not (public.has_permission('payments:write') or public.is_super_admin()) then
        raise exception 'Sécurité : permission payments:write requise pour valider un encaissement.';
      end if;
      new.provider := case when new.provider in ('manual_admin', 'bank_transfer') then new.provider else 'manual_admin' end;
      new.verified_by_user_id := auth.uid();
    end if;

    new.recorded_by_user_id := coalesce(auth.uid(), new.recorded_by_user_id);
    return new;
  end if;

  -- TG_OP = 'UPDATE'
  if public.is_trusted_service_role() then
    return new;
  end if;

  if not public.is_super_admin() then
    raise exception 'Sécurité : la modification directe d''un enregistrement de paiement est interdite.';
  end if;

  if old.status = 'Payé' and (
    new.company_id is distinct from old.company_id
    or new.invoice_id is distinct from old.invoice_id
    or new.subscription_id is distinct from old.subscription_id
    or new.direction is distinct from old.direction
    or new.payment_reference is distinct from old.payment_reference
    or new.amount_xof is distinct from old.amount_xof
    or new.currency is distinct from old.currency
  ) then
    raise exception 'Sécurité : les champs comptables d''un paiement validé sont immuables.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_payments_integrity on public.payments;
create trigger trg_enforce_payments_integrity
  before insert or update or delete on public.payments
  for each row execute function public.enforce_payments_integrity();

-- 10. Protection des factures (interdiction absolue de passer à 'Payée' sans paiement validé)
create or replace function public.enforce_invoices_integrity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_paid_total bigint;
begin
  if tg_op = 'DELETE' then
    if old.status = 'Payée' or exists (select 1 from public.payments p where p.invoice_id = old.id) then
      if not public.is_trusted_service_role() then
        raise exception 'Sécurité : impossible de supprimer une facture payée ou liée à des paiements.';
      end if;
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'Payée' and not public.is_trusted_service_role() then
      raise exception 'Sécurité : une facture ne peut pas être créée directement au statut Payée sans paiement confirmé.';
    end if;
    return new;
  end if;

  -- TG_OP = 'UPDATE'
  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : company_id est immuable.';
  end if;

  if old.status = 'Payée' and not public.is_trusted_service_role() then
    if new.status is distinct from old.status
       or new.subtotal_xof is distinct from old.subtotal_xof
       or new.tax_xof is distinct from old.tax_xof
       or new.total_xof is distinct from old.total_xof
       or new.client_id is distinct from old.client_id
       or new.currency is distinct from old.currency
       or new.invoice_number is distinct from old.invoice_number then
      raise exception 'Sécurité : une facture payée est financièrement verrouillée.';
    end if;
  end if;

  if new.status = 'Payée' and old.status is distinct from 'Payée' then
    select coalesce(sum(p.amount_xof), 0) into v_paid_total
    from public.payments p
    where p.invoice_id = new.id
      and p.company_id = new.company_id
      and p.direction = 'inbound_client'
      and p.status = 'Payé'
      and (
        (p.provider_confirmed = true and p.webhook_event_id is not null)
        or p.verified_by_user_id is not null
      );

    if v_paid_total < new.total_xof or not exists (
      select 1
      from public.payments p
      where p.invoice_id = new.id
        and p.company_id = new.company_id
        and p.direction = 'inbound_client'
        and p.status = 'Payé'
        and (
          (p.provider_confirmed = true and p.webhook_event_id is not null)
          or p.verified_by_user_id is not null
        )
    ) then
      raise exception 'Sécurité : la facture (%) ne peut pas passer à Payée sans paiement validé couvrant le total (% < %).',
        new.invoice_number, v_paid_total, new.total_xof;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_invoices_integrity on public.invoices;
create trigger trg_enforce_invoices_integrity
  before insert or update or delete on public.invoices
  for each row execute function public.enforce_invoices_integrity();

-- 11. Protection des notifications (seul read_at modifiable par les destinataires sans notifications:send)
create or replace function public.enforce_notifications_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  if new.company_id is distinct from old.company_id then
    raise exception 'Sécurité : company_id est immuable.';
  end if;

  if not public.has_permission('notifications:send') then
    if new.recipient_user_id is distinct from old.recipient_user_id
       or new.recipient_role is distinct from old.recipient_role
       or new.recipient_label is distinct from old.recipient_label
       or new.channel is distinct from old.channel
       or new.category is distinct from old.category
       or new.title is distinct from old.title
       or new.body is distinct from old.body
       or new.delivery_status is distinct from old.delivery_status
       or new.related_ref is distinct from old.related_ref then
      raise exception 'Sécurité : un destinataire ne peut modifier que le statut de lecture (read_at) d''une notification.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_notifications_security on public.notifications;
create trigger trg_enforce_notifications_security
  before update on public.notifications
  for each row execute function public.enforce_notifications_security();

-- 12. Immuabilité stricte de audit_logs
create or replace function public.enforce_audit_logs_security()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Sécurité : les journaux d''audit sont immuables.';
  end if;

  if tg_op = 'DELETE' then
    if not public.is_trusted_service_role() then
      raise exception 'Sécurité : la suppression des journaux d''audit est interdite.';
    end if;
    return old;
  end if;

  -- TG_OP = 'INSERT'
  if public.is_trusted_service_role() or public.is_super_admin() then
    return new;
  end if;

  new.actor_user_id := auth.uid();

  if new.category = 'Sécurité' and not (public.has_permission('company:manage') or public.has_permission('roles:manage')) then
    raise exception 'Sécurité : catégorie d''audit réservée à l''administration.';
  end if;

  if new.category = 'Facturation' and not (public.has_permission('invoices:write') or public.has_permission('payments:write')) then
    raise exception 'Sécurité : catégorie d''audit facturation réservée aux rôles financiers.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_audit_logs_security on public.audit_logs;
create trigger trg_enforce_audit_logs_security
  before insert or update or delete on public.audit_logs
  for each row execute function public.enforce_audit_logs_security();

-- =============================================================================
-- SYNC AUTH.USERS -> PROFILES & PROVISIONING D'ENTREPRISE
-- =============================================================================

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    split_part(coalesce(new.email, 'utilisateur'), '@', 1)
  );

  insert into public.profiles (id, email, full_name, job_title, is_active)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    v_full_name,
    coalesce(new.raw_user_meta_data ->> 'job_title', ''),
    true
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name);

  -- Rattacher les invitations pré-créées uniquement si l'adresse email est confirmée
  if new.email_confirmed_at is not null and length(trim(coalesce(new.email, ''))) > 0 then
    perform set_config('maintenax.internal_auth_sync', new.id::text, true);
    update public.company_users
    set user_id = new.id
    where lower(email) = lower(new.email)
      and user_id is null;
    perform set_config('maintenax.internal_auth_sync', '', true);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

drop trigger if exists on_auth_user_email_confirmed on auth.users;
create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_auth_user();

-- Fonction de provisionnement initial d'entreprise (défauts Guinée / Conakry / GNF / Africa/Conakry)
create or replace function public.provision_tenant_workspace(
  p_company_name text,
  p_slug text,
  p_logo_url text default null,
  p_address text default '',
  p_phone text default '',
  p_company_email text default '',
  p_website text default '',
  p_country text default 'Guinée',
  p_city text default 'Conakry',
  p_language text default 'fr',
  p_currency char(3) default 'GNF',
  p_timezone text default 'Africa/Conakry',
  p_admin_name text default '',
  p_admin_title text default 'Admin Entreprise',
  p_plan_code text default 'growth',
  p_billing_interval text default 'monthly'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_company_id uuid;
  v_role_admin_id uuid;
  v_plan record;
  v_price bigint;
  v_tax_number text;
  v_rccm text;
  v_trial_end text;
begin
  if v_uid is null then
    raise exception 'Authentification requise pour provisionner un espace entreprise.';
  end if;

  if length(trim(coalesce(p_company_name, ''))) < 2 then
    raise exception 'Nom d''entreprise invalide.';
  end if;

  if not (lower(trim(coalesce(p_slug, ''))) ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$') then
    raise exception 'Identifiant (slug) d''entreprise invalide.';
  end if;

  if exists (select 1 from public.company_users where user_id = v_uid) and not public.is_super_admin() then
    raise exception 'Sécurité : cet utilisateur est déjà rattaché à une entreprise existante.';
  end if;

  select email into v_email from auth.users where id = v_uid;

  insert into public.profiles (id, email, full_name, job_title, preferred_language, is_active)
  values (
    v_uid,
    lower(coalesce(v_email, p_company_email)),
    coalesce(nullif(trim(p_admin_name), ''), split_part(coalesce(v_email, 'admin'), '@', 1)),
    coalesce(nullif(trim(p_admin_title), ''), 'Admin Entreprise'),
    coalesce(nullif(p_language, ''), 'fr'),
    true
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        job_title = excluded.job_title,
        preferred_language = excluded.preferred_language;

  select * into v_plan from public.saas_plans where code = p_plan_code;
  if not found then
    select * into v_plan from public.saas_plans where code = 'growth';
  end if;

  v_price := case
    when p_billing_interval = 'annual' then v_plan.annual_monthly_price_xof
    else v_plan.monthly_price_xof
  end;

  v_tax_number := upper(left(coalesce(nullif(p_country, ''), 'GN'), 2)) || '-NIF-' || floor(100000 + random() * 899999)::text;
  v_rccm := upper(left(coalesce(nullif(p_country, ''), 'GN'), 2)) || '-' || upper(left(coalesce(nullif(p_city, ''), 'CKY'), 3)) || '-2026-B-' || floor(1000 + random() * 8999)::text;
  v_trial_end := to_char(now() + interval '14 days', 'DD Mon YYYY');

  insert into public.companies (
    slug, name, logo_url, address, phone, email, website, country, city,
    tax_number, rccm, language, currency, timezone, mobile_money, status
  )
  values (
    lower(trim(p_slug)),
    trim(p_company_name),
    p_logo_url,
    coalesce(nullif(trim(p_address), ''), coalesce(nullif(trim(p_city), ''), 'Conakry') || ', ' || coalesce(nullif(trim(p_country), ''), 'Guinée')),
    coalesce(trim(p_phone), ''),
    lower(coalesce(nullif(trim(p_company_email), ''), v_email)),
    coalesce(trim(p_website), ''),
    coalesce(nullif(trim(p_country), ''), 'Guinée'),
    coalesce(nullif(trim(p_city), ''), 'Conakry'),
    v_tax_number,
    v_rccm,
    coalesce(nullif(p_language, ''), 'fr'),
    coalesce(nullif(p_currency, ''), 'GNF'),
    coalesce(nullif(p_timezone, ''), 'Africa/Conakry'),
    jsonb_build_object(
      'orangeMoneyNumber', coalesce(trim(p_phone), ''),
      'mtnMoMoNumber', coalesce(trim(p_phone), ''),
      'waveMerchantId', 'WAVE-' || upper(trim(p_slug)),
      'bankTransferDetails', 'Banque Centrale · Compte Entreprise B2B'
    ),
    'active'
  )
  returning id into v_company_id;

  insert into public.subscriptions (
    company_id, plan_code, status, billing_interval, monthly_price_xof,
    currency, seat_limit, equipment_limit, trial_days_remaining, trial_ends_at, next_billing_date
  )
  values (
    v_company_id,
    v_plan.code,
    'trialing',
    case when p_billing_interval = 'annual' then 'annual' else 'monthly' end,
    v_price,
    coalesce(nullif(p_currency, ''), 'GNF'),
    v_plan.seat_limit,
    v_plan.equipment_limit,
    14,
    v_trial_end,
    v_trial_end
  );

  select id into v_role_admin_id
  from public.roles
  where company_id is null and is_system = true and code = 'company_admin'
  limit 1;

  perform set_config('maintenax.provisioning_company_id', v_company_id::text, true);

  insert into public.company_users (
    company_id, user_id, role_id, email, full_name, job_title, zone, is_active
  )
  values (
    v_company_id,
    v_uid,
    v_role_admin_id,
    lower(coalesce(v_email, p_company_email)),
    coalesce(nullif(trim(p_admin_name), ''), split_part(coalesce(v_email, 'admin'), '@', 1)),
    coalesce(nullif(trim(p_admin_title), ''), 'Admin Entreprise'),
    coalesce(nullif(trim(p_city), ''), 'Conakry'),
    true
  );

  perform set_config('maintenax.provisioning_company_id', '', true);

  insert into public.audit_logs (
    company_id, actor_user_id, actor_name, category, action, entity_type, entity_id, reference, summary, outcome
  )
  values (
    v_company_id,
    v_uid,
    coalesce(nullif(trim(p_admin_name), ''), 'Admin'),
    'Système',
    'tenant_provisioned',
    'company',
    v_company_id::text,
    lower(trim(p_slug)),
    'Création de l’espace entreprise ' || trim(p_company_name),
    'Essai 14 jours activé'
  );

  return jsonb_build_object(
    'company_id', v_company_id,
    'slug', lower(trim(p_slug))
  );
end;
$$;

-- =============================================================================
-- FONCTIONS SÉCURISÉES DE VALIDATION DE PAIEMENT & WEBHOOK SERVEUR
-- =============================================================================

-- Supprimer les anciennes surcharges pour éviter toute ambiguïté
drop function if exists public.pay_client_invoice(uuid, text, text);
drop function if exists public.pay_client_invoice(uuid, text, text, text, text, jsonb);

-- Règlement manuel d'une facture client par un administrateur financier autorisé (payments:write + invoices:write) ou Super Admin
create or replace function public.pay_client_invoice(
  p_invoice_id uuid,
  p_payment_method text default 'Virement / Mobile Money',
  p_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_is_super boolean := false;
  v_company_id uuid;
  v_inv record;
  v_pay_ref text;
  v_payment_id uuid;
  v_actor_name text;
begin
  if auth.uid() is null then
    raise exception 'Sécurité : authentification requise.';
  end if;

  v_is_super := public.is_super_admin();
  v_company_id := public.current_company_id();

  if not v_is_super and not (
    public.has_permission('payments:write')
    and public.has_permission('invoices:write')
    and public.is_company_active(v_company_id)
  ) then
    raise exception 'Sécurité : seul un administrateur financier autorisé (payments:write + invoices:write) peut valider une facture.';
  end if;

  -- Verrouillage de la facture pour éviter toute double validation concurrente
  select * into v_inv
  from public.invoices
  where id = p_invoice_id
    and (v_is_super or company_id = v_company_id)
  for update;

  if not found then
    raise exception 'Facture introuvable ou accès refusé.';
  end if;

  if v_inv.status = 'Annulée' then
    raise exception 'Sécurité : impossible de régler une facture annulée.';
  end if;

  if v_inv.status = 'Payée' then
    return jsonb_build_object(
      'invoice_id', v_inv.id,
      'status', 'Payée',
      'already_paid', true
    );
  end if;

  v_pay_ref := coalesce(
    nullif(trim(p_reference), ''),
    'PAY-' || v_inv.invoice_number || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
  );

  -- 1. Enregistrement officiel et traçable du paiement validé par administrateur financier
  insert into public.payments (
    company_id,
    invoice_id,
    subscription_id,
    webhook_event_id,
    recorded_by_user_id,
    verified_by_user_id,
    payment_reference,
    direction,
    method,
    provider,
    provider_transaction_id,
    provider_confirmed,
    provider_confirmed_at,
    provider_payload,
    status,
    amount_xof,
    currency,
    paid_at,
    notes
  )
  values (
    v_inv.company_id,
    v_inv.id,
    null,
    null,
    auth.uid(),
    auth.uid(),
    v_pay_ref,
    'inbound_client',
    coalesce(nullif(trim(p_payment_method), ''), 'Virement / Mobile Money'),
    'manual_admin',
    null,
    false,
    null,
    '{}'::jsonb,
    'Payé',
    v_inv.total_xof,
    v_inv.currency,
    to_char(now() at time zone 'Africa/Conakry', 'DD Mon YYYY'),
    'Règlement validé par administrateur financier autorisé'
  )
  returning id into v_payment_id;

  -- 2. Mise à jour du statut de la facture (contrôlée par trg_enforce_invoices_integrity)
  update public.invoices
  set status = 'Payée'
  where id = v_inv.id
    and company_id = v_inv.company_id;

  -- 3. Mise à jour du solde dû et du CA du client
  update public.clients
  set open_balance_xof = greatest(0, open_balance_xof - v_inv.total_xof),
      total_revenue_ytd_xof = total_revenue_ytd_xof + v_inv.total_xof
  where id = v_inv.client_id
    and company_id = v_inv.company_id;

  -- 4. Journal d'audit infalsifiable
  select coalesce(nullif(full_name, ''), email, 'Admin Financier') into v_actor_name
  from public.profiles
  where id = auth.uid();

  insert into public.audit_logs (
    company_id, client_id, actor_user_id, actor_name, category, action,
    entity_type, entity_id, reference, summary, outcome, metadata
  )
  values (
    v_inv.company_id,
    v_inv.client_id,
    auth.uid(),
    coalesce(v_actor_name, 'Admin Financier'),
    'Facturation',
    'invoice_paid',
    'invoice',
    v_inv.id::text,
    v_inv.invoice_number,
    'Facture réglée via ' || coalesce(nullif(trim(p_payment_method), ''), 'Virement / Mobile Money'),
    'Payée',
    jsonb_build_object(
      'payment_id', v_payment_id,
      'payment_reference', v_pay_ref,
      'provider_confirmed', false,
      'verified_by_user_id', auth.uid()
    )
  );

  return jsonb_build_object(
    'invoice_id', v_inv.id,
    'payment_id', v_payment_id,
    'payment_reference', v_pay_ref,
    'status', 'Payée',
    'provider_confirmed', false
  );
end;
$$;

-- Validation manuelle d'un abonnement SaaS par le Super Admin plateforme uniquement
drop function if exists public.confirm_saas_subscription_payment(uuid, text, text, bigint, text, text, text, text, jsonb);

create or replace function public.confirm_saas_subscription_payment(
  p_subscription_id uuid,
  p_plan_code text,
  p_billing_interval text,
  p_amount_xof bigint,
  p_payment_method text,
  p_period_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_sub record;
  v_plan record;
  v_company record;
  v_payment_id uuid;
  v_pay_ref text;
  v_next_billing text;
begin
  if not public.is_super_admin() then
    raise exception 'Sécurité : seul un Super Admin plateforme peut valider manuellement un abonnement SaaS.';
  end if;

  select * into v_sub from public.subscriptions where id = p_subscription_id for update;
  if not found then
    raise exception 'Abonnement introuvable.';
  end if;

  select * into v_plan from public.saas_plans where code = coalesce(nullif(trim(p_plan_code), ''), v_sub.plan_code);
  if not found then
    raise exception 'Plan SaaS invalide.';
  end if;

  select * into v_company from public.companies where id = v_sub.company_id;

  v_pay_ref := 'SAAS-' || upper(v_company.slug) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_next_billing := to_char(
    now() + case when p_billing_interval = 'annual' then interval '1 year' else interval '1 month' end,
    'DD Mon YYYY'
  );

  insert into public.payments (
    company_id,
    invoice_id,
    subscription_id,
    webhook_event_id,
    recorded_by_user_id,
    verified_by_user_id,
    payment_reference,
    company_name,
    plan_code,
    billing_interval,
    direction,
    method,
    provider,
    provider_transaction_id,
    provider_confirmed,
    provider_confirmed_at,
    provider_payload,
    status,
    amount_xof,
    currency,
    paid_at,
    period_label,
    notes
  )
  values (
    v_sub.company_id,
    null,
    v_sub.id,
    null,
    auth.uid(),
    auth.uid(),
    v_pay_ref,
    v_company.name,
    v_plan.code,
    case when p_billing_interval = 'annual' then 'annual' else 'monthly' end,
    'saas_subscription',
    p_payment_method,
    'manual_admin',
    null,
    false,
    null,
    '{}'::jsonb,
    'Payé',
    p_amount_xof,
    v_sub.currency,
    to_char(now() at time zone 'Africa/Conakry', 'DD Mon YYYY'),
    coalesce(nullif(trim(p_period_label), ''), to_char(now() at time zone 'Africa/Conakry', 'Mon YYYY')),
    'Paiement abonnement SaaS validé par Super Admin'
  )
  returning id into v_payment_id;

  update public.subscriptions
  set plan_code = v_plan.code,
      status = 'active',
      billing_interval = case when p_billing_interval = 'annual' then 'annual' else 'monthly' end,
      monthly_price_xof = case when p_billing_interval = 'annual' then v_plan.annual_monthly_price_xof else v_plan.monthly_price_xof end,
      seat_limit = v_plan.seat_limit,
      equipment_limit = v_plan.equipment_limit,
      trial_days_remaining = 0,
      next_billing_date = v_next_billing
  where id = v_sub.id;

  insert into public.audit_logs (
    company_id, actor_user_id, actor_name, category, action, entity_type, entity_id, reference, summary, outcome
  )
  values (
    v_sub.company_id,
    auth.uid(),
    'Super Admin',
    'Facturation',
    'saas_subscription_paid',
    'subscription',
    v_sub.id::text,
    v_pay_ref,
    'Abonnement ' || v_plan.name || ' activé après validation Super Admin',
    'Actif'
  );

  return jsonb_build_object(
    'subscription_id', v_sub.id,
    'payment_id', v_payment_id,
    'payment_reference', v_pay_ref,
    'status', 'active'
  );
end;
$$;

-- Traitement serveur des webhooks de paiement vérifiés (exécutable UNIQUEMENT par service_role)
-- Exige une vérification HMAC et/ou réconciliation API côté Edge Function / backend avant appel.
create or replace function public.process_verified_payment_webhook(
  p_company_id uuid,
  p_direction text,
  p_target_id uuid,
  p_provider text,
  p_provider_transaction_id text,
  p_event_type text,
  p_provider_status text,
  p_received_amount_xof bigint,
  p_currency char(3),
  p_payment_method text default 'Mobile Money / Carte',
  p_verification_method text default 'hmac_and_api_reconciled',
  p_signature_verified boolean default false,
  p_api_reconciled boolean default false,
  p_signature_header text default null,
  p_raw_payload jsonb default '{}'::jsonb,
  p_plan_code text default null,
  p_billing_interval text default 'monthly',
  p_period_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_event_id uuid;
  v_payment_id uuid;
  v_pay_ref text;
  v_inv record;
  v_sub record;
  v_plan record;
  v_company record;
  v_expected_amount bigint;
  v_expected_currency char(3);
  v_next_billing text;
begin
  if not public.is_trusted_service_role() then
    raise exception 'Sécurité : fonction réservée exclusivement au serveur webhook (service_role).';
  end if;

  if not (p_signature_verified = true or p_api_reconciled = true) then
    raise exception 'Sécurité : un identifiant de transaction ne suffit pas ; signature HMAC ou réconciliation API requise.';
  end if;

  if p_provider not in ('orange_money', 'mtn_momo', 'wave', 'stripe', 'cinetpay', 'paystack', 'bank_transfer') then
    raise exception 'Sécurité : fournisseur de paiement non autorisé (%).', p_provider;
  end if;

  if nullif(trim(coalesce(p_provider_transaction_id, '')), '') is null then
    raise exception 'Sécurité : provider_transaction_id requis.';
  end if;

  if upper(trim(coalesce(p_provider_status, ''))) not in ('SUCCEEDED', 'PAID', 'COMPLETED', 'SUCCESS') then
    raise exception 'Sécurité : statut prestataire non encaissé (%).', p_provider_status;
  end if;

  if p_direction = 'inbound_client' then
    select * into v_inv
    from public.invoices
    where id = p_target_id and company_id = p_company_id
    for update;
    if not found then
      raise exception 'Facture introuvable pour cette entreprise.';
    end if;
    if v_inv.status = 'Annulée' then
      raise exception 'Sécurité : impossible d''encaisser une facture annulée.';
    end if;
    if v_inv.status = 'Payée' then
      return jsonb_build_object('invoice_id', v_inv.id, 'status', 'Payée', 'already_paid', true);
    end if;
    v_expected_amount := v_inv.total_xof;
    v_expected_currency := v_inv.currency;
  elsif p_direction = 'saas_subscription' then
    select * into v_sub
    from public.subscriptions
    where id = p_target_id and company_id = p_company_id
    for update;
    if not found then
      raise exception 'Abonnement introuvable pour cette entreprise.';
    end if;
    select * into v_plan
    from public.saas_plans
    where code = coalesce(nullif(trim(p_plan_code), ''), v_sub.plan_code);
    if not found then
      raise exception 'Plan SaaS introuvable.';
    end if;
    select * into v_company from public.companies where id = p_company_id;
    v_expected_amount := case
      when p_billing_interval = 'annual' then v_plan.annual_monthly_price_xof * 12
      else v_plan.monthly_price_xof
    end;
    v_expected_currency := v_sub.currency;
  else
    raise exception 'Direction de paiement invalide (%).', p_direction;
  end if;

  if p_received_amount_xof < v_expected_amount or p_currency <> v_expected_currency then
    raise exception 'Sécurité : montant (%) ou devise (%) reçu(e) incompatible avec l''attendu (% %).',
      p_received_amount_xof, p_currency, v_expected_amount, v_expected_currency;
  end if;

  -- Enregistrer la preuve vérifiée (bloque toute réutilisation du même transaction_id)
  insert into public.payment_webhook_events (
    company_id,
    provider,
    provider_transaction_id,
    event_type,
    provider_status,
    expected_amount_xof,
    received_amount_xof,
    currency,
    verification_method,
    signature_verified,
    api_reconciled,
    signature_header,
    raw_payload
  )
  values (
    p_company_id,
    p_provider,
    trim(p_provider_transaction_id),
    coalesce(nullif(trim(p_event_type), ''), 'payment.succeeded'),
    upper(trim(p_provider_status)),
    v_expected_amount,
    p_received_amount_xof,
    p_currency,
    p_verification_method,
    p_signature_verified,
    p_api_reconciled,
    p_signature_header,
    coalesce(p_raw_payload, '{}'::jsonb)
  )
  returning id into v_event_id;

  if p_direction = 'inbound_client' then
    v_pay_ref := 'WH-' || v_inv.invoice_number || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

    insert into public.payments (
      company_id, invoice_id, subscription_id, webhook_event_id,
      payment_reference, direction, method, provider, provider_transaction_id,
      provider_confirmed, provider_confirmed_at, provider_payload,
      status, amount_xof, currency, paid_at, notes
    )
    values (
      p_company_id, v_inv.id, null, v_event_id,
      v_pay_ref, 'inbound_client', coalesce(nullif(trim(p_payment_method), ''), p_provider),
      p_provider, trim(p_provider_transaction_id),
      true, now(), coalesce(p_raw_payload, '{}'::jsonb),
      'Payé', p_received_amount_xof, p_currency,
      to_char(now() at time zone 'Africa/Conakry', 'DD Mon YYYY'),
      'Paiement vérifié par webhook (' || p_verification_method || ')'
    )
    returning id into v_payment_id;

    update public.invoices set status = 'Payée'
    where id = v_inv.id and company_id = p_company_id;

    update public.clients
    set open_balance_xof = greatest(0, open_balance_xof - v_inv.total_xof),
        total_revenue_ytd_xof = total_revenue_ytd_xof + p_received_amount_xof
    where id = v_inv.client_id and company_id = p_company_id;

    insert into public.audit_logs (
      company_id, client_id, actor_name, category, action,
      entity_type, entity_id, reference, summary, outcome, metadata
    )
    values (
      p_company_id, v_inv.client_id, 'Webhook ' || p_provider, 'Facturation', 'invoice_paid_webhook',
      'invoice', v_inv.id::text, v_inv.invoice_number,
      'Paiement vérifié via webhook ' || p_provider, 'Payée',
      jsonb_build_object('payment_id', v_payment_id, 'webhook_event_id', v_event_id)
    );

    return jsonb_build_object('invoice_id', v_inv.id, 'payment_id', v_payment_id, 'webhook_event_id', v_event_id, 'status', 'Payée');
  end if;

  -- SaaS subscription webhook confirmation
  v_pay_ref := 'WH-SAAS-' || upper(v_company.slug) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_next_billing := to_char(
    now() + case when p_billing_interval = 'annual' then interval '1 year' else interval '1 month' end,
    'DD Mon YYYY'
  );

  insert into public.payments (
    company_id, invoice_id, subscription_id, webhook_event_id,
    payment_reference, company_name, plan_code, billing_interval,
    direction, method, provider, provider_transaction_id,
    provider_confirmed, provider_confirmed_at, provider_payload,
    status, amount_xof, currency, paid_at, period_label, notes
  )
  values (
    p_company_id, null, v_sub.id, v_event_id,
    v_pay_ref, v_company.name, v_plan.code, case when p_billing_interval = 'annual' then 'annual' else 'monthly' end,
    'saas_subscription', coalesce(nullif(trim(p_payment_method), ''), p_provider),
    p_provider, trim(p_provider_transaction_id),
    true, now(), coalesce(p_raw_payload, '{}'::jsonb),
    'Payé', p_received_amount_xof, p_currency,
    to_char(now() at time zone 'Africa/Conakry', 'DD Mon YYYY'),
    coalesce(nullif(trim(p_period_label), ''), to_char(now() at time zone 'Africa/Conakry', 'Mon YYYY')),
    'Paiement abonnement SaaS vérifié par webhook (' || p_verification_method || ')'
  )
  returning id into v_payment_id;

  update public.subscriptions
  set plan_code = v_plan.code,
      status = 'active',
      billing_interval = case when p_billing_interval = 'annual' then 'annual' else 'monthly' end,
      monthly_price_xof = case when p_billing_interval = 'annual' then v_plan.annual_monthly_price_xof else v_plan.monthly_price_xof end,
      seat_limit = v_plan.seat_limit,
      equipment_limit = v_plan.equipment_limit,
      trial_days_remaining = 0,
      next_billing_date = v_next_billing
  where id = v_sub.id and company_id = p_company_id;

  insert into public.audit_logs (
    company_id, actor_name, category, action, entity_type, entity_id, reference, summary, outcome, metadata
  )
  values (
    p_company_id, 'Webhook ' || p_provider, 'Facturation', 'saas_subscription_paid_webhook',
    'subscription', v_sub.id::text, v_pay_ref,
    'Abonnement ' || v_plan.name || ' activé après vérification webhook ' || p_provider, 'Actif',
    jsonb_build_object('payment_id', v_payment_id, 'webhook_event_id', v_event_id)
  );

  return jsonb_build_object('subscription_id', v_sub.id, 'payment_id', v_payment_id, 'webhook_event_id', v_event_id, 'status', 'active');
end;
$$;

-- Droits d'exécution minimaux sur toutes les fonctions (SECURITY DEFINER & triggers)
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_roles_security() from public, anon, authenticated;
revoke all on function public.enforce_company_users_security() from public, anon, authenticated;
revoke all on function public.enforce_companies_security() from public, anon, authenticated;
revoke all on function public.enforce_profiles_security() from public, anon, authenticated;
revoke all on function public.enforce_clients_security() from public, anon, authenticated;
revoke all on function public.enforce_equipment_security() from public, anon, authenticated;
revoke all on function public.enforce_inventory_security() from public, anon, authenticated;
revoke all on function public.enforce_interventions_security() from public, anon, authenticated;
revoke all on function public.enforce_payments_integrity() from public, anon, authenticated;
revoke all on function public.enforce_invoices_integrity() from public, anon, authenticated;
revoke all on function public.enforce_notifications_security() from public, anon, authenticated;
revoke all on function public.enforce_audit_logs_security() from public, anon, authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

revoke all on function public.is_trusted_service_role() from public, anon;
grant execute on function public.is_trusted_service_role() to authenticated, service_role;

revoke all on function public.current_company_id() from public, anon;
grant execute on function public.current_company_id() to authenticated;

revoke all on function public.current_client_id() from public, anon;
grant execute on function public.current_client_id() to authenticated;

revoke all on function public.is_company_active(uuid) from public, anon;
grant execute on function public.is_company_active(uuid) to authenticated;

revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

revoke all on function public.is_company_admin(uuid) from public, anon;
grant execute on function public.is_company_admin(uuid) to authenticated;

revoke all on function public.is_client_user() from public, anon;
grant execute on function public.is_client_user() to authenticated;

revoke all on function public.has_permission(text) from public, anon;
grant execute on function public.has_permission(text) to authenticated;

revoke all on function public.provision_tenant_workspace(
  text, text, text, text, text, text, text, text, text, text, char, text, text, text, text, text
) from public, anon;
grant execute on function public.provision_tenant_workspace(
  text, text, text, text, text, text, text, text, text, text, char, text, text, text, text, text
) to authenticated;

revoke all on function public.pay_client_invoice(uuid, text, text) from public, anon;
grant execute on function public.pay_client_invoice(uuid, text, text) to authenticated;

revoke all on function public.confirm_saas_subscription_payment(uuid, text, text, bigint, text, text) from public, anon;
grant execute on function public.confirm_saas_subscription_payment(uuid, text, text, bigint, text, text) to authenticated;

revoke all on function public.process_verified_payment_webhook(
  uuid, text, uuid, text, text, text, text, bigint, char, text, text, boolean, boolean, text, jsonb, text, text, text
) from public, anon, authenticated;
grant execute on function public.process_verified_payment_webhook(
  uuid, text, uuid, text, text, text, text, bigint, char, text, text, boolean, boolean, text, jsonb, text, text, text
) to service_role;

-- =============================================================================
-- ROW-LEVEL SECURITY (RLS) RENFORCÉE — ISOLATION STRICTE PAR ENTREPRISE & RÔLE
-- =============================================================================

alter table public.companies enable row level security;
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.company_users enable row level security;
alter table public.clients enable row level security;
alter table public.equipment enable row level security;
alter table public.contracts enable row level security;
alter table public.interventions enable row level security;
alter table public.inventory enable row level security;
alter table public.invoices enable row level security;
alter table public.quotations enable row level security;
alter table public.saas_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- 1. COMPANIES
drop policy if exists "companies_select_own_or_super" on public.companies;
create policy "companies_select_own_or_super"
  on public.companies for select to authenticated
  using (id = public.current_company_id() or public.is_super_admin());

drop policy if exists "companies_insert_super" on public.companies;
create policy "companies_insert_super"
  on public.companies for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists "companies_update_admin_or_super" on public.companies;
create policy "companies_update_admin_or_super"
  on public.companies for update to authenticated
  using ((id = public.current_company_id() and public.has_permission('company:manage') and status = 'active') or public.is_super_admin())
  with check ((id = public.current_company_id() and public.has_permission('company:manage') and status = 'active') or public.is_super_admin());

-- 2. ROLES
drop policy if exists "roles_select_system_or_company" on public.roles;
create policy "roles_select_system_or_company"
  on public.roles for select to authenticated
  using (company_id is null or company_id = public.current_company_id() or public.is_super_admin());

drop policy if exists "roles_manage_custom_company" on public.roles;
drop policy if exists "roles_insert_custom_company" on public.roles;
create policy "roles_insert_custom_company"
  on public.roles for insert to authenticated
  with check (
    (company_id = public.current_company_id() and is_system = false and public.has_permission('roles:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

drop policy if exists "roles_update_custom_company" on public.roles;
create policy "roles_update_custom_company"
  on public.roles for update to authenticated
  using (
    (company_id = public.current_company_id() and is_system = false and public.has_permission('roles:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  )
  with check (
    (company_id = public.current_company_id() and is_system = false and public.has_permission('roles:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

drop policy if exists "roles_delete_custom_company" on public.roles;
create policy "roles_delete_custom_company"
  on public.roles for delete to authenticated
  using (
    (company_id = public.current_company_id() and is_system = false and public.has_permission('roles:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

-- 3. PROFILES
drop policy if exists "profiles_select_self_or_company" on public.profiles;
create policy "profiles_select_self_or_company"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (
      not public.is_client_user()
      and exists (
        select 1 from public.company_users cu
        where cu.user_id = public.profiles.id
          and cu.company_id = public.current_company_id()
      )
    )
  );

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update to authenticated
  using ((id = auth.uid() and is_active = true) or public.is_super_admin())
  with check ((id = auth.uid() and is_active = true) or public.is_super_admin());

-- 4. COMPANY_USERS
drop policy if exists "company_users_select_same_company" on public.company_users;
create policy "company_users_select_same_company"
  on public.company_users for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_super_admin()
    or (company_id = public.current_company_id() and not public.is_client_user())
  );

drop policy if exists "company_users_insert_admin" on public.company_users;
create policy "company_users_insert_admin"
  on public.company_users for insert to authenticated
  with check (
    (company_id = public.current_company_id() and public.has_permission('users:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

drop policy if exists "company_users_update_admin_or_self" on public.company_users;
create policy "company_users_update_admin_or_self"
  on public.company_users for update to authenticated
  using (
    (
      company_id = public.current_company_id()
      and public.is_company_active(company_id)
      and ((user_id = auth.uid() and not public.is_client_user()) or public.has_permission('users:manage'))
    )
    or public.is_super_admin()
  )
  with check (
    (
      company_id = public.current_company_id()
      and public.is_company_active(company_id)
      and ((user_id = auth.uid() and not public.is_client_user()) or public.has_permission('users:manage'))
    )
    or public.is_super_admin()
  );

drop policy if exists "company_users_delete_admin" on public.company_users;
create policy "company_users_delete_admin"
  on public.company_users for delete to authenticated
  using (
    (company_id = public.current_company_id() and public.has_permission('users:manage') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

-- 5. CLIENTS
drop policy if exists "clients_select_company" on public.clients;
create policy "clients_select_company"
  on public.clients for select to authenticated
  using (
    company_id = public.current_company_id()
    and (public.has_permission('clients:read') or id = public.current_client_id())
  );

drop policy if exists "clients_insert_company" on public.clients;
create policy "clients_insert_company"
  on public.clients for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('clients:write') and public.is_company_active(company_id));

drop policy if exists "clients_update_company" on public.clients;
create policy "clients_update_company"
  on public.clients for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('clients:write') and public.is_company_active(company_id))
  with check (company_id = public.current_company_id() and public.has_permission('clients:write') and public.is_company_active(company_id));

drop policy if exists "clients_delete_company" on public.clients;
create policy "clients_delete_company"
  on public.clients for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('clients:delete') and public.is_company_active(company_id));

-- 6. EQUIPMENT
drop policy if exists "equipment_select_company_or_client" on public.equipment;
create policy "equipment_select_company_or_client"
  on public.equipment for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.has_permission('equipments:read')
      or (client_id = public.current_client_id() and public.has_permission('equipments:read_own'))
    )
  );

drop policy if exists "equipment_insert_company" on public.equipment;
create policy "equipment_insert_company"
  on public.equipment for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('equipments:write') and public.is_company_active(company_id));

drop policy if exists "equipment_update_company" on public.equipment;
create policy "equipment_update_company"
  on public.equipment for update to authenticated
  using (
    company_id = public.current_company_id()
    and public.is_company_active(company_id)
    and (public.has_permission('equipments:write') or public.has_permission('equipments:update_meter'))
  )
  with check (
    company_id = public.current_company_id()
    and public.is_company_active(company_id)
    and (public.has_permission('equipments:write') or public.has_permission('equipments:update_meter'))
  );

drop policy if exists "equipment_delete_company" on public.equipment;
create policy "equipment_delete_company"
  on public.equipment for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('equipments:delete') and public.is_company_active(company_id));

-- 7. CONTRACTS
drop policy if exists "contracts_select_company_or_client" on public.contracts;
create policy "contracts_select_company_or_client"
  on public.contracts for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.has_permission('contracts:read')
      or (client_id = public.current_client_id() and public.has_permission('contracts:read_own'))
    )
  );

drop policy if exists "contracts_insert_company" on public.contracts;
create policy "contracts_insert_company"
  on public.contracts for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('contracts:write') and public.is_company_active(company_id));

drop policy if exists "contracts_update_company" on public.contracts;
create policy "contracts_update_company"
  on public.contracts for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('contracts:write') and public.is_company_active(company_id))
  with check (company_id = public.current_company_id() and public.has_permission('contracts:write') and public.is_company_active(company_id));

drop policy if exists "contracts_delete_company" on public.contracts;
create policy "contracts_delete_company"
  on public.contracts for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('contracts:delete') and public.is_company_active(company_id));

-- 8. INTERVENTIONS
drop policy if exists "interventions_select_company_or_client" on public.interventions;
create policy "interventions_select_company_or_client"
  on public.interventions for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.has_permission('interventions:read')
      or (client_id = public.current_client_id() and public.has_permission('interventions:read_own'))
    )
  );

drop policy if exists "interventions_insert_company_or_client" on public.interventions;
create policy "interventions_insert_company_or_client"
  on public.interventions for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and public.is_company_active(company_id)
    and (
      public.has_permission('interventions:write')
      or (client_id = public.current_client_id() and public.has_permission('interventions:request'))
    )
  );

drop policy if exists "interventions_update_company" on public.interventions;
create policy "interventions_update_company"
  on public.interventions for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('interventions:write') and public.is_company_active(company_id))
  with check (company_id = public.current_company_id() and public.has_permission('interventions:write') and public.is_company_active(company_id));

drop policy if exists "interventions_delete_company" on public.interventions;
create policy "interventions_delete_company"
  on public.interventions for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('interventions:delete') and public.is_company_active(company_id));

-- 9. INVENTORY
drop policy if exists "inventory_select_company" on public.inventory;
create policy "inventory_select_company"
  on public.inventory for select to authenticated
  using (company_id = public.current_company_id() and public.has_permission('inventory:read'));

drop policy if exists "inventory_insert_company" on public.inventory;
create policy "inventory_insert_company"
  on public.inventory for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('inventory:write') and public.is_company_active(company_id));

drop policy if exists "inventory_update_company" on public.inventory;
create policy "inventory_update_company"
  on public.inventory for update to authenticated
  using (
    company_id = public.current_company_id()
    and public.is_company_active(company_id)
    and (public.has_permission('inventory:write') or public.has_permission('inventory:consume'))
  )
  with check (
    company_id = public.current_company_id()
    and public.is_company_active(company_id)
    and (public.has_permission('inventory:write') or public.has_permission('inventory:consume'))
  );

drop policy if exists "inventory_delete_company" on public.inventory;
create policy "inventory_delete_company"
  on public.inventory for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('inventory:delete') and public.is_company_active(company_id));

-- 10. INVOICES & QUOTATIONS
drop policy if exists "invoices_select_company_or_client" on public.invoices;
create policy "invoices_select_company_or_client"
  on public.invoices for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.has_permission('invoices:read')
      or (client_id = public.current_client_id() and public.has_permission('invoices:read_own'))
    )
  );

drop policy if exists "invoices_insert_company" on public.invoices;
create policy "invoices_insert_company"
  on public.invoices for insert to authenticated
  with check (
    company_id = public.current_company_id()
    and public.has_permission('invoices:write')
    and public.is_company_active(company_id)
    and status <> 'Payée'
  );

drop policy if exists "invoices_update_company" on public.invoices;
create policy "invoices_update_company"
  on public.invoices for update to authenticated
  using (
    company_id = public.current_company_id()
    and public.has_permission('invoices:write')
    and public.is_company_active(company_id)
    and status <> 'Payée'
  )
  with check (
    company_id = public.current_company_id()
    and public.has_permission('invoices:write')
    and public.is_company_active(company_id)
    -- Passage au statut 'Payée' interdit par UPDATE direct : utiliser pay_client_invoice()
    and status <> 'Payée'
  );

drop policy if exists "invoices_delete_company" on public.invoices;
create policy "invoices_delete_company"
  on public.invoices for delete to authenticated
  using (
    company_id = public.current_company_id()
    and public.has_permission('invoices:delete')
    and public.is_company_active(company_id)
    and status <> 'Payée'
  );

drop policy if exists "quotations_select_company_or_client" on public.quotations;
drop policy if exists "quotations_select_company" on public.quotations;
create policy "quotations_select_company_or_client"
  on public.quotations for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      public.has_permission('invoices:read')
      or (client_id = public.current_client_id() and public.has_permission('invoices:read_own'))
    )
  );

drop policy if exists "quotations_insert_company" on public.quotations;
create policy "quotations_insert_company"
  on public.quotations for insert to authenticated
  with check (company_id = public.current_company_id() and public.has_permission('invoices:write') and public.is_company_active(company_id));

drop policy if exists "quotations_update_company" on public.quotations;
create policy "quotations_update_company"
  on public.quotations for update to authenticated
  using (company_id = public.current_company_id() and public.has_permission('invoices:write') and public.is_company_active(company_id))
  with check (company_id = public.current_company_id() and public.has_permission('invoices:write') and public.is_company_active(company_id));

drop policy if exists "quotations_delete_company" on public.quotations;
create policy "quotations_delete_company"
  on public.quotations for delete to authenticated
  using (company_id = public.current_company_id() and public.has_permission('invoices:delete') and public.is_company_active(company_id));

-- 11. SAAS_PLANS & SUBSCRIPTIONS
drop policy if exists "saas_plans_public_read" on public.saas_plans;
create policy "saas_plans_public_read"
  on public.saas_plans for select to anon, authenticated
  using (true);

drop policy if exists "saas_plans_super_admin_update" on public.saas_plans;
create policy "saas_plans_super_admin_update"
  on public.saas_plans for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "subscriptions_select_company_or_super" on public.subscriptions;
create policy "subscriptions_select_company_or_super"
  on public.subscriptions for select to authenticated
  using (
    (company_id = public.current_company_id() and public.has_permission('subscriptions:read'))
    or public.is_super_admin()
  );

-- Seul le Super Admin (ou les fonctions SECURITY DEFINER provision_tenant_workspace / confirm_saas_subscription_payment) modifie les abonnements
drop policy if exists "subscriptions_manage_company_or_super" on public.subscriptions;
drop policy if exists "subscriptions_manage_super_only" on public.subscriptions;
create policy "subscriptions_manage_super_only"
  on public.subscriptions for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- 11b. PAYMENT_WEBHOOK_EVENTS (Lecture seule Super Admin ; écriture réservée à service_role)
drop policy if exists "payment_webhook_events_super_admin_select" on public.payment_webhook_events;
create policy "payment_webhook_events_super_admin_select"
  on public.payment_webhook_events for select to authenticated
  using (public.is_super_admin());

-- 12. PAYMENTS (Isolation stricte par client/entreprise + validation exclusivement autorisée)
drop policy if exists "payments_select_company_or_super" on public.payments;
create policy "payments_select_company_or_super"
  on public.payments for select to authenticated
  using (
    public.is_super_admin()
    or (
      company_id = public.current_company_id()
      and (
        public.has_permission('payments:read')
        or (
          public.has_permission('payments:read_own')
          and direction = 'inbound_client'
          and exists (
            select 1 from public.invoices i
            where i.id = payments.invoice_id
              and i.company_id = payments.company_id
              and i.client_id = public.current_client_id()
          )
        )
      )
    )
  );

drop policy if exists "payments_insert_company_or_super" on public.payments;
create policy "payments_insert_company_or_super"
  on public.payments for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      company_id = public.current_company_id()
      and direction = 'inbound_client'
      and public.has_permission('payments:write')
      and public.is_company_active(company_id)
      and provider_confirmed = false
    )
  );

drop policy if exists "payments_update_super_only" on public.payments;
create policy "payments_update_super_only"
  on public.payments for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- 13. NOTIFICATIONS
drop policy if exists "notifications_select_company" on public.notifications;
create policy "notifications_select_company"
  on public.notifications for select to authenticated
  using (
    company_id = public.current_company_id()
    and (
      recipient_user_id = auth.uid()
      or public.has_permission('notifications:send')
      or (recipient_user_id is null and not public.is_client_user() and recipient_role = 'all')
    )
  );

drop policy if exists "notifications_insert_company" on public.notifications;
create policy "notifications_insert_company"
  on public.notifications for insert to authenticated
  with check (
    (company_id = public.current_company_id() and public.has_permission('notifications:send') and public.is_company_active(company_id))
    or public.is_super_admin()
  );

drop policy if exists "notifications_update_company" on public.notifications;
create policy "notifications_update_company"
  on public.notifications for update to authenticated
  using (
    company_id = public.current_company_id()
    and (
      recipient_user_id = auth.uid()
      or public.has_permission('notifications:send')
      or (recipient_user_id is null and not public.is_client_user() and recipient_role = 'all')
    )
  )
  with check (
    company_id = public.current_company_id()
    and (
      recipient_user_id = auth.uid()
      or public.has_permission('notifications:send')
      or (recipient_user_id is null and not public.is_client_user() and recipient_role = 'all')
    )
  );

-- 14. AUDIT_LOGS (Lecture cloisonnée + insertion authentifiée uniquement, aucune mise à jour/suppression)
drop policy if exists "audit_logs_select_company_or_super" on public.audit_logs;
create policy "audit_logs_select_company_or_super"
  on public.audit_logs for select to authenticated
  using (
    public.is_super_admin()
    or (
      company_id = public.current_company_id()
      and (
        (
          public.is_client_user()
          and client_id = public.current_client_id()
          and category in ('Intervention', 'Contrat', 'Facturation', 'Préventif')
        )
        or (
          not public.is_client_user()
          and (
            category in ('Intervention', 'Contrat', 'Préventif', 'Système')
            or (category = 'Facturation' and (public.has_permission('invoices:read') or public.has_permission('payments:read') or public.has_permission('company:manage')))
            or (category = 'Sécurité' and (public.has_permission('roles:read') or public.has_permission('users:read') or public.has_permission('company:manage')))
          )
        )
      )
    )
  );

drop policy if exists "audit_logs_insert_company_or_super" on public.audit_logs;
create policy "audit_logs_insert_company_or_super"
  on public.audit_logs for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      company_id = public.current_company_id()
      and public.is_company_active(company_id)
      and not public.is_client_user()
      and (actor_user_id is null or actor_user_id = auth.uid())
    )
  );
