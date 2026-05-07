import { useState, useCallback, useEffect } from 'react';
import { LayoutDashboard, List, CalendarDays, AlertTriangle, Cog, Sparkles, Sun, CloudRain, Cloud, Moon, Monitor, Menu, X } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { generateSchedule } from '@/lib/scheduler';
import { format } from 'date-fns';

// Komponen
import { ToastContainer } from './components/ToastContainer';
import { OrderFormDialog } from './components/OrderFormDialog';
import { IncidentFormDialog } from './components/IncidentFormDialog';
import { DecisionDialog } from './components/DecisionDialog';
import { SettingsPanel } from './components/SettingsPanel';
import { DailyProgressDialog } from './components/DailyProgressDialog';
import { PriorityExplanationDialog } from './components/PriorityExplanationDialog';
import { OrdersView } from './components/OrdersView';
import { IncidentsView } from './components/IncidentsView';
import { ScheduleView } from './components/ScheduleView';
import { WarningsView } from './components/WarningsView';

// Ikon cuaca
function WeatherIcon({ condition }: { condition: string }) {
  switch (condition) {
    case 'normal': return <Sun className="w-3.5 h-3.5" />;
    case 'cloudy': return <Cloud className="w-3.5 h-3.5" />;
    case 'rainy': return <CloudRain className="w-3.5 h-3.5" />;
    default: return <Sun className="w-3.5 h-3.5" />;
  }
}

// Navigasi
const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'orders', label: 'Pesanan', icon: List },
  { id: 'schedule', label: 'Jadwal', icon: CalendarDays },
  { id: 'warnings', label: 'Peringatan', icon: AlertTriangle },
  { id: 'incidents', label: 'Kejadian', icon: Cog },
];

// Hook tema: auto-detect device, bisa di-override manual
type ThemeMode = 'system' | 'light' | 'dark';

function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    return (localStorage.getItem('batik-theme') as ThemeMode) || 'system';
  });

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
      root.classList.toggle('light', !isDark);
    };

    if (mode === 'dark') {
      applyTheme(true);
    } else if (mode === 'light') {
      applyTheme(false);
    } else {
      // system: ikuti preferensi device
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mq.matches);
      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [mode]);

  const setTheme = (m: ThemeMode) => {
    setMode(m);
    localStorage.setItem('batik-theme', m);
  };

  return { mode, setTheme };
}

export default function App() {
  const {
    activeTab, setActiveTab,
    orders, incidents, schedule, settings, setSchedule, addToast,
    isOrderFormOpen, editingOrderId,
    isIncidentFormOpen,
    isDecisionDialogOpen,
    isSettingsOpen,
    isDailyProgressOpen, dailyProgressDate,
    isPriorityDialogOpen,
  } = useAppStore();

  const { mode, setTheme } = useTheme();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<string | null>(null);

  const handleGenerateSchedule = useCallback(() => {
    if (orders.length === 0) {
      addToast({ type: 'warning', message: 'Tidak ada pesanan untuk dijadwalkan' });
      return;
    }

    setIsGenerating(true);

    // Simulasi sedikit jeda untuk UI feedback
    setTimeout(() => {
      const config = {
        capacity: {
          aggregate_daily_capacity: 3600,
          overtime_capacity: 800,
          overtime_min_capacity: 400,
          working_days_per_week: 6,
          regular_hours_per_day: 8,
          overtime_hours_per_day: 4,
        },
        weather_condition: settings.weather_condition,
        use_weather_api: false,
        weather_api_key: settings.weather_api_key,
        weather_api_endpoint: '',
        production_location: settings.production_location,
        allow_overtime: settings.allow_overtime,
        allow_kompor: settings.allow_kompor,
        overtime_penalty_weight: 0.1,
        kompor_penalty_weight: 0.2,
        deadline_weight: 1.0,
        urgent_weight: 2.0,
        color_mix_weight: 0.3,
        num_colors_weight: 0.5,
        size_weight: 0.1,
        blocking_weight: 0.4,
        darkness_weight: 0.3,
        darkness_threshold: 2.5,
        max_scheduling_horizon: 21,
        use_cpsat_solver: settings.use_cpsat_solver,
        solver_time_limit: 30,
        testing_mode: settings.testing_mode,
        auto_persist: true,
      };

      try {
        const newSchedule = generateSchedule(orders, incidents, config);
        setSchedule(newSchedule);
        setLastGenerated(new Date().toISOString());

        const msg = newSchedule.is_testing_mode
          ? `Jadwal uji dibuat: ${newSchedule.days.length} hari`
          : `Jadwal produksi dibuat: ${newSchedule.days.length} hari`;
        addToast({ type: 'success', message: msg });

        if (newSchedule.summary.flagged_orders.length > 0) {
          addToast({
            type: 'warning',
            message: `${newSchedule.summary.flagged_orders.length} pesanan memerlukan perhatian - periksa Peringatan`,
          });
        }
      } catch (err) {
        addToast({
          type: 'error',
          message: `Kesalahan jadwal: ${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        setIsGenerating(false);
      }
    }, 300);
  }, [orders, incidents, settings, setSchedule, addToast]);

  // Hitung statistik dasbor
  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  const inProgressOrders = orders.filter(o => o.status === 'in_progress').length;
  const completedOrders = orders.filter(o => o.status === 'completed').length;
  const totalOrders = orders.length;

  const activeIncidents = incidents.filter(i => !i.is_resolved).length;
  const flaggedCount = schedule?.summary.flagged_orders.length || 0;

  const orderMap = new Map(orders.map(o => [o.order_id, o]));

  return (
    <div className="min-h-screen bg-[var(--bg-body)] text-[var(--text-primary)]">
      <ToastContainer />

      {/* Overlay mobile */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar — desktop: fixed kiri | mobile: drawer dari kiri */}
      <aside className={`
        fixed left-0 top-0 bottom-0 w-60
        bg-[var(--bg-sidebar)] border-r border-[var(--border-color)]
        z-40 flex flex-col transition-transform duration-200
        ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        md:translate-x-0
      `}>
        <div className="p-5 border-b border-[var(--border-color)] flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Batik Scheduler</h1>
            <p className="text-[10px] text-[var(--text-muted)] mt-0.5">Sistem Penjadwalan Produksi</p>
          </div>
          <button
            className="md:hidden p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            onClick={() => setIsMobileSidebarOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setIsMobileSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-[#0D6EFD]/10 text-[#0D6EFD] border-l-2 border-[#0D6EFD]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-input)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'warnings' && flaggedCount > 0 && (
                  <span className="ml-auto w-5 h-5 bg-[#FFC107] text-[#0A0B0D] text-[10px] font-bold flex items-center justify-center rounded">
                    {flaggedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-color)] space-y-2">
          {/* Toggle Tema */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Tema</span>
            <div className="flex items-center gap-1">
              <button
                title="Light"
                onClick={() => setTheme('light')}
                className={`p-1.5 rounded transition-colors ${mode === 'light' ? 'bg-[#0D6EFD]/20 text-[#0D6EFD]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                title="Dark"
                onClick={() => setTheme('dark')}
                className={`p-1.5 rounded transition-colors ${mode === 'dark' ? 'bg-[#0D6EFD]/20 text-[#0D6EFD]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
              <button
                title="Ikuti perangkat"
                onClick={() => setTheme('system')}
                className={`p-1.5 rounded transition-colors ${mode === 'system' ? 'bg-[#0D6EFD]/20 text-[#0D6EFD]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Cuaca */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">Cuaca</span>
            <div className="flex items-center gap-1 text-xs text-[var(--text-primary)]">
              <WeatherIcon condition={settings.weather_condition} />
              {settings.weather_condition === 'normal' ? 'Normal' : settings.weather_condition === 'cloudy' ? 'Mendung' : 'Hujan'}
            </div>
          </div>

          <button
            onClick={() => useAppStore.getState().openSettings()}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-input)] transition-colors"
          >
            <Cog className="w-4 h-4" />
            Pengaturan & Data
          </button>
        </div>
      </aside>

      {/* Konten utama — md ke atas geser kanan sejauh sidebar */}
      <main className="md:ml-60 min-h-screen pb-16 md:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[var(--bg-body)]/90 backdrop-blur-md border-b border-[var(--border-color)] px-4 md:px-6 py-3 md:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Tombol hamburger hanya di mobile */}
              <button
                className="md:hidden p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                onClick={() => setIsMobileSidebarOpen(true)}
              >
                <Menu className="w-5 h-5" />
              </button>
              <h2 className="text-lg md:text-xl font-semibold text-[var(--text-primary)]">
                {TABS.find(t => t.id === activeTab)?.label || 'Dashboard'}
              </h2>
              {lastGenerated && (
                <span className="hidden sm:inline text-[10px] text-[var(--text-muted)] bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-0.5">
                  Jadwal: {format(new Date(lastGenerated), 'dd MMM HH:mm')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleGenerateSchedule}
                disabled={isGenerating || orders.length === 0}
                className={`px-3 md:px-4 py-2 font-medium text-xs md:text-sm transition-colors flex items-center gap-2 ${
                  isGenerating || orders.length === 0
                    ? 'bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-muted)] cursor-not-allowed'
                    : 'bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white'
                }`}
              >
                {isGenerating ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span className="hidden sm:inline">Membuat Jadwal...</span>
                    <span className="sm:hidden">Proses...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span className="hidden sm:inline">Buat Jadwal</span>
                    <span className="sm:hidden">Jadwal</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Area konten */}
        <div className="p-4 md:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              pending={pendingOrders}
              inProgress={inProgressOrders}
              completed={completedOrders}
              total={totalOrders}
              activeIncidents={activeIncidents}
              flaggedCount={flaggedCount}
              schedule={schedule}
              orderMap={orderMap}
            />
          )}
          {activeTab === 'orders' && <OrdersView />}
          {activeTab === 'schedule' && <ScheduleView />}
          {activeTab === 'warnings' && <WarningsView />}
          {activeTab === 'incidents' && <IncidentsView />}
        </div>
      </main>

      {/* Bottom navigation — hanya tampil di mobile */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-sidebar)] border-t border-[var(--border-color)] flex">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] transition-colors relative ${
                isActive ? 'text-[#0D6EFD]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
              {tab.id === 'warnings' && flaggedCount > 0 && (
                <span className="absolute top-1 right-1/4 w-4 h-4 bg-[#FFC107] text-[#0A0B0D] text-[8px] font-bold flex items-center justify-center rounded-full">
                  {flaggedCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Dialog */}
      {isOrderFormOpen && <OrderFormDialog orderId={editingOrderId} />}
      {isIncidentFormOpen && <IncidentFormDialog />}
      {isDecisionDialogOpen && <DecisionDialog />}
      {isSettingsOpen && <SettingsPanel />}
      {isDailyProgressOpen && dailyProgressDate && <DailyProgressDialog date={dailyProgressDate} />}
      {isPriorityDialogOpen && <PriorityExplanationDialog />}
    </div>
  );
}

// Komponen Dashboard
function DashboardView({
  pending, inProgress, completed, total, activeIncidents, flaggedCount,
  schedule, orderMap,
}: {
  pending: number;
  inProgress: number;
  completed: number;
  total: number;
  activeIncidents: number;
  flaggedCount: number;
  schedule: import('@/types').ProductionSchedule | null;
  orderMap: Map<string, import('@/types').Order>;
}) {
  return (
    <div className="space-y-6">
      {/* Statistik */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
          <div className="text-3xl font-bold text-[var(--text-primary)]">{pending}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Menunggu</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
          <div className="text-3xl font-bold text-[#0D6EFD]">{inProgress}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Dalam Proses</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
          <div className="text-3xl font-bold text-emerald-500">{completed}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Selesai</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
          <div className="text-3xl font-bold text-[var(--text-primary)]">{total}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Total Pesanan</div>
        </div>
      </div>

      {/* Baris kedua */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="bg-[var(--bg-card)] border border-red-500/30 p-4">
          <div className="text-3xl font-bold text-red-500">{activeIncidents}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Kejadian Aktif</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[#FFC107]/30 p-4">
          <div className="text-3xl font-bold text-[#FFC107]">{flaggedCount}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Peringatan</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
          <div className="text-3xl font-bold text-[var(--text-primary)]">
            {schedule ? schedule.days.length : 0}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">Hari Terjadwal</div>
        </div>
      </div>

      {/* Tinjauan Jadwal Hari Ini */}
      {schedule && schedule.days.length > 0 && (
        <div className="border border-[var(--border-color)] bg-[var(--bg-card)]">
          <div className="px-4 py-3 border-b border-[var(--border-color)]">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Jadwal 3 Hari Mendatang</h3>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {schedule.days.slice(0, 3).map((day, i) => {
                const date = new Date(day.date);
                const isToday = format(date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');
                return (
                  <div key={day.date} className={`border border-[var(--border-color)] p-3 ${isToday ? 'ring-1 ring-[#0D6EFD]' : ''}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {isToday ? 'Hari Ini' : `Hari ${i + 1}`}: {format(date, 'EEEE, dd MMM')}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {day.work_items.length} pesanan | {day.regular_capacity_used + day.overtime_capacity_used}m
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {day.work_items.map(work => {
                        const order = orderMap.get(work.order_id);
                        return (
                          <span
                            key={`${day.date}-${work.order_id}`}
                            className="text-[10px] px-2 py-0.5 bg-[var(--bg-body)] border border-[var(--border-color)] text-[var(--text-secondary)]"
                          >
                            {order?.customer_name || work.order_id}: {work.meters_assigned}m
                            {work.uses_overtime && ' (L)'}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pesan kosong */}
      {(!schedule || schedule.days.length === 0) && (
        <div className="text-center py-12 border border-dashed border-[var(--border-color)]">
          <CalendarDays className="w-12 h-12 text-[var(--text-muted)] mx-auto mb-4" />
          <p className="text-sm text-[var(--text-secondary)]">Belum ada jadwal. Klik "Buat Jadwal" untuk memulai.</p>
        </div>
      )}
    </div>
  );
}
