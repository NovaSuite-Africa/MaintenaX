import { AlertTriangle, Minus, Package, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import type {
  ScopedEquipment,
  ScopedInventoryItem,
  TenantCompanyRecord,
} from '../../core/saas-store';

interface InventoryManagementPanelProps {
  company: TenantCompanyRecord;
  inventory: ScopedInventoryItem[];
  equipments: ScopedEquipment[];
  canWrite: boolean;
  canDelete: boolean;
  onCreateItem: (
    item: Omit<
      ScopedInventoryItem,
      'id' | 'companyId' | 'lastRestockedAt'
    >,
  ) => void;
  onUpdateItem: (
    itemId: string,
    updates: Partial<
      Pick<
        ScopedInventoryItem,
        'quantityOnHand' | 'minimumThreshold' | 'unitCostXof' | 'warehouseLocation'
      >
    >,
  ) => void;
  onDeleteItem: (itemId: string) => void;
}

export function InventoryManagementPanel({
  company,
  inventory,
  equipments,
  canWrite,
  canDelete,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
}: InventoryManagementPanelProps) {
  const { formatMoney } = useCurrency();

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low'>('all');
  const [showForm, setShowForm] = useState(false);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Pièces de rechange');
  const [warehouseLocation, setWarehouseLocation] = useState('Magasin Principal');
  const [unit, setUnit] = useState('Unité');
  const [quantityOnHand, setQuantityOnHand] = useState(5);
  const [minimumThreshold, setMinimumThreshold] = useState(2);
  const [unitCostXof, setUnitCostXof] = useState(45000);
  const [supplierName, setSupplierName] = useState('');
  const [compatibleEquipmentId, setCompatibleEquipmentId] = useState('');

  const lowStockCount = inventory.filter(
    (i) => i.quantityOnHand <= i.minimumThreshold,
  ).length;
  const totalValuationXof = inventory.reduce(
    (acc, i) => acc + i.quantityOnHand * i.unitCostXof,
    0,
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const lowOk =
        filterMode === 'all' || item.quantityOnHand <= item.minimumThreshold;
      const queryOk =
        !q ||
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.warehouseLocation.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q);
      return lowOk && queryOk;
    });
  }, [inventory, search, filterMode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canWrite || !name.trim()) return;
    const cleanSku =
      sku.trim().toUpperCase() ||
      `PRT-${Math.floor(1000 + Math.random() * 8999)}`;

    onCreateItem({
      sku: cleanSku,
      name: name.trim(),
      category: category.trim() || 'Pièces de rechange',
      warehouseLocation: warehouseLocation.trim() || 'Magasin Principal',
      unit: unit.trim() || 'Unité',
      quantityOnHand: Math.max(0, Number(quantityOnHand) || 0),
      minimumThreshold: Math.max(0, Number(minimumThreshold) || 0),
      unitCostXof: Math.max(0, Number(unitCostXof) || 0),
      currency: company.currency,
      supplierName: supplierName.trim() || 'Fournisseur local',
      compatibleEquipmentId: compatibleEquipmentId || null,
    });

    setSku('');
    setName('');
    setSupplierName('');
    setCompatibleEquipmentId('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] divide-y sm:divide-y-0 sm:divide-x divide-[#DDE3EA]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Références en stock</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {inventory.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Catalogue pièces détachées & consommables
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Alertes seuil critique</div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              lowStockCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
            }`}
          >
            {lowStockCount}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Quantité inférieure ou égale au seuil min
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Valorisation stock</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatMoney(totalValuationXof, company.currency)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Coût unitaire × quantité disponible
          </div>
        </div>
      </section>

      {/* Toolbar & Add form */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  filterMode === 'all'
                    ? 'bg-[#FFFFFF] text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Tout le stock ({inventory.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('low')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  filterMode === 'low'
                    ? 'bg-[#FFFFFF] text-[#D97706] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Rupture / Seuil ({lowStockCount})
              </button>
            </div>

            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher SKU, pièce, magasin..."
                className="w-60 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 ps-8 pe-3 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          {canWrite && (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ajouter une pièce</span>
            </button>
          )}
        </div>

        {showForm && canWrite && (
          <form
            onSubmit={handleSubmit}
            className="p-5 bg-[#F8FAFC] border-b border-[#DDE3EA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Référence SKU
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Ex : FLT-CAT-440"
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#334155] mb-1">
                Désignation de la pièce *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Filtre à huile haute pression"
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Catégorie
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Emplacement / Dépôt
              </label>
              <input
                type="text"
                value={warehouseLocation}
                onChange={(e) => setWarehouseLocation(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Quantité initiale ({unit})
              </label>
              <input
                type="number"
                min={0}
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(Number(e.target.value))}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Seuil alerte min
              </label>
              <input
                type="number"
                min={0}
                value={minimumThreshold}
                onChange={(e) => setMinimumThreshold(Number(e.target.value))}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Coût unitaire ({company.currency})
              </label>
              <input
                type="number"
                min={0}
                value={unitCostXof}
                onChange={(e) => setUnitCostXof(Number(e.target.value))}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Unité
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1">
                Fournisseur
              </label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Ex : Tractafric Guinée"
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#334155] mb-1">
                Équipement compatible (optionnel)
              </label>
              <select
                value={compatibleEquipmentId}
                onChange={(e) => setCompatibleEquipmentId(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="">Multi-équipements / Universel</option>
                {equipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.assetTag} · {eq.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#FF6B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800]"
              >
                Enregistrer en stock
              </button>
            </div>
          </form>
        )}

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Package className="h-8 w-8 mx-auto text-[#94A3B8]" />
            <div className="text-sm font-medium text-[#0F172A]">
              Aucune pièce détachée enregistrée
            </div>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Ajoutez vos références de pièces de rechange et consommables pour
              permettre aux techniciens de les imputer lors des interventions.
            </p>
            {canWrite && !showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer la première référence</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#DDE3EA] text-[#475569]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">SKU</th>
                  <th className="px-4 py-2.5 font-medium">Désignation</th>
                  <th className="px-4 py-2.5 font-medium">Magasin</th>
                  <th className="px-4 py-2.5 font-medium text-end">Stock</th>
                  <th className="px-4 py-2.5 font-medium text-end">Seuil</th>
                  <th className="px-4 py-2.5 font-medium text-end">
                    Coût unit.
                  </th>
                  <th className="px-4 py-2.5 font-medium">Fournisseur</th>
                  {(canWrite || canDelete) && (
                    <th className="px-4 py-2.5 font-medium text-end">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((item) => {
                  const isLow = item.quantityOnHand <= item.minimumThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#D95200] whitespace-nowrap">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0F172A]">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {item.category} · {item.unit}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {item.warehouseLocation}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isLow ? 'text-[#D97706]' : 'text-[#0F172A]'
                          }`}
                        >
                          {isLow && <AlertTriangle className="h-3.5 w-3.5" />}
                          {item.quantityOnHand}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end font-mono text-[#64748B] tabular-nums">
                        {item.minimumThreshold}
                      </td>
                      <td className="px-4 py-3 text-end font-mono text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(item.unitCostXof, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {item.supplierName}
                      </td>
                      {(canWrite || canDelete) && (
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canWrite && (
                              <>
                                <button
                                  type="button"
                                  title="Sortir 1 unité"
                                  disabled={item.quantityOnHand <= 0}
                                  onClick={() =>
                                    onUpdateItem(item.id, {
                                      quantityOnHand: Math.max(
                                        0,
                                        item.quantityOnHand - 1,
                                      ),
                                    })
                                  }
                                  className="rounded border border-[#CBD5E1] bg-white p-1 text-[#475569] hover:border-[#0B1F3A] disabled:opacity-40"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Réapprovisionner +1"
                                  onClick={() =>
                                    onUpdateItem(item.id, {
                                      quantityOnHand: item.quantityOnHand + 1,
                                    })
                                  }
                                  className="rounded border border-[#CBD5E1] bg-white p-1 text-[#0F766E] hover:border-[#0F766E]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                title="Supprimer la référence"
                                onClick={() => onDeleteItem(item.id)}
                                className="rounded border border-[#CBD5E1] bg-white p-1 text-[#DC2626] hover:border-[#DC2626]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
