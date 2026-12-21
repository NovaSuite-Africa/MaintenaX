-- =============================================================================
-- MaintenaX (NovaSuite Africa) — Migration 002 : Sécurisation et fiabilisation
-- du provisionnement d'entreprise (public.provision_tenant_workspace)
-- =============================================================================
-- Objectifs :
-- 1. Conserver la signature exacte à 16 paramètres (aucune surcharge ambiguë).
-- 2. Sérialiser les appels concurrents par utilisateur (pg_advisory_xact_lock)
--    pour empêcher tout doublon d'entreprise ou d'abonnement.
-- 3. Rendre la reprise après échec partiel idempotente et sûre.
-- 4. Bloquer la création d'entreprise parallèle si une invitation active
--    pré-existe pour l'e-mail confirmé de l'utilisateur.
-- 5. Ne générer AUCUNE fausse donnée fiscale ou bancaire (NIF, RCCM, Wave,
--    compte bancaire restent vides '' jusqu'à saisie réelle par l'admin).
-- 6. Valider explicitement les données obligatoires, le rôle company_admin
--    et le forfait SaaS (avec repli contrôlé sur 'growth').
-- 7. Conserver SECURITY DEFINER, search_path restreint et privilèges minimaux.
--
-- IMPORTANT :
-- - Aucune table n'est supprimée ni recréée.
-- - Aucune donnée existante n'est supprimée.
-- - Le RLS reste strictement actif sur toutes les tables.
-- - À exécuter manuellement dans le SQL Editor de Supabase.
-- =============================================================================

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
  v_company_name text := trim(coalesce(p_company_name, ''));
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_country text := coalesce(nullif(trim(p_country), ''), 'Guinée');
  v_city text := coalesce(nullif(trim(p_city), ''), 'Conakry');
  v_address text := trim(coalesce(p_address, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_website text := trim(coalesce(p_website, ''));
  v_language text := lower(coalesce(nullif(trim(p_language), ''), 'fr'));
  v_currency char(3);
  v_timezone text := coalesce(nullif(trim(p_timezone), ''), 'Africa/Conakry');
  v_admin_name text;
  v_admin_title text := coalesce(nullif(trim(p_admin_title), ''), 'Admin Entreprise');
  v_plan_code text := lower(coalesce(nullif(trim(p_plan_code), ''), 'growth'));
  v_billing_interval text := case
    when lower(trim(coalesce(p_billing_interval, 'monthly'))) = 'annual' then 'annual'
    else 'monthly'
  end;
  v_logo_url text := nullif(trim(coalesce(p_logo_url, '')), '');
  v_existing record;
  v_company_id uuid;
  v_subscription_id uuid;
  v_role_admin_id uuid;
  v_plan record;
  v_price bigint;
  v_trial_end text;
begin
  -- 1. Exiger une session Supabase Auth authentifiée et valide
  if v_uid is null then
    raise exception 'Authentification requise pour provisionner un espace entreprise.';
  end if;

  -- Verrou transactionnel par utilisateur pour bloquer les créations concurrentes
  perform pg_advisory_xact_lock(hashtext('maintenax:provision:' || v_uid::text));

  -- 2. Récupérer l'adresse e-mail réelle depuis auth.users
  select lower(email) into v_email
  from auth.users
  where id = v_uid;

  if v_email is null or length(v_email) = 0 then
    raise exception 'Compte utilisateur introuvable ou adresse e-mail manquante.';
  end if;

  -- 3. Valider strictement les champs obligatoires et les listes autorisées
  if length(v_company_name) < 2 then
    raise exception 'Nom d''entreprise invalide (minimum 2 caractères).';
  end if;

  if not (v_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$') or length(v_slug) < 3 or length(v_slug) > 60 then
    raise exception 'Identifiant (slug) d''entreprise invalide. Utilisez uniquement des lettres minuscules, chiffres et tirets (3 à 60 caractères).';
  end if;

  if v_language not in ('fr', 'en', 'ar', 'pt', 'es') then
    v_language := 'fr';
  end if;

  v_currency := upper(coalesce(nullif(trim(coalesce(p_currency::text, '')), ''), 'GNF'))::char(3);
  if v_currency not in ('GNF', 'XOF', 'XAF', 'USD', 'EUR', 'GBP') then
    raise exception 'Devise non supportée : %. Valeurs autorisées : GNF, XOF, XAF, USD, EUR, GBP.', v_currency;
  end if;

  -- Valider le logo transmis (aucune URL javascript: ni payload excessif)
  if v_logo_url is not null then
    if length(v_logo_url) > 600000 then
      raise exception 'Le logo dépasse la taille maximale autorisée (500 Ko).';
    end if;
    if not (
      v_logo_url ~* '^https?://'
      or v_logo_url ~* '^data:image/(png|jpeg|jpg|webp);base64,'
    ) then
      v_logo_url := null;
    end if;
  end if;

  -- 4. Protection anti-doublon & idempotence pour un utilisateur déjà rattaché
  select
    cu.company_id,
    c.slug as company_slug,
    r.code as role_code,
    s.id as subscription_id
  into v_existing
  from public.company_users cu
  join public.companies c on c.id = cu.company_id
  join public.roles r on r.id = cu.role_id
  left join public.subscriptions s on s.company_id = c.id
  where cu.user_id = v_uid
  order by cu.created_at asc
  limit 1;

  if found and not public.is_super_admin() then
    -- Reprise idempotente uniquement si la même entreprise vient d'être provisionnée par ce même admin
    if v_existing.company_slug = v_slug and v_existing.role_code = 'company_admin' then
      return jsonb_build_object(
        'company_id', v_existing.company_id,
        'slug', v_existing.company_slug,
        'subscription_id', v_existing.subscription_id,
        'already_provisioned', true
      );
    end if;
    raise exception 'Sécurité : cet utilisateur est déjà rattaché à une entreprise existante (%).', v_existing.company_slug;
  end if;

  -- Empêcher un collaborateur invité (e-mail en attente) de créer un tenant parasite
  if exists (
    select 1
    from public.company_users cu
    where lower(cu.email) = v_email
      and cu.user_id is null
      and cu.is_active = true
  ) and not public.is_super_admin() then
    raise exception 'Une invitation active existe déjà pour %. Veuillez actualiser votre session pour rejoindre votre entreprise.', v_email;
  end if;

  -- 5. Vérifier la disponibilité du slug d'entreprise
  if exists (select 1 from public.companies where lower(slug) = v_slug) then
    raise exception 'Cet identifiant (slug) "%" est déjà utilisé par une autre entreprise. Veuillez en choisir un autre.', v_slug;
  end if;

  -- 6. Vérifier la présence du forfait SaaS et du rôle système company_admin
  select * into v_plan
  from public.saas_plans
  where code = v_plan_code
  limit 1;

  if not found then
    select * into v_plan
    from public.saas_plans
    where code = 'growth'
    limit 1;
  end if;

  if not found then
    raise exception 'Configuration incomplète : aucun forfait SaaS (notamment "growth") n''est présent dans public.saas_plans.';
  end if;

  select id into v_role_admin_id
  from public.roles
  where company_id is null
    and is_system = true
    and code = 'company_admin'
  limit 1;

  if v_role_admin_id is null then
    raise exception 'Configuration incomplète : le rôle système "company_admin" est introuvable dans public.roles.';
  end if;

  v_admin_name := coalesce(
    nullif(trim(p_admin_name), ''),
    split_part(v_email, '@', 1)
  );

  v_price := case
    when v_billing_interval = 'annual' then v_plan.annual_monthly_price_xof
    else v_plan.monthly_price_xof
  end;

  v_trial_end := to_char(now() + interval '14 days', 'YYYY-MM-DD');

  -- 7. Créer / mettre à jour le profil utilisateur
  insert into public.profiles (id, email, full_name, job_title, preferred_language, is_active)
  values (
    v_uid,
    v_email,
    v_admin_name,
    v_admin_title,
    v_language,
    true
  )
  on conflict (id) do update
    set full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
        job_title = coalesce(nullif(excluded.job_title, ''), public.profiles.job_title),
        preferred_language = excluded.preferred_language;

  -- 8. Créer l'entreprise (aucune donnée fiscale ou bancaire fictive générée)
  insert into public.companies (
    slug, name, logo_url, address, phone, email, website, country, city,
    tax_number, rccm, language, currency, timezone, mobile_money, status
  )
  values (
    v_slug,
    v_company_name,
    v_logo_url,
    v_address,
    v_phone,
    lower(coalesce(nullif(trim(p_company_email), ''), v_email)),
    v_website,
    v_country,
    v_city,
    '',
    '',
    v_language,
    v_currency,
    v_timezone,
    jsonb_build_object(
      'orangeMoneyNumber', '',
      'mtnMoMoNumber', '',
      'waveMerchantId', '',
      'bankTransferDetails', ''
    ),
    'active'
  )
  returning id into v_company_id;

  -- 9. Créer l'abonnement d'essai 14 jours
  insert into public.subscriptions (
    company_id, plan_code, status, billing_interval, monthly_price_xof,
    currency, seat_limit, equipment_limit, trial_days_remaining, trial_ends_at, next_billing_date
  )
  values (
    v_company_id,
    v_plan.code,
    'trialing',
    v_billing_interval,
    v_price,
    v_currency,
    v_plan.seat_limit,
    v_plan.equipment_limit,
    14,
    v_trial_end,
    v_trial_end
  )
  returning id into v_subscription_id;

  -- 10. Associer l'utilisateur comme tout premier company_admin de cette entreprise
  perform set_config('maintenax.provisioning_company_id', v_company_id::text, true);

  insert into public.company_users (
    company_id, user_id, role_id, email, full_name, job_title, zone, is_active
  )
  values (
    v_company_id,
    v_uid,
    v_role_admin_id,
    v_email,
    v_admin_name,
    v_admin_title,
    v_city,
    true
  );

  perform set_config('maintenax.provisioning_company_id', '', true);

  -- 11. Journaliser l'événement d'audit système
  insert into public.audit_logs (
    company_id, actor_user_id, actor_name, category, action, entity_type, entity_id, reference, summary, outcome
  )
  values (
    v_company_id,
    v_uid,
    v_admin_name,
    'Système',
    'tenant_provisioned',
    'company',
    v_company_id::text,
    v_slug,
    'Création de l’espace entreprise ' || v_company_name,
    'Essai 14 jours activé'
  );

  return jsonb_build_object(
    'company_id', v_company_id,
    'slug', v_slug,
    'subscription_id', v_subscription_id,
    'already_provisioned', false
  );
end;
$$;

-- Privilèges stricts : inaccessible à public/anon, exécutable uniquement par authenticated
revoke all on function public.provision_tenant_workspace(
  text, text, text, text, text, text, text, text, text, text, char, text, text, text, text, text
) from public, anon;

grant execute on function public.provision_tenant_workspace(
  text, text, text, text, text, text, text, text, text, text, char, text, text, text, text, text
) to authenticated;

-- =============================================================================
-- REQUÊTES DE DIAGNOSTIC EN LECTURE SEULE (à copier manuellement si besoin)
-- =============================================================================
-- select
--   (select count(*) from auth.users) as auth_users_count,
--   (select count(*) from public.profiles) as profiles_count,
--   (select count(*) from public.companies) as companies_count,
--   (select count(*) from public.company_users) as company_users_count,
--   (select count(*) from public.subscriptions) as subscriptions_count,
--   (select count(*) from public.saas_plans) as saas_plans_count,
--   (select count(*) from public.roles where is_system = true and code = 'company_admin') as company_admin_role_count;
--
-- select id, email, email_confirmed_at, raw_user_meta_data -> 'pending_company' as pending_company
-- from auth.users
-- order by created_at desc;
--
-- select
--   has_function_privilege('anon', 'public.provision_tenant_workspace(text,text,text,text,text,text,text,text,text,text,char,text,text,text,text,text)', 'EXECUTE') as anon_can_execute,
--   has_function_privilege('authenticated', 'public.provision_tenant_workspace(text,text,text,text,text,text,text,text,text,text,char,text,text,text,text,text)', 'EXECUTE') as authenticated_can_execute;
