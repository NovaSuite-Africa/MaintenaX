import type { CurrencyCode } from '../core/currency';
import type { SupportedLanguage } from '../core/i18n/types';
import type { WorkspaceNotification } from '../core/notifications';
import type {
  BillingInterval,
  CompanyNotificationSettings,
  CompanyProfileUpdate,
  MobileMoneyConfig,
  PlanCode,
  SaasAccountRecord,
  SaasPaymentMethod,
  SaasPaymentRecord,
  SaasPaymentStatus,
  SaasPlanSpec,
  ScopedAuditLog,
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  ScopedInventoryItem,
  ScopedInvoice,
  ScopedQuotation,
  ScopedRoleRecord,
  ScopedTechnician,
  SubscriptionStatus,
  TenantCompanyRecord,
  TenantSubscription,
  TenantSubscriptionUpdate,
} from '../core/saas-store';
import type { ClientEquipmentItem } from '../data/clients-data';
import type {
  EnterpriseContract,
  EnterpriseIntervention,
  InterventionPriority,
  InterventionStatus,
  InterventionType,
} from '../data/enterprise-dashboard-data';
import {
  createDefaultChecklist,
  stageToDashboardStatus,
  type ConsumedPartLine,
  type InterventionAttachment,
  type InterventionChecklistItem,
  type StageAuditEvent,
  type WorkflowGpsStamp,
  type WorkflowIntervention,
  type WorkflowStageId,
} from '../data/interventions-workflow-data';
import { formatSupabaseAuthError } from '../modules/auth/auth-service';
import {
  getMaintenaxSupabaseClient,
  isSupabaseConfigured,
} from '../modules/auth/supabase-client';
import type { AuthContextUser, Permission, RoleCode } from '../modules/auth/types';

export interface TenantWorkspaceDataset {
  companies: TenantCompanyRecord[];
  accounts: SaasAccountRecord[];
  roles: ScopedRoleRecord[];
  plans: SaasPlanSpec[];
  payments: SaasPaymentRecord[];
  clients: ScopedClient[];
  equipments: ScopedEquipment[];
  history: ScopedHistory[];
  auditLogs: ScopedAuditLog[];
  contracts: ScopedContract[];
  technicians: ScopedTechnician[];
  interventions: ScopedIntervention[];
  inventory: ScopedInventoryItem[];
  invoices: ScopedInvoice[];
  quotations: ScopedQuotation[];
  notifications: WorkspaceNotification[];
}

function formatDateFr(isoOrText: string | null | undefined): string {
  if (!isoOrText) return '—';
  const parsed = new Date(isoOrText);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrText;
  }
  return parsed.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Conakry',
  });
}

function formatDateTimeFr(isoOrText: string | null | undefined): string {
  if (!isoOrText) return '—';
  const parsed = new Date(isoOrText);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrText;
  }
  return (
    parsed.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Conakry',
    }) +
    ' · ' +
    parsed.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Conakry',
    })
  );
}

export function dbStageToUi(stage: string | null | undefined): WorkflowStageId {
  if (stage === 'en_route') return 'deplacement';
  const valid: readonly WorkflowStageId[] = [
    'nouvelle',
    'assignation',
    'deplacement',
    'intervention',
    'rapport',
    'signature',
    'facturation',
  ];
  if (stage && (valid as readonly string[]).includes(stage)) {
    return stage as WorkflowStageId;
  }
  return 'nouvelle';
}

export function uiStageToDb(stage: WorkflowStageId): string {
  return stage === 'deplacement' ? 'en_route' : stage;
}

export function uiStatusToDb(status: InterventionStatus): string {
  if (status === 'En retard') return 'Ouverte';
  return status;
}

function dbContractTierToType(
  tier: string,
  scope: string,
): EnterpriseContract['contractType'] {
  if (scope.toLowerCase().includes('sla 4h')) return 'SLA 4h';
  if (tier === 'Gold 24/7') return 'Full Service';
  if (tier === 'Bronze') return 'Correctif';
  return 'Préventif';
}

function uiContractTypeToDbTier(
  type: EnterpriseContract['contractType'],
): 'Gold 24/7' | 'Silver' | 'Bronze' {
  if (type === 'Full Service' || type === 'SLA 4h') return 'Gold 24/7';
  if (type === 'Correctif') return 'Bronze';
  return 'Silver';
}

function mapPlanRow(row: Record<string, unknown>): SaasPlanSpec {
  return {
    code: row.code as PlanCode,
    name: String(row.name ?? row.code),
    targetAudience: String(row.target_audience ?? ''),
    monthlyPriceXof: Number(row.monthly_price_xof ?? 0),
    annualMonthlyPriceXof: Number(row.annual_monthly_price_xof ?? 0),
    seatLimit: Number(row.seat_limit ?? 10),
    equipmentLimit: Number(row.equipment_limit ?? 150),
    clientPortalIncluded: Boolean(row.client_portal_included),
    customRbacIncluded: Boolean(row.custom_rbac_included),
    slaSupport: String(row.sla_support ?? ''),
    highlights: Array.isArray(row.highlights)
      ? row.highlights.map(String)
      : [],
  };
}

function mapSubscriptionRow(
  row: Record<string, unknown>,
  fallbackCompanyId: string,
): TenantSubscription {
  return {
    id: String(row.id),
    companyId: String(row.company_id ?? fallbackCompanyId),
    planCode: (row.plan_code as PlanCode) ?? 'growth',
    status: (row.status as SubscriptionStatus) ?? 'trialing',
    billingInterval: (row.billing_interval as BillingInterval) ?? 'monthly',
    monthlyPriceXof: Number(row.monthly_price_xof ?? 0),
    seatLimit: Number(row.seat_limit ?? 40),
    equipmentLimit: Number(row.equipment_limit ?? 1000),
    trialDaysRemaining: Number(row.trial_days_remaining ?? 0),
    trialEndsAt: String(row.trial_ends_at ?? '—'),
    nextBillingDate: String(row.next_billing_date ?? '—'),
  };
}

function mapCompanyRow(
  row: Record<string, unknown>,
  subRow: Record<string, unknown> | undefined,
): TenantCompanyRecord {
  const companyId = String(row.id);
  const mobile = (row.mobile_money ?? {}) as Partial<MobileMoneyConfig>;
  const notif = (row.notification_settings ??
    {}) as Partial<CompanyNotificationSettings>;

  const subscription: TenantSubscription = subRow
    ? mapSubscriptionRow(subRow, companyId)
    : {
        id: `sub-placeholder-${companyId}`,
        companyId,
        planCode: 'growth',
        status: 'active',
        billingInterval: 'monthly',
        trialDaysRemaining: 0,
        trialEndsAt: '—',
        nextBillingDate: '—',
        seatLimit: 40,
        equipmentLimit: 1000,
        monthlyPriceXof: 240000,
      };

  return {
    id: companyId,
    slug: String(row.slug),
    name: String(row.name),
    logoUrl: (row.logo_url as string | null) ?? null,
    signatureDataUrl: (row.signature_data_url as string | null) ?? null,
    stampDataUrl: (row.stamp_data_url as string | null) ?? null,
    address: String(row.address ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    website: String(row.website ?? ''),
    country: String(row.country ?? 'Guinée'),
    city: String(row.city ?? 'Conakry'),
    taxNumber: String(row.tax_number ?? ''),
    rccm: String(row.rccm ?? ''),
    language: (row.language as SupportedLanguage) ?? 'fr',
    currency: (String(row.currency ?? 'GNF').trim() as CurrencyCode) || 'GNF',
    timezone: String(row.timezone ?? 'Africa/Conakry'),
    mobileMoney: {
      orangeMoneyNumber: mobile.orangeMoneyNumber ?? '',
      mtnMoMoNumber: mobile.mtnMoMoNumber ?? '',
      waveMerchantId: mobile.waveMerchantId ?? '',
      bankTransferDetails: mobile.bankTransferDetails ?? '',
    },
    notificationSettings: {
      emailEnabled: notif.emailEnabled ?? true,
      resendFromEmail: notif.resendFromEmail ?? 'notifications@maintenax.africa',
      pushEnabled: notif.pushEnabled ?? true,
      whatsappEnabled: notif.whatsappEnabled ?? false,
      whatsappBusinessNumber: notif.whatsappBusinessNumber ?? '',
      notifyOnAssignment: notif.notifyOnAssignment ?? true,
      notifyOnCompletion: notif.notifyOnCompletion ?? true,
      notifyOnInvoice: notif.notifyOnInvoice ?? true,
    },
    erpSystem:
      (row.erp_system as CompanyProfileUpdate['erpSystem']) ?? 'Aucun',
    erpWebhookUrl: String(row.erp_webhook_url ?? ''),
    status: (row.status as TenantCompanyRecord['status']) ?? 'active',
    createdAt: formatDateFr(row.created_at as string | undefined),
    subscription,
  };
}

export function mapNotificationRow(
  row: Record<string, unknown>,
): WorkspaceNotification {
  return {
    id: String(row.id),
    companyId: String(row.company_id),
    channel: (row.channel as WorkspaceNotification['channel']) ?? 'in_app',
    recipientRole: (row.recipient_role as RoleCode | 'all') ?? 'all',
    recipientLabel: String(row.recipient_label ?? ''),
    title: String(row.title ?? ''),
    message: String(row.body ?? ''),
    createdAt: formatDateTimeFr(row.created_at as string | undefined),
    read: Boolean(row.read_at),
    deliveryStatus:
      (row.delivery_status as WorkspaceNotification['deliveryStatus']) ?? 'sent',
    relatedRef: row.related_ref ? String(row.related_ref) : undefined,
  };
}

function throwIfError(err: unknown): never {
  throw new Error(formatSupabaseAuthError(err));
}

export async function fetchPublicSaasPlans(): Promise<SaasPlanSpec[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('saas_plans')
    .select('*')
    .order('monthly_price_xof', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapPlanRow);
}

export async function checkCompanySlugAvailability(
  slug: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !slug.trim()) return true;
  // Anonymous users cannot select public.companies due to strict tenant RLS;
  // exact uniqueness is enforced atomically by PostgreSQL during provision_tenant_workspace().
  return true;
}

export async function fetchTenantWorkspaceData(
  authUser: AuthContextUser,
): Promise<TenantWorkspaceDataset> {
  const supabase = getMaintenaxSupabaseClient();

  const [
    companiesRes,
    plansRes,
    subsRes,
    rolesRes,
    membersRes,
    clientsRes,
    equipmentRes,
    contractsRes,
    interventionsRes,
    inventoryRes,
    invoicesRes,
    quotationsRes,
    paymentsRes,
    notificationsRes,
    auditRes,
  ] = await Promise.all([
    supabase.from('companies').select('*').order('created_at', { ascending: false }),
    supabase.from('saas_plans').select('*').order('monthly_price_xof', { ascending: true }),
    supabase.from('subscriptions').select('*'),
    supabase.from('roles').select('*').order('is_system', { ascending: false }),
    supabase
      .from('company_users')
      .select('*, roles:role_id (id, code, name, permissions, is_system)')
      .order('created_at', { ascending: true }),
    supabase.from('clients').select('*').order('created_at', { ascending: false }),
    supabase.from('equipment').select('*').order('created_at', { ascending: false }),
    supabase.from('contracts').select('*').order('created_at', { ascending: false }),
    supabase.from('interventions').select('*').order('created_at', { ascending: false }),
    supabase.from('inventory').select('*').order('name', { ascending: true }),
    supabase.from('invoices').select('*').order('created_at', { ascending: false }),
    supabase.from('quotations').select('*').order('created_at', { ascending: false }),
    supabase.from('payments').select('*').order('created_at', { ascending: false }),
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(80),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(120),
  ]);

  if (companiesRes.error) throwIfError(companiesRes.error);

  const subByCompanyId = new Map<string, Record<string, unknown>>();
  for (const s of (subsRes.data ?? []) as Record<string, unknown>[]) {
    subByCompanyId.set(String(s.company_id), s);
  }

  const companies = ((companiesRes.data ?? []) as Record<string, unknown>[]).map(
    (c) => mapCompanyRow(c, subByCompanyId.get(String(c.id))),
  );

  const plans = ((plansRes.data ?? []) as Record<string, unknown>[]).map(mapPlanRow);

  const roles: ScopedRoleRecord[] = (
    (rolesRes.data ?? []) as Record<string, unknown>[]
  ).map((r) => ({
    id: String(r.id),
    companyId: r.company_id ? String(r.company_id) : null,
    code: String(r.code),
    name: String(r.name),
    description: String(r.description ?? ''),
    permissions: Array.isArray(r.permissions)
      ? (r.permissions as Permission[])
      : [],
    isSystem: Boolean(r.is_system),
  }));

  const accounts: SaasAccountRecord[] = (
    (membersRes.data ?? []) as Record<string, unknown>[]
  ).map((m) => {
    const rawRole = Array.isArray(m.roles) ? m.roles[0] : m.roles;
    const roleObj = (rawRole ?? {}) as Record<string, unknown>;
    const roleCode = (roleObj.code as RoleCode) ?? 'technician';
    return {
      id: String(m.id),
      userId: m.user_id ? String(m.user_id) : null,
      email: String(m.email),
      fullName: String(m.full_name),
      jobTitle: String(m.job_title ?? ''),
      companyId: String(m.company_id),
      roleId: String(m.role_id),
      roleCode,
      roleName: String(roleObj.name ?? roleCode),
      clientId: m.client_id ? String(m.client_id) : null,
      technicianId: roleCode === 'technician' ? String(m.id) : null,
      isActive: Boolean(m.is_active),
    };
  });

  const clients: ScopedClient[] = (
    (clientsRes.data ?? []) as Record<string, unknown>[]
  ).map((c) => ({
    id: String(c.id),
    companyId: String(c.company_id),
    code: String(c.code),
    name: String(c.name),
    industry: String(c.industry ?? ''),
    city: String(c.city ?? 'Conakry'),
    country: String(c.country ?? 'Guinée'),
    address: String(c.address ?? ''),
    taxId: String(c.tax_id ?? ''),
    status: (c.status as ScopedClient['status']) ?? 'Actif',
    primaryContact: {
      name: String(c.contact_name ?? ''),
      role: String(c.contact_role ?? ''),
      email: String(c.contact_email ?? ''),
      phone: String(c.contact_phone ?? ''),
    },
    totalRevenueYtdXof: Number(c.total_revenue_ytd_xof ?? 0),
    openBalanceXof: Number(c.open_balance_xof ?? 0),
    slaScorePct: Number(c.sla_score_pct ?? 100),
    createdAt: formatDateFr(c.created_at as string | undefined),
    accountNotes: String(c.account_notes ?? ''),
  }));

  const equipments: ScopedEquipment[] = (
    (equipmentRes.data ?? []) as Record<string, unknown>[]
  ).map((e) => ({
    id: String(e.id),
    companyId: String(e.company_id),
    clientId: e.client_id ? String(e.client_id) : '',
    parentEquipmentId: e.parent_equipment_id
      ? String(e.parent_equipment_id)
      : undefined,
    assetTag: String(e.asset_tag),
    name: String(e.name),
    category: String(e.category ?? ''),
    location: String(e.location ?? ''),
    criticality: (e.criticality as ClientEquipmentItem['criticality']) ?? 'Moyenne',
    status: (e.status as ClientEquipmentItem['status']) ?? 'Opérationnel',
    lastServiceDate: String(e.last_service_date ?? '—'),
    meterReading: String(e.meter_reading ?? '0 h'),
    manufacturer: e.manufacturer ? String(e.manufacturer) : undefined,
    model: e.model ? String(e.model) : undefined,
    serialNumber: e.serial_number ? String(e.serial_number) : undefined,
    installDate: e.install_date ? String(e.install_date) : undefined,
    warrantyUntil: e.warranty_until ? String(e.warranty_until) : undefined,
    nextPreventiveDate: e.next_preventive_date
      ? String(e.next_preventive_date)
      : undefined,
    siteCoords: (e.site_coords as { lat: number; lng: number } | null) ?? undefined,
  }));

  const rawInterventions = (interventionsRes.data ?? []) as Record<string, unknown>[];
  const interventions: ScopedIntervention[] = rawInterventions.map((row) => {
    const stage = dbStageToUi(row.stage as string);
    const arrivalRaw = (row.arrival_coords ?? null) as
      | (WorkflowGpsStamp & {
          gpsDeparture?: WorkflowGpsStamp;
          gpsCompletion?: WorkflowGpsStamp;
        })
      | null;
    const checklistRaw = Array.isArray(row.checklist)
      ? (row.checklist as InterventionChecklistItem[])
      : [];

    return {
      id: String(row.id),
      companyId: String(row.company_id),
      reference: String(row.reference),
      title: String(row.title),
      clientName: String(row.client_name ?? ''),
      siteCity: String(row.site_city ?? 'Conakry'),
      equipmentName: String(row.equipment_name ?? ''),
      assetTag: String(row.asset_tag ?? ''),
      interventionType:
        (row.intervention_type as InterventionType) ?? 'Corrective',
      priority: (row.priority as InterventionPriority) ?? 'Normale',
      status:
        (row.status as InterventionStatus) ?? stageToDashboardStatus(stage),
      technicianId: row.assigned_company_user_id
        ? String(row.assigned_company_user_id)
        : null,
      technicianName: String(row.technician_name ?? 'Non affecté'),
      slaDeadline: String(row.sla_deadline ?? 'Sous 24h'),
      scheduledSlot: String(row.scheduled_slot ?? 'À dispatcher'),
      scheduledDate: row.scheduled_date ? String(row.scheduled_date) : undefined,
      scheduledHour:
        typeof row.scheduled_hour === 'number' ? row.scheduled_hour : 9,
      estimatedDurationHours: Number(row.estimated_duration_hours ?? 2),
      siteCoordinates:
        (row.site_coordinates as EnterpriseIntervention['siteCoordinates']) ??
        undefined,
      estimatedRevenueXof: Number(row.estimated_revenue_xof ?? 0),
      stage,
      description: String(row.title ?? ''),
      arrivedOnSiteAt: row.gps_checked_in_at
        ? String(row.gps_checked_in_at)
        : undefined,
      gpsArrival: arrivalRaw
        ? {
            lat: arrivalRaw.lat,
            lng: arrivalRaw.lng,
            accuracyMeters: arrivalRaw.accuracyMeters,
            capturedAt: arrivalRaw.capturedAt,
            source: arrivalRaw.source,
          }
        : undefined,
      gpsDeparture: arrivalRaw?.gpsDeparture,
      gpsCompletion: arrivalRaw?.gpsCompletion,
      laborHours: Number(row.labor_hours ?? 0),
      hourlyRateXof: Number(row.hourly_rate_xof ?? 25000),
      partsUsed: Array.isArray(row.parts_used)
        ? (row.parts_used as ConsumedPartLine[])
        : [],
      checklist:
        checklistRaw.length > 0 ? checklistRaw : createDefaultChecklist(),
      attachments: Array.isArray(row.attachments)
        ? (row.attachments as InterventionAttachment[])
        : [],
      diagnosisNotes: String(row.diagnosis ?? ''),
      actionsTaken: String(row.actions_taken ?? ''),
      recommendations: String(row.recommendations ?? ''),
      equipmentFinalState:
        (row.equipment_final_state as WorkflowIntervention['equipmentFinalState']) ??
        'Opérationnel',
      clientSignerName: String(row.signer_name ?? ''),
      clientSignerRole: '',
      signatureDataUrl: row.signature_data_url
        ? String(row.signature_data_url)
        : null,
      signatureHash: row.signature_hash
        ? String(row.signature_hash)
        : undefined,
      signedAt: row.signed_at ? String(row.signed_at) : undefined,
      auditTrail: Array.isArray(row.audit_trail)
        ? (row.audit_trail as StageAuditEvent[])
        : [],
    };
  });

  // Derive Technicians dynamically from company_users with role technician
  const techMembers = ((membersRes.data ?? []) as Record<string, unknown>[]).filter(
    (m) => {
      const rawRole = Array.isArray(m.roles) ? m.roles[0] : m.roles;
      return (rawRole as Record<string, unknown> | null)?.code === 'technician';
    },
  );
  const technicians: ScopedTechnician[] = techMembers.map((m) => {
    const activeCount = interventions.filter(
      (i) => i.technicianId === String(m.id) && i.status !== 'Clôturée',
    ).length;
    const completedCount = interventions.filter(
      (i) => i.technicianId === String(m.id) && i.status === 'Clôturée',
    ).length;
    const rawTechStatus = String(m.tech_status ?? 'Disponible');
    const uiTechStatus: ScopedTechnician['status'] =
      rawTechStatus === 'En intervention'
        ? 'En intervention'
        : rawTechStatus === 'Hors service'
          ? 'En déplacement'
          : 'Disponible';

    return {
      id: String(m.id),
      companyId: String(m.company_id),
      fullName: String(m.full_name),
      specialty: String(m.specialty || m.job_title || 'Maintenance Industrielle'),
      zone: String(m.zone ?? 'Conakry'),
      status: uiTechStatus,
      activeInterventions: activeCount,
      completedThisMonth: completedCount,
      utilizationPct: Number(m.utilization_pct ?? Math.min(100, activeCount * 25)),
      slaRatePct: Number(m.sla_rate_pct ?? 100),
      currentAssignment: String(m.current_assignment ?? 'Poste prêt'),
      currentCoords:
        (m.current_coords as ScopedTechnician['currentCoords']) ?? undefined,
    };
  });

  const contracts: ScopedContract[] = (
    (contractsRes.data ?? []) as Record<string, unknown>[]
  ).map((c) => {
    const cId = c.client_id ? String(c.client_id) : null;
    const coveredCount = cId
      ? equipments.filter((e) => e.clientId === cId).length
      : 0;
    const rawStatus = String(c.status ?? 'Actif');
    return {
      id: String(c.id),
      companyId: String(c.company_id),
      contractNumber: String(c.contract_number),
      clientName: String(c.client_name ?? ''),
      sector: String(c.scope ?? 'Maintenance Industrielle'),
      contractType: dbContractTierToType(
        String(c.tier ?? 'Silver'),
        String(c.scope ?? ''),
      ),
      monthlyValueXof: Number(c.monthly_value_xof ?? 0),
      slaCompliancePct: Number(c.sla_compliance_pct ?? 100),
      renewalDate: String(c.renewal_date ?? '—'),
      daysUntilRenewal: Number(c.days_until_renewal ?? 365),
      status:
        rawStatus === 'En attente'
          ? 'Suspendu'
          : (rawStatus as EnterpriseContract['status']),
      coveredEquipments: coveredCount,
    };
  });

  const inventory: ScopedInventoryItem[] = (
    (inventoryRes.data ?? []) as Record<string, unknown>[]
  ).map((item) => ({
    id: String(item.id),
    companyId: String(item.company_id),
    compatibleEquipmentId: item.compatible_equipment_id
      ? String(item.compatible_equipment_id)
      : null,
    sku: String(item.sku),
    name: String(item.name),
    category: String(item.category ?? 'Pièces détachées'),
    warehouseLocation: String(item.warehouse_location ?? 'Magasin central'),
    unit: String(item.unit ?? 'unité'),
    quantityOnHand: Number(item.quantity_on_hand ?? 0),
    minimumThreshold: Number(item.minimum_threshold ?? 2),
    unitCostXof: Number(item.unit_cost_xof ?? 0),
    currency: (String(item.currency ?? 'GNF').trim() as CurrencyCode) || 'GNF',
    supplierName: String(item.supplier_name ?? ''),
    lastRestockedAt: item.last_restocked_at
      ? formatDateFr(String(item.last_restocked_at))
      : null,
  }));

  const invoices: ScopedInvoice[] = (
    (invoicesRes.data ?? []) as Record<string, unknown>[]
  ).map((inv) => ({
    id: String(inv.id),
    companyId: String(inv.company_id),
    clientId: String(inv.client_id),
    invoiceNumber: String(inv.invoice_number),
    contractRef: String(inv.contract_ref ?? ''),
    issuedAt: String(inv.issued_at ?? ''),
    dueAt: String(inv.due_at ?? ''),
    subtotalXof: Number(inv.subtotal_xof ?? 0),
    taxXof: Number(inv.tax_xof ?? 0),
    totalXof: Number(inv.total_xof ?? 0),
    status: (inv.status as ScopedInvoice['status']) ?? 'Émise',
  }));

  const quotations: ScopedQuotation[] = (
    (quotationsRes.data ?? []) as Record<string, unknown>[]
  ).map((q) => ({
    id: String(q.id),
    companyId: String(q.company_id),
    clientId: String(q.client_id),
    clientName: String(q.client_name ?? ''),
    quoteNumber: String(q.quote_number),
    title: String(q.title),
    issuedAt: String(q.issued_at ?? ''),
    validUntil: String(q.valid_until ?? ''),
    subtotalXof: Number(q.subtotal_xof ?? 0),
    taxXof: Number(q.tax_xof ?? 0),
    totalXof: Number(q.total_xof ?? 0),
    status: (q.status as ScopedQuotation['status']) ?? 'Envoyé',
  }));

  const companyNameMap = new Map(companies.map((c) => [c.id, c.name]));
  const payments: SaasPaymentRecord[] = (
    (paymentsRes.data ?? []) as Record<string, unknown>[]
  ).map((p) => ({
    id: String(p.id),
    reference: String(p.payment_reference),
    companyId: String(p.company_id),
    companyName: String(
      p.company_name || companyNameMap.get(String(p.company_id)) || '',
    ),
    subscriptionId: p.subscription_id ? String(p.subscription_id) : null,
    invoiceId: p.invoice_id ? String(p.invoice_id) : null,
    direction:
      (p.direction as SaasPaymentRecord['direction']) ?? 'saas_subscription',
    planCode: (p.plan_code as PlanCode) ?? 'growth',
    billingInterval: (p.billing_interval as BillingInterval) ?? 'monthly',
    amountXof: Number(p.amount_xof ?? 0),
    currency: (String(p.currency ?? 'GNF').trim() as CurrencyCode) || 'GNF',
    method: (p.method as SaasPaymentMethod) ?? 'Orange Money',
    status: (p.status as SaasPaymentStatus) ?? 'En attente',
    paidAt: String(p.paid_at ?? '—'),
    periodLabel: String(p.period_label ?? '—'),
    notes: p.notes ? String(p.notes) : undefined,
  }));

  const notifications = (
    (notificationsRes.data ?? []) as Record<string, unknown>[]
  ).map(mapNotificationRow);

  const auditLogs: ScopedAuditLog[] = (
    (auditRes.data ?? []) as Record<string, unknown>[]
  ).map((log) => ({
    id: String(log.id),
    companyId: String(log.company_id),
    clientId: log.client_id ? String(log.client_id) : null,
    actorUserId: log.actor_user_id ? String(log.actor_user_id) : null,
    actorName: String(log.actor_name ?? 'Système'),
    category: (log.category as ScopedAuditLog['category']) ?? 'Système',
    action: String(log.action ?? 'event'),
    entityType: String(log.entity_type ?? 'general'),
    entityId: log.entity_id ? String(log.entity_id) : null,
    reference: String(log.reference ?? ''),
    equipmentTag: log.equipment_tag ? String(log.equipment_tag) : null,
    summary: String(log.summary ?? ''),
    outcome: String(log.outcome ?? ''),
    createdAt: formatDateTimeFr(log.created_at as string | undefined),
  }));

  const history: ScopedHistory[] = auditLogs
    .filter(
      (log) =>
        log.clientId !== null &&
        (log.category === 'Intervention' ||
          log.category === 'Facturation' ||
          log.category === 'Contrat' ||
          log.category === 'Préventif'),
    )
    .map((log) => ({
      id: log.id,
      companyId: log.companyId,
      clientId: log.clientId as string,
      reference: log.reference,
      date: log.createdAt,
      category: log.category as ScopedHistory['category'],
      summary: log.summary,
      actor: log.actorName,
      outcome: log.outcome,
    }));

  // Ensure authUser's company is always represented if companiesRes was restricted
  if (companies.length === 0 && authUser.company) {
    companies.push({
      id: authUser.company.id,
      slug: authUser.company.slug,
      name: authUser.company.name,
      logoUrl: null,
      address: '',
      phone: '',
      email: authUser.email,
      website: '',
      country: 'Guinée',
      city: 'Conakry',
      taxNumber: '',
      rccm: '',
      language: 'fr',
      currency: 'GNF',
      timezone: 'Africa/Conakry',
      mobileMoney: {
        orangeMoneyNumber: '',
        mtnMoMoNumber: '',
        waveMerchantId: '',
        bankTransferDetails: '',
      },
      status: authUser.company.status,
      createdAt: '—',
      subscription: {
        id: 'sub-fallback',
        companyId: authUser.company.id,
        planCode: 'growth',
        status: 'active',
        billingInterval: 'monthly',
        trialDaysRemaining: 0,
        trialEndsAt: '—',
        nextBillingDate: '—',
        seatLimit: 40,
        equipmentLimit: 1000,
        monthlyPriceXof: 240000,
      },
    });
  }

  return {
    companies,
    accounts,
    roles,
    plans,
    payments,
    clients,
    equipments,
    history,
    auditLogs,
    contracts,
    technicians,
    interventions,
    inventory,
    invoices,
    quotations,
    notifications,
  };
}

// ============================================================================
// MUTATIONS — COMPANY, SUBSCRIPTIONS, PLANS & PAYMENTS
// ============================================================================

export async function updateCompanyProfileDb(
  companyId: string,
  update: CompanyProfileUpdate,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('companies')
    .update({
      name: update.name,
      logo_url: update.logoUrl,
      signature_data_url: update.signatureDataUrl ?? null,
      stamp_data_url: update.stampDataUrl ?? null,
      address: update.address,
      phone: update.phone,
      email: update.email,
      website: update.website,
      country: update.country,
      city: update.city,
      tax_number: update.taxNumber,
      rccm: update.rccm,
      language: update.language,
      currency: update.currency,
      timezone: update.timezone,
      mobile_money: update.mobileMoney,
      notification_settings: update.notificationSettings,
      erp_system: update.erpSystem ?? 'Aucun',
      erp_webhook_url: update.erpWebhookUrl ?? '',
    })
    .eq('id', companyId);
  if (error) throwIfError(error);
}

export async function updateCompanyCurrencyDb(
  companyId: string,
  currency: CurrencyCode,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('companies')
    .update({ currency })
    .eq('id', companyId);
  if (error) throwIfError(error);
}

export async function updateCompanyStatusDb(
  companyId: string,
  status: 'active' | 'suspended' | 'archived',
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('companies')
    .update({ status })
    .eq('id', companyId);
  if (error) throwIfError(error);
}

export async function createCompanyBySuperAdminDb(params: {
  name: string;
  slug: string;
  country: string;
  city: string;
  planCode: PlanCode;
  currency: CurrencyCode;
  timezone: string;
  plans: SaasPlanSpec[];
}): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const plan =
    params.plans.find((p) => p.code === params.planCode) ?? params.plans[1];
  const trialEnd = formatDateFr(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  );

  const { data: comp, error: compErr } = await supabase
    .from('companies')
    .insert({
      name: params.name.trim(),
      slug: params.slug.trim().toLowerCase(),
      country: params.country,
      city: params.city,
      currency: params.currency,
      timezone: params.timezone,
      status: 'active',
    })
    .select('id')
    .single();
  if (compErr || !comp) throwIfError(compErr);

  const { error: subErr } = await supabase.from('subscriptions').insert({
    company_id: comp.id,
    plan_code: plan.code,
    status: 'trialing',
    billing_interval: 'monthly',
    monthly_price_xof: plan.monthlyPriceXof,
    currency: params.currency,
    seat_limit: plan.seatLimit,
    equipment_limit: plan.equipmentLimit,
    trial_days_remaining: 14,
    trial_ends_at: trialEnd,
    next_billing_date: trialEnd,
  });
  if (subErr) throwIfError(subErr);
}

export async function updateTenantSubscriptionDb(
  companyId: string,
  update: TenantSubscriptionUpdate,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('subscriptions')
    .update({
      plan_code: update.planCode,
      status: update.status,
      billing_interval: update.billingInterval,
      monthly_price_xof: update.monthlyPriceXof,
      seat_limit: update.seatLimit,
      equipment_limit: update.equipmentLimit,
      trial_days_remaining: update.trialDaysRemaining,
      trial_ends_at: update.trialEndsAt,
      next_billing_date: update.nextBillingDate,
    })
    .eq('company_id', companyId);
  if (error) throwIfError(error);
}

export async function updateSaasPlanDb(
  planCode: PlanCode,
  updates: Partial<SaasPlanSpec>,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name;
  if (updates.targetAudience !== undefined)
    payload.target_audience = updates.targetAudience;
  if (updates.monthlyPriceXof !== undefined)
    payload.monthly_price_xof = updates.monthlyPriceXof;
  if (updates.annualMonthlyPriceXof !== undefined)
    payload.annual_monthly_price_xof = updates.annualMonthlyPriceXof;
  if (updates.seatLimit !== undefined) payload.seat_limit = updates.seatLimit;
  if (updates.equipmentLimit !== undefined)
    payload.equipment_limit = updates.equipmentLimit;
  if (updates.slaSupport !== undefined) payload.sla_support = updates.slaSupport;
  if (updates.clientPortalIncluded !== undefined)
    payload.client_portal_included = updates.clientPortalIncluded;
  if (updates.customRbacIncluded !== undefined)
    payload.custom_rbac_included = updates.customRbacIncluded;

  const { error } = await supabase
    .from('saas_plans')
    .update(payload)
    .eq('code', planCode);
  if (error) throwIfError(error);
}

export async function recordSaasPaymentDb(params: {
  company: TenantCompanyRecord;
  amountXof: number;
  method: SaasPaymentMethod;
  status: SaasPaymentStatus;
  periodLabel: string;
  notes?: string;
  actorUserId: string;
}): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  if (params.status === 'Payé') {
    const { error } = await supabase.rpc('confirm_saas_subscription_payment', {
      p_subscription_id: params.company.subscription.id,
      p_plan_code: params.company.subscription.planCode,
      p_billing_interval: params.company.subscription.billingInterval,
      p_amount_xof: params.amountXof,
      p_payment_method: params.method,
      p_period_label: params.periodLabel,
    });
    if (error) throwIfError(error);
    return;
  }

  const ref = `NS-PAY-${Date.now().toString().slice(-6)}`;
  const { error } = await supabase.from('payments').insert({
    company_id: params.company.id,
    subscription_id: params.company.subscription.id,
    recorded_by_user_id: params.actorUserId,
    payment_reference: ref,
    company_name: params.company.name,
    plan_code: params.company.subscription.planCode,
    billing_interval: params.company.subscription.billingInterval,
    direction: 'saas_subscription',
    method: params.method,
    provider: 'manual_admin',
    status: params.status,
    amount_xof: params.amountXof,
    currency: params.company.currency,
    paid_at: formatDateFr(new Date().toISOString()),
    period_label: params.periodLabel,
    notes: params.notes ?? null,
  });
  if (error) throwIfError(error);
}

export async function updateSaasPaymentStatusDb(
  payment: SaasPaymentRecord,
  nextStatus: SaasPaymentStatus,
  actorUserId: string,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  if (nextStatus === 'Payé' && payment.subscriptionId) {
    const { error } = await supabase.rpc('confirm_saas_subscription_payment', {
      p_subscription_id: payment.subscriptionId,
      p_plan_code: payment.planCode,
      p_billing_interval: payment.billingInterval,
      p_amount_xof: payment.amountXof,
      p_payment_method: payment.method,
      p_period_label: payment.periodLabel,
    });
    if (error) throwIfError(error);
    return;
  }

  const payload: Record<string, unknown> = { status: nextStatus };
  if (nextStatus === 'Payé') {
    payload.verified_by_user_id = actorUserId;
    payload.provider = 'manual_admin';
  }
  const { error } = await supabase
    .from('payments')
    .update(payload)
    .eq('id', payment.id);
  if (error) throwIfError(error);
}

// ============================================================================
// MUTATIONS — USERS & ROLES (RBAC)
// ============================================================================

export async function inviteCompanyMemberDb(params: {
  companyId: string;
  fullName: string;
  email: string;
  jobTitle: string;
  roleId: string;
  clientId?: string | null;
  city?: string;
}): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.from('company_users').insert({
    company_id: params.companyId,
    user_id: null,
    role_id: params.roleId,
    client_id: params.clientId ?? null,
    email: params.email.trim().toLowerCase(),
    full_name: params.fullName.trim(),
    job_title: params.jobTitle.trim(),
    specialty: params.jobTitle.trim(),
    zone: params.city || 'Conakry',
    is_active: true,
  });
  if (error) throwIfError(error);
}

export async function updateCompanyMemberRoleDb(
  memberId: string,
  roleId: string,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('company_users')
    .update({ role_id: roleId })
    .eq('id', memberId);
  if (error) throwIfError(error);
}

export async function toggleCompanyMemberActiveDb(
  memberId: string,
  nextActive: boolean,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('company_users')
    .update({ is_active: nextActive })
    .eq('id', memberId);
  if (error) throwIfError(error);
}

export async function createCustomRoleDb(params: {
  companyId: string;
  code: string;
  name: string;
  description: string;
  permissions: Permission[];
}): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const cleanCode = params.code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_');
  const { error } = await supabase.from('roles').insert({
    company_id: params.companyId,
    code: cleanCode,
    name: params.name.trim(),
    description: params.description.trim(),
    permissions: params.permissions,
    is_system: false,
  });
  if (error) throwIfError(error);
}

export async function updateCustomRolePermissionsDb(
  roleId: string,
  permissions: Permission[],
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('roles')
    .update({ permissions })
    .eq('id', roleId)
    .eq('is_system', false);
  if (error) throwIfError(error);
}

export async function deleteCustomRoleDb(roleId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('roles')
    .delete()
    .eq('id', roleId)
    .eq('is_system', false);
  if (error) throwIfError(error);
}

// ============================================================================
// MUTATIONS — CLIENTS, EQUIPMENT, CONTRACTS
// ============================================================================

export async function createClientDb(
  companyId: string,
  client: Omit<ScopedClient, 'id' | 'companyId'>,
): Promise<ScopedClient> {
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('clients')
    .insert({
      company_id: companyId,
      code: client.code,
      name: client.name,
      industry: client.industry,
      city: client.city,
      country: client.country,
      address: client.address,
      tax_id: client.taxId,
      status: client.status,
      contact_name: client.primaryContact.name,
      contact_role: client.primaryContact.role,
      contact_email: client.primaryContact.email,
      contact_phone: client.primaryContact.phone,
      account_notes: client.accountNotes,
    })
    .select('*')
    .single();
  if (error || !data) throwIfError(error);
  return {
    ...client,
    id: String(data.id),
    companyId,
    totalRevenueYtdXof: 0,
    openBalanceXof: 0,
    slaScorePct: 100,
    createdAt: formatDateFr(data.created_at as string | undefined),
  };
}

export async function updateClientNotesDb(
  clientId: string,
  notes: string,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('clients')
    .update({ account_notes: notes })
    .eq('id', clientId);
  if (error) throwIfError(error);
}

export async function deleteClientDb(clientId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.from('clients').delete().eq('id', clientId);
  if (error) throwIfError(error);
}

export async function createEquipmentDb(
  companyId: string,
  eq: Omit<ScopedEquipment, 'id' | 'companyId'>,
): Promise<ScopedEquipment> {
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('equipment')
    .insert({
      company_id: companyId,
      client_id: eq.clientId || null,
      parent_equipment_id: eq.parentEquipmentId ?? null,
      asset_tag: eq.assetTag,
      name: eq.name,
      category: eq.category,
      location: eq.location,
      criticality: eq.criticality,
      status: eq.status,
      meter_reading: eq.meterReading,
      last_service_date: eq.lastServiceDate,
      manufacturer: eq.manufacturer ?? null,
      model: eq.model ?? null,
      serial_number: eq.serialNumber ?? null,
      install_date: eq.installDate ?? null,
      warranty_until: eq.warrantyUntil ?? null,
      next_preventive_date: eq.nextPreventiveDate ?? null,
      site_coords: eq.siteCoords ?? null,
    })
    .select('*')
    .single();
  if (error || !data) throwIfError(error);
  return {
    ...eq,
    id: String(data.id),
    companyId,
  };
}

export async function updateEquipmentDb(
  equipmentId: string,
  updates: Partial<
    Pick<
      ClientEquipmentItem,
      'status' | 'meterReading' | 'nextPreventiveDate' | 'location' | 'lastServiceDate'
    >
  >,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const payload: Record<string, unknown> = {};
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.meterReading !== undefined)
    payload.meter_reading = updates.meterReading;
  if (updates.nextPreventiveDate !== undefined)
    payload.next_preventive_date = updates.nextPreventiveDate;
  if (updates.location !== undefined) payload.location = updates.location;
  if (updates.lastServiceDate !== undefined)
    payload.last_service_date = updates.lastServiceDate;

  const { error } = await supabase
    .from('equipment')
    .update(payload)
    .eq('id', equipmentId);
  if (error) throwIfError(error);
}

export async function deleteEquipmentDb(equipmentId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('equipment')
    .delete()
    .eq('id', equipmentId);
  if (error) throwIfError(error);
}

export async function createContractDb(params: {
  companyId: string;
  clientId: string | null;
  clientName: string;
  contractNumber: string;
  sector: string;
  contractType: EnterpriseContract['contractType'];
  monthlyValueXof: number;
  renewalDate: string;
}): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.from('contracts').insert({
    company_id: params.companyId,
    client_id: params.clientId,
    contract_number: params.contractNumber,
    client_name: params.clientName,
    scope: `${params.sector} · ${params.contractType}`,
    tier: uiContractTypeToDbTier(params.contractType),
    monthly_value_xof: params.monthlyValueXof,
    sla_compliance_pct: 100,
    renewal_date: params.renewalDate,
    days_until_renewal: 365,
    status: 'Actif',
  });
  if (error) throwIfError(error);
}

export async function renewContractDb(contractId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const nextYearDate = formatDateFr(
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
  );
  const { error } = await supabase
    .from('contracts')
    .update({
      status: 'Actif',
      days_until_renewal: 365,
      renewal_date: nextYearDate,
    })
    .eq('id', contractId);
  if (error) throwIfError(error);
}

export async function deleteContractDb(contractId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('contracts')
    .delete()
    .eq('id', contractId);
  if (error) throwIfError(error);
}

// ============================================================================
// MUTATIONS — INTERVENTIONS & INVENTORY
// ============================================================================

export async function createInterventionDb(params: {
  companyId: string;
  item: WorkflowIntervention;
  clientId?: string | null;
  equipmentId?: string | null;
  createdByUserId?: string | null;
}): Promise<ScopedIntervention> {
  const supabase = getMaintenaxSupabaseClient();
  const { item } = params;
  const { data, error } = await supabase
    .from('interventions')
    .insert({
      company_id: params.companyId,
      reference: item.reference,
      client_id: params.clientId ?? null,
      equipment_id: params.equipmentId ?? null,
      assigned_company_user_id: item.technicianId ?? null,
      created_by_user_id: params.createdByUserId ?? null,
      title: item.title,
      client_name: item.clientName,
      site_city: item.siteCity,
      equipment_name: item.equipmentName,
      asset_tag: item.assetTag,
      intervention_type: item.interventionType,
      priority: item.priority,
      status: uiStatusToDb(item.status),
      stage: uiStageToDb(item.stage),
      technician_name: item.technicianName,
      sla_deadline: item.slaDeadline,
      scheduled_date: item.scheduledDate ?? new Date().toISOString().slice(0, 10),
      scheduled_hour: item.scheduledHour ?? 9,
      estimated_duration_hours: item.estimatedDurationHours ?? 2,
      scheduled_slot: item.scheduledSlot,
      estimated_revenue_xof: item.estimatedRevenueXof,
      diagnosis: item.diagnosisNotes,
      actions_taken: item.actionsTaken,
      recommendations: item.recommendations,
      equipment_final_state: item.equipmentFinalState,
      hourly_rate_xof: item.hourlyRateXof,
      labor_hours: item.laborHours,
      parts_used: item.partsUsed,
      attachments: item.attachments ?? [],
      checklist: item.checklist,
      site_coordinates: item.siteCoordinates ?? null,
      audit_trail: item.auditTrail,
    })
    .select('id')
    .single();
  if (error || !data) throwIfError(error);
  return {
    ...item,
    id: String(data.id),
    companyId: params.companyId,
  };
}

export async function updateInterventionDb(
  item: WorkflowIntervention,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const arrivalPayload = item.gpsArrival
    ? {
        ...item.gpsArrival,
        gpsDeparture: item.gpsDeparture,
        gpsCompletion: item.gpsCompletion,
      }
    : item.gpsDeparture || item.gpsCompletion
      ? {
          lat: item.siteCoordinates?.lat ?? 0,
          lng: item.siteCoordinates?.lng ?? 0,
          capturedAt:
            item.gpsDeparture?.capturedAt ??
            item.gpsCompletion?.capturedAt ??
            new Date().toISOString(),
          source: 'manual',
          gpsDeparture: item.gpsDeparture,
          gpsCompletion: item.gpsCompletion,
        }
      : null;

  const { error } = await supabase
    .from('interventions')
    .update({
      assigned_company_user_id: item.technicianId,
      technician_name: item.technicianName,
      status: uiStatusToDb(item.status),
      stage: uiStageToDb(item.stage),
      scheduled_date: item.scheduledDate ?? new Date().toISOString().slice(0, 10),
      scheduled_hour: item.scheduledHour ?? 9,
      estimated_duration_hours: item.estimatedDurationHours ?? 2,
      scheduled_slot: item.scheduledSlot,
      estimated_revenue_xof: item.estimatedRevenueXof,
      diagnosis: item.diagnosisNotes,
      actions_taken: item.actionsTaken,
      recommendations: item.recommendations,
      equipment_final_state: item.equipmentFinalState,
      hourly_rate_xof: item.hourlyRateXof,
      labor_hours: item.laborHours,
      parts_used: item.partsUsed,
      attachments: item.attachments ?? [],
      checklist: item.checklist,
      site_coordinates: item.siteCoordinates ?? null,
      arrival_coords: arrivalPayload,
      gps_checked_in_at: item.arrivedOnSiteAt ?? null,
      signature_data_url: item.signatureDataUrl,
      signature_hash: item.signatureHash ?? null,
      signer_name: item.clientSignerName || null,
      signed_at: item.signedAt ?? null,
      audit_trail: item.auditTrail,
    })
    .eq('id', item.id);
  if (error) throwIfError(error);
}

export async function deleteInterventionDb(
  interventionId: string,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('interventions')
    .delete()
    .eq('id', interventionId);
  if (error) throwIfError(error);
}

export async function createInventoryItemDb(
  companyId: string,
  item: Omit<ScopedInventoryItem, 'id' | 'companyId' | 'lastRestockedAt'>,
): Promise<ScopedInventoryItem> {
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('inventory')
    .insert({
      company_id: companyId,
      compatible_equipment_id: item.compatibleEquipmentId,
      sku: item.sku.trim().toUpperCase(),
      name: item.name.trim(),
      category: item.category.trim(),
      warehouse_location: item.warehouseLocation.trim(),
      unit: item.unit.trim(),
      quantity_on_hand: item.quantityOnHand,
      minimum_threshold: item.minimumThreshold,
      unit_cost_xof: item.unitCostXof,
      currency: item.currency,
      supplier_name: item.supplierName.trim(),
      last_restocked_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error || !data) throwIfError(error);
  return {
    ...item,
    id: String(data.id),
    companyId,
    lastRestockedAt: formatDateFr(data.last_restocked_at as string | undefined),
  };
}

export async function updateInventoryItemDb(
  itemId: string,
  updates: Partial<{
    quantityOnHand: number;
    minimumThreshold: number;
    unitCostXof: number;
    warehouseLocation: string;
    supplierName: string;
  }>,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const payload: Record<string, unknown> = {};
  if (updates.quantityOnHand !== undefined)
    payload.quantity_on_hand = Math.max(0, updates.quantityOnHand);
  if (updates.minimumThreshold !== undefined)
    payload.minimum_threshold = Math.max(0, updates.minimumThreshold);
  if (updates.unitCostXof !== undefined)
    payload.unit_cost_xof = Math.max(0, updates.unitCostXof);
  if (updates.warehouseLocation !== undefined)
    payload.warehouse_location = updates.warehouseLocation;
  if (updates.supplierName !== undefined)
    payload.supplier_name = updates.supplierName;
  const { error } = await supabase
    .from('inventory')
    .update(payload)
    .eq('id', itemId);
  if (error) throwIfError(error);
}

export async function consumeInventoryBySkuDb(
  companyId: string,
  sku: string,
  quantity: number,
  currentQtyOnHand: number,
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const nextQty = Math.max(0, currentQtyOnHand - quantity);
  const { error } = await supabase
    .from('inventory')
    .update({ quantity_on_hand: nextQty })
    .eq('company_id', companyId)
    .eq('sku', sku);
  if (error) throwIfError(error);
}

export async function deleteInventoryItemDb(itemId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.from('inventory').delete().eq('id', itemId);
  if (error) throwIfError(error);
}

// ============================================================================
// MUTATIONS — INVOICES, QUOTATIONS, NOTIFICATIONS, AUDIT LOGS
// ============================================================================

export async function createInvoiceDb(params: {
  companyId: string;
  clientId: string;
  interventionId?: string | null;
  invoiceNumber: string;
  contractRef: string;
  issuedAt: string;
  dueAt: string;
  subtotalXof: number;
  taxXof: number;
  totalXof: number;
  currency: CurrencyCode;
}): Promise<ScopedInvoice> {
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('invoices')
    .insert({
      company_id: params.companyId,
      client_id: params.clientId,
      intervention_id: params.interventionId ?? null,
      invoice_number: params.invoiceNumber,
      contract_ref: params.contractRef,
      status: 'Émise',
      issued_at: params.issuedAt,
      due_at: params.dueAt,
      subtotal_xof: params.subtotalXof,
      tax_xof: params.taxXof,
      total_xof: params.totalXof,
      currency: params.currency,
    })
    .select('*')
    .single();
  if (error || !data) throwIfError(error);
  return {
    id: String(data.id),
    companyId: params.companyId,
    clientId: params.clientId,
    invoiceNumber: params.invoiceNumber,
    contractRef: params.contractRef,
    issuedAt: params.issuedAt,
    dueAt: params.dueAt,
    subtotalXof: params.subtotalXof,
    taxXof: params.taxXof,
    totalXof: params.totalXof,
    status: 'Émise',
  };
}

export async function payClientInvoiceRpcDb(
  invoiceId: string,
  method = 'Virement / Mobile Money',
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.rpc('pay_client_invoice', {
    p_invoice_id: invoiceId,
    p_payment_method: method,
  });
  if (error) throwIfError(error);
}

export async function deleteInvoiceDb(invoiceId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase.from('invoices').delete().eq('id', invoiceId);
  if (error) throwIfError(error);
}

export async function createQuotationDb(
  quotation: Omit<ScopedQuotation, 'id'>,
): Promise<ScopedQuotation> {
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('quotations')
    .insert({
      company_id: quotation.companyId,
      client_id: quotation.clientId,
      quote_number: quotation.quoteNumber,
      client_name: quotation.clientName,
      title: quotation.title,
      issued_at: quotation.issuedAt,
      valid_until: quotation.validUntil,
      subtotal_xof: quotation.subtotalXof,
      tax_xof: quotation.taxXof,
      total_xof: quotation.totalXof,
      status: quotation.status,
    })
    .select('*')
    .single();
  if (error || !data) throwIfError(error);
  return {
    ...quotation,
    id: String(data.id),
  };
}

export async function updateQuotationStatusDb(
  quotationId: string,
  status: ScopedQuotation['status'],
): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('quotations')
    .update({ status })
    .eq('id', quotationId);
  if (error) throwIfError(error);
}

export async function deleteQuotationDb(quotationId: string): Promise<void> {
  const supabase = getMaintenaxSupabaseClient();
  const { error } = await supabase
    .from('quotations')
    .delete()
    .eq('id', quotationId);
  if (error) throwIfError(error);
}

export async function insertNotificationDb(params: {
  companyId: string;
  recipientRole: RoleCode | 'all';
  recipientLabel: string;
  channel: WorkspaceNotification['channel'];
  category?: string;
  title: string;
  body: string;
  deliveryStatus: WorkspaceNotification['deliveryStatus'];
  relatedRef?: string;
}): Promise<WorkspaceNotification | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      company_id: params.companyId,
      recipient_role: params.recipientRole,
      recipient_label: params.recipientLabel,
      channel: params.channel,
      category: params.category ?? 'system',
      title: params.title,
      body: params.body,
      delivery_status: params.deliveryStatus,
      related_ref: params.relatedRef ?? null,
    })
    .select('*')
    .maybeSingle();

  if (error || !data) return null;
  return mapNotificationRow(data as Record<string, unknown>);
}

export async function fetchNotificationsDb(
  companyId: string,
): Promise<WorkspaceNotification[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getMaintenaxSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapNotificationRow);
}

export async function markNotificationReadDb(id: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getMaintenaxSupabaseClient();
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);
}

export async function markAllNotificationsReadDb(
  companyId: string,
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getMaintenaxSupabaseClient();
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .is('read_at', null);
}

export async function insertAuditLogDb(params: {
  companyId: string;
  clientId?: string | null;
  actorUserId?: string | null;
  actorName: string;
  category: ScopedAuditLog['category'];
  action: string;
  entityType: string;
  entityId?: string | null;
  reference: string;
  equipmentTag?: string | null;
  summary: string;
  outcome: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getMaintenaxSupabaseClient();
  await supabase.from('audit_logs').insert({
    company_id: params.companyId,
    client_id: params.clientId ?? null,
    actor_user_id: params.actorUserId ?? null,
    actor_name: params.actorName,
    category: params.category,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    reference: params.reference,
    equipment_tag: params.equipmentTag ?? null,
    summary: params.summary,
    outcome: params.outcome,
  });
}
