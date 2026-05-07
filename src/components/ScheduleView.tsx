import { useState } from 'react';
import { Calendar, Download, AlertTriangle, Zap, Flame, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO } from 'date-fns';
import { exportScheduleToExcel } from '@/lib/persistence';
import type { ScheduledWork } from '@/types';

export function ScheduleView() {
  const { schedule, orders, openDailyProgress } = useAppStore();
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  if (!schedule || schedule.days.length === 0) {
    return (
      <div className="text-center py-12">
        <Calendar className="w-12 h-12 text-[var(--text-muted)] mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">Jadwal Kosong</h3>
        <p className="text-sm text-[var(--text-secondary)] mb-4">
          {orders.length === 0
            ? 'Tidak ada pesanan. Tambahkan pesanan terlebih dahulu.'
            : 'Jadwal belum dibuat. Generate dari Dashboard.'}
        </p>
      </div>
    );
  }

  const orderMap = new Map(orders.map(o => [o.order_id, o]));

  const toggleDay = (date: string) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const handleExport = () => {
    exportScheduleToExcel(schedule, orderMap);
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">Ringkasan Jadwal</h3>
          <button
            onClick={handleExport}
            className="px-3 py-1.5 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SummaryItem label="Total Hari" value={schedule.summary.total_days} />
          <SummaryItem label="Total Meter" value={schedule.summary.total_meters} />
          <SummaryItem label="Meter Lembur" value={schedule.summary.total_overtime_meters} />
          <SummaryItem label="Penggunaan Kompor" value={schedule.summary.total_kompor_uses} />
        </div>
        {schedule.summary.flagged_orders.length > 0 && (
          <div className="mt-3 p-2.5 bg-[#FFC107]/5 border border-[#FFC107]/20">
            <div className="flex items-center gap-2 text-[#FFC107]">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-sm font-medium">{schedule.summary.flagged_orders.length} pesanan memerlukan perhatian</span>
            </div>
          </div>
        )}
      </div>

      {/* Hari */}
      <div className="space-y-3">
        {schedule.days.map((day, dayIndex) => {
          const isExpanded = expandedDays.has(day.date);
          const date = parseISO(day.date);
          const isToday = format(date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');

          return (
            <div key={day.date} className={`border border-[var(--border-color)] ${isToday ? 'ring-1 ring-[#0D6EFD]' : ''}`}>
              {/* Header Hari */}
              <button
                onClick={() => toggleDay(day.date)}
                className="w-full px-4 py-3 bg-[var(--bg-card)] hover:bg-[var(--bg-input)] transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" /> : <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />}
                  <div>
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      Hari {dayIndex + 1}: {format(date, 'EEEE, dd MMMM yyyy')}
                    </span>
                    {isToday && (
                      <span className="ml-2 px-2 py-0.5 bg-[#0D6EFD]/20 text-[#0D6EFD] text-[10px]">Hari Ini</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1">
                    <span className="text-[var(--text-primary)]">{day.work_items.length}</span> pesanan
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="text-[var(--text-primary)]">{day.regular_capacity_used + day.overtime_capacity_used}m</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="text-[var(--text-primary)]">{day.overtime_capacity_used > 0 ? `${day.overtime_capacity_used}m lembur` : 'tanpa lembur'}</span>
                  </span>
                </div>
              </button>

              {/* Konten Hari */}
              {isExpanded && (
                <div className="p-4 space-y-3">
                  {/* Tombol konfirmasi progress harian */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Cuaca: {day.weather === 'normal' ? 'Normal' : day.weather === 'cloudy' ? 'Mendung' : 'Hujan'}
                      {day.overtime_available && ' | Lembur: Tersedia'}
                    </span>
                    <button
                      onClick={() => openDailyProgress(day.date)}
                      className="px-3 py-1.5 bg-emerald-600/20 border border-emerald-600/30 text-emerald-400 text-xs hover:bg-emerald-600/30 transition-colors flex items-center gap-1.5"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      Konfirmasi Progress
                    </button>
                  </div>

                  {/* Item Kerja */}
                  <div className="space-y-2">
                    {day.work_items.map(work => (
                      <WorkItemRow key={`${day.date}-${work.order_id}-${work.sequence_order}`} work={work} orderMap={orderMap} />
                    ))}
                    {day.work_items.length === 0 && (
                      <p className="text-sm text-[var(--text-secondary)] text-center py-4">Tidak ada pekerjaan terjadwal</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pesanan yang tidak terjadwalkan */}
      {schedule.unscheduled_order_ids.length > 0 && (
        <div className="bg-red-500/5 border border-red-500/20 p-4">
          <h4 className="text-sm font-semibold text-red-400 mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Pesanan Tidak Terjadwalkan ({schedule.unscheduled_order_ids.length})
          </h4>
          <div className="space-y-1.5">
            {schedule.unscheduled_order_ids.map(id => {
              const order = orderMap.get(id);
              return (
                <div key={id} className="flex items-center justify-between text-sm bg-[var(--bg-card)] border border-[var(--border-color)] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[var(--text-secondary)]">{id}</span>
                    <span className="text-[var(--text-primary)]">{order?.customer_name || 'Tidak Dikenal'}</span>
                  </div>
                  {order?.blocking_reason && (
                    <span className="text-xs text-red-400">{order.blocking_reason}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pesanan ditolak */}
      {schedule.rejected_order_ids.length > 0 && (
        <div className="bg-red-500/5 border border-red-500/20 p-4">
          <h4 className="text-sm font-semibold text-red-400 mb-2">
            Pesanan Ditolak ({schedule.rejected_order_ids.length})
          </h4>
          <p className="text-xs text-[var(--text-secondary)]">
            Pesanan darurat dengan meter terlalu besar untuk diselesaikan dalam 3 hari dengan kapasitas saat ini.
          </p>
        </div>
      )}
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-lg font-bold text-[var(--text-primary)]">{value}</div>
      <div className="text-xs text-[var(--text-secondary)]">{label}</div>
    </div>
  );
}

function WorkItemRow({ work, orderMap }: { work: ScheduledWork; orderMap: Map<string, import('@/types').Order> }) {
  const order = orderMap.get(work.order_id);
  const { openOrderForm } = useAppStore();

  return (
    <div className="flex items-center justify-between bg-[var(--bg-card)] border border-[var(--border-color)] px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="text-xs text-[var(--text-secondary)] w-6 text-center">{work.sequence_order}</span>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[#0D6EFD]">{work.order_id}</span>
            <span className="text-sm text-[var(--text-primary)]">{order?.customer_name || 'Tidak Dikenal'}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-[var(--text-secondary)]">{work.meters_assigned}m</span>
            <span className="text-xs text-[var(--text-muted)]">{work.estimated_hours.toFixed(1)} jam</span>
            {work.uses_overtime && (
              <span className="flex items-center gap-1 text-[10px] text-[#FFC107]">
                <Zap className="w-3 h-3" />
                Lembur
              </span>
            )}
            {work.uses_kompor && (
              <span className="flex items-center gap-1 text-[10px] text-orange-400">
                <Flame className="w-3 h-3" />
                Kompor
              </span>
            )}
          </div>
        </div>
      </div>
      <button
        onClick={() => openOrderForm(work.order_id)}
        className="text-[10px] text-[#0D6EFD] hover:underline"
      >
        Lihat Pesanan
      </button>
    </div>
  );
}
