import { ClipboardCheck, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ScopedAuditLog } from '../../core/saas-store';

interface AuditLogsPanelProps {
  auditLogs: ScopedAuditLog[];
}

type CategoryFilter = 'all' | ScopedAuditLog['category'];

const CATEGORIES: readonly CategoryFilter[] = [
  'all',
  'Intervention',
  'Facturation',
  'Contrat',
  'Préventif',
  'Sécurité',
  'Système',
];

export function AuditLogsPanel({ auditLogs }: AuditLogsPanelProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const catOk = category === 'all' || log.category === category;
      const queryOk =
        !q ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.reference.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [auditLogs, category, search]);

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Journaux d’audit & Traçabilité multi-tenant
          </h2>
          <p className="text-xs text-[#64748B]">
            Historique immuable des opérations métier et événements de sécurité
            enregistrés dans Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryFilter)}
            aria-label="Filtrer par catégorie"
            className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'Toutes catégories' : c}
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher acteur, action, réf..."
              className="w-56 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 ps-8 pe-3 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <ClipboardCheck className="h-8 w-8 mx-auto text-[#94A3B8]" />
          <div className="text-sm font-medium text-[#0F172A]">
            Aucun événement d’audit enregistré
          </div>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Les créations d’interventions, facturations, validations de paiement
            et modifications de rôles apparaîtront ici automatiquement.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDE3EA] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Catégorie</th>
                <th className="px-4 py-2.5 font-medium">Acteur</th>
                <th className="px-4 py-2.5 font-medium">Référence</th>
                <th className="px-4 py-2.5 font-medium">Résumé</th>
                <th className="px-4 py-2.5 font-medium">Résultat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                    {log.createdAt}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#0F172A] whitespace-nowrap">
                    {log.category}
                  </td>
                  <td className="px-4 py-3 text-[#334155] whitespace-nowrap">
                    {log.actorName}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#D95200] whitespace-nowrap">
                    {log.reference || '—'}
                  </td>
                  <td className="px-4 py-3 text-[#0F172A] max-w-md">
                    {log.summary}
                  </td>
                  <td className="px-4 py-3 text-[#16A34A] font-medium whitespace-nowrap">
                    {log.outcome}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
