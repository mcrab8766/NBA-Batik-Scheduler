import { useState, useMemo } from 'react';
import { X, CheckCircle, TrendingUp, User } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO } from 'date-fns';

interface DailyProgressDialogProps {
  date: string;
}

export function DailyProgressDialog({ date }: DailyProgressDialogProps) {
  const { orders, schedule, confirmDailyProgress, closeDailyProgress } = useAppStore();

  // Ambil work items untuk tanggal ini dari jadwal
  const daySchedule = schedule?.days.find(d => d.date === date);

  // Filter pesanan yang terjadwal di hari ini atau sudah ada progress sebelumnya
  const relevantOrders = useMemo(() => {
    if (!daySchedule) return [];
    const scheduledIds = new Set<string>(daySchedule.work_items.map((w: import('@/types').ScheduledWork) => w.order_id));
    return orders.filter((o: import('@/types').Order) => scheduledIds.has(o.order_id) && o.status !== 'completed' && o.status !== 'cancelled');
  }, [daySchedule, orders]);

  // State untuk input progress per pesanan
  const [progressMap, setProgressMap] = useState<Record<string, { meters: number; notes: string }>>(() => {
    const init: Record<string, { meters: number; notes: string }> = {};
    for (const o of relevantOrders) {
      init[o.order_id] = { meters: o.meters_completed, notes: '' };
    }
    return init;
  });

  const [confirmedBy, setConfirmedBy] = useState('');
  const [error, setError] = useState('');

  if (!daySchedule || relevantOrders.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeDailyProgress} />
        <div className="relative w-full max-w-md bg-[var(--bg-body)] border border-[var(--border-color)] p-6 text-center">
          <X className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3" />
          <p className="text-sm text-[var(--text-secondary)]">Tidak ada pesanan aktif untuk tanggal ini</p>
          <button onClick={closeDailyProgress} className="mt-4 px-4 py-2 bg-[#0D6EFD] text-white text-xs">Tutup</button>
        </div>
      </div>
    );
  }

  const handleUpdate = (orderId: string, meters: number) => {
    setProgressMap(prev => ({
      ...prev,
      [orderId]: { ...prev[orderId], meters: Math.max(0, meters) },
    }));
  };

  const handleNotes = (orderId: string, notes: string) => {
    setProgressMap(prev => ({
      ...prev,
      [orderId]: { ...prev[orderId], notes },
    }));
  };

  const handleSubmit = () => {
    if (!confirmedBy.trim()) {
      setError('Nama konfirmator wajib diisi');
      return;
    }

    // Validasi: tidak boleh mengurangi progress
    for (const o of relevantOrders) {
      const input = progressMap[o.order_id];
      if (input && input.meters < o.meters_completed) {
        setError(`Progress ${o.order_id} tidak boleh kurang dari ${o.meters_completed}m`);
        return;
      }
      if (input && input.meters > o.required_meters) {
        setError(`Progress ${o.order_id} tidak boleh melebihi ${o.required_meters}m`);
        return;
      }
    }

    const payload: Record<string, { meters: number; notes: string; confirmedBy: string }> = {};
    for (const o of relevantOrders) {
      const input = progressMap[o.order_id];
      if (input) {
        payload[o.order_id] = {
          meters: input.meters,
          notes: input.notes,
          confirmedBy: confirmedBy.trim(),
        };
      }
    }

    confirmDailyProgress(date, payload);
    closeDailyProgress();
  };

  const formattedDate = format(parseISO(date), 'EEEE, dd MMMM yyyy');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeDailyProgress} />
      <div className="relative w-full max-w-xl bg-[var(--bg-body)] border border-[var(--border-color)] max-h-[90vh] overflow-y-auto animate-slide-in-bottom">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-5 h-5 text-[#0D6EFD]" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Konfirmasi Progress Harian</h2>
          </div>
          <button onClick={closeDailyProgress} className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tanggal */}
          <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3 text-center">
            <span className="text-sm text-[var(--text-secondary)]">{formattedDate}</span>
          </div>

          {/* Konfirmator */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <User className="w-3 h-3 inline mr-1" />
              Dikonfirmasi Oleh <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={confirmedBy}
              onChange={(e) => { setConfirmedBy(e.target.value); setError(''); }}
              placeholder="Nama Anda..."
              className="w-full"
            />
          </div>

          {/* Progress per pesanan */}
          <div className="space-y-3">
            {relevantOrders.map((order: import('@/types').Order) => {
              const work = daySchedule.work_items.find((w: import('@/types').ScheduledWork) => w.order_id === order.order_id);
              const input = progressMap[order.order_id] || { meters: order.meters_completed, notes: '' };
              const pct = order.required_meters > 0 ? (input.meters / order.required_meters) * 100 : 0;

              return (
                <div key={order.order_id} className="border border-[var(--border-color)] bg-[var(--bg-card)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs text-[#0D6EFD]">{order.order_id}</span>
                      <span className="text-sm text-[var(--text-primary)] ml-2">{order.customer_name}</span>
                    </div>
                    {work && (
                      <span className="text-[10px] text-[var(--text-secondary)] bg-[var(--bg-body)] px-2 py-0.5 border border-[var(--border-color)]">
                        Target hari ini: {work.meters_assigned}m
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-[10px] text-[var(--text-secondary)] mb-1">
                        Meter Selesai (0 - {order.required_meters})
                      </label>
                      <input
                        type="number"
                        min={order.meters_completed}
                        max={order.required_meters}
                        step={10}
                        value={input.meters}
                        onChange={(e) => handleUpdate(order.order_id, Number(e.target.value))}
                        className="w-full text-sm"
                      />
                    </div>
                    <div className="w-24 text-right">
                      <div className="text-xs text-[var(--text-secondary)]">{pct.toFixed(0)}%</div>
                      <div className="text-[10px] text-[var(--text-muted)]">{order.meters_completed}m sebelumnya</div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[var(--text-secondary)] mb-1">Catatan Progress</label>
                    <input
                      type="text"
                      value={input.notes}
                      onChange={(e) => handleNotes(order.order_id, e.target.value)}
                      placeholder="Kendala, catatan, dll..."
                      className="w-full text-sm"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            onClick={handleSubmit}
            className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle className="w-4 h-4" />
            Konfirmasi Progress
          </button>
        </div>
      </div>
    </div>
  );
}
