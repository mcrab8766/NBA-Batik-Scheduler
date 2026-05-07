import { AlertTriangle, MessageCircle, ArrowRight, Pencil, Calendar, CheckCircle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO } from 'date-fns';
import { id } from 'date-fns/locale';
import type { FlaggedOrder } from '@/types';

export function WarningsView() {
  const { schedule } = useAppStore();

  if (!schedule || !schedule.summary.flagged_orders.length) {
    return (
      <div className="text-center py-12">
        <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">Tidak Ada Peringatan</h3>
        <p className="text-sm text-[var(--text-secondary)]">Tidak ada pesanan yang memerlukan perhatian saat ini. Semua pesanan dalam jalur yang benar!</p>
      </div>
    );
  }

  const criticalOrders = schedule.summary.flagged_orders.filter(o =>
    o.flags.some(f => f.includes('keputusan')) || o.flags.some(f => f.includes('blokir'))
  );
  const warningOrders = schedule.summary.flagged_orders.filter(o =>
    !o.flags.some(f => f.includes('keputusan')) && !o.flags.some(f => f.includes('blokir'))
  );

  return (
    <div className="space-y-6">
      {/* Ringkasan */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3">
          <div className="text-2xl font-bold text-[var(--text-primary)]">{schedule.summary.flagged_orders.length}</div>
          <div className="text-xs text-[var(--text-secondary)]">Total Peringatan</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-red-500/30 p-3">
          <div className="text-2xl font-bold text-red-400">{criticalOrders.length}</div>
          <div className="text-xs text-[var(--text-secondary)]">Kritis</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[#FFC107]/30 p-3">
          <div className="text-2xl font-bold text-[#FFC107]">{warningOrders.length}</div>
          <div className="text-xs text-[var(--text-secondary)]">Peringatan</div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] p-3">
          <div className="text-2xl font-bold text-[var(--text-primary)]">{schedule.summary.orders_needing_decision}</div>
          <div className="text-xs text-[var(--text-secondary)]">Butuh Keputusan</div>
        </div>
      </div>

      {/* Peringatan Kritis */}
      {criticalOrders.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Peringatan Kritis ({criticalOrders.length})
          </h3>
          {criticalOrders.map(flagged => (
            <FlaggedOrderCard key={flagged.order_id} flagged={flagged} />
          ))}
        </div>
      )}

      {/* Peringatan Biasa */}
      {warningOrders.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#FFC107] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Peringatan ({warningOrders.length})
          </h3>
          {warningOrders.map(flagged => (
            <FlaggedOrderCard key={flagged.order_id} flagged={flagged} />
          ))}
        </div>
      )}
    </div>
  );
}

function FlaggedOrderCard({ flagged }: { flagged: FlaggedOrder }) {
  const { openDecisionDialog, openOrderForm } = useAppStore();

  const isCritical = flagged.flags.some(f => f.includes('keputusan') || f.includes('blokir'));

  return (
    <div className={`border ${isCritical ? 'border-red-500/30 bg-red-500/5' : 'border-[#FFC107]/30 bg-[#FFC107]/5'} p-4`}>
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[#0D6EFD]">{flagged.order_id}</span>
            <span className="text-sm font-medium text-[var(--text-primary)]">{flagged.customer_name}</span>
            {flagged.whatsapp_number && (
              <a
                href={`https://wa.me/${flagged.whatsapp_number.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-400 hover:text-emerald-300"
              >
                <MessageCircle className="w-3.5 h-3.5 inline mr-0.5" />
                WA
              </a>
            )}
          </div>
          {flagged.completion_date && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Calendar className="w-3.5 h-3.5" />
              Selesai: {format(parseISO(flagged.completion_date), 'dd MMM yyyy', { locale: id })}
            </div>
          )}
          {flagged.deadline && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Calendar className="w-3.5 h-3.5" />
              Deadline: {format(parseISO(flagged.deadline), 'dd MMM yyyy', { locale: id })}
              {flagged.days_until_deadline <= 2 && (
                <span className={`${flagged.days_until_deadline < 0 ? 'text-red-400' : 'text-[#FFC107]'}`}>
                  ({flagged.days_until_deadline < 0 ? 'Lewat!' : `${flagged.days_until_deadline} hari tersisa`})
                </span>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span>{flagged.total_meters}m</span>
            <span>{flagged.meters_completed}m selesai</span>
            <span className={`${flagged.percent_complete >= 100 ? 'text-emerald-400' : 'text-[#0D6EFD]'}`}>
              {flagged.percent_complete.toFixed(0)}%
            </span>
          </div>
          {flagged.deadline_decision !== 'none' && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Pencil className="w-3 h-3" />
              Keputusan: {getDecisionLabel(flagged.deadline_decision)}
              {flagged.deadline_decision_notes && ` - ${flagged.deadline_decision_notes}`}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 mt-1">
            {flagged.flags.map((flag, i) => (
              <span
                key={i}
                className={`text-[10px] px-2 py-0.5 border ${isCritical ? 'border-red-500/30 text-red-400 bg-red-500/10' : 'border-[#FFC107]/30 text-[#FFC107] bg-[#FFC107]/10'}`}
              >
                {flag}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => openOrderForm(flagged.order_id)}
            className="text-xs text-[#0D6EFD] hover:underline"
          >
            Lihat Pesanan
          </button>
          {flagged.days_until_deadline <= 2 && flagged.deadline_decision === 'none' && (
            <button
              onClick={() => openDecisionDialog(flagged.order_id)}
              className="flex items-center gap-1 text-xs text-[#FFC107] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowRight className="w-3 h-3" />
              Ambil Keputusan
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function getDecisionLabel(decision: string): string {
  switch (decision) {
    case 'push_production': return 'Paksa Produksi';
    case 'inform_customer': return 'Info Pelanggan';
    case 'extend_deadline': return 'Perpanjang Deadline';
    case 'cancel_order': return 'Batalkan';
    default: return 'Tidak Ada';
  }
}
