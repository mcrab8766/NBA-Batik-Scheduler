import { useState, useCallback, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import type { ColorDetail } from '@/types';

interface ColorPickerProps {
  colors: ColorDetail[];
  onChange: (colors: ColorDetail[]) => void;
}

// Hasilkan nama warna dari HSV
function getColorName(h: number, s: number, v: number): string {
  if (v < 0.15) return 'hitam';
  if (v > 0.9 && s < 0.1) return 'putih';
  if (s < 0.15) return v > 0.7 ? 'abu_muda' : v > 0.4 ? 'abu' : 'abu_tua';

  const hueNames: [number, string][] = [
    [0.03, 'merah'], [0.08, 'oranye'], [0.14, 'kuning'],
    [0.22, 'limau'], [0.35, 'hijau'], [0.45, 'biru_laut'],
    [0.55, 'sian'], [0.65, 'biru'], [0.78, 'ungu'],
    [0.88, 'magenta'], [0.95, 'merah_muda'], [1.0, 'merah'],
  ];

  let baseName = 'tidak_diketahui';
  for (const [threshold, name] of hueNames) {
    if (h <= threshold) { baseName = name; break; }
  }

  const prefix = v >= 0.8 ? 'muda_' : v <= 0.4 ? 'tua_' : '';
  return prefix + baseName;
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

function calculateDarkness(r: number, g: number, b: number): number {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance >= 0.85) return 1;
  if (luminance >= 0.65) return 2;
  if (luminance >= 0.45) return 3;
  if (luminance >= 0.25) return 4;
  return 5;
}

export function ColorPicker({ colors, onChange }: ColorPickerProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const addColor = () => {
    if (colors.length >= 10) return;
    const newColor: ColorDetail = {
      name: 'tanpa_nama',
      base_color: 'grey',
      is_white_base: false,
      is_light_variant: false,
      mix_amount: 1.0,
      darkness_score: 2,
      hex: '#808080',
      rgb: [128, 128, 128],
    };
    onChange([...colors, newColor]);
    setActiveIndex(colors.length);
  };

  const removeColor = (index: number) => {
    const newColors = colors.filter((_, i) => i !== index);
    onChange(newColors);
    if (activeIndex === index) setActiveIndex(null);
  };

  const updateColor = (index: number, color: ColorDetail) => {
    const newColors = [...colors];
    newColors[index] = color;
    onChange(newColors);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {colors.map((color, i) => (
          <button
            key={i}
            onClick={() => setActiveIndex(activeIndex === i ? null : i)}
            className={`relative group w-10 h-10 border-2 transition-all duration-75 ${activeIndex === i ? 'border-[#0D6EFD] scale-110' : 'border-[var(--border-color)] hover:border-[var(--text-secondary)]'}`}
            style={{ backgroundColor: color.hex || '#808080' }}
            title={color.name}
          >
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--bg-card)] border border-[var(--border-color)] text-[9px] flex items-center justify-center text-[var(--text-secondary)]">
              {color.darkness_score}
            </span>
            {colors.length > 1 && (
              <span
                onClick={(e) => { e.stopPropagation(); removeColor(i); }}
                className="absolute -top-1 -left-1 w-4 h-4 bg-red-500/80 text-white text-[9px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="w-3 h-3" />
              </span>
            )}
          </button>
        ))}
        {colors.length < 10 && (
          <button
            onClick={addColor}
            className="w-10 h-10 border-2 border-dashed border-[var(--border-color)] hover:border-[#0D6EFD] text-[var(--text-muted)] hover:text-[#0D6EFD] flex items-center justify-center text-lg transition-colors"
          >
            +
          </button>
        )}
      </div>

      {activeIndex !== null && colors[activeIndex] && (
        <ColorEditor
          color={colors[activeIndex]}
          onChange={(c) => updateColor(activeIndex, c)}
        />
      )}
    </div>
  );
}

function ColorEditor({ color, onChange }: { color: ColorDetail; onChange: (c: ColorDetail) => void }) {
  const [hue, setHue] = useState(0.5);
  const [sat, setSat] = useState(0.5);
  const [val, setVal] = useState(0.8);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDragging = useRef(false);

  // State untuk input manual
  const [hexInput, setHexInput] = useState(color.hex || '#808080');
  const [rgbInput, setRgbInput] = useState(color.rgb?.join(', ') || '128, 128, 128');
  const [inputError, setInputError] = useState('');

  // Inisialisasi dari warna yang ada
  useEffect(() => {
    if (color.rgb) {
      const [r, g, b] = color.rgb;
      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const d = max - min;
      let h = 0;
      const s = max === 0 ? 0 : d / max;
      const v = max;

      if (d !== 0) {
        if (max === r / 255) h = ((g / 255 - min) / d + (g / 255 < b / 255 ? 6 : 0)) / 6;
        else if (max === g / 255) h = ((b / 255 - min) / d + 2) / 6;
        else h = ((r / 255 - min) / d + 4) / 6;
      }
      setHue(h);
      setSat(s);
      setVal(v);
      setHexInput(color.hex || '#808080');
      setRgbInput(color.rgb?.join(', ') || '128, 128, 128');
    }
  }, [color.hex]);

  const updateFromHsv = useCallback((h: number, s: number, v: number) => {
    const [r, g, b] = hsvToRgb(h, s, v);
    const hex = rgbToHex(r, g, b);
    const name = getColorName(h, s, v);
    const darkness = calculateDarkness(r, g, b);
    const baseColor = name.split('_').pop() || 'grey';
    const isLight = darkness <= 2;
    const isWhite = v > 0.85 && s < 0.3;

    setHexInput(hex);
    setRgbInput(`${r}, ${g}, ${b}`);
    setInputError('');

    onChange({
      ...color,
      name,
      base_color: baseColor,
      is_white_base: isWhite,
      is_light_variant: isLight,
      darkness_score: darkness,
      hex,
      rgb: [r, g, b],
    });
  }, [color, onChange]);

  const handleHueChange = (h: number) => {
    setHue(h);
    updateFromHsv(h, sat, val);
  };

  const handleSatValChange = (s: number, v: number) => {
    setSat(s);
    setVal(v);
    updateFromHsv(hue, s, v);
  };

  // Validasi dan parse hex
  const isValidHex = (value: string): boolean => {
    return /^#([0-9A-Fa-f]{6})$/.test(value);
  };

  const handleHexChange = (value: string) => {
    setHexInput(value);
    if (isValidHex(value)) {
      const r = parseInt(value.slice(1, 3), 16);
      const g = parseInt(value.slice(3, 5), 16);
      const b = parseInt(value.slice(5, 7), 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        const max = Math.max(r, g, b) / 255;
        const min = Math.min(r, g, b) / 255;
        const d = max - min;
        let h = 0;
        const s = max === 0 ? 0 : d / max;
        const v = max;
        if (d !== 0) {
          if (max === r / 255) h = ((g / 255 - min) / d + (g / 255 < b / 255 ? 6 : 0)) / 6;
          else if (max === g / 255) h = ((b / 255 - min) / d + 2) / 6;
          else h = ((r / 255 - min) / d + 4) / 6;
        }
        setHue(h);
        setSat(s);
        setVal(v);
        setInputError('');
        setRgbInput(`${r}, ${g}, ${b}`);

        const name = getColorName(h, s, v);
        const darkness = calculateDarkness(r, g, b);
        const baseColor = name.split('_').pop() || 'grey';
        const isLight = darkness <= 2;
        const isWhite = v > 0.85 && s < 0.3;

        onChange({
          ...color,
          name,
          base_color: baseColor,
          is_white_base: isWhite,
          is_light_variant: isLight,
          darkness_score: darkness,
          hex: value,
          rgb: [r, g, b],
        });
      }
    } else {
      setInputError('Format hex tidak valid. Gunakan #RRGGBB');
    }
  };

  // Validasi dan parse rgb
  const isValidRgb = (value: string): [number, number, number] | null => {
    const parts = value.split(',').map(p => p.trim());
    if (parts.length !== 3) return null;
    const nums = parts.map(p => Number(p));
    if (nums.some(n => isNaN(n) || n < 0 || n > 255)) return null;
    return nums as [number, number, number];
  };

  const handleRgbChange = (value: string) => {
    setRgbInput(value);
    const parsed = isValidRgb(value);
    if (parsed) {
      const [r, g, b] = parsed;
      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const d = max - min;
      let h = 0;
      const s = max === 0 ? 0 : d / max;
      const v = max;
      if (d !== 0) {
        if (max === r / 255) h = ((g / 255 - min) / d + (g / 255 < b / 255 ? 6 : 0)) / 6;
        else if (max === g / 255) h = ((b / 255 - min) / d + 2) / 6;
        else h = ((r / 255 - min) / d + 4) / 6;
      }
      setHue(h);
      setSat(s);
      setVal(v);
      setInputError('');
      setHexInput(rgbToHex(r, g, b));

      const name = getColorName(h, s, v);
      const darkness = calculateDarkness(r, g, b);
      const baseColor = name.split('_').pop() || 'grey';
      const isLight = darkness <= 2;
      const isWhite = v > 0.85 && s < 0.3;

      onChange({
        ...color,
        name,
        base_color: baseColor,
        is_white_base: isWhite,
        is_light_variant: isLight,
        darkness_score: darkness,
        hex: rgbToHex(r, g, b),
        rgb: [r, g, b],
      });
    } else {
      setInputError('Format RGB tidak valid. Gunakan R, G, B (0-255)');
    }
  };

  // Gambar kanvas saturasi/nilai
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = x / w;
        const v = 1 - y / h;
        const [r, g, b] = hsvToRgb(hue, s, v);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [hue]);

  const handleCanvasInteraction = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    handleSatValChange(x, 1 - y);
  };

  return (
    <div className="border border-[var(--border-color)] bg-[var(--bg-card)] p-3 space-y-3">
      {/* Input Manual Hex dan RGB */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[var(--text-secondary)] mb-1">Hex Manual</label>
          <input
            type="text"
            value={hexInput}
            onChange={(e) => handleHexChange(e.target.value)}
            placeholder="#RRGGBB"
            className={`w-full text-xs ${inputError && !isValidHex(hexInput) ? 'border-red-500' : ''}`}
          />
        </div>
        <div>
          <label className="block text-xs text-[var(--text-secondary)] mb-1">RGB Manual</label>
          <input
            type="text"
            value={rgbInput}
            onChange={(e) => handleRgbChange(e.target.value)}
            placeholder="R, G, B"
            className={`w-full text-xs ${inputError && !isValidRgb(rgbInput) ? 'border-red-500' : ''}`}
          />
        </div>
      </div>
      {inputError && <p className="text-xs text-red-400">{inputError}</p>}

      {/* Kanvas Saturasi/Nilai */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={200}
          height={120}
          className="w-full h-[120px] cursor-crosshair border border-[var(--border-color)]"
          onMouseDown={(e) => { isDragging.current = true; handleCanvasInteraction(e); }}
          onMouseMove={(e) => { if (isDragging.current) handleCanvasInteraction(e); }}
          onMouseUp={() => { isDragging.current = false; }}
          onMouseLeave={() => { isDragging.current = false; }}
        />
        {/* Titik pemilih */}
        <div
          className="absolute w-3 h-3 border-2 border-white rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${sat * 100}%`,
            top: `${(1 - val) * 100}%`,
            boxShadow: '0 0 2px rgba(0,0,0,0.8)',
          }}
        />
      </div>

      {/* Slider Hue */}
      <div className="space-y-1">
        <label className="text-xs text-[var(--text-secondary)]">Hue</label>
        <div className="relative h-6">
          <div
            className="absolute inset-0 rounded"
            style={{
              background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)',
            }}
          />
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={hue}
            onChange={(e) => handleHueChange(Number(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div
            className="absolute top-0 w-1.5 h-full bg-white border border-black pointer-events-none"
            style={{ left: `${hue * 100}%`, transform: 'translateX(-50%)' }}
          />
        </div>
      </div>

      {/* Pratinjau */}
      <div className="flex items-center gap-3">
        <div
          className="w-12 h-12 border border-[var(--border-color)]"
          style={{ backgroundColor: color.hex || '#808080' }}
        />
        <div className="text-xs space-y-0.5 text-[var(--text-secondary)]">
          <div className="text-[var(--text-primary)] font-medium">{color.name?.replace(/_/g, ' ')}</div>
          <div>RGB: {color.rgb?.join(', ')}</div>
          <div>Kegelapan: {color.darkness_score}/5</div>
          <div>Hex: {color.hex}</div>
        </div>
      </div>
    </div>
  );
}
