import { useState } from 'react';
import { Search, Plus, Trash2, Calendar, Wrench, CheckCircle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO } from 'date-fns';
import type { IncidentType } from '@/types';

const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  screen_broken: 'Screen Pecah',
  supplier_delay: 'Keterlambatan Supplier',
  equipment_failure: 'Kerusakan Peralatan',
  power_outage: 'Pemadaman Listrik',
  weather_severe: 'Cuaca Ekstrem',
  staff_shortage: 'Kekurangan Staf',
  other: 'Lainnya',
};

function getIncidentBadge(type: IncidentType) {
  const label = INCIDENT_TYPE_LABELS[type];
  switch (type) {
    case 'screen_broken': return { label, className: 'text-red-400 border-red-400/30' };
    case 'supplier_delay': return { label, className: 'text-[#FFC107] border-[#FFC107]/30' };
    case 'equipment_failure': return { label, className: 'text-red-400 border-red-400/30' };
    case 'power_outage': return { label, className: 'text-[#FFC107] border-[#FFC107]/30' };
    case 'weather_severe': return { label, className: 'text-[#0D6EFD] border-[#0D6EFD]/30' };
    case 'staff_shortage': return { label, className: 'text-[#FFC107] border-[#FFC107]/30' };
    default: return { label, className: 'text-[var(--text-secondary)] border-[var(--text-muted)]' };
  }
}

export function IncidentsView() {
  const { incidents, deleteIncident, openIncidentForm } = useAppStore();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [showResolved, setShowResolved] = useState(true);

  const filtered = incidents.filter(incident => {
    const matchesSearch =
      incident.description.toLowerCase().includes(search.toLowerCase()) ||
      incident.incident_id.toLowerCase().includes(search.toLowerCase());
    const matchesType = !filterType || incident.incident_type === filterType;
    const matchesResolved = showResolved || !incident.is_resolved;
    return matchesSearch && matchesType && matchesResolved;
  });

  const activeCount = incidents.filter(i => !i.is_resolved).length;
  const resolvedCount = incidents.filter(i => i.is_resolved).length;

  return (
    <div className="space-y-6">
      {/* Statistik */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3">
          <div className="text-2xl font-bold text-[var(--text-primary)]">{incidents.length}</div>
          <div className="text-xs text-[var(--text-secondary)]">Total Kejadian</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-red-500/30 p-3">
          <div className="text-2xl font-bold text-red-400">{activeCount}</div>
          <div className="text-xs text-[var(--text-secondary)]">Aktif</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-emerald-500/30 p-3">
          <div className="text-2xl font-bold text-emerald-400">{resolvedCount}</div>
          <div className="text-xs text-[var(--text-secondary)]">Selesai</div>
        </div>
      </div>

      {/* Kontrol */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari deskripsi kejadian..."
            className="w-full pl-9"
          />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-40">
          <option value="">Semua Jenis</option>
          {Object.entries(INCIDENT_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
            className="w-4 h-4 accent-[#0D6EFD]"
          />
          <span className="text-sm text-[var(--text-secondary)]">Tampilkan Selesai</span>
        </label>
        <button onClick={openIncidentForm} className="px-4 py-2 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Kejadian Baru
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map(incident => {
          const badge = getIncidentBadge(incident.incident_type);

          return (
            <div key={incident.incident_id} className="border border-[var(--border-color)] bg-[var(--bg-card)] p-4 space-y-3 hover:border-[var(--text-secondary)] transition-colors">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[var(--text-secondary)]">{incident.incident_id}</span>
                    {incident.is_resolved && (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <span className={`inline-block px-2 py-0.5 border text-[10px] ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      const newResolved = !incident.is_resolved;
                      useAppStore.getState().updateIncident(incident.incident_id, {
                        is_resolved: newResolved,
                        resolution_notes: newResolved
                          ? `Diselesaikan pada ${format(new Date(), 'dd MMM yyyy')}`
                          : '',
                      });
                    }}
                    className="p-1.5 hover:bg-[var(--bg-input)] rounded text-[var(--text-secondary)] hover:text-emerald-400 transition-colors"
                    title={incident.is_resolved ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
                  >
                    <CheckCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Yakin ingin menghapus kejadian ini?')) {
                        deleteIncident(incident.incident_id);
                      }
                    }}
                    className="p-1.5 hover:bg-[var(--bg-input)] rounded text-[var(--text-secondary)] hover:text-red-400 transition-colors"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[var(--text-primary)]">{incident.description}</p>

              <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                {incident.affected_fabric_types.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Wrench className="w-3 h-3" />
                    Tipe Kain: {incident.affected_fabric_types.join(', ')}
                  </div>
                )}
                {incident.affected_color_bases.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Wrench className="w-3 h-3" />
                    Warna Dasar: {incident.affected_color_bases.join(', ')}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" />
                  Mulai: {format(parseISO(incident.start_date), 'dd MMM yyyy')}
                </div>
                {incident.expected_resolution && (
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" />
                    Perkiraan Selesai: {format(parseISO(incident.expected_resolution), 'dd MMM yyyy')}
                  </div>
                )}
              </div>

              {incident.resolution_notes && (
                <div className="text-xs text-[var(--text-secondary)] border-t border-[var(--border-color)] pt-2">
                  <span className="font-medium">Catatan:</span> {incident.resolution_notes}
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-[var(--text-secondary)]">
            {search ? 'Tidak ada kejadian yang cocok' : 'Tidak ada kejadian. Klik "Kejadian Baru" untuk menambahkan.'}
          </div>
        )}
      </div>
    </div>
  );
}
