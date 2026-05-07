// ============================================
// Heuristic Scheduler - Fungsi Murni
// Memperbaiki SEMUA bug kritis dari Python asli:
// 1. TIDAK PERNAH mengubah pesanan sumber (menggunakan Map remainingMeters)
// 2. Melewatkan akhir pekan (hari kerja yang benar)
// 3. Menggunakan kondisi cuaca dengan benar
// 4. Pesanan immutable - menghitung jadwal segar
// 5. Kejadian selalu diproses untuk alasan blokir
// 6. Penjelasan prioritas untuk transparansi solver
// 7. Flagged orders tetap konsisten saat deadline diperpanjang
// ============================================

import {
  type Order,
  type Incident,
  type ProductionSchedule,
  type DaySchedule,
  type ScheduledWork,
  type SchedulerConfig,
  type ScheduleSummary,
  type FlaggedOrder,
  type SchedulerConfigOutput,
  type PriorityExplanation,
  type PriorityFactor,
  DEFAULT_SCHEDULER_CONFIG,
} from '@/types';

import { format, addDays, differenceInDays, parseISO, isWeekend as dateFnsIsWeekend } from 'date-fns';

// --- Fungsi utilitas murni ---

function isWeekend(date: Date): boolean {
  return dateFnsIsWeekend(date);
}

function getNextWorkingDay(date: Date): Date {
  let next = addDays(date, 1);
  while (isWeekend(next)) {
    next = addDays(next, 1);
  }
  return next;
}

function addWorkingDays(date: Date, days: number): Date {
  let result = new Date(date);
  for (let i = 0; i < days; i++) {
    result = getNextWorkingDay(result);
  }
  return result;
}

function getBaseColors(colors: Order['colors']): string[] {
  return [...new Set(colors.map(c => c.base_color))];
}

function getAverageDarknessScore(colors: Order['colors']): number {
  if (!colors.length) return 0;
  return colors.reduce((sum, c) => sum + c.darkness_score, 0) / colors.length;
}

function hasWhiteBase(colors: Order['colors']): boolean {
  return colors.some(c => c.is_white_base);
}

function getRemainingMeters(order: Order): number {
  return Math.max(0, order.required_meters - order.meters_completed);
}

function daysUntilDeadline(order: Order, fromDate: Date): number {
  const deadline = parseISO(order.deadline);
  return differenceInDays(deadline, fromDate);
}

function isBlockedByIncidents(order: Order, incidents: Incident[]): { blocked: boolean; reasons: string[]; incidentIds: string[] } {
  const activeIncidents = incidents.filter(i => !i.is_resolved);
  const blockingIds: string[] = [];
  const reasons: string[] = [];

  for (const incident of activeIncidents) {
    let affects = true;

    // Cek filter tipe kain
    if (incident.affected_fabric_types.length > 0) {
      if (!incident.affected_fabric_types.includes(order.fabric_type)) {
        affects = false;
      }
    }

    // Cek filter dasar warna
    if (affects && incident.affected_color_bases.length > 0) {
      const orderBases = new Set(getBaseColors(order.colors));
      const incidentBases = new Set(incident.affected_color_bases);
      const hasOverlap = [...orderBases].some(b => incidentBases.has(b));
      if (!hasOverlap) {
        affects = false;
      }
    }

    if (affects) {
      blockingIds.push(incident.incident_id);
      reasons.push(`${incident.incident_type}: ${incident.description}${incident.next_steps ? ` | Langkah selanjutnya: ${incident.next_steps}` : ''}${incident.expected_resolution ? ` | Perkiraan selesai: ${incident.expected_resolution}` : ''}`);
    }
  }

  return { blocked: blockingIds.length > 0, reasons, incidentIds: blockingIds };
}

// --- Perhitungan prioritas dengan penjelasan ---

interface PriorityInput {
  order: Order;
  config: SchedulerConfig;
  currentDate: Date;
  previousColors: Set<string>;
}

function calculatePriority({ order, config, currentDate, previousColors }: PriorityInput): { score: number; factors: PriorityFactor[] } {
  let score = 0;
  const factors: PriorityFactor[] = [];

  // 1. Flag URGENT (prioritas tertinggi)
  const urgentScore = order.is_urgent ? 1000.0 * config.urgent_weight : 0;
  if (urgentScore > 0) {
    factors.push({
      name: 'Pesanan Darurat',
      score: urgentScore,
      weight: config.urgent_weight,
      description: 'Pesanan ditandai sebagai DARURAT, mendapat prioritas tertinggi',
    });
  }
  score += urgentScore;

  // 2. Kedekatan deadline
  const daysUntil = daysUntilDeadline(order, currentDate);
  let deadlineScore = 0;
  if (daysUntil < 0) {
    deadlineScore = 500.0;
    factors.push({ name: 'Deadline Lewat', score: deadlineScore, weight: 1, description: `Deadline sudah lewat ${Math.abs(daysUntil)} hari` });
  } else if (daysUntil < 3) {
    deadlineScore = 200.0 * config.deadline_weight;
    factors.push({ name: 'Deadline Dekat (<3 hari)', score: deadlineScore, weight: config.deadline_weight, description: `Tersisa ${daysUntil} hari menuju deadline` });
  } else if (daysUntil < 7) {
    deadlineScore = 100.0 * config.deadline_weight;
    factors.push({ name: 'Deadline Minggu Ini', score: deadlineScore, weight: config.deadline_weight, description: `Tersisa ${daysUntil} hari menuju deadline` });
  } else {
    deadlineScore = 50.0 * config.deadline_weight;
    factors.push({ name: 'Deadline Normal', score: deadlineScore, weight: config.deadline_weight, description: `Tersisa ${daysUntil} hari menuju deadline` });
  }
  score += deadlineScore;

  // 3. Jumlah warna
  const colorScore = order.num_colors * 10.0 * config.num_colors_weight;
  factors.push({ name: 'Jumlah Warna', score: colorScore, weight: config.num_colors_weight, description: `${order.num_colors} warna memerlukan setup tambahan` });
  score += colorScore;

  // 4. Efisiensi campuran warna
  const orderBaseColors = new Set(getBaseColors(order.colors));
  const sharedColors = [...orderBaseColors].filter(c => previousColors.has(c));
  const mixScore = sharedColors.length > 0 ? sharedColors.length * 5.0 * config.color_mix_weight : 0;
  if (mixScore > 0) {
    factors.push({ name: 'Efisiensi Campuran Warna', score: mixScore, weight: config.color_mix_weight, description: `Berbagi ${sharedColors.length} dasar warna dengan pesanan hari yang sama` });
  }
  score += mixScore;

  // 5. Ukuran pesanan
  const sizeFactor = getRemainingMeters(order) / 1000.0;
  const sizeScore = sizeFactor * config.size_weight;
  factors.push({ name: 'Ukuran Pesanan', score: sizeScore, weight: config.size_weight, description: `${getRemainingMeters(order)}m tersisa (skor: ${sizeFactor.toFixed(2)})` });
  score += sizeScore;

  // 6. Risiko blokir
  const blockScore = order.will_block ? 30.0 * config.blocking_weight : 0;
  if (blockScore > 0) {
    factors.push({ name: 'Risiko Blokir', score: blockScore, weight: config.blocking_weight, description: 'Pesanan berisiko memblokir mesin karena ketebalan tinta' });
  }
  score += blockScore;

  // 7. Skor kegelapan
  const avgDarkness = getAverageDarknessScore(order.colors);
  const darkScore = avgDarkness > config.darkness_threshold ? 25.0 * config.darkness_weight : 0;
  if (darkScore > 0) {
    factors.push({ name: 'Kegelapan Tinggi', score: darkScore, weight: config.darkness_weight, description: `Rata-rata kegelapan ${avgDarkness.toFixed(1)} melebihi ambang ${config.darkness_threshold}` });
  }
  score += darkScore;

  // 8. Sensitivitas cuaca
  const weatherScore = config.weather_condition === 'cloudy' && hasWhiteBase(order.colors) ? 20.0 : 0;
  if (weatherScore > 0) {
    factors.push({ name: 'Sensitivitas Cuaca', score: weatherScore, weight: 1, description: 'Cuaca mendung + dasar putih memerlukan perhatian khusus' });
  }
  score += weatherScore;

  // 9. Blokir eksternal (penalti)
  const incidentPenalty = order.blocking_incidents.length > 0 ? -200.0 : 0;
  if (incidentPenalty < 0) {
    factors.push({ name: 'Blokir Kejadian', score: incidentPenalty, weight: 1, description: `Diblokir oleh ${order.blocking_incidents.length} kejadian aktif` });
  }
  score += incidentPenalty;

  // 10. Waktu kedatangan (FIFO)
  const orderDate = parseISO(order.order_date);
  const daysSinceOrder = differenceInDays(currentDate, orderDate);
  const fifoScore = daysSinceOrder > 0 ? Math.min(daysSinceOrder * 2.0, 20.0) : 0;
  if (fifoScore > 0) {
    factors.push({ name: 'Waktu Tunggu (FIFO)', score: fifoScore, weight: 1, description: `Pesanan sudah menunggu ${daysSinceOrder} hari` });
  }
  score += fifoScore;

  return { score, factors };
}

// Fungsi publik untuk menghasilkan penjelasan prioritas
export function generatePriorityExplanations(
  orders: Order[],
  config: SchedulerConfig = DEFAULT_SCHEDULER_CONFIG
): PriorityExplanation[] {
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);

  const explanations: PriorityExplanation[] = [];
  const previousColors = new Set<string>();

  for (const order of orders) {
    const { score, factors } = calculatePriority({ order, config, currentDate: startDate, previousColors });
    explanations.push({
      order_id: order.order_id,
      customer_name: order.customer_name,
      total_score: score,
      factors: factors.sort((a, b) => b.score - a.score),
      rank: 0,
    });
  }

  // Urutkan dan tentukan peringkat
  explanations.sort((a, b) => b.total_score - a.total_score);
  explanations.forEach((e, i) => { e.rank = i + 1; });

  return explanations;
}

// --- Estimasi jam ---

function estimateHours(meters: number, order: Order): number {
  const baseRate = 450.0;
  const colorFactor = 1.0 + (order.num_colors - 1) * 0.1;

  let thicknessFactor = 1.0;
  if (order.ink_thickness === 'thick') thicknessFactor = 1.2;
  else if (order.ink_thickness === 'thin') thicknessFactor = 0.9;

  const avgDarkness = getAverageDarknessScore(order.colors);
  const darknessFactor = 1.0 + (avgDarkness - 2) * 0.05;

  const adjustedRate = baseRate / (colorFactor * thicknessFactor * darknessFactor);
  return meters / adjustedRate;
}

// --- Fungsi penjadwalan utama (MURNI - tidak pernah mengubah input) ---

export function generateSchedule(
  orders: Order[],
  incidents: Incident[],
  config: SchedulerConfig = DEFAULT_SCHEDULER_CONFIG
): ProductionSchedule {
  // Tentukan tanggal mulai
  let startDate: Date;
  if (config.testing_mode) {
    startDate = new Date();
  } else {
    startDate = addDays(new Date(), 1);
  }
  startDate.setHours(0, 0, 0, 0);

  // Lewatkan akhir pekan jika tanggal mulai adalah akhir pekan
  while (isWeekend(startDate)) {
    startDate = addDays(startDate, 1);
  }

  const configOutput: SchedulerConfigOutput = {
    algorithm: 'heuristic_priority_score',
    allow_overtime: config.allow_overtime,
    weather: config.weather_condition,
    testing_mode: config.testing_mode,
  };

  // Lacak meter tersisa secara internal - TIDAK PERNAH mengubah pesanan sumber
  const remainingMeters = new Map<string, number>();
  for (const order of orders) {
    remainingMeters.set(order.order_id, getRemainingMeters(order));
  }

  // Periksa kejadian terhadap pesanan
  const blockedOrderIds: string[] = [];
  const blockedReasons = new Map<string, string>();
  const unblockedOrders: Order[] = [];

  for (const order of orders) {
    const { blocked, reasons } = isBlockedByIncidents(order, incidents);
    if (blocked) {
      blockedOrderIds.push(order.order_id);
      blockedReasons.set(order.order_id, reasons.join('; '));
    } else {
      unblockedOrders.push(order);
    }
  }

  // Filter pesanan aktif (pending atau in_progress)
  const activeOrders = unblockedOrders.filter(
    o => o.status === 'pending' || o.status === 'in_progress'
  );

  // Pisahkan pesanan darurat
  const urgentOrders = activeOrders.filter(o => o.is_urgent);
  const regularOrders = activeOrders.filter(o => !o.is_urgent);

  // Periksa apakah pesanan darurat dapat ditampung
  const acceptedUrgent: Order[] = [];
  const rejectedOrderIds: string[] = [];

  for (const urgentOrder of urgentOrders) {
    const dailyCapacity = config.capacity.aggregate_daily_capacity;
    const overtimeCapacity = config.allow_overtime ? config.capacity.overtime_capacity : 0;
    const total3DayCapacity = 3 * (dailyCapacity + overtimeCapacity);

    if (getRemainingMeters(urgentOrder) <= total3DayCapacity) {
      acceptedUrgent.push(urgentOrder);
    } else {
      rejectedOrderIds.push(urgentOrder.order_id);
    }
  }

  const allOrdersToSchedule = [...acceptedUrgent, ...regularOrders];

  // Jadwalkan pesanan
  const days: DaySchedule[] = [];
  let currentDate = new Date(startDate);
  const maxDate = addWorkingDays(startDate, config.max_scheduling_horizon);
  const ordersToSchedule = [...allOrdersToSchedule];
  const scheduledOrderIds = new Set<string>();

  while (ordersToSchedule.length > 0 && currentDate <= maxDate) {
    // Lewatkan akhir pekan
    if (isWeekend(currentDate)) {
      currentDate = addDays(currentDate, 1);
      continue;
    }

    const daySchedule = createDaySchedule(currentDate, config);
    const currentDayColors = new Set<string>();

    // Urutkan pesanan berdasarkan prioritas
    const sortedOrders = sortByPriority(ordersToSchedule, config, currentDate, currentDayColors);

    const ordersCompleted: Order[] = [];

    for (const order of sortedOrders) {
      const remaining = remainingMeters.get(order.order_id) ?? 0;
      if (remaining <= 0) {
        ordersCompleted.push(order);
        scheduledOrderIds.add(order.order_id);
        continue;
      }

      const regularCapacity = daySchedule.remaining_regular_capacity;
      const avgDarkness = getAverageDarknessScore(order.colors);

      const canUseOvertime =
        !order.will_block &&
        avgDarkness < config.darkness_threshold &&
        config.allow_overtime &&
        daySchedule.overtime_available;

      const overtimeCapacity = canUseOvertime ? daySchedule.remaining_overtime_capacity : 0;

      const needsKompor =
        order.is_urgent &&
        config.weather_condition !== 'normal' &&
        order.weather_sensitive &&
        config.allow_kompor;

      const totalAvailable = regularCapacity + overtimeCapacity;

      if (remaining <= totalAvailable) {
        // Pesanan dapat diselesaikan hari ini
        const metersInRegular = Math.min(remaining, regularCapacity);
        let remainingAfterRegular = remaining - metersInRegular;

        const metersInOvertime =
          remainingAfterRegular > 0 && canUseOvertime
            ? Math.min(remainingAfterRegular, overtimeCapacity)
            : 0;

        if (metersInRegular > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInRegular,
            uses_overtime: false,
            uses_kompor: false,
            estimated_hours: estimateHours(metersInRegular, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.regular_capacity_used += metersInRegular;
          daySchedule.remaining_regular_capacity -= metersInRegular;
        }

        if (metersInOvertime > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInOvertime,
            uses_overtime: true,
            uses_kompor: needsKompor,
            estimated_hours: estimateHours(metersInOvertime, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.overtime_capacity_used += metersInOvertime;
          daySchedule.remaining_overtime_capacity -= metersInOvertime;
        }

        remainingMeters.set(order.order_id, 0);
        ordersCompleted.push(order);
        scheduledOrderIds.add(order.order_id);
        for (const bc of getBaseColors(order.colors)) currentDayColors.add(bc);
      } else {
        // Pesanan terlalu besar - jadwalkan sebisa mungkin
        const metersInRegular = regularCapacity;
        let remainingAfterRegular = remaining - metersInRegular;

        const metersInOvertime =
          canUseOvertime ? Math.min(remainingAfterRegular, overtimeCapacity) : 0;
        remainingAfterRegular -= metersInOvertime;

        if (metersInRegular > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInRegular,
            uses_overtime: false,
            uses_kompor: false,
            estimated_hours: estimateHours(metersInRegular, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.regular_capacity_used += metersInRegular;
          daySchedule.remaining_regular_capacity -= metersInRegular;
        }

        if (metersInOvertime > 0) {
          const work: ScheduledWork = {
            order_id: order.order_id,
            scheduled_date: format(currentDate, 'yyyy-MM-dd'),
            meters_assigned: metersInOvertime,
            uses_overtime: true,
            uses_kompor: needsKompor,
            estimated_hours: estimateHours(metersInOvertime, order),
            sequence_order: daySchedule.work_items.length + 1,
          };
          daySchedule.work_items.push(work);
          daySchedule.overtime_capacity_used += metersInOvertime;
          daySchedule.remaining_overtime_capacity -= metersInOvertime;
        }

        remainingMeters.set(order.order_id, remainingAfterRegular);
        for (const bc of getBaseColors(order.colors)) currentDayColors.add(bc);
      }
    }

    // Hapus pesanan yang selesai dari antrian penjadwalan
    for (const completed of ordersCompleted) {
      const idx = ordersToSchedule.findIndex(o => o.order_id === completed.order_id);
      if (idx !== -1) {
        ordersToSchedule.splice(idx, 1);
      }
    }

    if (daySchedule.work_items.length > 0) {
      days.push(daySchedule);
    }

    currentDate = addDays(currentDate, 1);
  }

  // Pesanan yang tidak dapat dijadwalkan
  const unscheduledOrderIds: string[] = [];
  for (const order of ordersToSchedule) {
    unscheduledOrderIds.push(order.order_id);
  }
  // Tambahkan pesanan yang diblokir
  for (const bid of blockedOrderIds) {
    if (!unscheduledOrderIds.includes(bid)) {
      unscheduledOrderIds.push(bid);
    }
  }

  // Hitung ringkasan
  const summary = computeSummary(days, orders, unscheduledOrderIds, rejectedOrderIds, blockedReasons);

  const schedule: ProductionSchedule = {
    generated_at: new Date().toISOString(),
    days,
    unscheduled_order_ids: unscheduledOrderIds,
    rejected_order_ids: rejectedOrderIds,
    config: configOutput,
    is_testing_mode: config.testing_mode,
    schedule_start_date: format(startDate, 'yyyy-MM-dd'),
    summary,
  };

  return schedule;
}

// --- Fungsi helper ---

function createDaySchedule(date: Date, config: SchedulerConfig): DaySchedule {
  return {
    date: format(date, 'yyyy-MM-dd'),
    work_items: [],
    weather: config.weather_condition,
    overtime_available: config.allow_overtime,
    regular_capacity_used: 0,
    overtime_capacity_used: 0,
    remaining_regular_capacity: config.capacity.aggregate_daily_capacity,
    remaining_overtime_capacity: config.allow_overtime ? config.capacity.overtime_capacity : 0,
  };
}

function sortByPriority(
  orders: Order[],
  config: SchedulerConfig,
  currentDate: Date,
  previousColors: Set<string>
): Order[] {
  return [...orders].sort((a, b) => {
    const { score: priorityA } = calculatePriority({ order: a, config, currentDate, previousColors });
    const { score: priorityB } = calculatePriority({ order: b, config, currentDate, previousColors });

    if (priorityB !== priorityA) {
      return priorityB - priorityA; // Prioritas lebih tinggi dulu
    }

    // Tie-breaker: tanggal pesanan
    const dateA = parseISO(a.order_date);
    const dateB = parseISO(b.order_date);
    return dateA.getTime() - dateB.getTime();
  });
}

function computeSummary(
  days: DaySchedule[],
  allOrders: Order[],
  unscheduledIds: string[],
  rejectedIds: string[],
  blockedReasons: Map<string, string>
): ScheduleSummary {
  const totalMeters = days.reduce((sum, d) => sum + d.regular_capacity_used + d.overtime_capacity_used, 0);
  const totalOvertimeMeters = days.reduce((sum, d) => sum + d.overtime_capacity_used, 0);
  const totalKomporUses = days.reduce(
    (sum, d) => sum + d.work_items.filter(w => w.uses_kompor).length,
    0
  );

  // Buat lookup pesanan
  const orderMap = new Map(allOrders.map(o => [o.order_id, o]));

  // Hitung flagged orders
  const flaggedOrders: FlaggedOrder[] = [];
  const processedOrderIds = new Set<string>();

  for (const day of days) {
    for (const work of day.work_items) {
      if (processedOrderIds.has(work.order_id)) continue;
      processedOrderIds.add(work.order_id);

      const order = orderMap.get(work.order_id);
      if (!order) continue;

      const flags: string[] = [];

      // Cek apakah melebihi target 10 hari
      const orderDate = parseISO(order.order_date);
      const targetDate = addDays(orderDate, 10);

      // Cari tanggal selesai untuk pesanan ini
      let completionDate: Date | null = null;
      for (const d of days) {
        for (const w of d.work_items) {
          if (w.order_id === order.order_id) {
            const workDate = parseISO(w.scheduled_date);
            if (!completionDate || workDate > completionDate) {
              completionDate = workDate;
            }
          }
        }
      }

      if (completionDate && completionDate > targetDate) {
        const daysOver = differenceInDays(completionDate, targetDate);
        flags.push(`Melebihi target 10 hari sebesar ${daysOver} hari`);
      }

      // Cek kedekatan deadline
      const daysUntil = daysUntilDeadline(order, new Date());
      if (daysUntil <= 2 && order.status !== 'completed' && order.status !== 'cancelled') {
        flags.push('Mendekati deadline - keputusan diperlukan');
      }

      if (work.uses_overtime) {
        flags.push('Menggunakan lembur');
      }

      if (work.uses_kompor) {
        flags.push('Menggunakan kompor - penalti kualitas');
      }

      // Cek pemblokiran
      if (blockedReasons.has(order.order_id)) {
        flags.push(`Diblokir: ${blockedReasons.get(order.order_id)}`);
      }

      if (flags.length > 0) {
        flaggedOrders.push({
          order_id: order.order_id,
          customer_name: order.customer_name,
          whatsapp_number: order.whatsapp_number,
          flags,
          completion_date: completionDate ? format(completionDate, 'yyyy-MM-dd') : null,
          expected_completion: completionDate ? format(completionDate, 'yyyy-MM-dd') : null,
          // Gunakan new_deadline jika ada, jika tidak gunakan deadline asli
          deadline: order.new_deadline || order.deadline,
          days_until_deadline: daysUntil,
          total_meters: order.required_meters,
          meters_completed: order.meters_completed,
          percent_complete: order.percent_complete,
          notes: order.notes,
          deadline_decision: order.deadline_decision,
          deadline_decision_notes: order.deadline_decision_notes,
        });
      }
    }
  }

  // Juga tambahkan pesanan yang diblokir tapi tidak masuk ke work_items
  for (const blockedId of unscheduledIds) {
    if (processedOrderIds.has(blockedId)) continue;
    const order = orderMap.get(blockedId);
    if (!order) continue;
    const flags: string[] = [];
    if (blockedReasons.has(blockedId)) {
      flags.push(`Diblokir: ${blockedReasons.get(blockedId)}`);
    }
    const daysUntil = daysUntilDeadline(order, new Date());
    if (daysUntil <= 2 && order.status !== 'completed' && order.status !== 'cancelled') {
      flags.push('Mendekati deadline - keputusan diperlukan');
    }
    if (flags.length > 0) {
      flaggedOrders.push({
        order_id: order.order_id,
        customer_name: order.customer_name,
        whatsapp_number: order.whatsapp_number,
        flags,
        completion_date: null,
        expected_completion: null,
        deadline: order.new_deadline || order.deadline,
        days_until_deadline: daysUntil,
        total_meters: order.required_meters,
        meters_completed: order.meters_completed,
        percent_complete: order.percent_complete,
        notes: order.notes,
        deadline_decision: order.deadline_decision,
        deadline_decision_notes: order.deadline_decision_notes,
      });
    }
  }

  // Pesanan yang memerlukan keputusan
  let ordersNeedingDecision = 0;
  for (const order of allOrders) {
    const daysUntil = daysUntilDeadline(order, new Date());
    if (
      daysUntil <= 2 &&
      order.deadline_decision === 'none' &&
      order.status !== 'completed' &&
      order.status !== 'cancelled'
    ) {
      ordersNeedingDecision++;
    }
  }

  return {
    total_days: days.length,
    total_meters: totalMeters,
    total_overtime_meters: totalOvertimeMeters,
    total_kompor_uses: totalKomporUses,
    flagged_orders: flaggedOrders,
    orders_needing_decision: ordersNeedingDecision,
    blocked_orders_count: unscheduledIds.length - rejectedIds.length,
    rejected_orders_count: rejectedIds.length,
  };
}
