/// <reference types="google.maps" />
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Navigation,
  Radio,
  RefreshCw,
  Route,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  captureCurrentGpsPosition,
  estimateTravelMinutes,
  formatCoords,
  resolveSiteCoordinates,
  simulateFleetStep,
} from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedIntervention,
  ScopedTechnician,
} from '../../core/saas-store';

interface OperationsMapPanelProps {
  interventions: ScopedIntervention[];
  technicians: ScopedTechnician[];
  onOpenWorkflow?: (interventionId: string) => void;
  focusTechnicianId?: string;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ||
  '';

function LiveRouteDisplay({
  origin,
  destination,
  onSummary,
}: {
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral | null;
  onSummary: (summary: RouteSummary | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const onSummaryRef = useRef(onSummary);
  onSummaryRef.current = onSummary;

  const originKey = origin ? `${origin.lat},${origin.lng}` : '';
  const destinationKey = destination
    ? `${destination.lat},${destination.lng}`
    : '';

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current(null);
      return;
    }

    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reuse = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reuse && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const [oLat, oLng] = originKey.split(',').map(Number);
      const [dLat, dLng] = destinationKey.split(',').map(Number);

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: oLat, lng: oLng },
        destination: { lat: dLat, lng: dLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }: Awaited<ComputeRoutesPromise>) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onSummaryRef.current(null);
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#FF6B00',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        onSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch(() => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Latch failed key to avoid auto-retry loops
        lastFetchedKeyRef.current = requestKey;
        onSummaryRef.current(null);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function AnchoredMarker({
  position,
  title,
  background,
  borderColor,
  glyphColor,
  glyphText,
  isOpen,
  onSelect,
  onClose,
  infoContent,
}: {
  position: google.maps.LatLngLiteral;
  title: string;
  background: string;
  borderColor: string;
  glyphColor: string;
  glyphText: string;
  isOpen: boolean;
  onSelect: () => void;
  onClose: () => void;
  infoContent: React.ReactNode;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={title}
        onClick={onSelect}
      >
        <Pin
          background={background}
          borderColor={borderColor}
          glyphColor={glyphColor}
          glyph={glyphText}
        />
      </AdvancedMarker>
      {isOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="min-w-[190px] p-1 text-xs text-[#0F172A]">
            {infoContent}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function OperationsMapPanel({
  interventions,
  technicians,
  onOpenWorkflow,
  focusTechnicianId,
}: OperationsMapPanelProps) {
  const { t } = useI18n();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [mapMode, setMapMode] = useState<'google' | 'tactical'>(() =>
    GOOGLE_MAPS_API_KEY &&
    (typeof navigator === 'undefined' || navigator.onLine)
      ? 'google'
      : 'tactical',
  );

  const [liveTechCoords, setLiveTechCoords] = useState<
    Record<string, { lat: number; lng: number; updatedAt: string }>
  >(() => {
    const map: Record<string, { lat: number; lng: number; updatedAt: string }> =
      {};
    technicians.forEach((tech, idx) => {
      map[tech.id] = tech.currentCoords ?? {
        ...resolveSiteCoordinates(tech.zone, idx + 1),
        updatedAt: '14:00',
      };
    });
    return map;
  });

  const [selectedTechId, setSelectedTechId] = useState<string>(
    focusTechnicianId || technicians[0]?.id || '',
  );
  const [selectedInterventionId, setSelectedInterventionId] = useState<string>(
    () =>
      interventions.find(
        (i) =>
          i.status !== 'Clôturée' &&
          (!focusTechnicianId || i.technicianId === focusTechnicianId),
      )?.id ||
      interventions[0]?.id ||
      '',
  );
  const [openMarkerKey, setOpenMarkerKey] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [pingStep, setPingStep] = useState(0);
  const [gpsStatusNote, setGpsStatusNote] = useState<string | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setMapMode('tactical');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const enrichedInterventions = useMemo(
    () =>
      interventions.map((item, idx) => ({
        item,
        coords:
          item.siteCoordinates ??
          resolveSiteCoordinates(item.siteCity, idx + 2),
      })),
    [interventions],
  );

  const activeTech =
    technicians.find((tItem) => tItem.id === selectedTechId) || technicians[0];
  const activeTechCoords = activeTech ? liveTechCoords[activeTech.id] : null;
  const activeInterventionEntry =
    enrichedInterventions.find((e) => e.item.id === selectedInterventionId) ||
    enrichedInterventions[0];

  const fallbackDistanceKm =
    activeTechCoords && activeInterventionEntry
      ? calculateDistanceKm(activeTechCoords, activeInterventionEntry.coords)
      : null;
  const fallbackEtaMins =
    fallbackDistanceKm !== null
      ? estimateTravelMinutes(fallbackDistanceKm)
      : null;

  const mapCenter: google.maps.LatLngLiteral = useMemo(() => {
    if (activeTechCoords) {
      return { lat: activeTechCoords.lat, lng: activeTechCoords.lng };
    }
    if (activeInterventionEntry) {
      return {
        lat: activeInterventionEntry.coords.lat,
        lng: activeInterventionEntry.coords.lng,
      };
    }
    return { lat: 14.7167, lng: -17.4677 };
  }, [activeTechCoords, activeInterventionEntry]);

  // Normalize points onto 100x64 SVG viewport for Tactical Offline Map
  const tacticalBounds = useMemo(() => {
    const allPts: Array<{ lat: number; lng: number }> = [
      ...Object.values(liveTechCoords),
      ...enrichedInterventions.map((e) => e.coords),
    ];
    if (allPts.length === 0) {
      return { minLat: 14.6, maxLat: 14.8, minLng: -17.5, maxLng: -17.0 };
    }
    const lats = allPts.map((p) => p.lat);
    const lngs = allPts.map((p) => p.lng);
    const padLat = Math.max(0.08, (Math.max(...lats) - Math.min(...lats)) * 0.2);
    const padLng = Math.max(0.08, (Math.max(...lngs) - Math.min(...lngs)) * 0.2);
    return {
      minLat: Math.min(...lats) - padLat,
      maxLat: Math.max(...lats) + padLat,
      minLng: Math.min(...lngs) - padLng,
      maxLng: Math.max(...lngs) + padLng,
    };
  }, [liveTechCoords, enrichedInterventions]);

  const projectPoint = (pt: { lat: number; lng: number }) => {
    const xPct =
      ((pt.lng - tacticalBounds.minLng) /
        Math.max(0.001, tacticalBounds.maxLng - tacticalBounds.minLng)) *
        82 +
      9;
    const yPct =
      (1 -
        (pt.lat - tacticalBounds.minLat) /
          Math.max(0.001, tacticalBounds.maxLat - tacticalBounds.minLat)) *
        76 +
      12;
    return {
      x: Math.min(94, Math.max(6, xPct)),
      y: Math.min(90, Math.max(10, yPct)),
    };
  };

  const handleSimulateFleetPing = () => {
    const nextStep = pingStep + 1;
    setPingStep(nextStep);
    setLiveTechCoords((prev) => {
      const next = { ...prev };
      technicians.forEach((tech, idx) => {
        const assigned = enrichedInterventions.find(
          (e) => e.item.technicianId === tech.id && e.item.status !== 'Clôturée',
        );
        const cur = prev[tech.id] ?? {
          ...resolveSiteCoordinates(tech.zone, idx + 1),
          updatedAt: '14:00',
        };
        next[tech.id] = simulateFleetStep(
          cur,
          assigned?.coords,
          nextStep + idx,
        );
      });
      return next;
    });
    setGpsStatusNote(t('map.pingUpdated'));
  };

  const handleCaptureBrowserGps = async () => {
    if (!activeTech) return;
    const captured = await captureCurrentGpsPosition(activeTech.zone);
    setLiveTechCoords((prev) => ({
      ...prev,
      [activeTech.id]: {
        lat: captured.lat,
        lng: captured.lng,
        updatedAt: captured.capturedAt,
      },
    }));
    setGpsStatusNote(
      `${activeTech.fullName}: ${formatCoords(captured)} (${captured.source === 'browser_gps' ? 'GPS' : 'Site'})`,
    );
  };

  const googleDirectionsHref = activeInterventionEntry
    ? buildGoogleMapsDirectionsUrl(
        activeInterventionEntry.coords,
        activeTechCoords,
      )
    : '#';

  const canUseGoogleMaps = Boolean(GOOGLE_MAPS_API_KEY) && isOnline;

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-md bg-[#0B1F3A] text-[#FF6B00] flex items-center justify-center shrink-0">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#0F172A]">
              {t('map.title')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {technicians.length} {t('map.techCount')} ·{' '}
              {interventions.filter((i) => i.status !== 'Clôturée').length}{' '}
              {t('map.activeSites')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
            <button
              type="button"
              disabled={!canUseGoogleMaps}
              onClick={() => setMapMode('google')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                mapMode === 'google'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] disabled:opacity-40'
              }`}
            >
              Google Maps Live
            </button>
            <button
              type="button"
              onClick={() => setMapMode('tactical')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                mapMode === 'tactical'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569]'
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3 w-3" />
                <span>{t('map.tacticalMode')}</span>
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCaptureBrowserGps}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:border-[#0F766E] hover:text-[#0F766E]"
          >
            <Radio className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>{t('map.captureMyGps')}</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateFleetPing}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span>{t('map.pingFleetBtn')}</span>
          </button>
        </div>
      </div>

      {gpsStatusNote && (
        <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs text-[#065F46] font-mono">
          {gpsStatusNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Map Canvas */}
        <div className="lg:col-span-8 space-y-3">
          {mapMode === 'google' && canUseGoogleMaps ? (
            <div className="h-[460px] w-full rounded-lg overflow-hidden border border-[#DDE3EA] bg-[#E2E8F0]">
              <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['routes']}>
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={mapCenter}
                  defaultZoom={11}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={[
                    'gmp_mcp_codeassist_v1_aistudio',
                  ]}
                  style={{ width: '100%', height: '100%' }}
                >
                  {technicians.map((tech) => {
                    const pos = liveTechCoords[tech.id];
                    if (!pos) return null;
                    return (
                      <AnchoredMarker
                        key={tech.id}
                        position={{ lat: pos.lat, lng: pos.lng }}
                        title={tech.fullName}
                        background="#0F766E"
                        borderColor="#0B1F3A"
                        glyphColor="#FFFFFF"
                        glyphText="T"
                        isOpen={openMarkerKey === `tech:${tech.id}`}
                        onSelect={() => {
                          setSelectedTechId(tech.id);
                          setOpenMarkerKey(`tech:${tech.id}`);
                        }}
                        onClose={() => setOpenMarkerKey(null)}
                        infoContent={
                          <div className="space-y-1">
                            <div className="font-bold text-[#0B1F3A]">
                              {tech.fullName}
                            </div>
                            <div className="text-[#475569]">
                              {tech.specialty}
                            </div>
                            <div className="font-mono text-[11px] text-[#0F766E]">
                              {tech.status} · GPS {pos.updatedAt}
                            </div>
                            <div className="font-mono text-[10px] text-[#64748B]">
                              {formatCoords(pos)}
                            </div>
                          </div>
                        }
                      />
                    );
                  })}

                  {enrichedInterventions.map(({ item, coords }) => {
                    const isUrgent = item.priority === 'Urgente';
                    return (
                      <AnchoredMarker
                        key={item.id}
                        position={{ lat: coords.lat, lng: coords.lng }}
                        title={item.reference}
                        background={
                          item.status === 'Clôturée'
                            ? '#64748B'
                            : isUrgent
                              ? '#DC2626'
                              : '#FF6B00'
                        }
                        borderColor="#0B1F3A"
                        glyphColor="#FFFFFF"
                        glyphText="!"
                        isOpen={openMarkerKey === `int:${item.id}`}
                        onSelect={() => {
                          setSelectedInterventionId(item.id);
                          setOpenMarkerKey(`int:${item.id}`);
                        }}
                        onClose={() => setOpenMarkerKey(null)}
                        infoContent={
                          <div className="space-y-1.5">
                            <div className="font-mono font-bold text-[#D95200]">
                              {item.reference} · {item.status}
                            </div>
                            <div className="font-semibold text-[#0F172A]">
                              {item.clientName}
                            </div>
                            <div className="text-[#475569]">{item.title}</div>
                            <a
                              href={buildGoogleMapsDirectionsUrl(
                                coords,
                                activeTechCoords,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B1F3A] font-semibold hover:text-[#FF6B00]"
                            >
                              <Navigation className="h-3 w-3" />
                              <span>{t('map.openGoogleMaps')}</span>
                            </a>
                          </div>
                        }
                      />
                    );
                  })}

                  <LiveRouteDisplay
                    origin={
                      activeTechCoords
                        ? {
                            lat: activeTechCoords.lat,
                            lng: activeTechCoords.lng,
                          }
                        : null
                    }
                    destination={
                      activeInterventionEntry
                        ? {
                            lat: activeInterventionEntry.coords.lat,
                            lng: activeInterventionEntry.coords.lng,
                          }
                        : null
                    }
                    onSummary={setRouteSummary}
                  />
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            /* Offline-Capable Tactical Vector Grid Map */
            <div className="h-[460px] w-full rounded-lg border border-[#DDE3EA] bg-[#0B1F3A] relative overflow-hidden p-4 flex flex-col justify-between text-white">
              <div className="flex items-center justify-between text-xs z-10">
                <span className="font-mono font-semibold text-[#FF6B00]">
                  {t('map.tacticalMode')} ·{' '}
                  {isOnline ? 'Fallback Ready' : 'Offline Mode'}
                </span>
                <span className="font-mono text-[#94A3B8]">
                  WGS84 Corridor Grid
                </span>
              </div>

              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
              >
                {[20, 40, 60, 80].map((v) => (
                  <g key={v}>
                    <line
                      x1={v}
                      y1={0}
                      x2={v}
                      y2={100}
                      stroke="#1E3A5F"
                      strokeWidth="0.3"
                    />
                    <line
                      x1={0}
                      y1={v}
                      x2={100}
                      y2={v}
                      stroke="#1E3A5F"
                      strokeWidth="0.3"
                    />
                  </g>
                ))}
                {activeTechCoords && activeInterventionEntry && (
                  <line
                    x1={projectPoint(activeTechCoords).x}
                    y1={projectPoint(activeTechCoords).y}
                    x2={projectPoint(activeInterventionEntry.coords).x}
                    y2={projectPoint(activeInterventionEntry.coords).y}
                    stroke="#FF6B00"
                    strokeWidth="0.7"
                    strokeDasharray="1.5 1"
                  />
                )}
                {enrichedInterventions.map(({ item, coords }) => {
                  const p = projectPoint(coords);
                  const active = item.id === activeInterventionEntry?.item.id;
                  return (
                    <g
                      key={item.id}
                      onClick={() => setSelectedInterventionId(item.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={active ? 2.6 : 1.9}
                        fill={item.priority === 'Urgente' ? '#EF4444' : '#FF6B00'}
                        stroke="#FFFFFF"
                        strokeWidth="0.5"
                      />
                      <text
                        x={p.x + 2.5}
                        y={p.y + 1}
                        fill="#F8FAFC"
                        fontSize="2.7"
                        fontFamily="monospace"
                      >
                        {item.reference}
                      </text>
                    </g>
                  );
                })}
                {technicians.map((tech) => {
                  const pos = liveTechCoords[tech.id];
                  if (!pos) return null;
                  const p = projectPoint(pos);
                  const active = tech.id === activeTech?.id;
                  return (
                    <g
                      key={tech.id}
                      onClick={() => setSelectedTechId(tech.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={p.x - 1.8}
                        y={p.y - 1.8}
                        width={3.6}
                        height={3.6}
                        rx={0.8}
                        fill={active ? '#14B8A6' : '#0F766E'}
                        stroke="#FFFFFF"
                        strokeWidth="0.5"
                      />
                      <text
                        x={p.x + 2.5}
                        y={p.y - 1}
                        fill="#5EEAD4"
                        fontSize="2.7"
                        fontFamily="sans-serif"
                      >
                        {tech.fullName.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#CBD5E1] z-10 bg-[#0B1F3A]/85 rounded px-3 py-1.5 w-fit">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0F766E]" />
                  <span>{t('map.legendTech')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF6B00]" />
                  <span>{t('map.legendSite')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                  <span>{t('map.legendUrgent')}</span>
                </span>
              </div>
            </div>
          )}

          {/* Selected Route Telemetry Bar */}
          {activeTech && activeInterventionEntry && (
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                  <Route className="h-4 w-4 text-[#FF6B00]" />
                  <span>
                    {activeTech.fullName} →{' '}
                    {activeInterventionEntry.item.reference} (
                    {activeInterventionEntry.item.clientName})
                  </span>
                </div>
                <div className="font-mono text-xs text-[#64748B] tabular-nums">
                  {routeSummary
                    ? `${(routeSummary.distanceMeters / 1000).toFixed(1)} km · ~${Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min (Google Routes)`
                    : fallbackDistanceKm !== null
                      ? `${fallbackDistanceKm} km · ~${fallbackEtaMins} min (GPS Haversine)`
                      : '—'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={googleDirectionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D95200]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>{t('map.openGoogleMaps')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                {onOpenWorkflow && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWorkflow(activeInterventionEntry.item.id)
                    }
                    className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00]"
                  >
                    {t('ops.openOrder')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Technicians GPS & Sites Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>{t('map.techRoster')}</span>
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                GPS Live
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {technicians.map((tech) => {
                const coords = liveTechCoords[tech.id];
                const selected = tech.id === activeTech?.id;
                return (
                  <button
                    key={tech.id}
                    type="button"
                    onClick={() => {
                      setSelectedTechId(tech.id);
                      setOpenMarkerKey(`tech:${tech.id}`);
                    }}
                    className={`w-full rounded-md border p-2.5 text-start transition-colors ${
                      selected
                        ? 'border-[#0F766E] bg-[#F0FDFA]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {tech.fullName}
                      </span>
                      <span className="font-mono text-[10px] text-[#0F766E]">
                        {tech.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {tech.specialty} · {tech.zone}
                    </div>
                    {coords && (
                      <div className="mt-1 font-mono text-[10px] text-[#475569] tabular-nums">
                        {formatCoords(coords)} · {coords.updatedAt}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#FF6B00]" />
                <span>{t('map.siteList')}</span>
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {enrichedInterventions.map(({ item, coords }) => {
                const selected = item.id === activeInterventionEntry?.item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedInterventionId(item.id);
                      setOpenMarkerKey(`int:${item.id}`);
                    }}
                    className={`w-full rounded-md border p-2.5 text-start transition-colors ${
                      selected
                        ? 'border-[#FF6B00] bg-[#FFF7ED]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#D95200]">
                        {item.reference}
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {item.status}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#0F172A] truncate">
                      {item.clientName} · {item.siteCity}
                    </div>
                    <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                      {formatCoords(coords)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
