// ============================================
// Lapisan Persistensi Excel
// Import/Export pesanan dan kejadian sebagai Excel
// Menyelaraskan model data dengan struktur spreadsheet DATA_PESANAN.xlsx
// Tidak lagi menggunakan localStorage sebagai persistensi utama
// ============================================

import * as XLSX from 'xlsx';
import type { Order, Incident } from '@/types';
import { createOrderFromExcelRow } from '@/types';

// === EXPORT: Pesanan ke Excel (format aplikasi internal) ===
export function exportOrdersToExcel(orders: Order[], filename: string = 'batik_orders.xlsx') {
  const data = orders.map(order => ({
    order_id: order.order_id,
    order_date: order.order_date ? new Date(order.order_date).toISOString().split('T')[0] : '',
    customer_name: order.customer_name,
    contact_person: order.contact_person,
    whatsapp_number: order.whatsapp_number,
    fabric_type: order.fabric_type,
    fabric_name: order.fabric_name || '',
    required_meters: order.required_meters,
    meters_completed: order.meters_completed,
    percent_complete: order.percent_complete.toFixed(1),
    status: order.status,
    num_colors: order.num_colors,
    colors: order.colors.map(c => `${c.name}(${c.darkness_score})`).join(', '),
    color_hex: order.colors.map(c => c.hex || '-').join(', '),
    ink_thickness: order.ink_thickness,
    deadline: order.deadline ? new Date(order.deadline).toISOString().split('T')[0] : '',
    is_urgent: order.is_urgent ? 'Ya' : 'Tidak',
    weather_sensitive: order.weather_sensitive ? 'Ya' : 'Tidak',
    notes: order.notes,
    unit_price: order.unit_price ?? '',
    blocking_reason: order.blocking_reason,
    deadline_decision: order.deadline_decision,
    deadline_decision_notes: order.deadline_decision_notes,
    has_sample_image: order.fabric_sample_image ? 'Ya' : 'Tidak',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Pesanan');

  // Sheet petunjuk
  const instructions = [
    { Field: 'meters_completed', Deskripsi: 'Masukkan meter yang sudah selesai (0 sampai required_meters)', Dapat_Diedit: 'Ya' },
    { Field: 'percent_complete', Deskripsi: 'Dihitung otomatis dari meters_completed', Dapat_Diedit: 'Tidak' },
    { Field: 'notes', Deskripsi: 'Tambahkan catatan atau masalah', Dapat_Diedit: 'Ya' },
    { Field: 'deadline_decision', Deskripsi: 'none, push_production, inform_customer, extend_deadline, cancel_order', Dapat_Diedit: 'Ya' },
    { Field: 'deadline_decision_notes', Deskripsi: 'Catatan tentang keputusan yang diambil', Dapat_Diedit: 'Ya' },
    { Field: 'unit_price', Deskripsi: 'Harga satuan per meter (dari Excel asli)', Dapat_Diedit: 'Ya' },
  ];
  const instWs = XLSX.utils.json_to_sheet(instructions);
  XLSX.utils.book_append_sheet(wb, instWs, 'Petunjuk');

  XLSX.writeFile(wb, filename);
}

// === EXPORT: Kejadian ke Excel ===
export function exportIncidentsToExcel(incidents: Incident[], filename: string = 'batik_incidents.xlsx') {
  const data = incidents.map(incident => ({
    incident_id: incident.incident_id,
    incident_type: incident.incident_type,
    description: incident.description,
    affected_fabric_types: incident.affected_fabric_types.join(', '),
    affected_color_bases: incident.affected_color_bases.join(', '),
    start_date: incident.start_date ? new Date(incident.start_date).toISOString().split('T')[0] : '',
    expected_resolution: incident.expected_resolution ? new Date(incident.expected_resolution).toISOString().split('T')[0] : '',
    is_resolved: incident.is_resolved ? 'Ya' : 'Tidak',
    resolution_notes: incident.resolution_notes,
    next_steps: incident.next_steps,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Kejadian');
  XLSX.writeFile(wb, filename);
}

// === EXPORT: Jadwal ke Excel ===
export function exportScheduleToExcel(
  schedule: import('@/types').ProductionSchedule,
  orderMap: Map<string, Order>,
  filename: string = 'batik_schedule.xlsx'
) {
  const data: Record<string, unknown>[] = [];

  for (const day of schedule.days) {
    for (const work of day.work_items) {
      const order = orderMap.get(work.order_id);
      data.push({
        tanggal: day.date,
        order_id: work.order_id,
        pelanggan: order?.customer_name || '',
        meter: work.meters_assigned,
        lembur: work.uses_overtime ? 'Ya' : 'Tidak',
        kompor: work.uses_kompor ? 'Ya' : 'Tidak',
        jam: work.estimated_hours.toFixed(1),
        urutan: work.sequence_order,
      });
    }
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal');
  XLSX.writeFile(wb, filename);
}

// === EXPORT: Pesanan ke format Excel sesuai DATA_PESANAN.xlsx ===
export function exportOrdersToDataPesananFormat(orders: Order[], filename: string = 'DATA_PESANAN_export.xlsx') {
  const data = orders.map(order => ({
    Bulan: new Date(order.order_date).getMonth() + 1,
    'Tanggal Order': new Date(order.order_date).toISOString().split('T')[0],
    Nama: order.customer_name,
    Identitas: order.contact_person || order.notes || '',
    Warna: order.num_colors,
    'Nama Kain': order.fabric_name || order.fabric_type,
    Meter: order.required_meters,
    'Harga Satuan': order.unit_price ?? '',
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'DATA_PESANAN');
  XLSX.writeFile(wb, filename);
}

// === IMPORT: Pesanan dari Excel (format aplikasi internal) ===
export function importOrdersFromExcel(
  file: File,
  existingOrders: Order[]
): Promise<{ updatedOrders: Order[]; errors: string[] }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    const errors: string[] = [];

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        const existingLookup = new Map(existingOrders.map(o => [o.order_id, o]));
        const updatedOrders = [...existingOrders];

        for (const row of rows) {
          const orderId = String(row.order_id || '');
          if (!orderId) {
            errors.push('Baris dilewatkan: order_id kosong');
            continue;
          }

          const existing = existingLookup.get(orderId);
          if (!existing) {
            errors.push(`Pesanan ${orderId}: Tidak ditemukan di data yang ada`);
            continue;
          }

          // Perbarui meters_completed jika ada
          if (row.meters_completed !== undefined) {
            try {
              const meters = Number(row.meters_completed);
              if (!isNaN(meters)) {
                existing.meters_completed = Math.min(meters, existing.required_meters);
                existing.percent_complete = existing.required_meters > 0
                  ? (existing.meters_completed / existing.required_meters) * 100
                  : 0;

                if (existing.meters_completed >= existing.required_meters) {
                  existing.status = 'completed';
                  existing.completed_date = new Date().toISOString();
                  existing.percent_complete = 100;
                } else if (existing.meters_completed > 0) {
                  existing.status = 'in_progress';
                }
              }
            } catch {
              errors.push(`Pesanan ${orderId}: Nilai meters_completed tidak valid`);
            }
          }

          // Perbarui notes
          if (row.notes !== undefined && row.notes !== '') {
            existing.notes = String(row.notes);
          }

          // Perbarui unit_price
          if (row.unit_price !== undefined && row.unit_price !== '') {
            const up = Number(row.unit_price);
            if (!isNaN(up)) existing.unit_price = up;
          }

          // Perbarui deadline decision
          if (row.deadline_decision !== undefined && row.deadline_decision !== '') {
            const decision = String(row.deadline_decision);
            if (['none', 'push_production', 'inform_customer', 'extend_deadline', 'cancel_order'].includes(decision)) {
              existing.deadline_decision = decision as Order['deadline_decision'];
            }
          }

          if (row.deadline_decision_notes !== undefined) {
            existing.deadline_decision_notes = String(row.deadline_decision_notes);
          }
        }

        resolve({ updatedOrders, errors });
      } catch (err) {
        errors.push(`Kesalahan impor: ${err instanceof Error ? err.message : String(err)}`);
        resolve({ updatedOrders: existingOrders, errors });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}

// === IMPORT: DATA_PESANAN.xlsx (format spreadsheet asli) ===
export function importDataPesananFromExcel(file: File): Promise<{ orders: Order[]; errors: string[] }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    const errors: string[] = [];

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });

        const orders: Order[] = [];
        let rowIndex = 0;

        for (const row of rows) {
          // Deteksi header dengan berbagai kemungkinan nama kolom
          const bulan = row['Bulan'] ?? row['bulan'] ?? row['BULAN'] ?? null;
          const tanggalOrder = row['Tanggal Order'] ?? row['tanggal_order'] ?? row['Tanggal'] ?? row['tanggal'] ?? null;
          const nama = row['Nama'] ?? row['nama'] ?? row['NAMA'] ?? null;
          const identitas = row['Identitas'] ?? row['identitas'] ?? row['IDENTITAS'] ?? row['Nama Kain'] ?? null;
          const warna = row['Warna'] ?? row['warna'] ?? row['WARNA'] ?? row['Jumlah Warna'] ?? null;
          const jumlahKain = row['JUMLAH KAIN'] ?? row['jumlah_kain'] ?? row['Jenis Kain'] ?? row['Nama Kain'] ?? null;
          const meter = row['Meter'] ?? row['meter'] ?? row['METER'] ?? row['Jumlah Meter'] ?? null;
          const hargaSatuan = row['Harga Satuan'] ?? row['harga_satuan'] ?? row['HARGA SATUAN'] ?? null;

          // Lewati baris kosong atau header tambahan
          if (!nama && !tanggalOrder && !meter) {
            continue;
          }

          const excelRow: import('@/types').ExcelOrderRow = {
            bulan: bulan as string | number | null,
            tanggal_order: tanggalOrder as string | number | null,
            nama: nama as string | null,
            identitas: identitas as string | null,
            warna: warna ? Number(warna) : null,
            jumlah_kain: jumlahKain as string | null,
            meter: meter ? Number(meter) : null,
            harga_satuan: hargaSatuan ? Number(hargaSatuan) : null,
          };

          // Validasi minimal
          if (!excelRow.nama || isNaN(excelRow.meter || NaN)) {
            errors.push(`Baris ${rowIndex + 1}: Data tidak lengkap (nama/kain/meter kosong)`);
            rowIndex++;
            continue;
          }

          const order = createOrderFromExcelRow(excelRow, orders.length);
          // Override dengan data asli
          order.order_date = excelRow.tanggal_order
            ? new Date(excelRow.tanggal_order as string).toISOString()
            : new Date().toISOString();
          order.unit_price = excelRow.harga_satuan ?? null;
          order.fabric_name = excelRow.jumlah_kain ?? null;
          order.contact_person = excelRow.identitas ?? '';

          orders.push(order);
          rowIndex++;
        }

        resolve({ orders, errors });
      } catch (err) {
        errors.push(`Kesalahan impor DATA_PESANAN: ${err instanceof Error ? err.message : String(err)}`);
        resolve({ orders: [], errors });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}

// === IMPORT: Kejadian dari Excel ===
export function importIncidentsFromExcel(
  file: File,
  existingIncidents: Incident[]
): Promise<{ updatedIncidents: Incident[]; errors: string[] }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    const errors: string[] = [];

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        const existingLookup = new Map(existingIncidents.map(i => [i.incident_id, i]));
        const updatedIncidents = [...existingIncidents];

        for (const row of rows) {
          const incidentId = String(row.incident_id || '');
          if (!incidentId) {
            errors.push('Baris dilewatkan: incident_id kosong');
            continue;
          }

          const existing = existingLookup.get(incidentId);
          if (!existing) {
            errors.push(`Kejadian ${incidentId}: Tidak ditemukan di data yang ada`);
            continue;
          }

          if (row.is_resolved !== undefined) {
            existing.is_resolved = String(row.is_resolved).toLowerCase() === 'ya' || String(row.is_resolved).toLowerCase() === 'yes' || String(row.is_resolved).toLowerCase() === 'true' || row.is_resolved === true;
          }
          if (row.resolution_notes !== undefined) {
            existing.resolution_notes = String(row.resolution_notes);
          }
        }

        resolve({ updatedIncidents, errors });
      } catch (err) {
        errors.push(`Kesalahan impor kejadian: ${err instanceof Error ? err.message : String(err)}`);
        resolve({ updatedIncidents: existingIncidents, errors });
      }
    };

    reader.readAsArrayBuffer(file);
  });
}
