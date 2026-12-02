import {
  EmployeeRecord,
  EmployeeRole,
  FdoSpec,
  InspectionRecord,
  InspectionResult,
  LineType,
  PastaType,
  PlateSpec,
  ProcessStatus,
  QCModuleId,
  ShiftType,
} from '../types/qc';

export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return '28 Nov 2026';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthLabel = months[monthIdx] || parts[1];
  return `${day} ${monthLabel} ${year}`;
}

export const DOCUMENT_NUMBER = 'DOC. NO : SD/FM/QAS/034B';

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatRealtimeDate(date: Date): string {
  const dayName = INDONESIAN_DAYS[date.getDay()] || '';
  const day = date.getDate();
  const month = INDONESIAN_SHORT_MONTHS[date.getMonth()] || '';
  const year = date.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

export function formatRealtimeTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'QC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function isFridayDate(isoDate?: string): boolean {
  if (!isoDate) return false;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return false;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.getDay() === 5;
}

export function getIndonesianDayName(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return '';
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[d.getDay()] || '';
}

export function getShiftTimeRange(shift: ShiftType, isoDate?: string): string {
  const friday = isFridayDate(isoDate);
  switch (shift) {
    case 'Shift 1':
      return friday ? '07:30 – 16:30' : '07:30 – 16:00';
    case 'Shift 2':
      return friday ? '16:30 – 00:00' : '16:00 – 00:00';
    case 'Shift 3':
      return '00:00 – 07:30';
  }
}

export function getShiftHours(shift: ShiftType, isoDate?: string): string {
  const friday = isFridayDate(isoDate);
  switch (shift) {
    case 'Shift 1':
      return friday ? 'Shift 1 (07:30–16:30)' : 'Shift 1 (07:30–16:00)';
    case 'Shift 2':
      return friday ? 'Shift 2 (16:30–00:00)' : 'Shift 2 (16:00–00:00)';
    case 'Shift 3':
      return 'Shift 3 (00:00–07:30)';
  }
}

export function getShiftDayLabel(shift: ShiftType, isoDate?: string): string {
  if (shift === 'Shift 3') return 'Sabtu - Jumat';
  return isFridayDate(isoDate) ? 'Jumat' : 'Sabtu - Kamis';
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatMoistureLossSpec(plateSpec: PlateSpec): string {
  return `${plateSpec.moistureLossMin.toFixed(1)} – ${plateSpec.moistureLossMax.toFixed(1)} %`;
}

export function formatMoisturePastaSpec(plateSpec: PlateSpec): string {
  if (plateSpec.moisturePastaMax !== null && plateSpec.moisturePastaMax !== undefined) {
    return `${plateSpec.moisturePastaMin} – ${plateSpec.moisturePastaMax} %`;
  }
  return `Minimal ${plateSpec.moisturePastaMin} %`;
}

export function formatPenetrasiSpec(plateSpec: PlateSpec): string {
  if (plateSpec.penetrasiMax !== null && plateSpec.penetrasiMax !== undefined) {
    return `${plateSpec.penetrasiMin} – ${plateSpec.penetrasiMax} %`;
  }
  return `Minimal ${plateSpec.penetrasiMin} %`;
}

export function evaluateModuleMeasurement(
  moduleId: QCModuleId,
  value: number,
  plateSpec: PlateSpec,
  fdoSpec?: FdoSpec
): {
  result: InspectionResult;
  specDisplay: string;
  actualDisplay: string;
  unit: string;
} {
  switch (moduleId) {
    case 'berat-produk': {
      const ok = value >= plateSpec.weightLsl && value <= plateSpec.weightUsl;
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: `${plateSpec.weightLsl} – ${plateSpec.weightUsl} g`,
        actualDisplay: `${value.toFixed(1)} g`,
        unit: 'g',
      };
    }
    case 'tebal-produk': {
      const ok = value >= plateSpec.thicknessLsl && value <= plateSpec.thicknessUsl;
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: `${plateSpec.thicknessLsl.toFixed(2)} – ${plateSpec.thicknessUsl.toFixed(2)} mm`,
        actualDisplay: `${value.toFixed(2)} mm`,
        unit: 'mm',
      };
    }
    case 'kerataan-tumpukan': {
      const ok = value <= KERATAAN_MAX_SPEC_MM;
      const formatted =
        Math.abs(value * 10 - Math.round(value * 10)) < 1e-6
          ? value.toFixed(1)
          : value.toFixed(2);
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: 'Maksimal 10 mm',
        actualDisplay: `${formatted} mm`,
        unit: 'mm',
      };
    }
    case 'selisih-berat': {
      const ok = value <= SELISIH_BERAT_MAX_G;
      const formatted =
        Math.abs(value * 10 - Math.round(value * 10)) < 1e-6
          ? value.toFixed(1)
          : value.toFixed(2);
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: 'Maksimal 3 g',
        actualDisplay: `${formatted} g`,
        unit: 'g',
      };
    }
    case 'moisture-loss': {
      const ok = value >= plateSpec.moistureLossMin && value <= plateSpec.moistureLossMax;
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: formatMoistureLossSpec(plateSpec),
        actualDisplay: `${value.toFixed(2)} %`,
        unit: '%',
      };
    }
    case 'moisture-pasta': {
      const hasMax =
        plateSpec.moisturePastaMax !== null && plateSpec.moisturePastaMax !== undefined;
      const ok = hasMax
        ? value >= plateSpec.moisturePastaMin && value <= (plateSpec.moisturePastaMax as number)
        : value >= plateSpec.moisturePastaMin;
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: formatMoisturePastaSpec(plateSpec),
        actualDisplay: `${value.toFixed(1)} %`,
        unit: '%',
      };
    }
    case 'parameter-fdo': {
      const tMin = fdoSpec?.tempMin ?? 190;
      const tMax = fdoSpec?.tempMax ?? 300;
      const ok = value >= tMin && value <= tMax;
      const formatted = Number.isInteger(value) ? String(value) : value.toFixed(1);
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: `${tMin} – ${tMax} °C`,
        actualDisplay: `${formatted} °C`,
        unit: '°C',
      };
    }
    case 'penetrasi': {
      const hasMax = plateSpec.penetrasiMax !== null && plateSpec.penetrasiMax !== undefined;
      const ok = hasMax
        ? value >= plateSpec.penetrasiMin && value <= (plateSpec.penetrasiMax as number)
        : value >= plateSpec.penetrasiMin;
      const formatted = Number.isInteger(value) ? String(value) : value.toFixed(1);
      return {
        result: ok ? 'OK' : 'NG',
        specDisplay: formatPenetrasiSpec(plateSpec),
        actualDisplay: `${formatted} %`,
        unit: '%',
      };
    }
  }
}

export function generateWeightSeriesForFilter(
  records: InspectionRecord[],
  filter: {
    date: string;
    shift: ShiftType;
    line: LineType;
    pastaType: PastaType;
    plateType: string;
  },
  spec: PlateSpec
): Array<{
  id: string;
  time: string;
  value: number;
  result: InspectionResult;
  record?: InspectionRecord;
}> {
  const matching = records
    .filter(
      (r) =>
        r.moduleId === 'berat-produk' &&
        r.actualValue !== null &&
        r.date === filter.date &&
        r.shift === filter.shift &&
        r.line === filter.line &&
        r.pastaType === filter.pastaType &&
        r.plateType === filter.plateType
    )
    .sort((a, b) => a.time.localeCompare(b.time));

  if (matching.length >= 2) {
    // Keep up to latest 12 points for clean SPC visualization
    return matching.slice(-12).map((r) => ({
      id: r.id,
      time: r.time,
      value: r.actualValue as number,
      result: r.result,
      record: r,
    }));
  }

  // Deterministic realistic SPC curve around the selected plate spec when switching lines/plates
  const lineSeed = parseInt(filter.line.replace('Line ', ''), 10) || 1;
  const shiftSeed = filter.shift === 'Shift 1' ? 0 : filter.shift === 'Shift 2' ? 1 : 2;
  const times = ['07:40', '07:50', '08:00', '08:10', '08:20', '08:30', '08:40', '08:50', '09:00', '09:10'];
  const baseOffsets = [0.6, 1.4, -0.8, 0.3, -1.9, -0.5, 0.9, 1.8, 0.2, 0.7];

  return times.map((time, idx) => {
    const jitter = ((lineSeed * 3 + shiftSeed * 5 + idx * 7) % 5) * 0.35 - 0.7;
    const isLineSpike = idx === 4 && lineSeed === 3;
    const rawValue = isLineSpike
      ? spec.weightUsl + 1.8
      : spec.weightTarget + baseOffsets[idx] + jitter;
    const value = Number(rawValue.toFixed(1));
    const result: InspectionResult =
      value >= spec.weightLsl && value <= spec.weightUsl ? 'OK' : 'NG';
    return {
      id: `sim-${filter.line}-${filter.plateType}-${idx}`,
      time,
      value,
      result,
    };
  });
}

export function generateThicknessSeriesForFilter(
  records: InspectionRecord[],
  filter: {
    date: string;
    shift: ShiftType;
    line: LineType;
    pastaType: PastaType;
    plateType: string;
  },
  spec: PlateSpec
): Array<{
  id: string;
  time: string;
  value: number;
  result: InspectionResult;
  record?: InspectionRecord;
}> {
  const matching = records
    .filter(
      (r) =>
        r.moduleId === 'tebal-produk' &&
        r.actualValue !== null &&
        r.date === filter.date &&
        r.shift === filter.shift &&
        r.line === filter.line &&
        r.pastaType === filter.pastaType &&
        r.plateType === filter.plateType
    )
    .sort((a, b) => a.time.localeCompare(b.time));

  if (matching.length >= 2) {
    return matching.slice(-12).map((r) => ({
      id: r.id,
      time: r.time,
      value: r.actualValue as number,
      result: r.result,
      record: r,
    }));
  }

  const lineSeed = parseInt(filter.line.replace('Line ', ''), 10) || 1;
  const shiftSeed = filter.shift === 'Shift 1' ? 0 : filter.shift === 'Shift 2' ? 1 : 2;
  const times = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];
  const baseOffsets = [0.01, -0.02, 0.03, 0.0, -0.03, 0.02, -0.01, 0.01];

  return times.map((time, idx) => {
    const jitter = (((lineSeed * 2 + shiftSeed * 3 + idx * 5) % 5) - 2) * 0.015;
    const isLineSpike = idx === 3 && lineSeed === 3;
    const rawValue = isLineSpike
      ? spec.thicknessUsl + 0.03
      : spec.thicknessTarget + baseOffsets[idx] + jitter;
    const value = Number(rawValue.toFixed(2));
    const result: InspectionResult =
      value >= spec.thicknessLsl && value <= spec.thicknessUsl ? 'OK' : 'NG';
    return {
      id: `sim-thick-${filter.line}-${filter.plateType}-${idx}`,
      time,
      value,
      result,
    };
  });
}

export interface ReportChartSeriesResult {
  points: Array<{
    id: string;
    time: string;
    value: number;
    result: InspectionResult;
    record: InspectionRecord;
  }>;
  pastaType: PastaType;
  plateType: string;
  target: number;
  lsl: number;
  usl: number;
  hasMultiplePlateTypes: boolean;
}

export function buildReportChartSeries(
  filteredRecords: InspectionRecord[],
  moduleId: 'berat-produk' | 'tebal-produk',
  plateSpecs: PlateSpec[],
  search: {
    startDate: string;
    endDate: string;
    pastaType: 'All' | PastaType;
    plateType: 'All' | string;
  },
  fallbackFilter: {
    pastaType: PastaType;
    plateType: string;
  }
): ReportChartSeriesResult {
  const matched = filteredRecords
    .filter((r) => r.moduleId === moduleId && r.actualValue !== null)
    .sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.time.localeCompare(b.time);
    });

  const uniquePlateKeys = new Set(matched.map((r) => `${r.pastaType}|${r.plateType}`));
  const uniqueDates = new Set(matched.map((r) => r.date));
  const includeDateInLabel = search.startDate !== search.endDate || uniqueDates.size > 1;

  const firstRec = matched[0];
  const resolvedSpec =
    (search.pastaType !== 'All' && search.plateType !== 'All'
      ? plateSpecs.find(
          (s) => s.pastaType === search.pastaType && s.plateType === search.plateType
        )
      : undefined) ||
    (search.plateType !== 'All'
      ? plateSpecs.find((s) => s.plateType === search.plateType)
      : undefined) ||
    (firstRec
      ? plateSpecs.find(
          (s) => s.pastaType === firstRec.pastaType && s.plateType === firstRec.plateType
        )
      : undefined) ||
    plateSpecs.find(
      (s) =>
        s.pastaType === (search.pastaType !== 'All' ? search.pastaType : fallbackFilter.pastaType) &&
        s.plateType === fallbackFilter.plateType
    ) ||
    plateSpecs.find(
      (s) => s.pastaType === (search.pastaType !== 'All' ? search.pastaType : fallbackFilter.pastaType)
    ) ||
    plateSpecs[0];

  const isWeight = moduleId === 'berat-produk';

  return {
    points: matched.map((r) => ({
      id: r.id,
      time: includeDateInLabel ? `${r.date.slice(5)} ${r.time}` : r.time,
      value: r.actualValue as number,
      result: r.result,
      record: r,
    })),
    pastaType: resolvedSpec.pastaType,
    plateType: resolvedSpec.plateType,
    target: isWeight ? resolvedSpec.weightTarget : resolvedSpec.thicknessTarget,
    lsl: isWeight ? resolvedSpec.weightLsl : resolvedSpec.thicknessLsl,
    usl: isWeight ? resolvedSpec.weightUsl : resolvedSpec.thicknessUsl,
    hasMultiplePlateTypes: uniquePlateKeys.size > 1,
  };
}

export type SecondaryReportModuleId =
  | 'kerataan-tumpukan'
  | 'selisih-berat'
  | 'moisture-loss'
  | 'moisture-pasta'
  | 'parameter-fdo'
  | 'penetrasi';

export const SECONDARY_REPORT_MODULE_IDS: readonly SecondaryReportModuleId[] = [
  'kerataan-tumpukan',
  'selisih-berat',
  'moisture-loss',
  'moisture-pasta',
  'parameter-fdo',
  'penetrasi',
];

export interface ModuleReportChartSeriesResult {
  moduleId: SecondaryReportModuleId;
  title: string;
  unit: string;
  decimals: number;
  subtitle: string;
  points: Array<{
    id: string;
    time: string;
    value: number;
    result: InspectionResult;
    record: InspectionRecord;
  }>;
  target: number | null;
  lsl: number | null;
  usl: number | null;
  hasMultiplePlateTypes: boolean;
}

export function buildModuleReportChartSeries(
  filteredRecords: InspectionRecord[],
  moduleId: SecondaryReportModuleId,
  plateSpecs: PlateSpec[],
  fdoSpecs: FdoSpec[],
  search: {
    startDate: string;
    endDate: string;
    pastaType: 'All' | PastaType;
    plateType: 'All' | string;
    line: 'All' | LineType;
  },
  fallbackFilter: {
    pastaType: PastaType;
    plateType: string;
    line: LineType;
  }
): ModuleReportChartSeriesResult {
  const matched = filteredRecords
    .filter((r) => r.moduleId === moduleId && r.actualValue !== null)
    .sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.time.localeCompare(b.time);
    });

  const uniquePlateKeys = new Set(matched.map((r) => `${r.pastaType}|${r.plateType}`));
  const uniqueDates = new Set(matched.map((r) => r.date));
  const includeDateInLabel = search.startDate !== search.endDate || uniqueDates.size > 1;

  const firstRec = matched[0];
  const resolvedSpec =
    (search.pastaType !== 'All' && search.plateType !== 'All'
      ? plateSpecs.find(
          (s) => s.pastaType === search.pastaType && s.plateType === search.plateType
        )
      : undefined) ||
    (search.plateType !== 'All'
      ? plateSpecs.find((s) => s.plateType === search.plateType)
      : undefined) ||
    (firstRec
      ? plateSpecs.find(
          (s) => s.pastaType === firstRec.pastaType && s.plateType === firstRec.plateType
        )
      : undefined) ||
    plateSpecs.find(
      (s) =>
        s.pastaType === (search.pastaType !== 'All' ? search.pastaType : fallbackFilter.pastaType) &&
        s.plateType === fallbackFilter.plateType
    ) ||
    plateSpecs.find(
      (s) =>
        s.pastaType === (search.pastaType !== 'All' ? search.pastaType : fallbackFilter.pastaType)
    ) ||
    plateSpecs[0];

  const resolvedFdoSpec =
    (search.line !== 'All' ? fdoSpecs.find((f) => f.line === search.line) : undefined) ||
    (firstRec ? fdoSpecs.find((f) => f.line === firstRec.line) : undefined) ||
    fdoSpecs.find((f) => f.line === fallbackFilter.line) ||
    fdoSpecs[0];

  const points = matched.map((r) => ({
    id: r.id,
    time: includeDateInLabel ? `${r.date.slice(5)} ${r.time}` : r.time,
    value: r.actualValue as number,
    result: r.result,
    record: r,
  }));

  switch (moduleId) {
    case 'kerataan-tumpukan':
      return {
        moduleId,
        title: '3. Kerataan Tumpukan Plate',
        unit: 'mm',
        decimals: 1,
        subtitle: `Spec: Maksimal ${KERATAAN_MAX_SPEC_MM} mm`,
        points,
        target: null,
        lsl: null,
        usl: KERATAAN_MAX_SPEC_MM,
        hasMultiplePlateTypes: uniquePlateKeys.size > 1,
      };
    case 'selisih-berat':
      return {
        moduleId,
        title: '4. Selisih Berat Plate',
        unit: 'g',
        decimals: 1,
        subtitle: `Spec: Maksimal ${SELISIH_BERAT_MAX_G} g`,
        points,
        target: null,
        lsl: null,
        usl: SELISIH_BERAT_MAX_G,
        hasMultiplePlateTypes: uniquePlateKeys.size > 1,
      };
    case 'moisture-loss':
      return {
        moduleId,
        title: '5. Moisture Loss',
        unit: '%',
        decimals: 2,
        subtitle: `${resolvedSpec.pastaType} / ${resolvedSpec.plateType} • Spec: ${formatMoistureLossSpec(resolvedSpec)}`,
        points,
        target: null,
        lsl: resolvedSpec.moistureLossMin,
        usl: resolvedSpec.moistureLossMax,
        hasMultiplePlateTypes: uniquePlateKeys.size > 1,
      };
    case 'moisture-pasta':
      return {
        moduleId,
        title: '6. Moisture Pasta',
        unit: '%',
        decimals: 1,
        subtitle: `${resolvedSpec.pastaType} / ${resolvedSpec.plateType} • Spec: ${formatMoisturePastaSpec(resolvedSpec)}`,
        points,
        target: null,
        lsl: resolvedSpec.moisturePastaMin,
        usl: resolvedSpec.moisturePastaMax ?? null,
        hasMultiplePlateTypes: uniquePlateKeys.size > 1,
      };
    case 'parameter-fdo':
      return {
        moduleId,
        title: '7. Parameter FDO',
        unit: '°C',
        decimals: 0,
        subtitle: `${resolvedFdoSpec.line} • Spec: ${resolvedFdoSpec.tempMin} – ${resolvedFdoSpec.tempMax} °C`,
        points,
        target: null,
        lsl: resolvedFdoSpec.tempMin,
        usl: resolvedFdoSpec.tempMax,
        hasMultiplePlateTypes: new Set(matched.map((r) => r.line)).size > 1,
      };
    case 'penetrasi':
      return {
        moduleId,
        title: '8. Penetrasi',
        unit: '%',
        decimals: 0,
        subtitle: `${resolvedSpec.pastaType} / ${resolvedSpec.plateType} • Spec: ${formatPenetrasiSpec(resolvedSpec)}`,
        points,
        target: null,
        lsl: resolvedSpec.penetrasiMin,
        usl: resolvedSpec.penetrasiMax ?? null,
        hasMultiplePlateTypes: uniquePlateKeys.size > 1,
      };
  }
}

export interface SpcStats {
  min: number;
  max: number;
  average: number;
  stdev: number;
  cp: number | null;
  cpk: number | null;
  count: number;
}

export function computeSpcStats(
  values: number[],
  lsl: number,
  usl: number
): SpcStats {
  const count = values.length;
  if (count === 0) {
    return {
      min: 0,
      max: 0,
      average: 0,
      stdev: 0,
      cp: null,
      cpk: null,
      count: 0,
    };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const average = values.reduce((sum, v) => sum + v, 0) / count;

  const variance =
    count > 1
      ? values.reduce((sum, v) => sum + Math.pow(v - average, 2), 0) / (count - 1)
      : 0;
  const stdev = Math.sqrt(variance);

  const cp = stdev > 0 ? (usl - lsl) / (6 * stdev) : null;
  const cpk =
    stdev > 0
      ? Math.min((usl - average) / (3 * stdev), (average - lsl) / (3 * stdev))
      : null;

  return {
    min,
    max,
    average,
    stdev,
    cp,
    cpk,
    count,
  };
}

export function formatThousandsComma(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function parseThousandsInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10);
}

export function calculateBeratPastaFromGrid(
  beratGrid: number,
  beratPlateAfterFdo: number
): number {
  return (beratPlateAfterFdo - beratGrid) / 10;
}

export function calculateTebalRataRataPerPlate(samples: number[]): number | null {
  if (samples.length === 0 || samples.some((n) => !Number.isFinite(n))) return null;
  const avg = samples.reduce((sum, n) => sum + n, 0) / samples.length;
  return Math.round((avg / 10 + 1e-9) * 100) / 100;
}

export const KERATAAN_OFFSET_MM = 10;
export const KERATAAN_MAX_SPEC_MM = 10;

export function calculateKerataanHasil(kerataanInput: number): number {
  return Number((kerataanInput - KERATAAN_OFFSET_MM).toFixed(2));
}

export const SELISIH_BERAT_MAX_G = 3;

export function calculateSelisihBeratSidePasta(
  beratGrid: number,
  beratPlateAfterFdo: number
): number {
  return Number((beratPlateAfterFdo - beratGrid).toFixed(2));
}

export function calculateSelisihBerat(
  pastaKanan: number,
  pastaKiri: number
): number {
  return Number(Math.abs(pastaKanan - pastaKiri).toFixed(2));
}

export function calculateMoistureLoss(
  beratGrid: number,
  beratPlateBeforeFdo: number,
  beratPlateAfterFdo: number
): number | null {
  if (
    !Number.isFinite(beratGrid) ||
    !Number.isFinite(beratPlateBeforeFdo) ||
    !Number.isFinite(beratPlateAfterFdo)
  ) {
    return null;
  }
  const pastaBeforeFdo = beratPlateBeforeFdo - beratGrid;
  if (pastaBeforeFdo <= 0) return null;
  const pct = ((beratPlateBeforeFdo - beratPlateAfterFdo) / pastaBeforeFdo) * 100;
  return Number(pct.toFixed(2));
}

export interface StatusOptionItem {
  value: ProcessStatus;
  label: string;
  description: string;
}

export const PERIODIC_STATUS_OPTIONS: StatusOptionItem[] = [
  { value: 'Start up', label: 'Start up', description: 'jika awal shift atau setelah ganti type' },
  { value: 'Normal', label: 'Normal', description: 'jika jalan normal' },
  { value: 'Problem', label: 'Problem', description: 'jika mesin sedang problem tidak ada data input' },
  { value: 'Adjustment', label: 'Adjustment', description: 'jika produk tidak masuk spek dan dilakukan seting mesin' },
  { value: 'Cek Ulang', label: 'Cek Ulang', description: 'jika hasil sebelumnya tidak masuk spek dan setelah setting mesin' },
  { value: 'Trial', label: 'Trial', description: 'jika hasil produk tidak masuk spek karena uji coba atau permintaan customer' },
];

export const STARTUP_AFTER_BREAK_MODULE_IDS: readonly QCModuleId[] = [
  'kerataan-tumpukan',
  'selisih-berat',
  'moisture-loss',
  'moisture-pasta',
  'parameter-fdo',
  'penetrasi',
];

export const STARTUP_AFTER_BREAK_STATUS_OPTIONS: StatusOptionItem[] = [
  { value: 'Start up', label: 'Startup', description: 'jika awal shift atau setelah ganti type' },
  { value: 'After break', label: 'After break', description: 'jika pemeriksaan dilakukan setelah jam istirahat' },
  { value: 'Adjustment', label: 'Adjustment', description: 'jika produk tidak masuk spek dan dilakukan seting mesin' },
];

export function isStartupAfterBreakModule(moduleId: QCModuleId): boolean {
  return STARTUP_AFTER_BREAK_MODULE_IDS.includes(moduleId);
}

export function getStatusOptionsForModule(moduleId: QCModuleId): StatusOptionItem[] {
  return isStartupAfterBreakModule(moduleId)
    ? STARTUP_AFTER_BREAK_STATUS_OPTIONS
    : PERIODIC_STATUS_OPTIONS;
}

export function getDefaultStatusForModule(moduleId: QCModuleId): ProcessStatus {
  return isStartupAfterBreakModule(moduleId) ? 'Start up' : 'Normal';
}

export function getEmployeeNamesByRole(
  employees: EmployeeRecord[],
  role: EmployeeRole,
  fallbackSelected?: string
): string[] {
  const names = employees
    .filter((emp) => emp.role === role)
    .map((emp) => emp.name.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(names));
  if (fallbackSelected && !unique.includes(fallbackSelected)) {
    return [fallbackSelected, ...unique];
  }
  return unique;
}

export function suggestNextEmployeeNpk(employees: EmployeeRecord[]): string {
  let maxNum = 0;
  for (const emp of employees) {
    const match = (emp.npk || '').match(/(\d+)$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `EMP-${String(maxNum + 1).padStart(3, '0')}`;
}

export function validateEmployeeDraft(
  draft: { npk: string; name: string; role: EmployeeRole },
  existing: EmployeeRecord[],
  editingId?: string
): { error?: string; cleaned?: { npk: string; name: string; role: EmployeeRole } } {
  const npk = draft.npk.trim().toUpperCase();
  const name = draft.name.trim();
  if (!npk) {
    return { error: 'NPK karyawan wajib diisi.' };
  }
  if (!name) {
    return { error: 'Nama karyawan wajib diisi.' };
  }
  const duplicateNpk = existing.some(
    (e) => e.id !== editingId && (e.npk || '').trim().toUpperCase() === npk
  );
  if (duplicateNpk) {
    return { error: `NPK ${npk} sudah terdaftar pada data karyawan.` };
  }
  const duplicateRoleName = existing.some(
    (e) =>
      e.id !== editingId &&
      e.role === draft.role &&
      e.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (duplicateRoleName) {
    return { error: `Nama "${name}" dengan jabatan ${draft.role} sudah ada.` };
  }
  return { cleaned: { npk, name, role: draft.role } };
}
