import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format } from 'date-fns';
import type { IncidentType, FabricType } from '@/types';

const INCIDENT_TYPES: { value: IncidentType; label: string }[] = [
  { value: 'screen_broken', label: 'Screen Pecah' },
  { value: 'supplier_delay', label: 'Keterlambatan Supplier' },
  { value: 'equipment_failure', label: 'Kerusakan Peralatan' },
  { value: 'power_outage', label: 'Pemadaman Listrik' },
  { value: 'weather_severe', label: 'Cuaca Ekstrem' },
  { value: 'staff_shortage', label: 'Kekurangan Staf' },
  { value: 'other', label: 'Lainnya' },
];

const FABRIC_TYPES: FabricType[] = ['seragam', 'jarik'];

const BASE_COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'grey'];

export function IncidentFormDialog() {
  const { addIncident, closeIncidentForm } = useAppStore();
  const [incidentType, setIncidentType] = useState<IncidentType>('equipment_failure');
  const [description, setDescription] = useState('');
  const [affectedFabricTypes, setAffectedFabricTypes] = useState<FabricType[]>([]);
  const [affectedColorBases, setAffectedColorBases] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [expectedResolution, setExpectedResolution] = useState('');
  const [resolutionNotes] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!description.trim()) {
      newErrors.description = 'Deskripsi wajib diisi';
    }
    if (!startDate) {
      newErrors.startDate = 'Tanggal mulai wajib diisi';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const toggleFabricType = (type: FabricType) => {
    setAffectedFabricTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const toggleColorBase = (color: string) => {
    setAffectedColorBases(prev =>
      prev.includes(color) ? prev.filter(c => c !== color) : [...prev, color]
    );
  };

  const handleSubmit = () => {
    if (!validate()) return;

    addIncident({
      incident_type: incidentType,
      description: description.trim(),
      affected_fabric_types: affectedFabricTypes,
      affected_color_bases: affectedColorBases,
      start_date: new Date(startDate).toISOString(),
      expected_resolution: expectedResolution ? new Date(expectedResolution).toISOString() : null,
      is_resolved: false,
      resolution_notes: resolutionNotes.trim(),
      next_steps: nextSteps.trim(),
    });

    closeIncidentForm();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeIncidentForm} />
      <div className="relative w-full max-w-md bg-[var(--bg-body)] border border-[var(--border-color)] max-h-[90vh] overflow-y-auto animate-slide-in-bottom">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Tambah Kejadian</h2>
          <button onClick={closeIncidentForm} className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Jenis Kejadian */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Jenis Kejadian</label>
            <select value={incidentType} onChange={(e) => setIncidentType(e.target.value as IncidentType)} className="w-full">
              {INCIDENT_TYPES.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>

          {/* Deskripsi */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Deskripsi <span className="text-red-400">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan kejadian yang terjadi..."
              rows={3}
              className={`w-full resize-none ${errors.description ? 'border-red-500' : ''}`}
            />
            {errors.description && <p className="text-xs text-red-400 mt-1">{errors.description}</p>}
          </div>

          {/* Tipe Kain Terdampak */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Tipe Kain Terdampak (opsional)</label>
            <div className="flex gap-3">
              {FABRIC_TYPES.map(type => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={affectedFabricTypes.includes(type)}
                    onChange={() => toggleFabricType(type)}
                    className="w-4 h-4 accent-[#0D6EFD]"
                  />
                  <span className="text-sm text-[var(--text-primary)]">{type === 'seragam' ? 'Seragam' : 'Jarik'}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Warna Dasar Terdampak */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Warna Dasar Terdampak (opsional)</label>
            <div className="flex flex-wrap gap-2">
              {BASE_COLORS.map(color => (
                <button
                  key={color}
                  onClick={() => toggleColorBase(color)}
                  className={`px-2.5 py-1 text-xs border transition-colors ${
                    affectedColorBases.includes(color)
                      ? 'border-[#0D6EFD] text-[#0D6EFD] bg-[#0D6EFD]/5'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
                  }`}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          {/* Tanggal */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Tanggal Mulai <span className="text-red-400">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`w-full ${errors.startDate ? 'border-red-500' : ''}`}
              />
              {errors.startDate && <p className="text-xs text-red-400 mt-1">{errors.startDate}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Perkiraan Selesai (opsional)</label>
              <input
                type="date"
                value={expectedResolution}
                onChange={(e) => setExpectedResolution(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          {/* Langkah Selanjutnya */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Langkah Selanjutnya</label>
            <input
              type="text"
              value={nextSteps}
              onChange={(e) => setNextSteps(e.target.value)}
              placeholder="Apa yang akan dilakukan untuk menyelesaikan ini?"
              className="w-full"
            />
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tambah Kejadian
          </button>
        </div>
      </div>
    </div>
  );
}
