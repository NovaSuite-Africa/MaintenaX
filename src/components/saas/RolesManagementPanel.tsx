import { Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ScopedRoleRecord } from '../../core/saas-store';
import { ALL_PERMISSIONS } from '../../modules/auth/permissions';
import type { Permission } from '../../modules/auth/types';

interface RolesManagementPanelProps {
  roles: ScopedRoleRecord[];
  onCreateRole: (
    name: string,
    description: string,
    permissions: Permission[],
  ) => Promise<void> | void;
  onUpdateRolePermissions: (
    roleId: string,
    permissions: Permission[],
  ) => Promise<void> | void;
  onDeleteRole: (roleId: string) => Promise<void> | void;
}

const TENANT_ASSIGNABLE_PERMISSIONS: readonly Permission[] =
  ALL_PERMISSIONS.filter(
    (p) =>
      p !== 'platform:manage' &&
      p !== 'companies:read' &&
      p !== 'companies:write' &&
      p !== 'companies:suspend' &&
      p !== 'subscriptions:manage',
  );

export function RolesManagementPanel({
  roles,
  onCreateRole,
  onUpdateRolePermissions,
  onDeleteRole,
}: RolesManagementPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<Permission[]>([
    'clients:read',
    'equipments:read',
    'interventions:read',
    'interventions:write',
    'inventory:read',
  ]);
  const [busy, setBusy] = useState(false);

  const toggleDraftPerm = (perm: Permission) => {
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreateRole(name.trim(), description.trim(), selectedPerms);
      setName('');
      setDescription('');
      setShowCreate(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleExistingRolePerm = async (
    role: ScopedRoleRecord,
    perm: Permission,
  ) => {
    if (role.isSystem) return;
    const next = role.permissions.includes(perm)
      ? role.permissions.filter((p) => p !== perm)
      : [...role.permissions, perm];
    await onUpdateRolePermissions(role.id, next);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Rôles & Matrice de permissions RBAC
            </h2>
            <p className="text-xs text-[#64748B]">
              Les rôles système sont protégés par les politiques RLS. Vous pouvez
              créer des rôles personnalisés pour votre entreprise.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nouveau rôle personnalisé</span>
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleSubmit}
            className="p-5 bg-[#F8FAFC] border-b border-[#DDE3EA] space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#334155] mb-1">
                  Nom du rôle *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Chef d'équipe terrain"
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-[#334155] mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex : Supervision chantiers et validation bons d'intervention"
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="font-medium text-[#334155] mb-2">
                Permissions autorisées ({selectedPerms.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {TENANT_ASSIGNABLE_PERMISSIONS.map((perm) => (
                  <label
                    key={perm}
                    className="flex items-center gap-2 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 cursor-pointer hover:border-[#0B1F3A]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm)}
                      onChange={() => toggleDraftPerm(perm)}
                      className="rounded border-[#CBD5E1]"
                    />
                    <span className="font-mono text-[11px] text-[#0F172A] truncate">
                      {perm}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-[#FF6B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800] disabled:opacity-50"
              >
                {busy ? 'Création...' : 'Créer le rôle'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[#E2E8F0]">
          {roles.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Aucun rôle configuré pour cette entreprise.
            </div>
          ) : (
            roles.map((role) => (
              <div key={role.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {role.isSystem ? (
                        <Lock className="h-3.5 w-3.5 text-[#64748B]" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B00]" />
                      )}
                      <span className="font-display text-sm font-semibold text-[#0F172A]">
                        {role.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B]">
                        ({role.code})
                      </span>
                      <span className="text-[11px] font-medium text-[#475569] border border-[#DDE3EA] rounded px-1.5 py-0.5 bg-[#F8FAFC]">
                        {role.isSystem ? 'Système' : 'Personnalisé'}
                      </span>
                    </div>
                    {role.description && (
                      <p className="mt-1 text-xs text-[#64748B]">
                        {role.description}
                      </p>
                    )}
                  </div>

                  {!role.isSystem && (
                    <button
                      type="button"
                      onClick={() => onDeleteRole(role.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Supprimer</span>
                    </button>
                  )}
                </div>

                {role.isSystem ? (
                  <div className="flex flex-wrap gap-1.5">
                    {role.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#334155]"
                      >
                        {perm}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                    {TENANT_ASSIGNABLE_PERMISSIONS.map((perm) => {
                      const active = role.permissions.includes(perm);
                      return (
                        <label
                          key={perm}
                          className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] cursor-pointer ${
                            active
                              ? 'border-[#0B1F3A] bg-[#F8FAFC] text-[#0F172A]'
                              : 'border-[#E2E8F0] bg-white text-[#64748B]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() =>
                              handleToggleExistingRolePerm(role, perm)
                            }
                            className="rounded border-[#CBD5E1]"
                          />
                          <span className="font-mono truncate">{perm}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
