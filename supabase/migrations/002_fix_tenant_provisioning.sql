-- =============================================================================
-- MaintenaX (NovaSuite Africa) — Migration 002 : Sécurisation et fiabilisation
-- du provisionnement d'entreprise (public.provision_tenant_workspace)
-- =============================================================================
-- Objectifs :
-- 1. Conserver la signature exacte à 16 paramètres (aucune surcharge ambiguë).
-- 2. Durcir SECURITY DEFINER avec `SET search_path = ''` (recommandation Supabase)
--    et qualification explicite des schémas/fonctions/opérateurs.
-- 3. Sérialiser les appels concurrents par utilisateur ET par slug
--    (pg_advisory_xact_lock à deux clés) + gestion explicite de unique_violation.
-- 4. Rendre la reprise après échec partiel idempotente et sûre (vérification
--    stricte du rôle système company_admin, de l'état actif et de l'abonnement).
-- 5. Bloquer la création par un compte désactivé (profiles.is_active = false)
--    et bloquer la création parallèle si une invitation active pré-existe.
-- 6. Ne générer AUCUNE fausse donnée fiscale, bancaire ou d'adresse.
-- 7. Valider strictement les longueurs, formats (slug, devise, langue, fuseau,
--    e-mail entreprise, URL site web, logo data URI/https) et le forfait SaaS.
-- 8. Conserver les privilèges minimaux : REVOKE ALL PUBLIC/ANON, GRANT à authenticated.
--
-- GARANTIES :
-- - Aucune table n'est supprimée, recréée ou altérée.
-- - Aucune donnée existante n'est supprimée.
-- - Aucune politique RLS ni aucun trigger n'est désactivé.
-- - À exécuter manuellement dans le SQL Editor de Supabase après revue.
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
returns pg_catalog.jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid pg_catalog.uuid := auth.uid();
  v_email pg_catalog.text;
  v_profile_is_active pg_catalog.bool;
  v_company_name pg_catalog.text := pg_catalog.left(pg_catalog.btrim(coalesce(p_company_name, '')), 160);
  v_slug pg_catalog.text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_slug, '')));
  v_country pg_catalog.text := pg_catalog.left(coalesce(nullif(pg_catalog.btrim(p_country), ''), 'Guinée'), 80);
  v_city pg_catalog.text := pg_catalog.left(coalesce(nullif(pg_catalog.btrim(p_city), ''), 'Conakry'), 80);
  v_address pg_catalog.text := pg_catalog.left(pg_catalog.btrim(coalesce(p_address, '')), 300);
  v_phone pg_catalog.text := pg_catalog.left(pg_catalog.btrim(coalesce(p_phone, '')), 40);
  v_raw_company_email pg_catalog.text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_company_email, '')));
  v_company_email pg_catalog.text;
  v_raw_website pg_catalog.text := pg_catalog.btrim(coalesce(p_website, ''));
  v_website pg_catalog.text := '';
  v_language pg_catalog.text := pg_catalog.lower(coalesce(nullif(pg_catalog.btrim(p_language), ''), 'fr'));
  v_currency pg_catalog.bpchar(3);
  v_raw_timezone pg_catalog.text := coalesce(nullif(pg_catalog.btrim(p_timezone), ''), 'Africa/Conakry');
  v_timezone pg_catalog.text := 'Africa/Conakry';
  v_admin_name pg_catalog.text;
  v_admin_title pg_catalog.text := pg_catalog.left(coalesce(nullif(pg_catalog.btrim(p_admin_title), ''), 'Admin Entreprise'), 100);
  v_plan_code pg_catalog.text := pg_catalog.lower(coalesce(nullif(pg_catalog.btrim(p_plan_code), ''), 'growth'));
  v_billing_interval pg_catalog.text := case
    when pg_catalog.lower(pg_catalog.btrim(coalesce(p_billing_interval, 'monthly'))) = 'annual' then 'annual'
    else 'monthly'
  end;
  v_logo_url pg_catalog.text := nullif(pg_catalog.btrim(coalesce(p_logo_url, '')), '');
  v_is_super_admin pg_catalog.bool := false;
  v_existing record;
  v_company_id pg_catalog.uuid;
  v_subscription_id pg_catalog.uuid;
  v_role_admin_id pg_catalog.uuid;
  v_plan record;
  v_price pg_catalog.int8;
  v_trial_end pg_catalog.text;
begin
  -- 1. Exiger une session Supabase Auth authentifiée et valide
  if v_uid is null then
    raise exception 'Authentification requise pour provisionner un espace entreprise.';
  end if;

  -- Verrous transactionnels anti-doublon à deux clés (espaces de noms disjoints)
  -- Key 1 : par utilisateur (empêche le double clic / course signUp + onAuthStateChange)
  -- Key 2 : par slug (empêche la collision simultanée entre deux comptes distincts)
  perform pg_catalog.pg_advisory_xact_lock(104729, pg_catalog.hashtext(v_uid::pg_catalog.text));

  -- 2. Récupérer l'adresse e-mail réelle depuis auth.users (jamais depuis le client)
  select pg_catalog.lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid;

  if v_email is null or pg_catalog.length(pg_catalog.btrim(v_email)) = 0 then
    raise exception 'Compte utilisateur introuvable ou adresse e-mail manquante.';
  end if;

  -- Refuser toute tentative depuis un profil explicitement désactivé
  select p.is_active into v_profile_is_active
  from public.profiles p
  where p.id = v_uid;

  if found and v_profile_is_active is false then
    raise exception 'Ce compte utilisateur est désactivé. Contactez le support NovaSuite Africa.';
  end if;

  v_is_super_admin := public.is_super_admin();

  -- 3. Valider strictement les champs obligatoires et les listes autorisées
  if pg_catalog.length(v_company_name) < 2 then
    raise exception 'Nom d''entreprise invalide (minimum 2 caractères).';
  end if;

  if not (v_slug operator(pg_catalog.~) '^[a-z0-9]+(?:-[a-z0-9]+)*$')
     or pg_catalog.length(v_slug) < 3
     or pg_catalog.length(v_slug) > 60 then
    raise exception 'Identifiant (slug) d''entreprise invalide. Utilisez uniquement des lettres minuscules, chiffres et tirets (3 à 60 caractères).';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(104730, pg_catalog.hashtext(v_slug));

  if v_language not in ('fr', 'en', 'ar', 'pt', 'es') then
    v_language := 'fr';
  end if;

  v_currency := pg_catalog.upper(
    coalesce(nullif(pg_catalog.btrim(coalesce(p_currency::pg_catalog.text, '')), ''), 'GNF')
  )::pg_catalog.bpchar(3);

  if v_currency not in ('GNF', 'XOF', 'XAF', 'USD', 'EUR', 'GBP') then
    raise exception 'Devise non supportée : %. Valeurs autorisées : GNF, XOF, XAF, USD, EUR, GBP.', v_currency;
  end if;

  if pg_catalog.length(v_raw_timezone) <= 64
     and v_raw_timezone operator(pg_catalog.~) '^[A-Za-z0-9_/+:-]+$' then
    v_timezone := v_raw_timezone;
  end if;

  if v_raw_company_email operator(pg_catalog.~) '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     and pg_catalog.length(v_raw_company_email) <= 254 then
    v_company_email := v_raw_company_email;
  else
    v_company_email := v_email;
  end if;

  if pg_catalog.length(v_raw_website) > 0
     and pg_catalog.length(v_raw_website) <= 255
     and v_raw_website operator(pg_catalog.~*) '^https?://' then
    v_website := v_raw_website;
  end if;

  if v_plan_code not in ('starter', 'growth', 'enterprise') then
    v_plan_code := 'growth';
  end if;

  -- Valider le logo transmis (aucune URL javascript:/SVG ni payload excessif)
  if v_logo_url is not null then
    if pg_catalog.length(v_logo_url) > 600000 then
      raise exception 'Le logo dépasse la taille maximale autorisée (500 Ko).';
    end if;
    if not (
      v_logo_url operator(pg_catalog.~*) '^https?://'
      or v_logo_url operator(pg_catalog.~*) '^data:image/(png|jpeg|jpg|webp);base64,'
    ) then
      v_logo_url := null;
    end if;
  end if;

  -- 4. Charger le forfait SaaS et le rôle système company_admin
  select sp.* into v_plan
  from public.saas_plans sp
  where sp.code = v_plan_code
  limit 1;

  if not found then
    select sp.* into v_plan
    from public.saas_plans sp
    where sp.code = 'growth'
    limit 1;
  end if;

  if not found then
    raise exception 'Configuration incomplète : aucun forfait SaaS (notamment "growth") n''est présent dans public.saas_plans.';
  end if;

  select r.id into v_role_admin_id
  from public.roles r
  where r.company_id is null
    and r.is_system = true
    and r.code = 'company_admin'
  limit 1;

  if v_role_admin_id is null then
    raise exception 'Configuration incomplète : le rôle système "company_admin" est introuvable dans public.roles.';
  end if;

  v_price := case
    when v_billing_interval = 'annual' then v_plan.annual_monthly_price_xof
    else v_plan.monthly_price_xof
  end;

  v_trial_end := pg_catalog.to_char(
    pg_catalog.now() operator(pg_catalog.+) '14 days'::pg_catalog.interval,
    'YYYY-MM-DD'
  );

  -- 5. Protection anti-doublon & reprise idempotente pour un utilisateur déjà rattaché
  select
    cu.company_id,
    cu.is_active as membership_is_active,
    c.slug as company_slug,
    c.status as company_status,
    c.currency as company_currency,
    r.code as role_code,
    r.is_system as role_is_system,
    r.company_id as role_company_id,
    s.id as subscription_id
  into v_existing
  from public.company_users cu
  join public.companies c on c.id = cu.company_id
  join public.roles r on r.id = cu.role_id
  left join public.subscriptions s on s.company_id = c.id
  where cu.user_id = v_uid
  order by cu.created_at asc
  limit 1;

  if found and not v_is_super_admin then
    -- Reprise idempotente uniquement pour le même slug, compte/entreprise actifs
    -- et strictement détenteur du rôle système global company_admin
    if v_existing.company_slug = v_slug
       and v_existing.membership_is_active is true
       and v_existing.company_status = 'active'
       and v_existing.role_is_system is true
       and v_existing.role_company_id is null
       and v_existing.role_code = 'company_admin' then

      v_subscription_id := v_existing.subscription_id;

      -- Réparation atomique uniquement si l'abonnement manquait après un état partiel
      if v_subscription_id is null then
        insert into public.subscriptions (
          company_id, plan_code, status, billing_interval, monthly_price_xof,
          currency, seat_limit, equipment_limit, trial_days_remaining, trial_ends_at, next_billing_date
        )
        values (
          v_existing.company_id,
          v_plan.code,
          'trialing',
          v_billing_interval,
          v_price,
          v_existing.company_currency,
          v_plan.seat_limit,
          v_plan.equipment_limit,
          14,
          v_trial_end,
          v_trial_end
        )
        on conflict (company_id) do nothing
        returning id into v_subscription_id;

        if v_subscription_id is null then
          select s.id into v_subscription_id
          from public.subscriptions s
          where s.company_id = v_existing.company_id
          limit 1;
        end if;
      end if;

      return pg_catalog.jsonb_build_object(
        'company_id', v_existing.company_id,
        'slug', v_existing.company_slug,
        'subscription_id', v_subscription_id,
        'already_provisioned', true
      );
    end if;

    raise exception 'Sécurité : cet utilisateur est déjà rattaché à une entreprise existante (%).', v_existing.company_slug;
  end if;

  -- Empêcher un collaborateur invité (invitation active en attente) de créer un tenant parasite
  if exists (
    select 1
    from public.company_users cu
    where pg_catalog.lower(cu.email) = v_email
      and cu.user_id is null
      and cu.is_active = true
  ) and not v_is_super_admin then
    raise exception 'Une invitation active existe déjà pour %. Veuillez actualiser votre session pour rejoindre votre entreprise.', v_email;
  end if;

  -- 6. Vérifier la disponibilité du slug d'entreprise (sensibilité à la casse neutralisée)
  if exists (
    select 1
    from public.companies c
    where pg_catalog.lower(c.slug) = v_slug
  ) then
    raise exception 'Cet identifiant (slug) "%" est déjà utilisé par une autre entreprise. Veuillez en choisir un autre.', v_slug;
  end if;

  v_admin_name := pg_catalog.left(
    coalesce(
      nullif(pg_catalog.btrim(p_admin_name), ''),
      pg_catalog.split_part(v_email, '@', 1)
    ),
    120
  );

  -- 7. Créer / mettre à jour le profil utilisateur (sans modifier id, email ni is_active)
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
  begin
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
      v_company_email,
      v_website,
      v_country,
      v_city,
      '',
      '',
      v_language,
      v_currency,
      v_timezone,
      pg_catalog.jsonb_build_object(
        'orangeMoneyNumber', '',
        'mtnMoMoNumber', '',
        'waveMerchantId', '',
        'bankTransferDetails', ''
      ),
      'active'
    )
    returning id into v_company_id;
  exception
    when unique_violation then
      raise exception 'Cet identifiant (slug) "%" est déjà utilisé par une autre entreprise. Veuillez en choisir un autre.', v_slug;
  end;

  -- 9. Créer l'abonnement d'essai 14 jours (prix et quotas exclusivement issus de saas_plans)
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
  -- Compatible avec trg_enforce_company_users_security (vérifie company vide + rôle company_admin + auth.uid())
  perform pg_catalog.set_config('maintenax.provisioning_company_id', v_company_id::pg_catalog.text, true);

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

  perform pg_catalog.set_config('maintenax.provisioning_company_id', '', true);

  -- 11. Journaliser l'événement d'audit système (actor_user_id = v_uid)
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
    v_company_id::pg_catalog.text,
    v_slug,
    'Création de l’espace entreprise ' operator(pg_catalog.||) v_company_name,
    'Essai 14 jours activé'
  );

  return pg_catalog.jsonb_build_object(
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
-- REQUÊTES DE DIAGNOSTIC EN LECTURE SEULE (à exécuter manuellement après revue)
-- =============================================================================
-- select
--   p.proname,
--   pg_catalog.pg_get_userbyid(p.proowner) as owner,
--   p.prosecdef as security_definer,
--   p.proconfig as config_settings,
--   pg_catalog.pg_get_function_identity_arguments(p.oid) as identity_args,
--   pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
--   pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
-- from pg_catalog.pg_proc p
-- join pg_catalog.pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname = 'provision_tenant_workspace';
--
-- select
--   (select count(*) from auth.users) as auth_users_count,
--   (select count(*) from public.profiles) as profiles_count,
--   (select count(*) from public.companies) as companies_count,
--   (select count(*) from public.company_users) as company_users_count,
--   (select count(*) from public.subscriptions) as subscriptions_count,
--   (select count(*) from public.saas_plans) as saas_plans_count,
--   (select count(*) from public.roles where is_system = true and code = 'company_admin' and company_id is null) as company_admin_role_count;
