import { ArchitectureNode } from '../types/architecture';

export const CORE_AND_PLATFORM_NODES: ArchitectureNode[] = [
  // =========================================================================
  // PLATFORM & VERCEL CONFIGURATION
  // =========================================================================
  {
    id: 'pkg-json',
    path: 'package.json',
    name: 'package.json',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'json',
    responsibility:
      'Manifeste des dépendances socles (Next.js 15, React 19, TypeScript, Tailwind CSS v4, Supabase SSR, Zod).',
    allowedImports: ['Configuration racine uniquement'],
    forbiddenImports: ['Aucune dépendance métier spécifique'],
    skeletonCode: `{
  "name": "maintenax-novasuite",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@supabase/ssr": "^0.5.2",
    "@supabase/supabase-js": "^2.48.0",
    "lucide-react": "^0.475.0",
    "next": "^15.1.6",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.0.0",
    "@types/node": "^22.10.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.18.0",
    "eslint-config-next": "^15.1.6",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.7.3"
  }
}`,
  },
  {
    id: 'tsconfig-json',
    path: 'tsconfig.json',
    name: 'tsconfig.json',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'json',
    responsibility:
      'Configuration TypeScript stricte avec alias de couches (@/core, @/components, @/modules).',
    allowedImports: ['Racine du projet'],
    forbiddenImports: ['Aucun relâchement de strictness'],
    skeletonCode: `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"],
      "@core/*": ["./src/core/*"],
      "@modules/*": ["./src/modules/*"],
      "@ui/*": ["./src/components/*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}`,
  },
  {
    id: 'next-config',
    path: 'next.config.ts',
    name: 'next.config.ts',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'typescript',
    responsibility:
      'Configuration Next.js 15 : typedRoutes activé, en-têtes de sécurité HTTP et compatibilité Vercel.',
    allowedImports: ['next'],
    forbiddenImports: ['src/modules/*', 'src/core/*'],
    skeletonCode: `import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    typedRoutes: true,
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;`,
  },
  {
    id: 'vercel-json',
    path: 'vercel.json',
    name: 'vercel.json',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'json',
    responsibility:
      'Topologie de déploiement Vercel : régions EMEA/Afrique (cdg1, fra1) et planification cron pour le moteur préventif.',
    allowedImports: ['Plateforme Vercel'],
    forbiddenImports: ['Secrets en clair'],
    skeletonCode: `{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "regions": ["cdg1", "fra1"],
  "crons": [
    {
      "path": "/api/health",
      "schedule": "0 6 * * *"
    }
  ]
}`,
  },
  {
    id: 'eslint-config',
    path: 'eslint.config.mjs',
    name: 'eslint.config.mjs',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'typescript',
    responsibility:
      'Garde-fou statique empêchant les modules métiers d’importer les internals des modules frères ou de contourner index.ts.',
    allowedImports: ['eslint-config-next'],
    forbiddenImports: ['Code applicatif'],
    skeletonCode: `import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    files: ['src/modules/**/*'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/*/*', '@modules/*/*'],
              message:
                'Importation interne entre modules interdite. Utilisez uniquement la façade publique (@/modules/<module>) ou src/core.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/components/**/*', 'src/core/**/*'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/*', '@modules/*'],
              message:
                'Les couches Core et UI doivent rester agnostiques et ne jamais dépendre des modules métiers.',
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;`,
  },
  {
    id: 'env-example',
    path: '.env.example',
    name: '.env.example',
    parentPath: null,
    kind: 'file',
    layer: 'platform',
    language: 'env',
    responsibility:
      'Contrat des variables d’environnement requises sur Vercel et en local pour Supabase et le routage applicatif.',
    allowedImports: ['Documentation DevOps'],
    forbiddenImports: ['Clés secrètes réelles commitées'],
    skeletonCode: `# Supabase Public Client
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"

# Supabase Server Admin (Serveur uniquement, jamais exposé au client)
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# URL canonique de l'application (Vercel / Local)
NEXT_PUBLIC_APP_URL="http://localhost:3000"
`,
  },

  // =========================================================================
  // SRC ROOT & APP ROUTER (NEXT.JS 15)
  // =========================================================================
  {
    id: 'dir-src',
    path: 'src',
    name: 'src',
    parentPath: null,
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Répertoire source principal séparant strictement routage (app), noyau (core), composants (components) et domaines (modules).',
    allowedImports: ['Toutes couches internes selon règles de dépendance'],
    forbiddenImports: ['Exports directs vers l’extérieur'],
  },
  {
    id: 'middleware-ts',
    path: 'src/middleware.ts',
    name: 'middleware.ts',
    parentPath: 'src',
    kind: 'file',
    layer: 'routing',
    language: 'typescript',
    responsibility:
      'Middleware Edge Next.js : rafraîchit la session Supabase SSR et vérifie le préfixe multi-entreprises /app/[tenantSlug].',
    allowedImports: ['next/server', '@/core/supabase/middleware'],
    forbiddenImports: ['@/modules/*', 'Requêtes PostgreSQL lourdes'],
    skeletonCode: `import { NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/core/supabase/middleware';

const TENANT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Rafraîchissement de session Supabase Edge
  const response = await updateSession(request);

  // 2. Extraction structurelle du slug locataire sur /app/[tenantSlug]
  if (pathname.startsWith('/app/')) {
    const segments = pathname.split('/').filter(Boolean);
    const tenantSlug = segments[1];

    if (!tenantSlug || !TENANT_SLUG_REGEX.test(tenantSlug)) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    response.headers.set('x-maintenax-tenant-slug', tenantSlug);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};`,
  },
  {
    id: 'dir-app',
    path: 'src/app',
    name: 'app',
    parentPath: 'src',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Next.js 15 App Router organisé par groupes de routes : (marketing), (auth), app/[tenantSlug] et api/.',
    allowedImports: ['@/core/*', '@/components/*', '@/modules/* (index.ts)'],
    forbiddenImports: ['Internals de modules (@/modules/*/queries)'],
  },
  {
    id: 'app-layout',
    path: 'src/app/layout.tsx',
    name: 'layout.tsx',
    parentPath: 'src/app',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Layout racine Next.js 15 : déclaration HTML, polices système/Google et styles globaux Tailwind CSS.',
    allowedImports: ['next', './globals.css'],
    forbiddenImports: ['Logique de locataire ou d’authentification'],
    skeletonCode: `import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'MaintenaX — NovaSuite Africa',
  description: 'Plateforme SaaS GMAO multi-entreprises',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}`,
  },
  {
    id: 'app-globals',
    path: 'src/app/globals.css',
    name: 'globals.css',
    parentPath: 'src/app',
    kind: 'file',
    layer: 'routing',
    language: 'css',
    responsibility:
      'Point d’entrée Tailwind CSS v4 et tokens visuels de base MaintenaX.',
    allowedImports: ['tailwindcss'],
    forbiddenImports: ['Classes spécifiques à un module métier'],
    skeletonCode: `@import "tailwindcss";

@theme {
  --color-brand-primary: #0f172a;
  --color-brand-accent: #2563eb;
}
`,
  },
  {
    id: 'dir-marketing',
    path: 'src/app/(marketing)',
    name: '(marketing)',
    parentPath: 'src/app',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Groupe de routes publiques (vitrine NovaSuite Africa, présentation MaintenaX) isolé de la session locataire.',
    allowedImports: ['@/components/ui/*'],
    forbiddenImports: ['@/core/tenancy/*', '@/modules/*'],
  },
  {
    id: 'marketing-page',
    path: 'src/app/(marketing)/page.tsx',
    name: 'page.tsx',
    parentPath: 'src/app/(marketing)',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Point d’entrée public racine redirigeant vers la présentation commerciale ou l’espace de connexion.',
    allowedImports: ['next/link'],
    forbiddenImports: ['Supabase Admin', 'Données locataires'],
    skeletonCode: `import Link from 'next/link';

export default function MarketingEntryPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-semibold">MaintenaX — NovaSuite Africa</h1>
      <p className="mt-2 text-sm text-neutral-500">Fondation SaaS multi-entreprises</p>
      <Link href="/login" className="mt-6 rounded-md border px-4 py-2 text-sm">
        Accéder à l’espace entreprise
      </Link>
    </main>
  );
}`,
  },
  {
    id: 'dir-auth',
    path: 'src/app/(auth)',
    name: '(auth)',
    parentPath: 'src/app',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Groupe de routes d’authentification Supabase SSR (connexion, callback OAuth/Magic Link).',
    allowedImports: ['@/core/supabase/server', '@/components/ui/*'],
    forbiddenImports: ['@/modules/*'],
  },
  {
    id: 'auth-login-page',
    path: 'src/app/(auth)/login/page.tsx',
    name: 'page.tsx',
    parentPath: 'src/app/(auth)',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Squelette de la route de connexion Supabase avant redirection vers /app/[tenantSlug].',
    allowedImports: ['@/components/ui/*'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-sm rounded-lg border p-6">
        <h1 className="text-lg font-semibold">Connexion MaintenaX</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Conteneur structurel d’authentification Supabase Auth.
        </p>
      </section>
    </main>
  );
}`,
  },
  {
    id: 'auth-callback-route',
    path: 'src/app/(auth)/callback/route.ts',
    name: 'route.ts',
    parentPath: 'src/app/(auth)',
    kind: 'file',
    layer: 'routing',
    language: 'typescript',
    responsibility:
      'Route Handler Next.js 15 échangeant le code OAuth/PKCE Supabase contre une session cookie sécurisée.',
    allowedImports: ['next/server', '@/core/supabase/server'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/core/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/app';

  if (code) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(\`\${origin}\${next}\`);
}`,
  },
  {
    id: 'dir-app-protected',
    path: 'src/app/app',
    name: 'app',
    parentPath: 'src/app',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Espace applicatif authentifié contenant la résolution de locataire par slug (/app/[tenantSlug]).',
    allowedImports: ['@/core/*', '@/components/*', '@/modules/*'],
    forbiddenImports: ['Accès direct aux tables sans contexte tenant'],
  },
  {
    id: 'app-protected-layout',
    path: 'src/app/app/layout.tsx',
    name: 'layout.tsx',
    parentPath: 'src/app/app',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Garde serveur de premier niveau vérifiant qu’une session utilisateur Supabase est active.',
    allowedImports: ['next/navigation', '@/core/supabase/server'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/core/supabase/server';

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    redirect('/login');
  }

  return <>{children}</>;
}`,
  },
  {
    id: 'dir-tenant-slug',
    path: 'src/app/app/[tenantSlug]',
    name: '[tenantSlug]',
    parentPath: 'src/app/app',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Segment dynamique multi-entreprises isolant toutes les routes métier sous le slug de l’organisation.',
    allowedImports: ['@/core/tenancy/*', '@/components/layout/*', '@/modules/*'],
    forbiddenImports: ['Logique de résolution manuelle dans chaque page'],
  },
  {
    id: 'tenant-layout',
    path: 'src/app/app/[tenantSlug]/layout.tsx',
    name: 'layout.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Résout le TenantContext depuis le slug URL, applique TenantShell et bloque les accès non membres.',
    allowedImports: ['@/core/tenancy/resolve-tenant', '@/components/layout/tenant-shell'],
    forbiddenImports: ['Requêtes SQL directes hors core'],
    skeletonCode: `import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { resolveTenantContext } from '@/core/tenancy/resolve-tenant';
import { TenantShell } from '@/components/layout/tenant-shell';

interface TenantLayoutProps {
  children: ReactNode;
  params: Promise<{ tenantSlug: string }>;
}

export default async function TenantWorkspaceLayout({
  children,
  params,
}: TenantLayoutProps) {
  const { tenantSlug } = await params;
  const tenant = await resolveTenantContext(tenantSlug);

  if (!tenant) {
    notFound();
  }

  return <TenantShell tenant={tenant}>{children}</TenantShell>;
}`,
  },
  {
    id: 'tenant-overview-page',
    path: 'src/app/app/[tenantSlug]/page.tsx',
    name: 'page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    language: 'tsx',
    responsibility:
      'Page racine de l’espace entreprise /app/[tenantSlug] orchestrant les vues d’accueil sans logique métier.',
    allowedImports: ['@/components/ui/page-header'],
    forbiddenImports: ['Code métier direct'],
    skeletonCode: `import { PageHeader } from '@/components/ui/page-header';

export default async function TenantHomePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Espace MaintenaX"
        subtitle={\`Organisation active : \${tenantSlug}\`}
      />
      <div className="rounded-lg border p-6 text-sm text-neutral-500">
        Emplacement réservé aux widgets de synthèse inter-modules.
      </div>
    </div>
  );
}`,
  },
  {
    id: 'route-assets',
    path: 'src/app/app/[tenantSlug]/assets/page.tsx',
    name: 'assets/page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    moduleId: 'assets',
    language: 'tsx',
    responsibility:
      'Route Next.js 15 montant uniquement la façade publique AssetsShell du module Actifs.',
    allowedImports: ['@/modules/assets'],
    forbiddenImports: ['@/modules/assets/queries', '@/modules/work-orders'],
    skeletonCode: `import { AssetsShell } from '@/modules/assets';

export default async function AssetsRoutePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <AssetsShell tenantSlug={tenantSlug} />;
}`,
  },
  {
    id: 'route-work-orders',
    path: 'src/app/app/[tenantSlug]/work-orders/page.tsx',
    name: 'work-orders/page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    moduleId: 'work-orders',
    language: 'tsx',
    responsibility:
      'Route Next.js 15 montant uniquement la façade publique WorkOrdersShell du module Ordres de travail.',
    allowedImports: ['@/modules/work-orders'],
    forbiddenImports: ['@/modules/work-orders/queries'],
    skeletonCode: `import { WorkOrdersShell } from '@/modules/work-orders';

export default async function WorkOrdersRoutePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <WorkOrdersShell tenantSlug={tenantSlug} />;
}`,
  },
  {
    id: 'route-preventive',
    path: 'src/app/app/[tenantSlug]/preventive/page.tsx',
    name: 'preventive/page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    moduleId: 'preventive',
    language: 'tsx',
    responsibility:
      'Route Next.js 15 montant uniquement la façade publique PreventiveShell du module Préventif & Capteurs.',
    allowedImports: ['@/modules/preventive'],
    forbiddenImports: ['@/modules/preventive/queries'],
    skeletonCode: `import { PreventiveShell } from '@/modules/preventive';

export default async function PreventiveRoutePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <PreventiveShell tenantSlug={tenantSlug} />;
}`,
  },
  {
    id: 'route-inventory',
    path: 'src/app/app/[tenantSlug]/inventory/page.tsx',
    name: 'inventory/page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    moduleId: 'inventory',
    language: 'tsx',
    responsibility:
      'Route Next.js 15 montant uniquement la façade publique InventoryShell du module Stocks & Pièces.',
    allowedImports: ['@/modules/inventory'],
    forbiddenImports: ['@/modules/inventory/queries'],
    skeletonCode: `import { InventoryShell } from '@/modules/inventory';

export default async function InventoryRoutePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <InventoryShell tenantSlug={tenantSlug} />;
}`,
  },
  {
    id: 'route-team-billing',
    path: 'src/app/app/[tenantSlug]/team-billing/page.tsx',
    name: 'team-billing/page.tsx',
    parentPath: 'src/app/app/[tenantSlug]',
    kind: 'file',
    layer: 'routing',
    moduleId: 'workforce-billing',
    language: 'tsx',
    responsibility:
      'Route Next.js 15 montant uniquement la façade publique WorkforceBillingShell (Équipes, RBAC & Facturation).',
    allowedImports: ['@/modules/workforce-billing'],
    forbiddenImports: ['@/modules/workforce-billing/queries'],
    skeletonCode: `import { WorkforceBillingShell } from '@/modules/workforce-billing';

export default async function TeamBillingRoutePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  return <WorkforceBillingShell tenantSlug={tenantSlug} />;
}`,
  },
  {
    id: 'dir-api',
    path: 'src/app/api',
    name: 'api',
    parentPath: 'src/app',
    kind: 'folder',
    layer: 'routing',
    responsibility:
      'Endpoints techniques Vercel (healthcheck, futurs webhooks Stripe/Mobile Money/IoT).',
    allowedImports: ['@/core/*'],
    forbiddenImports: ['Logique UI React'],
  },
  {
    id: 'api-health',
    path: 'src/app/api/health/route.ts',
    name: 'health/route.ts',
    parentPath: 'src/app/api',
    kind: 'file',
    layer: 'routing',
    language: 'typescript',
    responsibility:
      'Sonde de disponibilité Vercel sans exposition de secrets ni accès base de données.',
    allowedImports: ['next/server'],
    forbiddenImports: ['Clés privées Supabase'],
    skeletonCode: `import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    service: 'maintenax',
    organization: 'NovaSuite Africa',
    status: 'ok',
  });
}`,
  },

  // =========================================================================
  // CORE INFRASTRUCTURE (TENANCY, RBAC, SUPABASE SSR, SHARED TYPES)
  // =========================================================================
  {
    id: 'dir-core',
    path: 'src/core',
    name: 'core',
    parentPath: 'src',
    kind: 'folder',
    layer: 'core',
    responsibility:
      'Socle technique transverse : multi-tenancy par slug, RBAC, wrappers Supabase SSR/Browser et contrats génériques.',
    allowedImports: ['@supabase/ssr', '@supabase/supabase-js', 'zod', 'next/*'],
    forbiddenImports: ['@/modules/*', '@/components/*'],
  },
  {
    id: 'core-tenancy-types',
    path: 'src/core/tenancy/types.ts',
    name: 'tenancy/types.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Contrats stricts du contexte entreprise (TenantContext, SubscriptionTier, TenantRole).',
    allowedImports: ['Types natifs uniquement'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `export type TenantSlug = string;

export type SubscriptionTier = 'starter' | 'growth' | 'enterprise';

export type TenantRole =
  | 'tenant_admin'
  | 'maintenance_manager'
  | 'technician'
  | 'viewer';

export interface TenantContext {
  tenantId: string;
  slug: TenantSlug;
  name: string;
  tier: SubscriptionTier;
  currentUserId: string;
  currentUserRole: TenantRole;
}`,
  },
  {
    id: 'core-resolve-tenant',
    path: 'src/core/tenancy/resolve-tenant.ts',
    name: 'tenancy/resolve-tenant.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Résolveur serveur convertissant le tenantSlug en TenantContext vérifié via Supabase SSR et RLS.',
    allowedImports: ['react', '@/core/supabase/server', './types'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import { cache } from 'react';
import { createSupabaseServerClient } from '@/core/supabase/server';
import type { TenantContext } from './types';

export const resolveTenantContext = cache(
  async (tenantSlug: string): Promise<TenantContext | null> => {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    // Squelette structurel : la requête s'appuie sur la RLS tenant_memberships
    const { data } = await supabase
      .from('tenants')
      .select('id, slug, name, tier, tenant_memberships!inner(role, user_id)')
      .eq('slug', tenantSlug)
      .eq('tenant_memberships.user_id', user.id)
      .maybeSingle();

    if (!data) return null;

    return {
      tenantId: data.id,
      slug: data.slug,
      name: data.name,
      tier: data.tier,
      currentUserId: user.id,
      currentUserRole: data.tenant_memberships[0]?.role ?? 'viewer',
    };
  },
);`,
  },
  {
    id: 'core-auth-rbac',
    path: 'src/core/auth/rbac.ts',
    name: 'auth/rbac.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Matrice déclarative des permissions RBAC par domaine et rôle sans logique d’exécution.',
    allowedImports: ['@/core/tenancy/types'],
    forbiddenImports: ['@/modules/*', 'React'],
    skeletonCode: `import type { TenantRole } from '@/core/tenancy/types';

export type PermissionKey =
  | 'assets:read'
  | 'assets:write'
  | 'work_orders:read'
  | 'work_orders:write'
  | 'preventive:read'
  | 'preventive:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'billing:manage'
  | 'members:manage';

export const ROLE_PERMISSION_MATRIX: Record<TenantRole, PermissionKey[]> = {
  tenant_admin: [
    'assets:read',
    'assets:write',
    'work_orders:read',
    'work_orders:write',
    'preventive:read',
    'preventive:write',
    'inventory:read',
    'inventory:write',
    'billing:manage',
    'members:manage',
  ],
  maintenance_manager: [
    'assets:read',
    'assets:write',
    'work_orders:read',
    'work_orders:write',
    'preventive:read',
    'preventive:write',
    'inventory:read',
    'inventory:write',
  ],
  technician: [
    'assets:read',
    'work_orders:read',
    'work_orders:write',
    'preventive:read',
    'inventory:read',
    'inventory:write',
  ],
  viewer: [
    'assets:read',
    'work_orders:read',
    'preventive:read',
    'inventory:read',
  ],
};

export function hasPermission(role: TenantRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}`,
  },
  {
    id: 'core-auth-guard',
    path: 'src/core/auth/guard.ts',
    name: 'auth/guard.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Garde serveur standardisé à invoquer en entrée de chaque Server Action ou Query module.',
    allowedImports: ['@/core/tenancy/types', './rbac'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { TenantContext } from '@/core/tenancy/types';
import { hasPermission, type PermissionKey } from './rbac';

export class TenantAuthorizationError extends Error {
  constructor(permission: PermissionKey) {
    super(\`Permission manquante : \${permission}\`);
    this.name = 'TenantAuthorizationError';
  }
}

export function requireTenantPermission(
  ctx: TenantContext,
  permission: PermissionKey,
): void {
  if (!hasPermission(ctx.currentUserRole, permission)) {
    throw new TenantAuthorizationError(permission);
  }
}`,
  },
  {
    id: 'core-supabase-server',
    path: 'src/core/supabase/server.ts',
    name: 'supabase/server.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Fabrique du client Supabase côté Server Components / Route Handlers avec gestion des cookies Next.js 15.',
    allowedImports: ['@supabase/ssr', 'next/headers'],
    forbiddenImports: ['Composants Client ("use client")'],
    skeletonCode: `import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Appelé depuis un Server Component en lecture seule
          }
        },
      },
    },
  );
}`,
  },
  {
    id: 'core-supabase-client',
    path: 'src/core/supabase/client.ts',
    name: 'supabase/client.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Fabrique du client Supabase navigateur pour les interactions temps réel ou authentification client.',
    allowedImports: ['@supabase/ssr'],
    forbiddenImports: ['SUPABASE_SERVICE_ROLE_KEY'],
    skeletonCode: `'use client';

import { createBrowserClient } from '@supabase/ssr';

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}`,
  },
  {
    id: 'core-supabase-middleware',
    path: 'src/core/supabase/middleware.ts',
    name: 'supabase/middleware.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Synchronisation des cookies de session Supabase dans le cycle Edge Middleware Next.js.',
    allowedImports: ['@supabase/ssr', 'next/server'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  await supabase.auth.getUser();
  return response;
}`,
  },
  {
    id: 'core-result-types',
    path: 'src/core/types/result.ts',
    name: 'types/result.ts',
    parentPath: 'src/core',
    kind: 'file',
    layer: 'core',
    language: 'typescript',
    responsibility:
      'Enveloppes de retour unifiées (ActionResult, PaginatedResult) partagées par tous les modules.',
    allowedImports: ['Types natifs uniquement'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `export type ActionResult<TData = void> =
  | { ok: true; data: TData }
  | { ok: false; code: string; message: string };

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<TItem> {
  items: TItem[];
  total: number;
  page: number;
  pageSize: number;
}`,
  },

  // =========================================================================
  // REUSABLE UI SYSTEM (DESIGN SYSTEM & SHELL)
  // =========================================================================
  {
    id: 'dir-components',
    path: 'src/components',
    name: 'components',
    parentPath: 'src',
    kind: 'folder',
    layer: 'ui',
    responsibility:
      'Système de composants réutilisables (ui/, layout/, guards/) strictement découplé des modules métiers.',
    allowedImports: ['react', 'lucide-react', '@/core/tenancy/types', '@/core/auth/rbac'],
    forbiddenImports: ['@/modules/*', 'Clients Supabase'],
  },
  {
    id: 'ui-button',
    path: 'src/components/ui/button.tsx',
    name: 'ui/button.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'Primitive Button réutilisable avec variantes visuelles normalisées.',
    allowedImports: ['react'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const variantStyles: Record<ButtonVariant, string> = {
    primary: 'bg-neutral-900 text-white hover:bg-neutral-800',
    secondary: 'border border-neutral-300 bg-transparent hover:bg-neutral-100',
    ghost: 'bg-transparent hover:bg-neutral-100',
  };

  return (
    <button
      className={\`inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors \${variantStyles[variant]} \${className}\`}
      {...props}
    >
      {children}
    </button>
  );
}`,
  },
  {
    id: 'ui-page-header',
    path: 'src/components/ui/page-header.tsx',
    name: 'ui/page-header.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'En-tête réutilisable pour uniformiser la présentation de chaque module MaintenaX.',
    allowedImports: ['react'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}`,
  },
  {
    id: 'ui-data-table',
    path: 'src/components/ui/data-table.tsx',
    name: 'ui/data-table.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'Composant DataTable générique typé acceptant n’importe quelle collection métier via ColumnDef<T>.',
    allowedImports: ['react'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ReactNode } from 'react';

export interface ColumnDef<TData> {
  key: string;
  header: string;
  render: (row: TData) => ReactNode;
}

interface DataTableProps<TData> {
  columns: ColumnDef<TData>[];
  data: TData[];
  emptyState?: ReactNode;
}

export function DataTable<TData>({
  columns,
  data,
  emptyState,
}: DataTableProps<TData>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-neutral-50 text-xs font-medium text-neutral-600">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-4 py-3">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((row, idx) => (
            <tr key={idx}>
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3">
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}`,
  },
  {
    id: 'ui-empty-state',
    path: 'src/components/ui/empty-state.tsx',
    name: 'ui/empty-state.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'État vide normalisé utilisé dans les tableaux et vues modulaires avant peuplement des données.',
    allowedImports: ['react'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-10 text-center">
      <h2 className="text-base font-medium">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-neutral-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}`,
  },
  {
    id: 'ui-tenant-shell',
    path: 'src/components/layout/tenant-shell.tsx',
    name: 'layout/tenant-shell.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'Shell multi-entreprises affichant la navigation inter-modules basée sur le slug locataire actif.',
    allowedImports: ['next/link', '@/core/tenancy/types'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import Link from 'next/link';
import type { ReactNode } from 'react';
import type { TenantContext } from '@/core/tenancy/types';

interface TenantShellProps {
  tenant: TenantContext;
  children: ReactNode;
}

export function TenantShell({ tenant, children }: TenantShellProps) {
  const basePath = \`/app/\${tenant.slug}\`;
  const navItems = [
    { label: 'Vue générale', href: basePath },
    { label: 'Actifs', href: \`\${basePath}/assets\` },
    { label: 'Ordres de travail', href: \`\${basePath}/work-orders\` },
    { label: 'Préventif', href: \`\${basePath}/preventive\` },
    { label: 'Stocks', href: \`\${basePath}/inventory\` },
    { label: 'Équipe & Facturation', href: \`\${basePath}/team-billing\` },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r p-4">
        <div className="mb-6">
          <div className="text-sm font-semibold">MaintenaX</div>
          <div className="text-xs text-neutral-500">{tenant.name}</div>
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href as never}
              className="rounded-md px-3 py-2 text-sm hover:bg-neutral-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}`,
  },
  {
    id: 'ui-permission-gate',
    path: 'src/components/guards/permission-gate.tsx',
    name: 'guards/permission-gate.tsx',
    parentPath: 'src/components',
    kind: 'file',
    layer: 'ui',
    language: 'tsx',
    responsibility:
      'Composant garde conditionnant l’affichage d’éléments UI selon la matrice RBAC.',
    allowedImports: ['react', '@/core/tenancy/types', '@/core/auth/rbac'],
    forbiddenImports: ['@/modules/*'],
    skeletonCode: `import type { ReactNode } from 'react';
import type { TenantRole } from '@/core/tenancy/types';
import { hasPermission, type PermissionKey } from '@/core/auth/rbac';

interface PermissionGateProps {
  role: TenantRole;
  permission: PermissionKey;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate({
  role,
  permission,
  children,
  fallback = null,
}: PermissionGateProps) {
  if (!hasPermission(role, permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}`,
  },

  // =========================================================================
  // DATABASE / SUPABASE MIGRATIONS & RLS FOUNDATION
  // =========================================================================
  {
    id: 'dir-supabase',
    path: 'supabase',
    name: 'supabase',
    parentPath: null,
    kind: 'folder',
    layer: 'database',
    responsibility:
      'Fondations PostgreSQL Supabase : schéma multi-locataires, politiques RLS et structure des migrations.',
    allowedImports: ['SQL PostgreSQL / Extensions Supabase'],
    forbiddenImports: ['Logique applicative TypeScript'],
  },
  {
    id: 'sql-tenancy-foundation',
    path: 'supabase/migrations/0001_tenancy_foundation.sql',
    name: 'migrations/0001_tenancy_foundation.sql',
    parentPath: 'supabase',
    kind: 'file',
    layer: 'database',
    language: 'sql',
    responsibility:
      'Socle SQL multi-entreprises : tables tenants & tenant_memberships, index sur slug et fonction helper RLS.',
    allowedImports: ['auth.uid() (Supabase Auth)'],
    forbiddenImports: ['Tables métiers spécifiques'],
    skeletonCode: `-- Fondation Multi-Entreprises MaintenaX (NovaSuite Africa)
-- Stratégie : Slug routing (/app/[tenantSlug]) + Row-Level Security (tenant_id)

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  tier text not null default 'starter' check (tier in ('starter', 'growth', 'enterprise')),
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('tenant_admin', 'maintenance_manager', 'technician', 'viewer')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create index if not exists idx_tenant_memberships_user on public.tenant_memberships(user_id, tenant_id);

alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;

-- Fonction helper d'appartenance locataire
create or replace function public.is_tenant_member(target_tenant_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.tenant_memberships tm
    where tm.tenant_id = target_tenant_id
      and tm.user_id = auth.uid()
  );
$$;

create policy "tenants_select_members_only"
  on public.tenants for select
  using (public.is_tenant_member(id));

create policy "memberships_select_same_tenant"
  on public.tenant_memberships for select
  using (public.is_tenant_member(tenant_id));
`,
  },
  {
    id: 'sql-domain-skeleton',
    path: 'supabase/migrations/0002_domain_tables_skeleton.sql',
    name: 'migrations/0002_domain_tables_skeleton.sql',
    parentPath: 'supabase',
    kind: 'file',
    layer: 'database',
    language: 'sql',
    responsibility:
      'Squelettes de tables racines pour les 5 modules métiers avec contrainte obligatoire tenant_id et RLS active.',
    allowedImports: ['public.tenants(id)', 'public.is_tenant_member(uuid)'],
    forbiddenImports: ['Tables sans colonne tenant_id ou sans RLS'],
    skeletonCode: `-- Squelettes des tables racines par module (aucune règle métier)
-- Chaque entité porte un tenant_id obligatoire + politique RLS isolée.

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.work_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.preventive_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.spare_parts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Activation systématique de la RLS sur toutes les tables modules
alter table public.assets enable row level security;
alter table public.work_orders enable row level security;
alter table public.preventive_plans enable row level security;
alter table public.spare_parts enable row level security;
alter table public.tenant_subscriptions enable row level security;

-- Gabarit de politique d'isolation stricte par tenant_id
create policy "assets_tenant_isolation" on public.assets
  for all using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

create policy "work_orders_tenant_isolation" on public.work_orders
  for all using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

create policy "preventive_plans_tenant_isolation" on public.preventive_plans
  for all using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

create policy "spare_parts_tenant_isolation" on public.spare_parts
  for all using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));

create policy "subscriptions_tenant_isolation" on public.tenant_subscriptions
  for all using (public.is_tenant_member(tenant_id))
  with check (public.is_tenant_member(tenant_id));
`,
  },
  {
    id: 'sql-seed',
    path: 'supabase/seed.sql',
    name: 'seed.sql',
    parentPath: 'supabase',
    kind: 'file',
    layer: 'database',
    language: 'sql',
    responsibility:
      'Emplacement réservé aux jeux de données de développement local Supabase.',
    allowedImports: ['Migrations 0001+'],
    forbiddenImports: ['Données de production'],
    skeletonCode: `-- Fichier de seed local MaintenaX (NovaSuite Africa)
-- Ajouter ici les locataires de test locaux lors du démarrage du développement métier.
`,
  },

  // =========================================================================
  // DOCUMENTATION
  // =========================================================================
  {
    id: 'dir-docs',
    path: 'docs',
    name: 'docs',
    parentPath: null,
    kind: 'folder',
    layer: 'platform',
    responsibility:
      'Documentation d’architecture vivante et règles de gouvernance du monorepo MaintenaX.',
    allowedImports: ['Markdown'],
    forbiddenImports: ['Code source'],
  },
  {
    id: 'docs-architecture',
    path: 'docs/ARCHITECTURE.md',
    name: 'ARCHITECTURE.md',
    parentPath: 'docs',
    kind: 'file',
    layer: 'platform',
    language: 'markdown',
    responsibility:
      'Charte d’architecture MaintenaX : conventions de découpage modulaire, multi-tenancy slug+RLS et pipeline Vercel.',
    allowedImports: ['Documentation interne'],
    forbiddenImports: ['Spécifications obsolètes'],
    skeletonCode: `# MaintenaX — Architecture SaaS (NovaSuite Africa)

## Pile technique
- Framework : Next.js 15 (App Router, Server Components, Edge Middleware)
- Langage : TypeScript strict
- Styles : Tailwind CSS v4
- Base de données & Auth : Supabase (PostgreSQL + Auth SSR + Row-Level Security)
- Déploiement : Vercel (régions cdg1 / fra1)

## Règles d'isolation des modules
1. Chaque domaine métier réside dans \`src/modules/<domaine>\`.
2. Seule la façade \`index.ts\` est publique. Les imports internes entre modules frères sont bloqués par ESLint.
3. Les couches \`src/core\` et \`src/components\` restent strictement agnostiques de tout domaine métier.

## Isolation Multi-Entreprises
- Routage canonique : \`/app/[tenantSlug]/...\`
- Résolution serveur : \`resolveTenantContext(tenantSlug)\`
- Sécurité SQL : colonne \`tenant_id\` obligatoire et politique RLS \`is_tenant_member(tenant_id)\` sur chaque table.
`,
  },
];
