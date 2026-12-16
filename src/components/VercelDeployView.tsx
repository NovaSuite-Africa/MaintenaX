import { ArrowUpRight } from 'lucide-react';

interface VercelDeployViewProps {
  onInspectPath: (path: string) => void;
}

const ENV_VARS = [
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    scope: 'Client & Serveur',
    purpose: 'Point de terminaison HTTPS du projet Supabase NovaSuite.',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    scope: 'Client & Serveur',
    purpose: 'Clé publique soumise aux politiques RLS PostgreSQL.',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    scope: 'Serveur Vercel uniquement',
    purpose: 'Opérations d’administration plateforme et webhooks signés.',
  },
  {
    name: 'NEXT_PUBLIC_APP_URL',
    scope: 'Client & Serveur',
    purpose: 'URL canonique de redirection OAuth et callbacks PKCE.',
  },
];

export function VercelDeployView({ onInspectPath }: VercelDeployViewProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-2 max-w-3xl">
        <h1 className="font-display text-2xl font-semibold text-[#F4F5F7]">
          Topologie de déploiement Vercel & Supabase
        </h1>
        <p className="text-sm text-[#8B92A5] leading-relaxed">
          Fondations optimisées pour le déploiement continu sur Vercel avec Next.js
          15, latence réduite pour l’Afrique de l’Ouest et centrale via les régions
          EMEA (<span className="font-mono text-[#D1D5DB]">cdg1</span>,{' '}
          <span className="font-mono text-[#D1D5DB]">fra1</span>) et contrôle
          strict des frontières en intégration continue.
        </p>
      </div>

      {/* Topology blocks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-lg border border-[#232732] bg-[#111318] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8B92A5]">
            <span>01. Edge & Routage</span>
            <button
              type="button"
              onClick={() => onInspectPath('vercel.json')}
              className="inline-flex items-center gap-1 font-mono text-[#3B82F6] hover:underline"
            >
              <span>vercel.json</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
            Vercel Edge Network
          </h2>
          <p className="text-xs text-[#8B92A5] leading-relaxed">
            Exécution du middleware de session et validation syntaxique du{' '}
            <span className="font-mono text-[#D1D5DB]">tenantSlug</span> au plus
            près des utilisateurs en Afrique francophone et anglophone.
          </p>
        </div>

        <div className="rounded-lg border border-[#232732] bg-[#111318] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8B92A5]">
            <span>02. Gouvernance CI</span>
            <button
              type="button"
              onClick={() => onInspectPath('eslint.config.mjs')}
              className="inline-flex items-center gap-1 font-mono text-[#3B82F6] hover:underline"
            >
              <span>eslint.config.mjs</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
            Garanties Statiques
          </h2>
          <p className="text-xs text-[#8B92A5] leading-relaxed">
            Vérification automatique <span className="font-mono">tsc --noEmit</span>{' '}
            et blocage ESLint des imports croisés entre modules avant toute mise en
            production Vercel.
          </p>
        </div>

        <div className="rounded-lg border border-[#232732] bg-[#111318] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8B92A5]">
            <span>03. Sécurité HTTP</span>
            <button
              type="button"
              onClick={() => onInspectPath('next.config.ts')}
              className="inline-flex items-center gap-1 font-mono text-[#3B82F6] hover:underline"
            >
              <span>next.config.ts</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
            En-têtes & TypedRoutes
          </h2>
          <p className="text-xs text-[#8B92A5] leading-relaxed">
            Protection <span className="font-mono">X-Frame-Options: DENY</span>,{' '}
            <span className="font-mono">nosniff</span> et vérification typée des
            routes Next.js 15 activée dès le squelette initial.
          </p>
        </div>
      </div>

      {/* Env contract table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Contrat des variables d’environnement
          </h2>
          <button
            type="button"
            onClick={() => onInspectPath('.env.example')}
            className="inline-flex items-center gap-1 font-mono text-xs text-[#3B82F6] hover:underline"
          >
            <span>Inspecter .env.example</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#232732] bg-[#111318]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232732] text-[#8B92A5]">
              <tr>
                <th className="px-4 py-3 font-medium">Variable</th>
                <th className="px-4 py-3 font-medium">Exposition</th>
                <th className="px-4 py-3 font-medium">Rôle dans MaintenaX</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232732]">
              {ENV_VARS.map((v) => (
                <tr key={v.name}>
                  <td className="px-4 py-3 font-mono text-[#F4F5F7]">{v.name}</td>
                  <td className="px-4 py-3 text-[#8B92A5]">{v.scope}</td>
                  <td className="px-4 py-3 text-[#D1D5DB]">{v.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
