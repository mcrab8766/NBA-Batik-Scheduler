import { useState } from 'react';
import { X, AlertTriangle, CheckCircle, Calendar } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO, addDays } from 'date-fns';
import type { OrderDecision } from '@/types';

const DECISIONS: { value: OrderDecision; label: string; description: string }[] = [
  { value: 'push_production', label: 'Paksa Produksi', description: 'Tetap jadwalkan meskipun berisiko' },
  { value: 'inform_customer', label: 'Informasi Pelanggan', description: 'Beritahu pelanggan tentang keterlambatan' },
  { value: 'extend_deadline', label: 'Perpanjang Deadline', description: 'Negosiasi tanggal baru dengan pelanggan' },
  { value: 'cancel_order', label: 'Batalkan Pesanan', description: 'Batalkan pesanan yang tidak memungkinkan' },
];

export function DecisionDialog() {
  const { orders, decisionOrderId, makeDecision, closeDecisionDialog } = useAppStore();
  const [selectedDecision, setSelectedDecision] = useState<OrderDecision>('push_production');
  const [notes, setNotes] = useState('');
  const [newDeadline, setNewDeadline] = useState('');

  const order = decisionOrderId ? orders.find(o => o.order_id === decisionOrderId) : null;

  if (!order) return null;

  const daysLeft = order.deadline ?
    Math.ceil((new Date(order.deadline).getTime() - Date.now()) / 86400000) : 0;

  const handleSubmit = () => {
    const deadline = selectedDecision === 'extend_deadline' && newDeadline ? newDeadline : undefined;
    makeDecision(order.order_id, selectedDecision, notes, deadline);
    closeDecisionDialog();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeDecisionDialog} />
      <div className="relative w-full max-w-md bg-[var(--bg-body)] border border-[var(--border-color)] animate-slide-in-bottom">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FFC107]" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Keputusan Deadline</h2>
          </div>
          <button onClick={closeDecisionDialog} className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors">
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Detail pesanan */}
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
              <span className="text-xs text-[var(--text-secondary)]">Deadline</span>
              <span className="text-sm text-[var(--text-primary)]">
                {order.deadline ? format(parseISO(order.deadline), 'dd MMM yyyy') : 'Tidak ada'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Hari Tersisa</span>
              <span className={`text-sm font-bold ${daysLeft < 0 ? 'text-red-400' : daysLeft <= 2 ? 'text-[#FFC107]' : 'text-emerald-400'}`}>
                {daysLeft < 0 ? 'Lewat!' : `${daysLeft} hari`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Progress</span>
              <span className="text-sm text-[var(--text-primary)]">{order.meters_completed}m / {order.required_meters}m ({order.percent_complete.toFixed(0)}%)</span>
            </div>
          </div>

          {/* Pilihan keputusan */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Pilih Tindakan</label>
            {DECISIONS.map(decision => (
              <label
                key={decision.value}
                className={`flex items-start gap-3 p-3 border cursor-pointer transition-colors ${
                  selectedDecision === decision.value
                    ? 'border-[#0D6EFD] bg-[#0D6EFD]/5'
                    : 'border-[var(--border-color)] hover:border-[var(--text-secondary)]'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value={decision.value}
                  checked={selectedDecision === decision.value}
                  onChange={() => setSelectedDecision(decision.value)}
                  className="mt-0.5 accent-[#0D6EFD]"
                />
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">{decision.label}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{decision.description}</div>
                </div>
              </label>
            ))}
          </div>

          {/* Deadline baru jika memperpanjang */}
          {selectedDecision === 'extend_deadline' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                <Calendar className="w-3 h-3 inline mr-1" />
                Deadline Baru
              </label>
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                min={format(addDays(new Date(), 1), 'yyyy-MM-dd')}
                className="w-full"
              />
            </div>
          )}

          {/* Catatan */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Catatan Keputusan</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Jelaskan alasan keputusan..."
              rows={3}
              className="w-full resize-none"
            />
          </div>

          {/* Tindakan */}
          <div className="flex gap-3">
            <button
              onClick={closeDecisionDialog}
              className="flex-1 py-2.5 bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-primary)] font-medium text-sm transition-colors"
            >
              Batal
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Simpan Keputusan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
