import { useState, useRef } from 'react';
import { X, Settings, Upload, Download, Trash2, Info, FileSpreadsheet } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { exportOrdersToExcel, exportIncidentsToExcel, exportOrdersToDataPesananFormat, importOrdersFromExcel, importDataPesananFromExcel, importIncidentsFromExcel } from '@/lib/persistence';
import type { WeatherCondition } from '@/types';

const WEATHER_OPTIONS: { value: WeatherCondition; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'cloudy', label: 'Mendung' },
  { value: 'rainy', label: 'Hujan' },
];

export function SettingsPanel() {
  const {
    orders, incidents, settings, updateSettings,
    clearAllData, loadExampleData, importOrders, addToast,
    closeSettings,
  } = useAppStore();

  const [weatherCondition, setWeatherCondition] = useState<WeatherCondition>(settings.weather_condition);
  const [allowOvertime, setAllowOvertime] = useState(settings.allow_overtime);
  const [allowKompor, setAllowKompor] = useState(settings.allow_kompor);
  const [testingMode, setTestingMode] = useState(settings.testing_mode);
  const [useCpsat, setUseCpsat] = useState(settings.use_cpsat_solver);

  const ordersFileRef = useRef<HTMLInputElement>(null);
  const incidentsFileRef = useRef<HTMLInputElement>(null);
  const dataPesananFileRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    updateSettings({
      weather_condition: weatherCondition,
      allow_overtime: allowOvertime,
      allow_kompor: allowKompor,
      testing_mode: testingMode,
      use_cpsat_solver: useCpsat,
    });
    addToast({ type: 'success', message: 'Pengaturan disimpan' });
    closeSettings();
  };

  const handleImportOrders = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importOrdersFromExcel(file, orders);
    importOrders(result.updatedOrders);
    if (result.errors.length > 0) {
      addToast({ type: 'warning', message: `${result.errors.length} masalah saat impor` });
    }
    if (ordersFileRef.current) ordersFileRef.current.value = '';
  };

  const handleImportDataPesanan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importDataPesananFromExcel(file);
    if (result.orders.length > 0) {
      importOrders(result.orders);
    }
    if (result.errors.length > 0) {
      addToast({ type: 'warning', message: `${result.errors.length} baris dilewatkan` });
    }
    if (dataPesananFileRef.current) dataPesananFileRef.current.value = '';
  };

  const handleImportIncidents = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importIncidentsFromExcel(file, incidents);
    // update incidents melalui store action
    useAppStore.setState({ incidents: result.updatedIncidents });
    addToast({ type: 'success', message: 'Kejadian diimpor' });
    if (incidentsFileRef.current) incidentsFileRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeSettings} />
      <div className="relative w-full max-w-lg bg-[var(--bg-body)] border border-[var(--border-color)] max-h-[90vh] overflow-y-auto animate-slide-in-bottom">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <Settings className="w-5 h-5 text-[#0D6EFD]" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Pengaturan & Data</h2>
          </div>
          <button onClick={closeSettings} className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Produksi */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-[var(--text-secondary)] uppercase tracking-wider">Pengaturan Produksi</h3>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Kondisi Cuaca</label>
              <div className="flex gap-2">
                {WEATHER_OPTIONS.map(option => (
                  <button
                    key={option.value}
                    onClick={() => setWeatherCondition(option.value)}
                    className={`flex-1 py-2 text-sm border transition-colors ${
                      weatherCondition === option.value
                        ? 'border-[#0D6EFD] text-[#0D6EFD] bg-[#0D6EFD]/5'
                        : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowOvertime}
                  onChange={(e) => setAllowOvertime(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6EFD]"
                />
                <span className="text-sm text-[var(--text-primary)]">Izinkan Lembur</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowKompor}
                  onChange={(e) => setAllowKompor(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6EFD]"
                />
                <span className="text-sm text-[var(--text-primary)]">Izinkan Kompor</span>
              </label>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testingMode}
                  onChange={(e) => setTestingMode(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6EFD]"
                />
                <span className="text-sm text-[var(--text-primary)]">Mode Uji</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCpsat}
                  onChange={(e) => setUseCpsat(e.target.checked)}
                  className="w-4 h-4 accent-[#0D6EFD]"
                />
                <span className="text-sm text-[var(--text-primary)]">Gunakan CP-SAT</span>
              </label>
            </div>
          </div>

          {/* Pengelolaan Data */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-[var(--text-secondary)] uppercase tracking-wider">Pengelolaan Data</h3>

            <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3 space-y-2">
              <p className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                Data utama tidak disimpan di browser. Gunakan fitur impor/ekspor Excel untuk mempertahankan data.
              </p>
            </div>

            {/* Ekspor */}
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-secondary)] font-medium">Ekspor Data</p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => exportOrdersToExcel(orders)}
                  className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Pesanan
                </button>
                <button
                  onClick={() => exportIncidentsToExcel(incidents)}
                  className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Kejadian
                </button>
                <button
                  onClick={() => exportOrdersToDataPesananFormat(orders)}
                  className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  Format Excel
                </button>
              </div>
            </div>

            {/* Impor */}
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-secondary)] font-medium">Impor Data</p>
              <div className="grid grid-cols-3 gap-2">
                <label className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1 cursor-pointer">
                  <Upload className="w-3 h-3" />
                  Pesanan
                  <input ref={ordersFileRef} type="file" accept=".xlsx,.xls" onChange={handleImportOrders} className="hidden" />
                </label>
                <label className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1 cursor-pointer">
                  <Upload className="w-3 h-3" />
                  Kejadian
                  <input ref={incidentsFileRef} type="file" accept=".xlsx,.xls" onChange={handleImportIncidents} className="hidden" />
                </label>
                <label className="py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center justify-center gap-1 cursor-pointer">
                  <FileSpreadsheet className="w-3 h-3" />
                  DATA_PESANAN
                  <input ref={dataPesananFileRef} type="file" accept=".xlsx,.xls" onChange={handleImportDataPesanan} className="hidden" />
                </label>
              </div>
            </div>

            {/* Reset */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (confirm('Yakin ingin memuat data contoh? Data saat ini akan diganti.')) {
                    loadExampleData();
                  }
                }}
                className="flex-1 py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Muat Data Contoh
              </button>
              <button
                onClick={() => {
                  if (confirm('YAKIN ingin menghapus SEMUA data? Tindakan ini tidak dapat dibatalkan.')) {
                    clearAllData();
                  }
                }}
                className="flex-1 py-2 bg-red-500/10 border border-red-500/30 text-xs text-red-400 hover:text-red-300 transition-colors flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Hapus Semua Data
              </button>
            </div>
          </div>

          {/* Simpan */}
          <button
            onClick={handleSave}
            className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    </div>
  );
}
