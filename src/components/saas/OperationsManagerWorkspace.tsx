import {
  Activity,
  CalendarDays,
  Cpu,
  FileSpreadsheet,
  MapPin,
  Package,
  Plus,
  Users,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  ScopedInventoryItem,
  ScopedInvoice,
  ScopedQuotation,
  ScopedTechnician,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { ClientEquipmentItem } from '../../data/clients-data';
import type { EnterpriseIntervention } from '../../data/enterprise-dashboard-data';
import type { WorkflowIntervention } from '../../data/interventions-workflow-data';
import type { AuthContextUser } from '../../modules/auth/types';
import { ContractsPanel } from '../dashboard/ContractsPanel';
import { InterventionsTablePanel } from '../dashboard/InterventionsTablePanel';
import { TechniciansPanel } from '../dashboard/TechniciansPanel';
import { InterventionsModule } from '../interventions/InterventionsModule';
import { EquipmentManagementModule } from '../operations/EquipmentManagementModule';
import { InventoryManagementPanel } from '../operations/InventoryManagementPanel';
import { OperationsMapPanel } from '../operations/OperationsMapPanel';
import { PlanningScheduleBoard } from '../operations/PlanningScheduleBoard';
import { DocumentCenterView } from './DocumentCenterView';
import { WorkspaceNavItem, WorkspaceShell } from './WorkspaceShell';

interface OperationsManagerWorkspaceProps {
  currentPath: string;
  user: AuthContextUser;
  company: TenantCompanyRecord;
  clients: ScopedClient[];
  invoices: ScopedInvoice[];
  quotations: ScopedQuotation[];
  interventions: ScopedIntervention[];
  technicians: ScopedTechnician[];
  equipments: ScopedEquipment[];
  contracts: ScopedContract[];
  inventory?: ScopedInventoryItem[];
  history: ScopedHistory[];
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onOpenNewIntervention: () => void;
  onCreateQuotation: (quotation: ScopedQuotation) => void;
  onUpdateStatus: (
    id: string,
    nextStatus: EnterpriseIntervention['status'],
  ) => void;
  onAssignTechnician: (id: string, technicianId: string) => void;
  onScheduleIntervention: (
    interventionId: string,
    technicianId: string | null,
    scheduledDate: string,
    scheduledHour: number,
    durationHours: number,
  ) => void;
  onUpdateWorkflowIntervention: (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => void;
  onEmitWorkflowInvoice: (
    intervention: WorkflowIntervention,
    invoiceNumber: string,
    subtotalXof: number,
    taxXof: number,
    totalXof: number,
  ) => void;
  onAddEquipment: (eq: Omit<ScopedEquipment, 'companyId'>) => void;
  onUpdateEquipment: (
    equipmentId: string,
    updates: Partial<
      Pick<
        ClientEquipmentItem,
        'status' | 'meterReading' | 'nextPreventiveDate' | 'location'
      >
    >,
  ) => void;
  onDeleteEquipment?: (equipmentId: string) => void;
  onCreateContract?: (
    contract: Omit<ScopedContract, 'id' | 'companyId'> & { clientId: string },
  ) => void;
  onRenewContract: (contractId: string) => void;
  onDeleteContract?: (contractId: string) => void;
  onCreateInventoryItem?: (
    item: Omit<ScopedInventoryItem, 'id' | 'companyId' | 'lastRestockedAt'>,
  ) => void;
  onUpdateInventoryItem?: (
    itemId: string,
    updates: Partial<
      Pick<
        ScopedInventoryItem,
        'quantityOnHand' | 'minimumThreshold' | 'unitCostXof' | 'warehouseLocation'
      >
    >,
  ) => void;
  onConsumeInventoryPart?: (sku: string, qty: number) => void;
}

export function OperationsManagerWorkspace({
  currentPath,
  user,
  company,
  clients,
  invoices,
  quotations,
  interventions,
  technicians,
  equipments,
  contracts,
  inventory = [],
  history,
  onNavigate,
  onSignOut,
  onOpenNewIntervention,
  onCreateQuotation,
  onUpdateStatus,
  onAssignTechnician,
  onScheduleIntervention,
  onUpdateWorkflowIntervention,
  onEmitWorkflowInvoice,
  onAddEquipment,
  onUpdateEquipment,
  onDeleteEquipment,
  onCreateContract,
  onRenewContract,
  onDeleteContract,
  onCreateInventoryItem,
  onUpdateInventoryItem,
  onConsumeInventoryPart,
}: OperationsManagerWorkspaceProps) {
  const { t } = useI18n();
  const base = `/app/${company.slug}/operations`;
  const navItems: WorkspaceNavItem[] = [
    {
      id: 'dispatch',
      label: t('ops.nav.dispatch'),
      path: base,
      icon: Activity,
    },
    {
      id: 'planning',
      label: t('ops.nav.planning'),
      path: `${base}/planning`,
      icon: CalendarDays,
    },
    {
      id: 'workflow',
      label: t('ops.nav.workflow'),
      path: `${base}/interventions`,
      icon: Wrench,
    },
    {
      id: 'technicians',
      label: t('ops.nav.technicians'),
      path: `${base}/technicians`,
      icon: Users,
    },
    {
      id: 'assets',
      label: t('ops.nav.assets'),
      path: `${base}/assets`,
      icon: Cpu,
    },
    {
      id: 'inventory',
      label: 'Stocks & Pièces',
      path: `${base}/inventory`,
      icon: Package,
    },
    {
      id: 'map',
      label: t('ops.nav.map'),
      path: `${base}/map`,
      icon: MapPin,
    },
    {
      id: 'documents',
      label: t('ops.nav.documents'),
      path: `${base}/documents`,
      icon: FileSpreadsheet,
    },
  ];

  const activeNavId = currentPath.includes('/planning')
    ? 'planning'
    : currentPath.includes('/interventions')
      ? 'workflow'
      : currentPath.includes('/technicians')
        ? 'technicians'
        : currentPath.includes('/assets')
          ? 'assets'
          : currentPath.includes('/inventory')
            ? 'inventory'
            : currentPath.includes('/map')
              ? 'map'
              : currentPath.includes('/documents')
                ? 'documents'
                : 'dispatch';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(
    null,
  );

  const openWorkflowOrder = (interventionId: string) => {
    setSelectedWorkflowId(interventionId);
    onNavigate(`${base}/interventions`);
  };

  const openCount = interventions.filter((i) => i.status !== 'Clôturée').length;
  const criticalCount = interventions.filter(
    (i) => i.priority === 'Urgente' && i.status !== 'Clôturée',
  ).length;
  const availableTechs = technicians.filter(
    (tItem) => tItem.status === 'Disponible',
  ).length;
  const avgSla =
    technicians.length > 0
      ? (
          technicians.reduce((acc, tech) => acc + tech.slaRatePct, 0) /
          technicians.length
        ).toFixed(1)
      : '98.0';

  return (
    <WorkspaceShell
      workspaceTitle={`${t('ops.title')} · ${company.name}`}
      workspaceSubtitle={`${t('ops.subtitle')} (${base})`}
      navItems={navItems}
      activeNavId={activeNavId}
      currentPath={currentPath}
      user={user}
      company={company}
      onNavigate={onNavigate}
      onSignOut={onSignOut}
      topRightAction={
        <button
          type="button"
          onClick={onOpenNewIntervention}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('ops.newWorkOrder')}</span>
        </button>
      }
    >
      {activeNavId === 'dispatch' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">{t('ops.openOrders')}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {openCount}
              </div>
              <div className="mt-1 text-xs text-[#B91C1C]">
                {criticalCount} {t('ops.criticalPriorities')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">{t('ops.techsReady')}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {availableTechs} / {technicians.length}
              </div>
              <div className="mt-1 text-xs text-[#0F766E]">
                {t('ops.techsReadySub')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">{t('ops.avgSla')}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {avgSla} %
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {t('ops.slaTarget')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">{t('ops.assetsPark')}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {equipments.length}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {equipments.filter((e) => e.status === 'Hors service').length}{' '}
                {t('ops.outOfServiceCount')}
              </div>
            </div>
          </div>

          <InterventionsTablePanel
            interventions={interventions}
            technicians={technicians}
            searchQuery={searchQuery}
            compact
            onUpdateStatus={onUpdateStatus}
            onAssignTechnician={onAssignTechnician}
            onOpenAllInterventions={() => onNavigate(`${base}/interventions`)}
            onOpenWorkflow={openWorkflowOrder}
          />

          <TechniciansPanel
            technicians={technicians}
            onOpenAllTechnicians={() => onNavigate(`${base}/technicians`)}
          />
        </div>
      )}

      {activeNavId === 'planning' && (
        <PlanningScheduleBoard
          interventions={interventions}
          technicians={technicians}
          onScheduleIntervention={onScheduleIntervention}
          onOpenWorkflow={openWorkflowOrder}
        />
      )}

      {activeNavId === 'workflow' && (
        <InterventionsModule
          interventions={interventions}
          technicians={technicians}
          inventory={inventory}
          company={company}
          initialSelectedId={selectedWorkflowId}
          globalSearchQuery={searchQuery}
          onUpdateIntervention={onUpdateWorkflowIntervention}
          onEmitInvoice={onEmitWorkflowInvoice}
          onConsumeInventoryPart={onConsumeInventoryPart}
        />
      )}

      {activeNavId === 'technicians' && (
        <TechniciansPanel technicians={technicians} />
      )}

      {activeNavId === 'assets' && (
        <div className="space-y-6">
          <EquipmentManagementModule
            company={company}
            clients={clients}
            equipments={equipments}
            interventions={interventions}
            history={history}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onAddEquipment={onAddEquipment}
            onUpdateEquipment={onUpdateEquipment}
            onDeleteEquipment={onDeleteEquipment}
            onOpenWorkflow={openWorkflowOrder}
          />

          <ContractsPanel
            contracts={contracts}
            clients={clients}
            searchQuery={searchQuery}
            onRenewContract={onRenewContract}
            onCreateContract={onCreateContract}
            onDeleteContract={onDeleteContract}
          />
        </div>
      )}

      {activeNavId === 'inventory' && (
        <InventoryManagementPanel
          company={company}
          inventory={inventory}
          equipments={equipments}
          canWrite={Boolean(onCreateInventoryItem && onUpdateInventoryItem)}
          canDelete={false}
          onCreateItem={(item) => onCreateInventoryItem?.(item)}
          onUpdateItem={(id, updates) => onUpdateInventoryItem?.(id, updates)}
          onDeleteItem={() => {}}
        />
      )}

      {activeNavId === 'map' && (
        <OperationsMapPanel
          interventions={interventions}
          technicians={technicians}
          onOpenWorkflow={openWorkflowOrder}
        />
      )}

      {activeNavId === 'documents' && (
        <DocumentCenterView
          company={company}
          clients={clients}
          contracts={contracts}
          invoices={invoices}
          quotations={quotations}
          interventions={interventions}
          equipments={equipments}
          onCreateQuotation={onCreateQuotation}
        />
      )}
    </WorkspaceShell>
  );
}
