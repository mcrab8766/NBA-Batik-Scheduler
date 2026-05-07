// ============================================
// Batik Scheduler - Definisi Tipe Inti
// Semua tipe berasal dari model Python asli
// dengan perbaikan untuk integritas data
// ============================================

export type FabricType = 'seragam' | 'jarik';
export const FABRIC_TYPES: FabricType[] = ['seragam', 'jarik'];

export type InkThickness = 'thin' | 'normal' | 'thick';
export const INK_THICKNESSES: InkThickness[] = ['thin', 'normal', 'thick'];

export type WeatherCondition = 'normal' | 'cloudy' | 'rainy';
export const WEATHER_CONDITIONS: WeatherCondition[] = ['normal', 'cloudy', 'rainy'];

export type OrderStatus = 'pending' | 'in_progress' | 'completed' | 'rejected' | 'blocked' | 'cancelled' | 'delayed';
export const ORDER_STATUSES: OrderStatus[] = ['pending', 'in_progress', 'completed', 'rejected', 'blocked', 'cancelled', 'delayed'];

export type OrderDecision = 'none' | 'push_production' | 'inform_customer' | 'extend_deadline' | 'cancel_order';
export const ORDER_DECISIONS: OrderDecision[] = ['none', 'push_production', 'inform_customer', 'extend_deadline', 'cancel_order'];

export type IncidentType = 'screen_broken' | 'supplier_delay' | 'equipment_failure' | 'power_outage' | 'weather_severe' | 'staff_shortage' | 'other';
export const INCIDENT_TYPES: IncidentType[] = ['screen_broken', 'supplier_delay', 'equipment_failure', 'power_outage', 'weather_severe', 'staff_shortage', 'other'];

// Detail warna - mewakili satu warna dalam pesanan
export interface ColorDetail {
  name: string;
  base_color: string;
  is_white_base: boolean;
  is_light_variant: boolean;
  mix_amount: number;
  darkness_score: number; // 1-5 (1=sangat terang, 5=sangat gelap)
  ink_thickness?: InkThickness | null;
  // Field tambahan untuk UI color picker
  hex?: string;
  rgb?: [number, number, number];
}

// Riwayat progress harian
export interface DailyProgressRecord {
  date: string; // ISO date string
  order_id: string;
  meters_completed_before: number;
  meters_completed_after: number;
  notes: string;
  confirmed_by: string;
}

// Kejadian produksi
export interface Incident {
  incident_id: string;
  incident_type: IncidentType;
  description: string;
  affected_fabric_types: FabricType[];
  affected_color_bases: string[];
  start_date: string; // ISO date string
  expected_resolution: string | null; // ISO date string
  is_resolved: boolean;
  resolution_notes: string;
  next_steps: string;
}

// Pesanan - entitas inti
export interface Order {
  order_id: string;
  order_date: string; // ISO date string
  customer_name: string;
  contact_person: string;
  whatsapp_number: string;
  fabric_type: FabricType;
  required_meters: number;
  meters_completed: number;
  percent_complete: number;
  num_colors: number;
  colors: ColorDetail[];
  ink_thickness: InkThickness;
  deadline: string; // ISO date string
  is_urgent: boolean;
  weather_sensitive: boolean;
  notes: string;
  status: OrderStatus;
  will_block: boolean;
  likely_blocking: boolean;
  completed_date: string | null;
  expected_completion_date: string | null;
  blocking_incidents: string[]; // ID kejadian
  blocking_reason: string;
  deadline_decision: OrderDecision;
  deadline_decision_date: string | null;
  deadline_decision_notes: string;
  new_deadline: string | null; // ISO date string
  // Field tambahan untuk sampel kain
  fabric_sample_image: string | null; // base64 atau URL data
  // Field untuk sinkronisasi Excel
  unit_price: number | null;
  fabric_name: string | null; // Nama kain dari Excel
  // Riwayat progress harian
  daily_progress_history: DailyProgressRecord[];
}

// Item kerja terjadwal
export interface ScheduledWork {
  order_id: string; // referensi saja, bukan pesanan lengkap
  scheduled_date: string; // ISO date string
  meters_assigned: number;
  uses_overtime: boolean;
  uses_kompor: boolean;
  estimated_hours: number;
  sequence_order: number;
}

// Jadwal harian
export interface DaySchedule {
  date: string; // ISO date string (tanggal saja)
  work_items: ScheduledWork[];
  weather: WeatherCondition;
  overtime_available: boolean;
  regular_capacity_used: number;
  overtime_capacity_used: number;
  remaining_regular_capacity: number;
  remaining_overtime_capacity: number;
}

// Jadwal produksi - output dari scheduler
export interface ProductionSchedule {
  generated_at: string; // ISO date string
  days: DaySchedule[];
  unscheduled_order_ids: string[];
  rejected_order_ids: string[];
  config: SchedulerConfigOutput;
  is_testing_mode: boolean;
  schedule_start_date: string | null;
  summary: ScheduleSummary;
}

export interface SchedulerConfigOutput {
  algorithm: string;
  allow_overtime: boolean;
  weather: WeatherCondition;
  testing_mode: boolean;
}

export interface ScheduleSummary {
  total_days: number;
  total_meters: number;
  total_overtime_meters: number;
  total_kompor_uses: number;
  flagged_orders: FlaggedOrder[];
  orders_needing_decision: number;
  blocked_orders_count: number;
  rejected_orders_count: number;
}

export interface FlaggedOrder {
  order_id: string;
  customer_name: string;
  whatsapp_number: string;
  flags: string[];
  completion_date: string | null;
  expected_completion: string | null;
  deadline: string | null;
  days_until_deadline: number;
  total_meters: number;
  meters_completed: number;
  percent_complete: number;
  notes: string;
  deadline_decision: OrderDecision;
  deadline_decision_notes: string;
}

// Penjelasan prioritas solver
export interface PriorityExplanation {
  order_id: string;
  customer_name: string;
  total_score: number;
  factors: PriorityFactor[];
  rank: number;
}

export interface PriorityFactor {
  name: string;
  score: number;
  weight: number;
  description: string;
}

// Konfigurasi kapasitas
export interface CapacityConfig {
  aggregate_daily_capacity: number; // default 3600m
  overtime_capacity: number; // default 800m
  overtime_min_capacity: number;
  working_days_per_week: number;
  regular_hours_per_day: number;
  overtime_hours_per_day: number;
}

// Input konfigurasi scheduler
export interface SchedulerConfig {
  capacity: CapacityConfig;
  weather_condition: WeatherCondition;
  use_weather_api: boolean;
  weather_api_key: string;
  weather_api_endpoint: string;
  production_location: string;
  allow_overtime: boolean;
  allow_kompor: boolean;
  overtime_penalty_weight: number;
  kompor_penalty_weight: number;
  deadline_weight: number;
  urgent_weight: number;
  color_mix_weight: number;
  num_colors_weight: number;
  size_weight: number;
  blocking_weight: number;
  darkness_weight: number;
  darkness_threshold: number;
  max_scheduling_horizon: number;
  use_cpsat_solver: boolean;
  solver_time_limit: number;
  testing_mode: boolean;
  auto_persist: boolean;
}

// Pengaturan aplikasi
export interface AppSettings {
  weather_condition: WeatherCondition;
  allow_overtime: boolean;
  allow_kompor: boolean;
  testing_mode: boolean;
  use_cpsat_solver: boolean;
  weather_api_key: string;
  production_location: string;
}

// Notifikasi toast
export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

// Model data Excel (DATA_PESANAN.xlsx)
export interface ExcelOrderRow {
  bulan: string | number | null;
  tanggal_order: string | number | null;
  nama: string | null;
  identitas: string | null;
  warna: number | null;
  jumlah_kain: string | null; // Nama kain / jenis kain
  meter: number | null;
  harga_satuan: number | null;
}

// Default configs
export const DEFAULT_CAPACITY_CONFIG: CapacityConfig = {
  aggregate_daily_capacity: 3600,
  overtime_capacity: 800,
  overtime_min_capacity: 400,
  working_days_per_week: 6,
  regular_hours_per_day: 8,
  overtime_hours_per_day: 4,
};

export const DEFAULT_SCHEDULER_CONFIG: SchedulerConfig = {
  capacity: { ...DEFAULT_CAPACITY_CONFIG },
  weather_condition: 'normal',
  use_weather_api: false,
  weather_api_key: '',
  weather_api_endpoint: '',
  production_location: 'Surakarta',
  allow_overtime: true,
  allow_kompor: true,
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
  testing_mode: false,
  auto_persist: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weather_condition: 'normal',
  allow_overtime: true,
  allow_kompor: true,
  testing_mode: false,
  use_cpsat_solver: false,
  weather_api_key: '',
  production_location: 'Surakarta',
};

// Helper untuk membuat pesanan kosong dari Excel
export function createOrderFromExcelRow(row: ExcelOrderRow, index: number): Order {
  const now = new Date().toISOString();
  // Parse tanggal order
  let orderDate = now;
  if (row.tanggal_order) {
    const parsed = new Date(row.tanggal_order as string);
    if (!isNaN(parsed.getTime())) orderDate = parsed.toISOString();
  }
  // Default deadline 14 hari dari tanggal order
  const deadline = new Date(new Date(orderDate).getTime() + 14 * 86400000).toISOString();
  // Parse warna sebagai jumlah warna
  const numColors = row.warna ? Math.max(1, Math.min(10, Number(row.warna))) : 1;
  // Generate warna default
  const colors: ColorDetail[] = [];
  for (let i = 0; i < numColors; i++) {
    colors.push({
      name: `warna_${i + 1}`,
      base_color: 'grey',
      is_white_base: false,
      is_light_variant: false,
      mix_amount: 1,
      darkness_score: 3,
      hex: '#808080',
      rgb: [128, 128, 128],
    });
  }

  return {
    order_id: `ORD-${String(index + 1).padStart(3, '0')}`,
    order_date: orderDate,
    customer_name: row.nama || 'Tanpa Nama',
    contact_person: row.identitas || '',
    whatsapp_number: '',
    fabric_type: 'seragam',
    required_meters: row.meter ? Number(row.meter) : 100,
    meters_completed: 0,
    percent_complete: 0,
    num_colors: numColors,
    colors,
    ink_thickness: 'normal',
    deadline,
    is_urgent: false,
    weather_sensitive: false,
    notes: row.identitas || '',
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
    unit_price: row.harga_satuan ? Number(row.harga_satuan) : null,
    fabric_name: row.jumlah_kain || null,
    daily_progress_history: [],
  };
}
