import { InstrumentDevice, InstrumentId, PlateSpec, QCModuleId } from '../types/qc';

export interface InstrumentTargetField {
  key: string;
  label: string;
  shortLabel: string;
}

export function getInstrumentForModule(moduleId: QCModuleId): InstrumentId | null {
  switch (moduleId) {
    case 'tebal-produk':
    case 'kerataan-tumpukan':
      return 'caliper-digital';
    case 'berat-produk':
    case 'selisih-berat':
    case 'moisture-loss':
      return 'timbangan-digital';
    case 'moisture-pasta':
      return 'moisture-analyzer';
    case 'parameter-fdo':
    case 'penetrasi':
      return null;
  }
}

export function getModulesForInstrument(instrumentId: InstrumentId): QCModuleId[] {
  switch (instrumentId) {
    case 'caliper-digital':
      return ['tebal-produk', 'kerataan-tumpukan'];
    case 'timbangan-digital':
      return ['berat-produk', 'selisih-berat', 'moisture-loss'];
    case 'moisture-analyzer':
      return ['moisture-pasta'];
  }
}

export function getInstrumentTargetFields(moduleId: QCModuleId): InstrumentTargetField[] {
  switch (moduleId) {
    case 'berat-produk':
      return [
        { key: 'beratGrid', label: 'A Berat Grid (10 panel)', shortLabel: 'A Grid' },
        {
          key: 'beratPlateAfterFdo',
          label: 'B Berat Plate after FDO (10 panel)',
          shortLabel: 'B After FDO',
        },
      ];
    case 'tebal-produk':
      return [
        { key: 'posA', label: 'Posisi A (mm)', shortLabel: 'Posisi A' },
        { key: 'posB', label: 'Posisi B (mm)', shortLabel: 'Posisi B' },
        { key: 'posC', label: 'Posisi C (mm)', shortLabel: 'Posisi C' },
        { key: 'posD', label: 'Posisi D (mm)', shortLabel: 'Posisi D' },
      ];
    case 'kerataan-tumpukan':
      return [{ key: 'kerataan', label: 'Kerataan (mm)', shortLabel: 'Kerataan' }];
    case 'selisih-berat':
      return [
        { key: 'kananGrid', label: 'Sisi Kanan A (Berat Grid)', shortLabel: 'Kanan A' },
        {
          key: 'kananAfterFdo',
          label: 'Sisi Kanan B (After FDO)',
          shortLabel: 'Kanan B',
        },
        { key: 'kiriGrid', label: 'Sisi Kiri A (Berat Grid)', shortLabel: 'Kiri A' },
        { key: 'kiriAfterFdo', label: 'Sisi Kiri B (After FDO)', shortLabel: 'Kiri B' },
      ];
    case 'moisture-loss':
      return [
        { key: 'mlGrid', label: 'A Berat Grid (g)', shortLabel: 'A Grid' },
        { key: 'mlBeforeFdo', label: 'B Before FDO (g)', shortLabel: 'B Before' },
        { key: 'mlAfterFdo', label: 'C After FDO (g)', shortLabel: 'C After' },
      ];
    case 'moisture-pasta':
      return [{ key: 'moisturePasta', label: 'Nilai Aktual (%)', shortLabel: 'Aktual' }];
    default:
      return [];
  }
}

export function parseInstrumentReading(rawLine: string): number | null {
  const cleaned = rawLine.trim();
  if (!cleaned) return null;
  const match = cleaned.match(/[+-]?\s*\d+(?:[.,]\d+)?/);
  if (!match) return null;
  const normalized = match[0].replace(/\s+/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatInstrumentReading(
  value: number | null,
  unit: string,
  decimals: number
): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals)} ${unit}`;
}

export function generateInstrumentSampleValue(params: {
  instrument: InstrumentDevice;
  moduleId?: QCModuleId;
  targetKey?: string;
  plateSpec?: PlateSpec;
  stepSeed?: number;
}): number {
  const { instrument, moduleId, targetKey, plateSpec, stepSeed = 1 } = params;
  const wave = ((stepSeed % 5) - 2) * 0.1;

  if (instrument.id === 'caliper-digital') {
    if (moduleId === 'kerataan-tumpukan' || targetKey === 'kerataan') {
      return Number((14.0 + wave * 1.5).toFixed(instrument.decimals));
    }
    const baseThickness = plateSpec ? plateSpec.thicknessTarget * 10 : 15.0;
    return Number((baseThickness + wave * 0.4).toFixed(instrument.decimals));
  }

  if (instrument.id === 'timbangan-digital') {
    if (moduleId === 'berat-produk') {
      if (targetKey === 'beratPlateAfterFdo') {
        const baseAfterFdo = 500 + (plateSpec ? plateSpec.weightTarget * 10 : 1300);
        return Number((baseAfterFdo + wave * 6).toFixed(instrument.decimals));
      }
      return Number((500.0 + wave * 2).toFixed(instrument.decimals));
    }
    if (moduleId === 'selisih-berat') {
      if (targetKey === 'kananAfterFdo') {
        return Number((180.0 + wave * 2).toFixed(instrument.decimals));
      }
      if (targetKey === 'kiriAfterFdo') {
        return Number((178.4 + wave * 2).toFixed(instrument.decimals));
      }
      return Number((50.0 + wave).toFixed(instrument.decimals));
    }
    if (moduleId === 'moisture-loss') {
      if (targetKey === 'mlBeforeFdo') {
        return Number((180.0 + wave * 1.5).toFixed(instrument.decimals));
      }
      if (targetKey === 'mlAfterFdo') {
        return Number((177.6 + wave * 1.5).toFixed(instrument.decimals));
      }
      return Number((50.0 + wave).toFixed(instrument.decimals));
    }
    return Number((500.0 + wave * 3).toFixed(instrument.decimals));
  }

  // Moisture analyzer
  const baseMoisture = plateSpec ? plateSpec.moisturePastaMin + 1.2 : 11.2;
  return Number((baseMoisture + wave * 0.5).toFixed(instrument.decimals));
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}
