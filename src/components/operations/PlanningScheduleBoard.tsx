import {
  AlertTriangle,
  Calendar,
  Clock,
  ExternalLink,
  GripVertical,
  MapPin,
  Navigation,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useMemo, useState, type DragEvent } from 'react';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  estimateTravelMinutes,
  formatCoords,
  resolveSiteCoordinates,
} from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedIntervention,
  ScopedTechnician,
} from '../../core/saas-store';
import type { WorkflowIntervention } from '../../data/interventions-workflow-data';

interface PlanningScheduleBoardProps {
  interventions: ScopedIntervention[];
  technicians: ScopedTechnician[];
  onScheduleIntervention: (
    interventionId: string,
    technicianId: string | null,
    scheduledDate: string,
    scheduledHour: number,
    durationHours: number,
  ) => void;
  onOpenWorkflow: (interventionId: string) => void;
}

function buildDynamicScheduleDays() {
  const now = new Date();
  return [0, 1, 2].map((offset) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const id = d.toISOString().slice(0, 10);
    const shortLabel = d.toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
    const fullDate = d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const prefix =
      offset === 0 ? 'Aujourd’hui' : offset === 1 ? 'Demain' : d.toLocaleDateString('fr-FR', { weekday: 'long' });
    return {
      id,
      shortLabel,
      fullLabel: `${prefix} · ${fullDate}`,
    };
  });
}

const SCHEDULE_DAYS = buildDynamicScheduleDays();

const TIME_SLOTS = [8, 10, 12, 14, 16] as const;

type BoardSubView = 'day_grid' | 'week_grid' | 'gps_dispatch';

export function PlanningScheduleBoard({
  interventions,
  technicians,
  onScheduleIntervention,
  onOpenWorkflow,
}: PlanningScheduleBoardProps) {
  const { t, translateValue } = useI18n();

  const [subView, setSubView] = useState<BoardSubView>('day_grid');
  const [selectedDay, setSelectedDay] = useState<string>(SCHEDULE_DAYS[0].id);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    interventions.find((i) => !i.technicianId)?.id ?? interventions[0]?.id ?? null,
  );
  const [quickAssignMap, setQuickAssignMap] = useState<Record<string, string>>({});

  const unassignedOrders = useMemo(
    () =>
      interventions.filter(
        (i) => !i.technicianId || i.scheduledSlot === 'À dispatcher',
      ),
    [interventions],
  );

  const scheduledOrdersForDay = useMemo(
    () =>
      interventions.filter(
        (i) =>
          Boolean(i.technicianId) &&
          i.scheduledSlot !== 'À dispatcher' &&
          (i.scheduledDate ?? '2026-12-16') === selectedDay,
      ),
    [interventions, selectedDay],
  );

  const handleDragStart = (e: DragEvent, interventionId: string) => {
    setDraggedId(interventionId);
    e.dataTransfer.setData('text/plain', interventionId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnSlot = (
    e: DragEvent,
    techId: string,
    dayId: string,
    hour: number,
  ) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedId;
    setDraggedId(null);
    setDropTargetKey(null);
    if (!id) return;

    const order = interventions.find((i) => i.id === id);
    const tech = technicians.find((tc) => tc.id === techId);
    if (!order || !tech) return;

    const existingInSlot = interventions.filter(
      (i) =>
        i.id !== id &&
        i.technicianId === techId &&
        (i.scheduledDate ?? '2026-12-16') === dayId &&
        (i.scheduledHour ?? 14) === hour &&
        i.status !== 'Clôturée',
    );

    if (existingInSlot.length > 0) {
      setConflictNotice(
        `${t('plan.conflictWarning')} : ${tech.fullName} · ${String(hour).padStart(2, '0')}:00 (${existingInSlot.map((x) => x.reference).join(', ')})`,
      );
    } else {
      setConflictNotice(null);
    }

    onScheduleIntervention(
      id,
      techId,
      dayId,
      hour,
      order.estimatedDurationHours ?? 2,
    );
  };

  const handleDropToBacklog = (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedId;
    setDraggedId(null);
    setDropTargetKey(null);
    if (!id) return;
    setConflictNotice(null);
    onScheduleIntervention(id, null, selectedDay, 8, 2);
  };

  const selectedDispatchOrder =
    interventions.find((i) => i.id === selectedOrderId) ??
    unassignedOrders[0] ??
    interventions[0] ??
    null;

  const selectedSiteCoords = selectedDispatchOrder
    ? selectedDispatchOrder.siteCoordinates ??
      resolveSiteCoordinates(selectedDispatchOrder.siteCity)
    : resolveSiteCoordinates('Dakar');

  const rankedTechnicians = useMemo(() => {
    return technicians
      .map((tech) => {
        const techCoords =
          tech.currentCoords ?? resolveSiteCoordinates(tech.zone.split(' ')[0] || 'Dakar');
        const distanceKm = calculateDistanceKm(techCoords, selectedSiteCoords);
        const etaMinutes = estimateTravelMinutes(distanceKm);
        const skillMatch = selectedDispatchOrder
          ? (tech.skills ?? [tech.specialty]).some((sk) =>
              `${selectedDispatchOrder.equipmentName} ${selectedDispatchOrder.interventionType} ${selectedDispatchOrder.title}`
                .toLowerCase()
                .includes(sk.split(' ')[0].toLowerCase()),
            )
          : false;
        const score =
          (tech.status === 'Disponible' ? 35 : tech.status === 'En déplacement' ? 15 : 0) +
          (skillMatch ? 30 : 10) +
          Math.max(0, 25 - distanceKm * 0.4) +
          (100 - tech.utilizationPct) * 0.15;

        return {
          tech,
          techCoords,
          distanceKm,
          etaMinutes,
          skillMatch,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [technicians, selectedSiteCoords, selectedDispatchOrder]);

  // SVG tactical map coordinate projection bounds
  const mapBounds = useMemo(() => {
    const allPts: Array<{ lat: number; lng: number }> = [
      selectedSiteCoords,
      ...rankedTechnicians.map((r) => r.techCoords),
      ...interventions.map(
        (i, idx) => i.siteCoordinates ?? resolveSiteCoordinates(i.siteCity, idx),
      ),
    ];
    const lats = allPts.map((p) => p.lat);
    const lngs = allPts.map((p) => p.lng);
    const minLat = Math.min(...lats) - 0.18;
    const maxLat = Math.max(...lats) + 0.18;
    const minLng = Math.min(...lngs) - 0.25;
    const maxLng = Math.max(...lngs) + 0.25;
    return {
      minLat,
      maxLat: maxLat === minLat ? minLat + 1 : maxLat,
      minLng,
      maxLng: maxLng === minLng ? minLng + 1 : maxLng,
    };
  }, [selectedSiteCoords, rankedTechnicians, interventions]);

  const projectPoint = (pt: { lat: number; lng: number }) => {
    const x =
      ((pt.lng - mapBounds.minLng) / (mapBounds.maxLng - mapBounds.minLng)) *
        560 +
      40;
    const y =
      280 -
      ((pt.lat - mapBounds.minLat) / (mapBounds.maxLat - mapBounds.minLat)) *
        240;
    return {
      x: Math.max(24, Math.min(616, x)),
      y: Math.max(24, Math.min(296, y)),
    };
  };

  const priorityTone = (prio: WorkflowIntervention['priority']) => {
    switch (prio) {
      case 'Urgente':
        return 'text-[#DC2626]';
      case 'Haute':
        return 'text-[#D95200]';
      case 'Normale':
        return 'text-[#0B1F3A]';
      default:
        return 'text-[#64748B]';
    }
  };

  const handleSmartAutoDispatch = () => {
    if (unassignedOrders.length === 0 || technicians.length === 0) return;

    const occupied = new Set<string>(
      interventions
        .filter((i) => i.technicianId && i.status !== 'Clôturée')
        .map(
          (i) =>
            `${i.technicianId}-${i.scheduledDate ?? selectedDay}-${i.scheduledHour ?? 14}`,
        ),
    );

    let assignedCount = 0;
    unassignedOrders.forEach((order, oIdx) => {
      const siteCoords =
        order.siteCoordinates ?? resolveSiteCoordinates(order.siteCity, oIdx);
      const ranked = [...technicians]
        .map((tech) => {
          const tCoords =
            tech.currentCoords ??
            resolveSiteCoordinates(tech.zone.split(' ')[0] || 'Dakar');
          const dist = calculateDistanceKm(tCoords, siteCoords);
          const skillHit = (tech.skills ?? [tech.specialty]).some((sk) =>
            `${order.equipmentName} ${order.interventionType} ${order.title}`
              .toLowerCase()
              .includes(sk.split(' ')[0].toLowerCase()),
          );
          const score =
            (tech.status === 'Disponible' ? 35 : 10) +
            (skillHit ? 30 : 5) +
            Math.max(0, 25 - dist * 0.4) +
            (100 - tech.utilizationPct) * 0.15;
          return { tech, score };
        })
        .sort((a, b) => b.score - a.score);

      const targetDay = order.scheduledDate ?? selectedDay;
      for (const candidate of ranked) {
        const freeHour = TIME_SLOTS.find(
          (h) => !occupied.has(`${candidate.tech.id}-${targetDay}-${h}`),
        );
        if (freeHour !== undefined) {
          occupied.add(`${candidate.tech.id}-${targetDay}-${freeHour}`);
          onScheduleIntervention(
            order.id,
            candidate.tech.id,
            targetDay,
            freeHour,
            order.estimatedDurationHours ?? 2,
          );
          assignedCount += 1;
          break;
        }
      }
    });

    if (assignedCount > 0) {
      setConflictNotice(
        `${t('plan.autoDispatchDone')}: ${assignedCount} ${t('plan.scheduledCount')}`,
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('plan.title')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('plan.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Sub-view mode */}
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setSubView('day_grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                subView === 'day_grid'
                  ? 'bg-[#FFFFFF] text-[#0B1F3A] shadow-2xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{t('plan.viewDayBoard')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('week_grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                subView === 'week_grid'
                  ? 'bg-[#FFFFFF] text-[#0B1F3A] shadow-2xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{t('plan.viewMultiDay')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('gps_dispatch')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                subView === 'gps_dispatch'
                  ? 'bg-[#FFFFFF] text-[#D95200] shadow-2xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{t('plan.viewGpsMap')}</span>
            </button>
          </div>

          {subView === 'day_grid' && (
            <div className="flex items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
              {SCHEDULE_DAYS.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDay(day.id)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedDay === day.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {day.shortLabel}
                </button>
              ))}
            </div>
          )}

          {unassignedOrders.length > 0 && (
            <button
              type="button"
              onClick={handleSmartAutoDispatch}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-3 py-2 text-xs font-semibold text-white hover:bg-[#D95200] whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {t('plan.autoDispatchBtn')} ({unassignedOrders.length})
              </span>
            </button>
          )}
        </div>
      </section>

      {conflictNotice && (
        <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#92400E]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
            <span>{conflictNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setConflictNotice(null)}
            className="font-medium underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      {/* VIEW 1 : DRAG-AND-DROP DAY RESOURCE BOARD */}
      {subView === 'day_grid' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Queue: Unassigned / Open Work Orders */}
          <aside
            onDragOver={(e) => {
              e.preventDefault();
              setDropTargetKey('backlog');
            }}
            onDragLeave={() => setDropTargetKey(null)}
            onDrop={handleDropToBacklog}
            className={`xl:col-span-3 rounded-lg border bg-[#FFFFFF] overflow-hidden transition-colors ${
              dropTargetKey === 'backlog'
                ? 'border-[#FF6B00] bg-[#FFF7ED]/40'
                : 'border-[#DDE3EA]'
            }`}
          >
            <div className="border-b border-[#DDE3EA] bg-[#F8FAFC] px-4 py-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xs font-bold text-[#0F172A]">
                  {t('plan.backlogTitle')} ({unassignedOrders.length})
                </h3>
                <p className="text-[11px] text-[#64748B]">{t('plan.dragHint')}</p>
              </div>
            </div>

            <div className="p-3 space-y-2.5 max-h-[560px] overflow-y-auto">
              {unassignedOrders.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  {t('plan.backlogEmpty')}
                </div>
              ) : (
                unassignedOrders.map((order) => (
                  <div
                    key={order.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, order.id)}
                    className={`rounded-md border p-3 bg-[#FFFFFF] cursor-grab active:cursor-grabbing hover:border-[#FF6B00] transition-colors space-y-2 ${
                      draggedId === order.id
                        ? 'opacity-50 border-[#FF6B00]'
                        : 'border-[#DDE3EA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#D95200]">
                        <GripVertical className="h-3.5 w-3.5 text-[#94A3B8]" />
                        {order.reference}
                      </span>
                      <span className={`font-semibold ${priorityTone(order.priority)}`}>
                        {translateValue(order.priority)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#0F172A] leading-snug">
                      {order.title}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {order.clientName} · {order.siteCity}
                    </div>
                    <div className="text-[11px] font-mono text-[#475569]">
                      {order.assetTag} · SLA: {order.slaDeadline}
                    </div>

                    {/* Accessible click-to-assign fallback */}
                    <div className="pt-2 border-t border-[#E2E8F0] flex items-center gap-1.5">
                      <select
                        aria-label={t('dash.assignTechOption')}
                        value={quickAssignMap[order.id] ?? technicians[0]?.id ?? ''}
                        onChange={(e) =>
                          setQuickAssignMap((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px]"
                      >
                        {technicians.map((tech) => (
                          <option key={tech.id} value={tech.id}>
                            {tech.fullName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const targetTech =
                            quickAssignMap[order.id] ?? technicians[0]?.id;
                          if (targetTech) {
                            onScheduleIntervention(
                              order.id,
                              targetTech,
                              selectedDay,
                              order.scheduledHour ?? 14,
                              order.estimatedDurationHours ?? 2,
                            );
                          }
                        }}
                        className="rounded bg-[#0B1F3A] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#16345E] shrink-0"
                      >
                        {t('plan.assignShort')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Main Gantt Time-Slot Resource Board */}
          <section className="xl:col-span-9 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] bg-[#F8FAFC] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#0F172A]">
                {SCHEDULE_DAYS.find((d) => d.id === selectedDay)?.fullLabel}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {scheduledOrdersForDay.length} {t('plan.scheduledCount')} ·{' '}
                {technicians.length} {t('plan.resourcesCount')}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                    <th className="w-56 px-4 py-2.5 text-start font-medium border-e border-[#DDE3EA]">
                      {t('common.technician')}
                    </th>
                    {TIME_SLOTS.map((hour) => (
                      <th
                        key={hour}
                        className="px-3 py-2.5 text-start font-mono font-medium border-e last:border-e-0 border-[#DDE3EA] tabular-nums"
                      >
                        {String(hour).padStart(2, '0')}:00 –{' '}
                        {String(hour + 2).padStart(2, '0')}:00
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {technicians.map((tech) => {
                    const techDayOrders = scheduledOrdersForDay.filter(
                      (o) => o.technicianId === tech.id,
                    );
                    const totalHoursToday = techDayOrders.reduce(
                      (sum, o) => sum + (o.estimatedDurationHours ?? 2),
                      0,
                    );

                    return (
                      <tr key={tech.id} className="align-top">
                        <td className="p-3.5 border-e border-[#DDE3EA] bg-[#FFFFFF]">
                          <div className="font-semibold text-[#0F172A]">
                            {tech.fullName}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate max-w-[190px]">
                            {tech.specialty}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px]">
                            <span
                              className={
                                tech.status === 'Disponible'
                                  ? 'font-medium text-[#16A34A]'
                                  : tech.status === 'En intervention'
                                    ? 'font-medium text-[#D95200]'
                                    : 'font-medium text-[#D97706]'
                              }
                            >
                              {translateValue(tech.status)}
                            </span>
                            <span className="font-mono text-[#475569] tabular-nums">
                              {totalHoursToday}h / 8h
                            </span>
                          </div>
                        </td>

                        {TIME_SLOTS.map((hour) => {
                          const cellKey = `${tech.id}-${selectedDay}-${hour}`;
                          const cellOrders = techDayOrders.filter((o) => {
                            const h = o.scheduledHour ?? 14;
                            return h === hour || (h > hour && h < hour + 2);
                          });
                          const isOver = dropTargetKey === cellKey;

                          return (
                            <td
                              key={cellKey}
                              onDragOver={(e) => {
                                e.preventDefault();
                                if (dropTargetKey !== cellKey) {
                                  setDropTargetKey(cellKey);
                                }
                              }}
                              onDragLeave={() => {
                                if (dropTargetKey === cellKey) {
                                  setDropTargetKey(null);
                                }
                              }}
                              onDrop={(e) =>
                                handleDropOnSlot(e, tech.id, selectedDay, hour)
                              }
                              className={`p-2 border-e last:border-e-0 border-[#DDE3EA] min-w-[135px] h-28 transition-colors ${
                                isOver ? 'bg-[#FFF7ED] ring-1 ring-inset ring-[#FF6B00]' : 'bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="space-y-1.5">
                                {cellOrders.map((order) => (
                                  <div
                                    key={order.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, order.id)}
                                    className={`rounded border p-2 cursor-grab active:cursor-grabbing text-[11px] space-y-1 ${
                                      order.status === 'Clôturée'
                                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                                        : order.priority === 'Urgente' ||
                                            order.status === 'En retard'
                                          ? 'border-[#FECACA] bg-[#FEF2F2]'
                                          : 'border-[#CBD5E1] bg-[#F8FAFC]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-mono font-semibold text-[#D95200] truncate">
                                        {order.reference}
                                      </span>
                                      <span className="font-mono text-[#64748B] tabular-nums">
                                        {order.estimatedDurationHours ?? 2}h
                                      </span>
                                    </div>
                                    <div className="font-medium text-[#0F172A] line-clamp-2 leading-tight">
                                      {order.clientName}
                                    </div>
                                    <div className="text-[#64748B] truncate">
                                      {order.title}
                                    </div>
                                    <div className="pt-1 flex items-center justify-between gap-1 border-t border-[#E2E8F0]">
                                      <button
                                        type="button"
                                        onClick={() => onOpenWorkflow(order.id)}
                                        className="font-medium text-[#0B1F3A] hover:text-[#D95200] hover:underline"
                                      >
                                        {t('wf.openBtn')}
                                      </button>
                                      {order.status !== 'Clôturée' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onScheduleIntervention(
                                              order.id,
                                              null,
                                              selectedDay,
                                              hour,
                                              order.estimatedDurationHours ?? 2,
                                            )
                                          }
                                          className="text-[#64748B] hover:text-[#DC2626]"
                                          title={t('plan.unassignBtn')}
                                        >
                                          ×
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* VIEW 2 : MULTI-DAY TECHNICIAN SCHEDULE */}
      {subView === 'week_grid' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] bg-[#F8FAFC] px-5 py-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {t('plan.multiDayTitle')}
            </h3>
            <span className="text-xs text-[#64748B]">{t('plan.dragHint')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <th className="w-56 px-4 py-3 text-start font-medium border-e border-[#DDE3EA]">
                    {t('common.technician')}
                  </th>
                  {SCHEDULE_DAYS.map((day) => (
                    <th
                      key={day.id}
                      className="px-4 py-3 text-start font-medium border-e last:border-e-0 border-[#DDE3EA]"
                    >
                      {day.fullLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {technicians.map((tech) => (
                  <tr key={tech.id} className="align-top">
                    <td className="p-4 border-e border-[#DDE3EA]">
                      <div className="font-semibold text-[#0F172A]">
                        {tech.fullName}
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {tech.specialty} · {tech.zone}
                      </div>
                    </td>
                    {SCHEDULE_DAYS.map((day) => {
                      const dayItems = interventions
                        .filter(
                          (o) =>
                            o.technicianId === tech.id &&
                            o.scheduledSlot !== 'À dispatcher' &&
                            (o.scheduledDate ?? '2026-12-16') === day.id,
                        )
                        .sort(
                          (a, b) =>
                            (a.scheduledHour ?? 14) - (b.scheduledHour ?? 14),
                        );

                      const key = `week-${tech.id}-${day.id}`;
                      return (
                        <td
                          key={key}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDropTargetKey(key);
                          }}
                          onDragLeave={() => setDropTargetKey(null)}
                          onDrop={(e) => handleDropOnSlot(e, tech.id, day.id, 10)}
                          className={`p-3 border-e last:border-e-0 border-[#DDE3EA] min-w-[200px] ${
                            dropTargetKey === key ? 'bg-[#FFF7ED]' : ''
                          }`}
                        >
                          {dayItems.length === 0 ? (
                            <div className="text-[11px] text-[#94A3B8] py-2">
                              {t('common.available')}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {dayItems.map((item) => (
                                <div
                                  key={item.id}
                                  draggable
                                  onDragStart={(e) => handleDragStart(e, item.id)}
                                  className="rounded border border-[#DDE3EA] bg-[#F8FAFC] p-2.5 cursor-grab space-y-1 hover:border-[#FF6B00]"
                                >
                                  <div className="flex items-center justify-between font-mono text-[11px]">
                                    <span className="font-semibold text-[#D95200]">
                                      {item.reference}
                                    </span>
                                    <span className="text-[#475569]">
                                      {item.scheduledSlot}
                                    </span>
                                  </div>
                                  <div className="font-medium text-[#0F172A]">
                                    {item.clientName}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate">
                                    {item.title}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onOpenWorkflow(item.id)}
                                    className="text-[11px] font-medium text-[#0B1F3A] hover:underline"
                                  >
                                    {t('wf.openBtn')}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* VIEW 3 : GPS-READY TACTICAL DISPATCH & PROXIMITY MATRIX */}
      {subView === 'gps_dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Coordinate Grid Map */}
          <section className="lg:col-span-7 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  {t('plan.gpsRadarTitle')}
                </h3>
                <p className="text-xs text-[#64748B]">{t('plan.gpsRadarSub')}</p>
              </div>
              <select
                aria-label={t('plan.selectOrderGps')}
                value={selectedDispatchOrder?.id ?? ''}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A]"
              >
                {interventions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.reference} — {item.clientName} ({item.siteCity})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 bg-[#0B1F3A]">
              <svg
                viewBox="0 0 640 320"
                className="w-full h-auto rounded border border-white/10 bg-[#071529]"
                role="img"
                aria-label={t('plan.gpsRadarTitle')}
              >
                {/* Coordinate grid */}
                {[64, 128, 192, 256].map((yPos) => (
                  <line
                    key={`h-${yPos}`}
                    x1={0}
                    y1={yPos}
                    x2={640}
                    y2={yPos}
                    stroke="#1E3A5F"
                    strokeWidth="0.7"
                    strokeDasharray="3 4"
                  />
                ))}
                {[120, 240, 360, 480, 600].map((xPos) => (
                  <line
                    key={`v-${xPos}`}
                    x1={xPos}
                    y1={0}
                    x2={xPos}
                    y2={320}
                    stroke="#1E3A5F"
                    strokeWidth="0.7"
                    strokeDasharray="3 4"
                  />
                ))}

                {/* Proximity lines from selected target site to technicians */}
                {(() => {
                  const targetPt = projectPoint(selectedSiteCoords);
                  return (
                    <>
                      {rankedTechnicians.map(({ tech, techCoords, distanceKm }) => {
                        const tPt = projectPoint(techCoords);
                        const isAssigned =
                          selectedDispatchOrder?.technicianId === tech.id;
                        return (
                          <g key={`line-${tech.id}`}>
                            <line
                              x1={tPt.x}
                              y1={tPt.y}
                              x2={targetPt.x}
                              y2={targetPt.y}
                              stroke={isAssigned ? '#FF6B00' : '#334155'}
                              strokeWidth={isAssigned ? '2' : '1'}
                              strokeDasharray={isAssigned ? undefined : '4 4'}
                            />
                            <text
                              x={(tPt.x + targetPt.x) / 2}
                              y={(tPt.y + targetPt.y) / 2 - 4}
                              fill="#CBD5E1"
                              fontSize="9"
                              fontFamily="monospace"
                              textAnchor="middle"
                            >
                              {distanceKm} km
                            </text>
                          </g>
                        );
                      })}

                      {/* Target Intervention Site Pin */}
                      <g>
                        <circle
                          cx={targetPt.x}
                          cy={targetPt.y}
                          r={14}
                          fill="#FF6B00"
                          fillOpacity={0.22}
                        />
                        <circle
                          cx={targetPt.x}
                          cy={targetPt.y}
                          r={6}
                          fill="#FF6B00"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x={targetPt.x}
                          y={targetPt.y - 12}
                          fill="#FFFFFF"
                          fontSize="10"
                          fontWeight="700"
                          textAnchor="middle"
                        >
                          {selectedDispatchOrder?.reference} ·{' '}
                          {selectedDispatchOrder?.siteCity}
                        </text>
                      </g>

                      {/* Technician Pins */}
                      {rankedTechnicians.map(({ tech, techCoords }) => {
                        const tPt = projectPoint(techCoords);
                        const pinColor =
                          tech.status === 'Disponible'
                            ? '#16A34A'
                            : tech.status === 'En déplacement'
                              ? '#F59E0B'
                              : '#38BDF8';
                        return (
                          <g key={`tech-${tech.id}`}>
                            <circle
                              cx={tPt.x}
                              cy={tPt.y}
                              r={5.5}
                              fill={pinColor}
                              stroke="#071529"
                              strokeWidth="1.5"
                            />
                            <text
                              x={tPt.x + 9}
                              y={tPt.y + 3}
                              fill="#E2E8F0"
                              fontSize="9.5"
                              fontFamily="sans-serif"
                            >
                              {tech.fullName.split(' ')[0]}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBD5E1]">
                <div className="inline-flex items-center gap-1.5 font-mono">
                  <MapPin className="h-3.5 w-3.5 text-[#FF6B00]" />
                  <span>
                    {selectedDispatchOrder?.clientName} ·{' '}
                    {formatCoords(selectedSiteCoords)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#FF6B00]" />
                    {t('plan.legendSite')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                    {t('common.available')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                    {t('common.inIntervention')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Smart Dispatch Ranking Matrix */}
          <section className="lg:col-span-5 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('plan.smartMatchTitle')}
              </h3>
              <p className="text-xs text-[#64748B]">
                {selectedDispatchOrder
                  ? `${selectedDispatchOrder.reference} · ${selectedDispatchOrder.equipmentName}`
                  : ''}
              </p>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {rankedTechnicians.map(
                ({ tech, distanceKm, etaMinutes, skillMatch }) => {
                  const isAssigned =
                    selectedDispatchOrder?.technicianId === tech.id;
                  return (
                    <div
                      key={tech.id}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-[#F8FAFC]"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#0F172A]">
                            {tech.fullName}
                          </span>
                          <span className="text-[#94A3B8]">·</span>
                          <span
                            className={
                              tech.status === 'Disponible'
                                ? 'font-medium text-[#16A34A]'
                                : 'font-medium text-[#D95200]'
                            }
                          >
                            {translateValue(tech.status)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          {tech.specialty} · {tech.zone}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#334155] tabular-nums">
                          <span>
                            {distanceKm} km (~{etaMinutes} min)
                          </span>
                          <span>·</span>
                          <span>SLA {tech.slaRatePct.toFixed(1)}%</span>
                          {skillMatch && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-[#0F766E] font-sans font-medium">
                                <Wrench className="h-3 w-3" />
                                {t('plan.skillMatched')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {selectedDispatchOrder && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={buildGoogleMapsDirectionsUrl(
                              selectedSiteCoords,
                              rankedTechnicians.find(
                                (r) => r.tech.id === tech.id,
                              )?.techCoords,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={t('map.openGoogleMaps')}
                            className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              onScheduleIntervention(
                                selectedDispatchOrder.id,
                                tech.id,
                                selectedDispatchOrder.scheduledDate ?? selectedDay,
                                selectedDispatchOrder.scheduledHour ?? 14,
                                selectedDispatchOrder.estimatedDurationHours ?? 2,
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium shrink-0 whitespace-nowrap ${
                              isAssigned
                                ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                                : 'bg-[#0B1F3A] text-white hover:bg-[#16345E]'
                            }`}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>
                              {isAssigned
                                ? t('plan.assignedLabel')
                                : t('plan.assignShort')}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                },
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
