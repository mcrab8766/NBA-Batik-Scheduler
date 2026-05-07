import { X, BarChart3, ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { generatePriorityExplanations } from '@/lib/scheduler';
import type { PriorityFactor } from '@/types';

export function PriorityExplanationDialog() {
  const { orders, settings, priorityDialogOrderId, closePriorityDialog } = useAppStore();

  const order = orders.find(o => o.order_id === priorityDialogOrderId);

  if (!order) return null;

  // Generate explanations menggunakan konfigurasi aktif
  const allExplanations = generatePriorityExplanations(orders, {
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
    use_cpsat_solver: false,
    solver_time_limit: 30,
    testing_mode: settings.testing_mode,
    auto_persist: true,
  });

  const explanation = allExplanations.find(e => e.order_id === order.order_id);
  if (!explanation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closePriorityDialog} />
      <div className="relative w-full max-w-lg bg-[var(--bg-body)] border border-[var(--border-color)] max-h-[90vh] overflow-y-auto animate-slide-in-bottom">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5 text-[#0D6EFD]" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Penjelasan Prioritas</h2>
          </div>
          <button onClick={closePriorityDialog} className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Ringkasan pesanan */}
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">ID Pesanan</span>
              <span className="text-sm font-mono text-[var(--text-primary)]">{order.order_id}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Pelanggan</span>
              <span className="text-sm text-[var(--text-primary)]">{order.customer_name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Peringkat Prioritas</span>
              <span className={`text-sm font-bold ${explanation.rank <= 3 ? 'text-[#FFC107]' : 'text-[var(--text-primary)]'}`}>
                #{explanation.rank} dari {allExplanations.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Total Skor</span>
              <span className="text-sm font-mono text-[#0D6EFD]">{explanation.total_score.toFixed(1)}</span>
            </div>
          </div>

          {/* Faktor-faktor */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Faktor Penentu Prioritas</h3>
            {explanation.factors.length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">Tidak ada faktor khusus - pesanan mendapat skor dasar.</p>
            )}
            {explanation.factors.map((factor, i) => (
              <FactorRow key={i} factor={factor} maxScore={Math.max(...explanation.factors.map(f => Math.abs(f.score)), 100)} />
            ))}
          </div>

          {/* Penjelasan umum */}
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3 text-xs text-[var(--text-secondary)] space-y-1">
            <p className="text-[var(--text-primary)] font-medium">Cara Kerja Penilaian Prioritas:</p>
            <p>1. Pesanan DARURAT selalu mendapat prioritas tertinggi (+1000 poin).</p>
            <p>2. Kedekatan deadline memberikan poin tambahan (semakin dekat, semakin tinggi).</p>
            <p>3. Efisiensi campuran warna: pesanan dengan dasar warna sama dihari yang sama mendapat bonus.</p>
            <p>4. Risiko blokir dan kegelapan tinggi menaikkan prioritas untuk penanganan dini.</p>
            <p>5. Poin negatif untuk pesanan yang diblokir oleh kejadian aktif.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function FactorRow({ factor, maxScore }: { factor: PriorityFactor; maxScore: number }) {
  const isPositive = factor.score > 0;
  const isNeutral = factor.score === 0;
  const barWidth = Math.min(100, (Math.abs(factor.score) / maxScore) * 100);

  return (
    <div className="border border-[var(--border-color)] bg-[var(--bg-card)] p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isPositive ? <ArrowUp className="w-3 h-3 text-emerald-400" /> : isNeutral ? <Minus className="w-3 h-3 text-[var(--text-muted)]" /> : <ArrowDown className="w-3 h-3 text-red-400" />}
          <span className="text-sm text-[var(--text-primary)]">{factor.name}</span>
        </div>
        <span className={`text-sm font-mono ${isPositive ? 'text-emerald-400' : isNeutral ? 'text-[var(--text-muted)]' : 'text-red-400'}`}>
          {isPositive ? '+' : ''}{factor.score.toFixed(1)}
        </span>
      </div>
      <div className="text-xs text-[var(--text-secondary)]">{factor.description}</div>
      <div className="h-1.5 bg-[var(--bg-body)] overflow-hidden">
        <div
          className={`h-full ${isPositive ? 'bg-emerald-500' : isNeutral ? 'bg-[var(--text-muted)]' : 'bg-red-500'}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
    </div>
  );
}
