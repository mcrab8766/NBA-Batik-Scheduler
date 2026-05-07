import { useState, useEffect, useRef } from 'react';
import { X, ImageIcon } from 'lucide-react';
import { useAppStore, validateWhatsApp } from '@/lib/store';
import { ColorPicker } from './ColorPicker';
import type { ColorDetail, FabricType, InkThickness } from '@/types';
import { format, addDays } from 'date-fns';

const FABRIC_TYPES: FabricType[] = ['seragam', 'jarik'];
const INK_THICKNESSES: InkThickness[] = ['thin', 'normal', 'thick'];

interface OrderFormDialogProps {
  orderId?: string | null;
}

export function OrderFormDialog({ orderId }: OrderFormDialogProps) {
  const { orders, updateOrder, closeOrderForm, setOrderFabricSample } = useAppStore();
  const existingOrder = orderId ? orders.find(o => o.order_id === orderId) : null;

  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [whatsappError, setWhatsappError] = useState('');
  const [fabricType, setFabricType] = useState<FabricType>('seragam');
  const [fabricName, setFabricName] = useState('');
  const [requiredMeters, setRequiredMeters] = useState(1000);
  const [unitPrice, setUnitPrice] = useState<number | ''>('');
  const [colors, setColors] = useState<ColorDetail[]>([
    { name: 'biru', base_color: 'blue', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 3, hex: '#3366CC', rgb: [51, 102, 204] },
    { name: 'merah', base_color: 'red', is_white_base: false, is_light_variant: false, mix_amount: 1, darkness_score: 3, hex: '#CC3333', rgb: [204, 51, 51] },
  ]);
  const [inkThickness, setInkThickness] = useState<InkThickness>('normal');
  const [deadline, setDeadline] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [weatherSensitive, setWeatherSensitive] = useState(false);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Muat data pesanan yang sudah ada
  useEffect(() => {
    if (existingOrder) {
      setCustomerName(existingOrder.customer_name);
      setContactPerson(existingOrder.contact_person);
      setWhatsapp(existingOrder.whatsapp_number);
      setFabricType(existingOrder.fabric_type);
      setFabricName(existingOrder.fabric_name || '');
      setRequiredMeters(existingOrder.required_meters);
      setUnitPrice(existingOrder.unit_price ?? '');
      setColors(existingOrder.colors.length > 0 ? existingOrder.colors : colors);
      setInkThickness(existingOrder.ink_thickness);
      setDeadline(existingOrder.deadline ? format(new Date(existingOrder.deadline), 'yyyy-MM-dd') : '');
      setIsUrgent(existingOrder.is_urgent);
      setWeatherSensitive(existingOrder.weather_sensitive);
      setNotes(existingOrder.notes);
      setImagePreview(existingOrder.fabric_sample_image);
    }
  }, [existingOrder]);

  // Validasi WhatsApp
  useEffect(() => {
    if (whatsapp) {
      const result = validateWhatsApp(whatsapp);
      setWhatsappError(result.error || '');
    } else {
      setWhatsappError('');
    }
  }, [whatsapp]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!customerName.trim()) {
      newErrors.customerName = 'Nama pelanggan wajib diisi';
    }
    if (requiredMeters <= 0) {
      newErrors.requiredMeters = 'Meter yang dibutuhkan harus lebih dari 0';
    }
    if (colors.length === 0) {
      newErrors.colors = 'Minimal 1 warna diperlukan';
    }
    if (!deadline) {
      newErrors.deadline = 'Deadline wajib diisi';
    } else {
      const deadlineDate = new Date(deadline);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (deadlineDate < today) {
        newErrors.deadline = 'Deadline tidak boleh di masa lalu';
      }
    }
    if (whatsappError) {
      newErrors.whatsapp = whatsappError;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrors(prev => ({ ...prev, image: 'File harus berupa gambar' }));
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrors(prev => ({ ...prev, image: 'Ukuran gambar maksimal 2MB' }));
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setImagePreview(result);
      setErrors(prev => { const n = { ...prev }; delete n.image; return n; });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const whatsappResult = validateWhatsApp(whatsapp);
    const normalizedWhatsapp = whatsappResult.normalized;

    // Hitung ketebalan tinta otomatis dari warna
    const totalDarkness = colors.reduce((s, c) => s + c.darkness_score, 0);
    const avgDarkness = colors.length ? totalDarkness / colors.length : 2;
    let autoInk: InkThickness = 'normal';
    if (avgDarkness >= 4) autoInk = 'thick';
    else if (avgDarkness <= 2) autoInk = 'thin';
    const finalInk = inkThickness !== 'normal' ? inkThickness : autoInk;

    const orderData = {
      customer_name: customerName.trim(),
      contact_person: contactPerson.trim(),
      whatsapp_number: normalizedWhatsapp,
      fabric_type: fabricType,
      fabric_name: fabricName.trim() || null,
      required_meters: requiredMeters,
      meters_completed: 0,
      num_colors: colors.length,
      colors,
      ink_thickness: finalInk,
      deadline: new Date(deadline).toISOString(),
      is_urgent: isUrgent,
      weather_sensitive: weatherSensitive,
      notes: notes.trim(),
      unit_price: unitPrice !== '' ? Number(unitPrice) : null,
    };

    if (existingOrder) {
      updateOrder(existingOrder.order_id, orderData);
      // Update gambar secara terpisah jika berubah
      if (imagePreview !== existingOrder.fabric_sample_image) {
        setOrderFabricSample(existingOrder.order_id, imagePreview);
      }
    } else {
      // Untuk pesanan baru, perlu addOrder terlebih dahulu, lalu set gambar
      const tempAdd = useAppStore.getState().addOrder;
      tempAdd(orderData);
      // Dapatkan pesanan terakhir yang ditambahkan
      setTimeout(() => {
        const latest = useAppStore.getState().orders[useAppStore.getState().orders.length - 1];
        if (latest && imagePreview) {
          setOrderFabricSample(latest.order_id, imagePreview);
        }
      }, 0);
    }
    closeOrderForm();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end animate-fade-in">
      {/* Latar belakang */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={closeOrderForm}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg h-full overflow-y-auto bg-[var(--bg-body)] border-l border-[var(--border-color)] animate-slide-in-right">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[var(--bg-body)] border-b border-[var(--border-color)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {existingOrder ? `Edit Pesanan ${existingOrder.order_id}` : 'Pesanan Baru'}
          </h2>
          <button
            onClick={closeOrderForm}
            className="p-1.5 hover:bg-[var(--bg-input)] rounded transition-colors"
          >
            <X className="w-5 h-5 text-[var(--text-secondary)]" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Nama Pelanggan */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nama Pelanggan <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Masukkan nama pelanggan"
              className={`w-full ${errors.customerName ? 'border-red-500' : ''}`}
            />
            {errors.customerName && <p className="text-xs text-red-400 mt-1">{errors.customerName}</p>}
          </div>

          {/* Contact Person */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Kontak Person</label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="Masukkan nama kontak person"
              className="w-full"
            />
          </div>

          {/* WhatsApp */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Nomor WhatsApp</label>
            <input
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="08... atau +62..."
              className={`w-full ${whatsappError ? 'border-red-500' : whatsapp && !whatsappError ? 'border-emerald-500' : ''}`}
            />
            {whatsappError && <p className="text-xs text-red-400 mt-1">{whatsappError}</p>}
            {whatsapp && !whatsappError && (
              <p className="text-xs text-emerald-400 mt-1">
                {validateWhatsApp(whatsapp).normalized}
              </p>
            )}
          </div>

          {/* Tipe Kain */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Jenis Kain <span className="text-red-400">*</span>
            </label>
            <select
              value={fabricType}
              onChange={(e) => setFabricType(e.target.value as FabricType)}
              className="w-full"
            >
              {FABRIC_TYPES.map(t => (
                <option key={t} value={t}>{t === 'seragam' ? 'Seragam' : 'Jarik'}</option>
              ))}
            </select>
          </div>

          {/* Nama Kain (dari Excel) */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nama Kain <span className="text-[var(--text-muted)] font-normal">(opsional, dari Excel)</span>
            </label>
            <input
              type="text"
              value={fabricName}
              onChange={(e) => setFabricName(e.target.value)}
              placeholder="Contoh: Prima A, Dobby, Poplin..."
              className="w-full"
            />
          </div>

          {/* Meter yang Dibutuhkan */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Meter yang Dibutuhkan <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              step={100}
              value={requiredMeters}
              onChange={(e) => setRequiredMeters(Number(e.target.value))}
              className={`w-full ${errors.requiredMeters ? 'border-red-500' : ''}`}
            />
            {errors.requiredMeters && <p className="text-xs text-red-400 mt-1">{errors.requiredMeters}</p>}
          </div>

          {/* Harga Satuan */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Harga Satuan per Meter <span className="text-[var(--text-muted)] font-normal">(opsional)</span>
            </label>
            <input
              type="number"
              min={0}
              step={100}
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder="Masukkan harga per meter..."
              className="w-full"
            />
          </div>

          {/* Warna */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Warna <span className="text-red-400">*</span>
            </label>
            <ColorPicker colors={colors} onChange={setColors} />
            {errors.colors && <p className="text-xs text-red-400 mt-1">{errors.colors}</p>}
          </div>

          {/* Ketebalan Tinta */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Ketebalan Tinta <span className="text-[var(--text-muted)] font-normal">(otomatis dari warna)</span>
            </label>
            <select
              value={inkThickness}
              onChange={(e) => setInkThickness(e.target.value as InkThickness)}
              className="w-full"
            >
              {INK_THICKNESSES.map(t => (
                <option key={t} value={t}>
                  {t === 'thin' ? 'Tipis' : t === 'thick' ? 'Tebal' : 'Normal'}
                </option>
              ))}
            </select>
          </div>

          {/* Deadline */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Deadline <span className="text-red-400">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                min={format(new Date(), 'yyyy-MM-dd')}
                className={`flex-1 ${errors.deadline ? 'border-red-500' : ''}`}
              />
              <button
                onClick={() => setDeadline(format(addDays(new Date(), 10), 'yyyy-MM-dd'))}
                className="px-3 py-2 bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-secondary)] transition-colors whitespace-nowrap"
              >
                +10 Hari
              </button>
            </div>
            {errors.deadline && <p className="text-xs text-red-400 mt-1">{errors.deadline}</p>}
          </div>

          {/* Checkbox */}
          <div className="flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(e) => setIsUrgent(e.target.checked)}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[var(--text-primary)]">DARURAT</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={weatherSensitive}
                onChange={(e) => setWeatherSensitive(e.target.checked)}
                className="w-4 h-4 accent-[#0D6EFD]"
              />
              <span className="text-sm text-[var(--text-primary)]">Sensitif Cuaca</span>
            </label>
          </div>

          {/* Sampel Gambar Kain */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Sampel Gambar Kain <span className="text-[var(--text-muted)] font-normal">(opsional, maks 2MB)</span>
            </label>
            <div className="space-y-2">
              {imagePreview ? (
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Sampel kain"
                    className="w-32 h-32 object-cover border border-[var(--border-color)]"
                  />
                  <button
                    onClick={handleRemoveImage}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-32 h-32 border-2 border-dashed border-[var(--border-color)] hover:border-[#0D6EFD] flex flex-col items-center justify-center gap-1 text-[var(--text-muted)] hover:text-[#0D6EFD] transition-colors"
                >
                  <ImageIcon className="w-6 h-6" />
                  <span className="text-[10px]">Unggah Gambar</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              {errors.image && <p className="text-xs text-red-400">{errors.image}</p>}
            </div>
          </div>

          {/* Catatan */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Catatan</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan tambahan..."
              rows={3}
              className="w-full resize-none"
            />
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              onClick={handleSubmit}
              className="w-full py-2.5 bg-[#0D6EFD] hover:bg-[#0b5ed7] text-white font-medium text-sm transition-colors"
            >
              {existingOrder ? 'Simpan Perubahan' : 'Buat Pesanan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
