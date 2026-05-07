import { useState } from 'react';
import { Search, Plus, Pencil, Trash2, AlertTriangle, CheckCircle, Clock, BarChart3 } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { format, parseISO } from 'date-fns';

function getStatusBadge(status: string) {
  switch (status) {
    case 'pending': return { icon: Clock, text: 'Menunggu', className: 'text-[var(--text-secondary)] border-[var(--text-muted)]' };
    case 'in_progress': return { icon: Clock, text: 'Dalam Proses', className: 'text-[#0D6EFD] border-[#0D6EFD]' };
    case 'completed': return { icon: CheckCircle, text: 'Selesai', className: 'text-emerald-400 border-emerald-400' };
    case 'rejected': return { icon: AlertTriangle, text: 'Ditolak', className: 'text-red-400 border-red-400' };
    case 'blocked': return { icon: AlertTriangle, text: 'Diblokir', className: 'text-[#FFC107] border-[#FFC107]' };
    case 'cancelled': return { icon: AlertTriangle, text: 'Dibatalkan', className: 'text-red-400 border-red-400' };
    case 'delayed': return { icon: Clock, text: 'Ditunda', className: 'text-[#FFC107] border-[#FFC107]' };
    default: return { icon: Clock, text: status, className: 'text-[var(--text-secondary)] border-[var(--text-muted)]' };
  }
}

export function OrdersView() {
  const { orders, deleteOrder, openOrderForm, openPriorityDialog } = useAppStore();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const filtered = orders.filter(order => {
    const matchesSearch =
      order.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      order.order_id.toLowerCase().includes(search.toLowerCase()) ||
      order.contact_person.toLowerCase().includes(search.toLowerCase()) ||
      (order.fabric_name && order.fabric_name.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = !filterStatus || order.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === 'pending').length,
    inProgress: orders.filter(o => o.status === 'in_progress').length,
    completed: orders.filter(o => o.status === 'completed').length,
    blocked: orders.filter(o => o.status === 'blocked' || o.will_block).length,
  };

  return (
    <div className="space-y-6">
      {/* Statistik */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Total" value={stats.total} />
        <StatCard label="Menunggu" value={stats.pending} />
        <StatCard label="Proses" value={stats.inProgress} />
        <StatCard label="Selesai" value={stats.completed} />
        <StatCard label="Diblokir" value={stats.blocked} />
      </div>

      {/* Kontrol */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, ID, kontak, nama kain..."
            className="w-full pl-9"
          />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-40">
          <option value="">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="in_progress">Dalam Proses</option>
          <option value="completed">Selesai</option>
          <option value="blocked">Diblokir</option>
          <option value="cancelled">Dibatalkan</option>
          <option value="delayed">Ditunda</option>
        </select>
        <button onClick={() => openOrderForm()} className="px-4 py-2 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Pesanan Baru
        </button>
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto border border-[var(--border-color)]">
        <table className="w-full text-sm">
          <thead className="bg-[var(--bg-card)]">
            <tr className="text-xs text-[var(--text-secondary)] uppercase tracking-wider">
              <th className="px-4 py-3 text-left font-medium">ID</th>
              <th className="px-4 py-3 text-left font-medium">Pelanggan</th>
              <th className="px-4 py-3 text-left font-medium">Jenis Kain</th>
              <th className="px-4 py-3 text-left font-medium">Meter</th>
              <th className="px-4 py-3 text-left font-medium">Warna</th>
              <th className="px-4 py-3 text-left font-medium">Deadline</th>
              <th className="px-4 py-3 text-left font-medium">Progress</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Sampel</th>
              <th className="px-4 py-3 text-left font-medium">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {filtered.map(order => {
              const status = getStatusBadge(order.status);
              const StatusIcon = status.icon;
              const daysLeft = order.deadline ?
                Math.ceil((new Date(order.deadline).getTime() - Date.now()) / 86400000) : 0;

              return (
                <tr key={order.order_id} className="hover:bg-[var(--bg-input)]/50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-[#0D6EFD]">{order.order_id}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-sm text-[var(--text-primary)]">{order.customer_name}</div>
                      {order.contact_person && (
                        <div className="text-xs text-[var(--text-secondary)]">{order.contact_person}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <span className="text-sm text-[var(--text-primary)]">{order.fabric_type === 'seragam' ? 'Seragam' : 'Jarik'}</span>
                      {order.fabric_name && (
                        <div className="text-xs text-[var(--text-secondary)]">{order.fabric_name}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <span className="text-sm text-[var(--text-primary)]">{order.required_meters}m</span>
                      {order.unit_price && (
                        <div className="text-xs text-[var(--text-secondary)]">Rp {order.unit_price.toLocaleString()}/m</div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm text-[var(--text-primary)]">{order.num_colors} warna</span>
                      {order.will_block && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-[#FFC107]/10 text-[#FFC107] border border-[#FFC107]/30">
                          Blokir
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-0.5">
                      <span className="text-sm text-[var(--text-primary)]">
                        {order.deadline ? format(parseISO(order.deadline), 'dd MMM') : '-'}
                      </span>
                      {daysLeft <= 3 && order.status !== 'completed' && (
                        <span className={`text-xs ${daysLeft < 0 ? 'text-red-400' : 'text-[#FFC107]'}`}>
                          {daysLeft < 0 ? 'Lewat!' : `${daysLeft} hari tersisa`}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">{order.meters_completed}m / {order.required_meters}m</span>
                        <span className="text-[var(--text-primary)]">{order.percent_complete.toFixed(0)}%</span>
                      </div>
                      <div className="w-24 h-1.5 bg-[var(--bg-input)] overflow-hidden">
                        <div
                          className={`h-full transition-all ${order.percent_complete >= 100 ? 'bg-emerald-500' : 'bg-[#0D6EFD]'}`}
                          style={{ width: `${Math.min(100, order.percent_complete)}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 border text-xs ${status.className}`}>
                      <StatusIcon className="w-3 h-3" />
                      {status.text}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {order.fabric_sample_image ? (
                      <div className="relative group">
                        <img
                          src={order.fabric_sample_image}
                          alt="Sampel"
                          className="w-10 h-10 object-cover border border-[var(--border-color)] cursor-zoom-in"
                          onClick={() => {
                            // Buka modal gambar besar
                            const win = window.open();
                            if (win) {
                              win.document.write(`<img src="${order.fabric_sample_image}" style="max-width:100%">`);
                            }
                          }}
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openPriorityDialog(order.order_id)}
                        className="p-1.5 hover:bg-[var(--bg-input)] rounded text-[var(--text-secondary)] hover:text-[#0D6EFD] transition-colors"
                        title="Lihat Prioritas"
                      >
                        <BarChart3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openOrderForm(order.order_id)}
                        className="p-1.5 hover:bg-[var(--bg-input)] rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Yakin ingin menghapus pesanan ${order.order_id}?`)) {
                            deleteOrder(order.order_id);
                          }
                        }}
                        className="p-1.5 hover:bg-[var(--bg-input)] rounded text-[var(--text-secondary)] hover:text-red-400 transition-colors"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-[var(--text-secondary)]">
                  {search ? 'Tidak ada pesanan yang cocok dengan pencarian' : 'Tidak ada pesanan. Klik "Pesanan Baru" untuk menambahkan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-color)] px-4 py-3">
      <div className="text-2xl font-bold text-[var(--text-primary)]">{value}</div>
      <div className="text-xs text-[var(--text-secondary)] mt-0.5">{label}</div>
    </div>
  );
}
