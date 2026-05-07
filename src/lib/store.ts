// ============================================
// Zustand Store - Manajemen State Terpusat
// Menggunakan localStorage untuk persistensi data utama
// Data tetap tersimpan meski browser di-refresh atau VS Code di-restart
// ============================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  type Order,
  type Incident,
  type ProductionSchedule,
  type AppSettings,
  type Toast,
  type DailyProgressRecord,
  DEFAULT_APP_SETTINGS,
} from '@/types';

// Helper untuk membuat ID unik
function generateOrderId(): string {
  return `ORD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

function generateIncidentId(): string {
  return `INC-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

// Validasi WhatsApp
export function validateWhatsApp(number: string): { valid: boolean; normalized: string; error?: string } {
  const cleaned = number.replace(/\s/g, '');
  if (!cleaned) {
    return { valid: true, normalized: '' };
  }

  // Sudah diawali +
  if (cleaned.startsWith('+')) {
    if (!/^\+\d{10,15}$/.test(cleaned)) {
      return { valid: false, normalized: cleaned, error: 'Format internasional tidak valid. Gunakan +62...' };
    }
    return { valid: true, normalized: cleaned };
  }

  // Format Indonesia: 08... -> +62...
  if (cleaned.startsWith('08')) {
    return { valid: true, normalized: '+62' + cleaned.substring(1) };
  }

  if (cleaned.startsWith('8')) {
    return { valid: true, normalized: '+62' + cleaned };
  }

  if (/^\d{10,15}$/.test(cleaned)) {
    return { valid: true, normalized: '+' + cleaned };
  }

  return { valid: false, normalized: cleaned, error: 'Nomor tidak valid. Gunakan 08... atau +62...' };
}

// Interface
interface AppState {
  // Data
  orders: Order[];
  incidents: Incident[];
  schedule: ProductionSchedule | null;
  settings: AppSettings;

  // UI
  toasts: Toast[];
  activeTab: string;
  isOrderFormOpen: boolean;
  editingOrderId: string | null;
  isIncidentFormOpen: boolean;
  isDecisionDialogOpen: boolean;
  decisionOrderId: string | null;
  isSettingsOpen: boolean;
  isPriorityDialogOpen: boolean;
  priorityDialogOrderId: string | null;
  isDailyProgressOpen: boolean;
  dailyProgressDate: string | null;

  // Actions
  addOrder: (order: Omit<Order, 'order_id' | 'order_date' | 'percent_complete' | 'status' | 'will_block' | 'likely_blocking' | 'blocking_incidents' | 'blocking_reason' | 'deadline_decision' | 'deadline_decision_date' | 'deadline_decision_notes' | 'new_deadline' | 'completed_date' | 'expected_completion_date' | 'daily_progress_history' | 'fabric_sample_image' | 'unit_price' | 'fabric_name'>) => void;
  updateOrder: (orderId: string, updates: Partial<Order>) => void;
  deleteOrder: (orderId: string) => void;
  addIncident: (incident: Omit<Incident, 'incident_id'>) => void;
  updateIncident: (incidentId: string, updates: Partial<Incident>) => void;
  deleteIncident: (incidentId: string) => void;
  setSchedule: (schedule: ProductionSchedule | null) => void;
  updateSettings: (settings: Partial<AppSettings>) => void;
  updateOrderProgress: (orderId: string, metersCompleted: number, status: string) => void;
  confirmDailyProgress: (date: string, progressMap: Record<string, { meters: number; notes: string; confirmedBy: string }>) => void;
  makeDecision: (orderId: string, decision: string, notes: string, newDeadline?: string) => void;
  loadExampleData: () => void;
  clearAllData: () => void;
  importOrders: (orders: Order[]) => void;
  setOrderFabricSample: (orderId: string, imageBase64: string | null) => void;

  // UI Actions
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  setActiveTab: (tab: string) => void;
  openOrderForm: (orderId?: string) => void;
  closeOrderForm: () => void;
  openIncidentForm: () => void;
  closeIncidentForm: () => void;
  openDecisionDialog: (orderId: string) => void;
  closeDecisionDialog: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openPriorityDialog: (orderId: string) => void;
  closePriorityDialog: () => void;
  openDailyProgress: (date: string) => void;
  closeDailyProgress: () => void;
}

// Buat store DENGAN persist middleware — data tersimpan di localStorage
export const useAppStore = create<AppState>()(
  persist(
  (set, get) => ({
    // Initial state
    orders: [],
    incidents: [],
    schedule: null,
    settings: { ...DEFAULT_APP_SETTINGS },
    toasts: [],
    activeTab: 'orders',
    isOrderFormOpen: false,
    editingOrderId: null,
    isIncidentFormOpen: false,
    isDecisionDialogOpen: false,
    decisionOrderId: null,
    isSettingsOpen: false,
    isPriorityDialogOpen: false,
    priorityDialogOrderId: null,
    isDailyProgressOpen: false,
    dailyProgressDate: null,

    // Actions
    addOrder: (orderData) => {
      const id = generateOrderId();
      const now = new Date().toISOString();

      // Hitung metrik kegelapan
      const totalDarkness = orderData.colors.reduce((s, c) => s + c.darkness_score, 0);
      const avgDarkness = orderData.colors.length ? totalDarkness / orderData.colors.length : 0;
      const thicknessFactor = orderData.ink_thickness === 'thick' ? 3 : orderData.ink_thickness === 'thin' ? 1 : 2;
      const blockingScore = (avgDarkness * 0.6) + (thicknessFactor * 0.4);

      const order: Order = {
        ...orderData,
        order_id: id,
        order_date: now,
        percent_complete: 0,
        status: 'pending',
        will_block: orderData.ink_thickness === 'thick' || blockingScore >= 3.5,
        likely_blocking: blockingScore >= 2.5,
        blocking_incidents: [],
        blocking_reason: '',
        deadline_decision: 'none',
        deadline_decision_date: null,
        deadline_decision_notes: '',
        new_deadline: null,
        completed_date: null,
        expected_completion_date: null,
        fabric_sample_image: null,
        unit_price: null,
        fabric_name: null,
        daily_progress_history: [],
      };

      set(state => ({ orders: [...state.orders, order] }));
      get().addToast({ type: 'success', message: `Pesanan ${id} berhasil dibuat` });
    },

    updateOrder: (orderId, updates) => {
      set(state => ({
        orders: state.orders.map(o =>
          o.order_id === orderId ? { ...o, ...updates } : o
        ),
      }));
      get().addToast({ type: 'success', message: `Pesanan ${orderId} diperbarui` });
    },

    deleteOrder: (orderId) => {
      set(state => ({
        orders: state.orders.filter(o => o.order_id !== orderId),
      }));
      get().addToast({ type: 'info', message: `Pesanan ${orderId} dihapus` });
    },

    addIncident: (incidentData) => {
      const id = generateIncidentId();
      const incident: Incident = {
        ...incidentData,
        incident_id: id,
      };
      set(state => ({ incidents: [...state.incidents, incident] }));
      get().addToast({ type: 'success', message: `Kejadian ${id} ditambahkan` });
    },

    updateIncident: (incidentId, updates) => {
      set(state => ({
        incidents: state.incidents.map(i =>
          i.incident_id === incidentId ? { ...i, ...updates } : i
        ),
      }));
    },

    deleteIncident: (incidentId) => {
      set(state => ({
        incidents: state.incidents.filter(i => i.incident_id !== incidentId),
      }));
      get().addToast({ type: 'info', message: 'Kejadian dihapus' });
    },

    setSchedule: (schedule) => {
      set({ schedule });
    },

    updateSettings: (newSettings) => {
      set(state => ({
        settings: { ...state.settings, ...newSettings },
      }));
    },

    updateOrderProgress: (orderId, metersCompleted, status) => {
      set(state => ({
        orders: state.orders.map(o => {
          if (o.order_id !== orderId) return o;
          const pct = o.required_meters > 0
            ? Math.min(100, (metersCompleted / o.required_meters) * 100)
            : 0;
          return {
            ...o,
            meters_completed: Math.min(metersCompleted, o.required_meters),
            percent_complete: pct,
            status: status as Order['status'],
            completed_date: status === 'completed' ? new Date().toISOString() : o.completed_date,
          };
        }),
      }));
      get().addToast({ type: 'success', message: `Progress diperbarui untuk ${orderId}` });
    },

    confirmDailyProgress: (date, progressMap) => {
      const now = new Date().toISOString();
      set(state => ({
        orders: state.orders.map(o => {
          const entry = progressMap[o.order_id];
          if (!entry) return o;

          const metersBefore = o.meters_completed;
          const metersAfter = Math.min(o.required_meters, entry.meters);

          // Pastikan progress tidak mundur (carry-over dari hari sebelumnya)
          const finalMeters = Math.max(metersBefore, metersAfter);
          const pct = o.required_meters > 0
            ? Math.min(100, (finalMeters / o.required_meters) * 100)
            : 0;

          const record: DailyProgressRecord = {
            date,
            order_id: o.order_id,
            meters_completed_before: metersBefore,
            meters_completed_after: finalMeters,
            notes: entry.notes,
            confirmed_by: entry.confirmedBy,
          };

          return {
            ...o,
            meters_completed: finalMeters,
            percent_complete: pct,
            status: finalMeters >= o.required_meters ? 'completed' as const : finalMeters > 0 ? 'in_progress' as const : o.status,
            completed_date: finalMeters >= o.required_meters ? now : o.completed_date,
            daily_progress_history: [...o.daily_progress_history, record],
          };
        }),
      }));
      get().addToast({ type: 'success', message: `Progress harian ${date} dikonfirmasi` });
    },

    makeDecision: (orderId, decision, notes, newDeadline) => {
      set(state => ({
        orders: state.orders.map(o => {
          if (o.order_id !== orderId) return o;
          const updates: Partial<Order> = {
            deadline_decision: decision as Order['deadline_decision'],
            deadline_decision_date: new Date().toISOString(),
            deadline_decision_notes: notes,
          };
          if (decision === 'cancel_order') {
            updates.status = 'cancelled';
          }
          if (decision === 'extend_deadline' && newDeadline) {
            updates.new_deadline = newDeadline;
            updates.deadline = newDeadline;
            updates.status = 'delayed';
          }
          return { ...o, ...updates };
        }),
      }));
      get().addToast({ type: 'success', message: `Keputusan disimpan untuk ${orderId}` });
    },

    loadExampleData: () => {
      const today = new Date();
      const fmt = (d: Date) => d.toISOString();

      const examples: Order[] = [
        {
          order_id: 'ORD-001',
          order_date: fmt(today),
          customer_name: 'Pelanggan A',
          contact_person: 'Pak Ahmad',
          whatsapp_number: '+6281234567890',
          fabric_type: 'seragam',
          required_meters: 1200,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 2,
          colors: [
            { name: 'biru_muda', base_color: 'blue', is_white_base: false, is_light_variant: true, mix_amount: 0, darkness_score: 2, ink_thickness: null, hex: '#6699FF', rgb: [102, 153, 255] },
            { name: 'biru_tua', base_color: 'blue', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 4, ink_thickness: null, hex: '#003399', rgb: [0, 51, 153] },
          ],
          ink_thickness: 'normal',
          deadline: fmt(new Date(today.getTime() + 8 * 86400000)),
          is_urgent: false,
          weather_sensitive: false,
          notes: 'Pesanan standar',
          status: 'pending',
          will_block: false,
          likely_blocking: true,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
        {
          order_id: 'ORD-002',
          order_date: fmt(today),
          customer_name: 'Pelanggan B',
          contact_person: 'Ibu Siti',
          whatsapp_number: '+6281234567891',
          fabric_type: 'jarik',
          required_meters: 2500,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 5,
          colors: [
            { name: 'merah', base_color: 'red', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 3, ink_thickness: null, hex: '#CC3333', rgb: [204, 51, 51] },
            { name: 'merah_tua', base_color: 'red', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 4, ink_thickness: null, hex: '#990000', rgb: [153, 0, 0] },
            { name: 'merah_muda', base_color: 'red', is_white_base: false, is_light_variant: true, mix_amount: 1, darkness_score: 2, ink_thickness: null, hex: '#FF6666', rgb: [255, 102, 102] },
            { name: 'putih', base_color: 'grey', is_white_base: true, is_light_variant: true, mix_amount: 1, darkness_score: 1, ink_thickness: null, hex: '#FFFFFF', rgb: [255, 255, 255] },
            { name: 'krem', base_color: 'yellow', is_white_base: true, is_light_variant: true, mix_amount: 1, darkness_score: 1, ink_thickness: null, hex: '#FFFDD0', rgb: [255, 253, 208] },
          ],
          ink_thickness: 'normal',
          deadline: fmt(new Date(today.getTime() + 10 * 86400000)),
          is_urgent: false,
          weather_sensitive: true,
          notes: 'Pesanan besar dengan dasar putih',
          status: 'pending',
          will_block: false,
          likely_blocking: false,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
        {
          order_id: 'ORD-003-URGENT',
          order_date: fmt(today),
          customer_name: 'Pelanggan C',
          contact_person: 'Pak Budi',
          whatsapp_number: '+6281234567892',
          fabric_type: 'seragam',
          required_meters: 800,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 3,
          colors: [
            { name: 'hitam', base_color: 'grey', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 5, ink_thickness: null, hex: '#111111', rgb: [17, 17, 17] },
            { name: 'abu', base_color: 'grey', is_white_base: false, is_light_variant: true, mix_amount: 0, darkness_score: 3, ink_thickness: null, hex: '#888888', rgb: [136, 136, 136] },
            { name: 'perak', base_color: 'grey', is_white_base: false, is_light_variant: true, mix_amount: 0, darkness_score: 2, ink_thickness: null, hex: '#CCCCCC', rgb: [204, 204, 204] },
          ],
          ink_thickness: 'thin',
          deadline: fmt(new Date(today.getTime() + 3 * 86400000)),
          is_urgent: true,
          weather_sensitive: false,
          notes: 'Pesanan DARURAT',
          status: 'pending',
          will_block: false,
          likely_blocking: false,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
        {
          order_id: 'ORD-004-WARNING',
          order_date: fmt(today),
          customer_name: 'Pelanggan D (Uji Peringatan)',
          contact_person: 'Bu Dewi',
          whatsapp_number: '+6281234567893',
          fabric_type: 'seragam',
          required_meters: 1500,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 4,
          colors: [
            { name: 'hijau_tua', base_color: 'green', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 4, ink_thickness: null, hex: '#006633', rgb: [0, 102, 51] },
            { name: 'hutan', base_color: 'green', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 5, ink_thickness: null, hex: '#003311', rgb: [0, 51, 17] },
            { name: 'zaitun', base_color: 'green', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 4, ink_thickness: null, hex: '#556B2F', rgb: [85, 107, 47] },
            { name: 'hijau_muda', base_color: 'green', is_white_base: false, is_light_variant: true, mix_amount: 0, darkness_score: 2, ink_thickness: null, hex: '#90EE90', rgb: [144, 238, 144] },
          ],
          ink_thickness: 'thick',
          deadline: fmt(new Date(today.getTime() + 2 * 86400000)),
          is_urgent: false,
          weather_sensitive: false,
          notes: 'Pesanan dengan deadline sangat ketat',
          status: 'pending',
          will_block: true,
          likely_blocking: true,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
        {
          order_id: 'ORD-005-CRITICAL',
          order_date: fmt(today),
          customer_name: 'Pelanggan E (Kritis)',
          contact_person: 'Pak Eko',
          whatsapp_number: '+6281234567894',
          fabric_type: 'jarik',
          required_meters: 500,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 2,
          colors: [
            { name: 'merah', base_color: 'red', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 3, ink_thickness: null, hex: '#CC3333', rgb: [204, 51, 51] },
            { name: 'biru', base_color: 'blue', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 3, ink_thickness: null, hex: '#3366CC', rgb: [51, 102, 204] },
          ],
          ink_thickness: 'normal',
          deadline: fmt(new Date(today.getTime() + 1 * 86400000)),
          is_urgent: true,
          weather_sensitive: false,
          notes: 'KRITIS: deadline 1 hari',
          status: 'pending',
          will_block: false,
          likely_blocking: true,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
        {
          order_id: 'ORD-006-LARGE',
          order_date: fmt(today),
          customer_name: 'Pelanggan F (Pesanan Besar)',
          contact_person: 'Ibu Fitri',
          whatsapp_number: '+6281234567895',
          fabric_type: 'jarik',
          required_meters: 5000,
          meters_completed: 0,
          percent_complete: 0,
          num_colors: 6,
          colors: [
            { name: 'ungu', base_color: 'purple', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 4, ink_thickness: null, hex: '#663399', rgb: [102, 51, 153] },
            { name: 'violet', base_color: 'purple', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 5, ink_thickness: null, hex: '#440077', rgb: [68, 0, 119] },
            { name: 'lavender', base_color: 'purple', is_white_base: false, is_light_variant: true, mix_amount: 0, darkness_score: 1, ink_thickness: null, hex: '#E6E6FA', rgb: [230, 230, 250] },
            { name: 'ungu_tua', base_color: 'purple', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 5, ink_thickness: null, hex: '#330066', rgb: [51, 0, 102] },
            { name: 'putih', base_color: 'grey', is_white_base: true, is_light_variant: true, mix_amount: 0, darkness_score: 1, ink_thickness: null, hex: '#FFFFFF', rgb: [255, 255, 255] },
            { name: 'hitam', base_color: 'grey', is_white_base: false, is_light_variant: false, mix_amount: 0, darkness_score: 5, ink_thickness: null, hex: '#111111', rgb: [17, 17, 17] },
          ],
          ink_thickness: 'thick',
          deadline: fmt(new Date(today.getTime() + 12 * 86400000)),
          is_urgent: false,
          weather_sensitive: true,
          notes: 'Pesanan besar yang mungkin melebihi target 10 hari',
          status: 'pending',
          will_block: true,
          likely_blocking: true,
          blocking_incidents: [],
          blocking_reason: '',
          deadline_decision: 'none',
          deadline_decision_date: null,
          deadline_decision_notes: '',
          new_deadline: null,
          completed_date: null,
          expected_completion_date: null,
          fabric_sample_image: null,
          unit_price: null,
          fabric_name: null,
          daily_progress_history: [],
        },
      ];

      set(state => ({ orders: [...state.orders, ...examples] }));
      get().addToast({ type: 'success', message: `Dimuat ${examples.length} pesanan contoh` });
    },

    clearAllData: () => {
      set({ orders: [], incidents: [], schedule: null });
      get().addToast({ type: 'info', message: 'Semua data dihapus' });
    },

    importOrders: (orders) => {
      set({ orders });
      get().addToast({ type: 'success', message: `${orders.length} pesanan diimpor dari Excel` });
    },

    setOrderFabricSample: (orderId, imageBase64) => {
      set(state => ({
        orders: state.orders.map(o =>
          o.order_id === orderId ? { ...o, fabric_sample_image: imageBase64 } : o
        ),
      }));
    },

    // UI Actions
    addToast: (toast) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      set(state => ({ toasts: [...state.toasts, { ...toast, id }] }));
      setTimeout(() => {
        get().removeToast(id);
      }, 4000);
    },

    removeToast: (id) => {
      set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
    },

    setActiveTab: (tab) => set({ activeTab: tab }),
    openOrderForm: (orderId) => set({ isOrderFormOpen: true, editingOrderId: orderId || null }),
    closeOrderForm: () => set({ isOrderFormOpen: false, editingOrderId: null }),
    openIncidentForm: () => set({ isIncidentFormOpen: true }),
    closeIncidentForm: () => set({ isIncidentFormOpen: false }),
    openDecisionDialog: (orderId) => set({ isDecisionDialogOpen: true, decisionOrderId: orderId }),
    closeDecisionDialog: () => set({ isDecisionDialogOpen: false, decisionOrderId: null }),
    openSettings: () => set({ isSettingsOpen: true }),
    closeSettings: () => set({ isSettingsOpen: false }),
    openPriorityDialog: (orderId) => set({ isPriorityDialogOpen: true, priorityDialogOrderId: orderId }),
    closePriorityDialog: () => set({ isPriorityDialogOpen: false, priorityDialogOrderId: null }),
    openDailyProgress: (date) => set({ isDailyProgressOpen: true, dailyProgressDate: date }),
    closeDailyProgress: () => set({ isDailyProgressOpen: false, dailyProgressDate: null }),
  }),
  {
    name: 'nusantara-batik-storage', // nama key di localStorage browser
    partialize: (state) => ({
      // Hanya simpan data utama — state UI tidak perlu disimpan
      orders: state.orders,
      incidents: state.incidents,
      settings: state.settings,
      // schedule sengaja tidak disimpan karena dihitung ulang dari orders
    }),
  }
  )
);
