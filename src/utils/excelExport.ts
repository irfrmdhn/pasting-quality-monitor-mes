import * as XLSX from 'xlsx';
import {
  InspectionRecord,
  LineType,
  PastaType,
  ProductionSetup,
  QCModuleDefinition,
  QCModuleId,
  ShiftType,
} from '../types/qc';
import {
  calculateKerataanHasil,
  calculateMoistureLoss,
  calculateSelisihBerat,
  calculateSelisihBeratSidePasta,
  DOCUMENT_NUMBER,
  formatIndonesianDate,
} from './qcHelpers';

export interface ReportExportSearchFilter {
  startDate: string;
  endDate: string;
  pastaType: 'All' | PastaType;
  plateType: 'All' | string;
  line: 'All' | LineType;
  shift: 'All' | ShiftType;
}

export interface ExcelExportInput {
  modules: QCModuleDefinition[];
  selectedModuleIds: QCModuleId[];
  records: InspectionRecord[];
  setup: ProductionSetup;
  search: ReportExportSearchFilter;
}

const MODULE_SHEET_NAMES: Record<QCModuleId, string> = {
  'berat-produk': '1. Berat Produk',
  'tebal-produk': '2. Tebal Produk',
  'kerataan-tumpukan': '3. Kerataan Tumpukan',
  'selisih-berat': '4. Selisih Berat',
  'moisture-loss': '5. Moisture Loss',
  'moisture-pasta': '6. Moisture Pasta',
  'parameter-fdo': '7. Parameter FDO',
  penetrasi: '8. Penetrasi',
};

export function getModuleSheetName(moduleId: QCModuleId): string {
  return MODULE_SHEET_NAMES[moduleId];
}

export function getSelectedModules(
  modules: QCModuleDefinition[],
  selectedModuleIds: QCModuleId[]
): QCModuleDefinition[] {
  const selectedSet = new Set(selectedModuleIds);
  return modules.filter((m) => selectedSet.has(m.id));
}

export function filterRecordsBySelectedModules(
  records: InspectionRecord[],
  selectedModuleIds: QCModuleId[]
): InspectionRecord[] {
  const selectedSet = new Set(selectedModuleIds);
  return records.filter((r) => selectedSet.has(r.moduleId));
}

export function buildExcelFilename(search: ReportExportSearchFilter): string {
  const shiftSlug = search.shift === 'All' ? 'AllShift' : search.shift.replace(/\s+/g, '');
  const lineSlug = search.line === 'All' ? 'AllLine' : search.line.replace(/\s+/g, '');
  return `Laporan-QC-${search.startDate}_sd_${search.endDate}-${shiftSlug}-${lineSlug}.xlsx`;
}

function buildModuleDetailRows(
  mod: QCModuleDefinition,
  recs: InspectionRecord[]
): (string | number)[][] {
  switch (mod.id) {
    case 'berat-produk': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Shift',
        'Line',
        'Pasta / Plate',
        'A Berat Grid (g)',
        'B Berat Plate After FDO (g)',
        'C Berat Pasta (g)',
        'Spec (g)',
        'Disposisi',
        'Status',
        'Sampel 1–10',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => [
        idx + 1,
        r.date,
        r.time,
        r.shift,
        r.line,
        `${r.pastaType} / ${r.plateType}`,
        r.beratGrid ?? '-',
        r.beratPlateAfterFdo ?? '-',
        r.actualValue ?? r.actualDisplay,
        r.specDisplay,
        r.result,
        r.processStatus,
        r.samples && r.samples.length > 0 ? r.samples.join(', ') : '-',
        r.inspector,
      ]);
      return [header, ...rows];
    }

    case 'tebal-produk': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Titik A (mm)',
        'Titik B (mm)',
        'Titik C (mm)',
        'Titik D (mm)',
        'Rata-rata (mm)',
        'Spec (mm)',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => [
        idx + 1,
        r.date,
        r.time,
        r.shift,
        r.line,
        `${r.pastaType} / ${r.plateType}`,
        r.samples?.[0] ?? '-',
        r.samples?.[1] ?? '-',
        r.samples?.[2] ?? '-',
        r.samples?.[3] ?? '-',
        r.actualValue ?? r.actualDisplay,
        r.specDisplay,
        r.result,
        r.processStatus,
        r.inspector,
      ]);
      return [header, ...rows];
    }

    case 'kerataan-tumpukan': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Kerataan (mm)',
        'Hasil (mm)',
        'Spec',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => {
        const kerataan = r.kerataanInput;
        const hasil =
          r.actualValue !== null
            ? r.actualValue
            : kerataan !== undefined
            ? calculateKerataanHasil(kerataan)
            : r.actualDisplay;
        return [
          idx + 1,
          r.date,
          r.time,
          r.checkKe ?? idx + 1,
          r.shift,
          r.line,
          `${r.pastaType} / ${r.plateType}`,
          kerataan ?? '-',
          hasil,
          r.specDisplay,
          r.result,
          r.processStatus,
          r.inspector,
        ];
      });
      return [header, ...rows];
    }

    case 'selisih-berat': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Kanan A Grid (g)',
        'Kanan B After FDO (g)',
        'Kanan C Pasta (g)',
        'Kiri A Grid (g)',
        'Kiri B After FDO (g)',
        'Kiri C Pasta (g)',
        'Selisih (g)',
        'Spec',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => {
        const kananPasta =
          r.selisihKananGrid !== undefined && r.selisihKananAfterFdo !== undefined
            ? calculateSelisihBeratSidePasta(r.selisihKananGrid, r.selisihKananAfterFdo)
            : '-';
        const kiriPasta =
          r.selisihKiriGrid !== undefined && r.selisihKiriAfterFdo !== undefined
            ? calculateSelisihBeratSidePasta(r.selisihKiriGrid, r.selisihKiriAfterFdo)
            : '-';
        const selisih =
          typeof kananPasta === 'number' && typeof kiriPasta === 'number'
            ? calculateSelisihBerat(kananPasta, kiriPasta)
            : r.actualValue ?? r.actualDisplay;
        return [
          idx + 1,
          r.date,
          r.time,
          r.checkKe ?? idx + 1,
          r.shift,
          r.line,
          `${r.pastaType} / ${r.plateType}`,
          r.selisihKananGrid ?? '-',
          r.selisihKananAfterFdo ?? '-',
          kananPasta,
          r.selisihKiriGrid ?? '-',
          r.selisihKiriAfterFdo ?? '-',
          kiriPasta,
          selisih,
          r.specDisplay,
          r.result,
          r.processStatus,
          r.inspector,
        ];
      });
      return [header, ...rows];
    }

    case 'moisture-loss': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'A Berat Grid (g)',
        'B Before FDO (g)',
        'C After FDO (g)',
        'D Moisture Loss (%)',
        'Spec',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => {
        const loss =
          r.actualValue !== null
            ? r.actualValue
            : r.moistureLossGrid !== undefined &&
              r.moistureLossBeforeFdo !== undefined &&
              r.moistureLossAfterFdo !== undefined
            ? calculateMoistureLoss(
                r.moistureLossGrid,
                r.moistureLossBeforeFdo,
                r.moistureLossAfterFdo
              ) ?? r.actualDisplay
            : r.actualDisplay;
        return [
          idx + 1,
          r.date,
          r.time,
          r.checkKe ?? idx + 1,
          r.shift,
          r.line,
          `${r.pastaType} / ${r.plateType}`,
          r.moistureLossGrid ?? '-',
          r.moistureLossBeforeFdo ?? '-',
          r.moistureLossAfterFdo ?? '-',
          loss,
          r.specDisplay,
          r.result,
          r.processStatus,
          r.inspector,
        ];
      });
      return [header, ...rows];
    }

    case 'moisture-pasta': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Moisture Pasta (%)',
        'Spec',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => [
        idx + 1,
        r.date,
        r.time,
        r.checkKe ?? idx + 1,
        r.shift,
        r.line,
        `${r.pastaType} / ${r.plateType}`,
        r.actualValue ?? r.actualDisplay,
        r.specDisplay,
        r.result,
        r.processStatus,
        r.inspector,
      ]);
      return [header, ...rows];
    }

    case 'parameter-fdo': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Setting (°C)',
        'Aktual (°C)',
        'Spec temperature (°C)',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => [
        idx + 1,
        r.date,
        r.time,
        r.checkKe ?? idx + 1,
        r.shift,
        r.line,
        `${r.pastaType} / ${r.plateType}`,
        r.fdoSetting ?? '-',
        r.fdoAktual ?? r.actualValue ?? r.actualDisplay,
        r.specDisplay,
        r.result,
        r.processStatus,
        r.inspector,
      ]);
      return [header, ...rows];
    }

    case 'penetrasi': {
      const header = [
        'No',
        'Tanggal',
        'Jam Aktual',
        'Check ke-',
        'Shift',
        'Line',
        'Pasta / Plate',
        'Penetrasi (%)',
        'Spec',
        'Disposisi',
        'Status',
        'Inspector',
      ];
      const rows = recs.map((r, idx) => [
        idx + 1,
        r.date,
        r.time,
        r.checkKe ?? idx + 1,
        r.shift,
        r.line,
        `${r.pastaType} / ${r.plateType}`,
        r.actualValue ?? r.actualDisplay,
        r.specDisplay,
        r.result,
        r.processStatus,
        r.inspector,
      ]);
      return [header, ...rows];
    }
  }
}

export function buildQualityReportWorkbook(input: ExcelExportInput): XLSX.WorkBook {
  const { modules, selectedModuleIds, records, setup, search } = input;
  const selectedModules = getSelectedModules(modules, selectedModuleIds);
  const selectedRecords = filterRecordsBySelectedModules(records, selectedModuleIds);

  const wb = XLSX.utils.book_new();

  const shiftLabel = search.shift === 'All' ? 'All Shift' : search.shift;
  const lineLabel = search.line === 'All' ? 'Semua Line' : search.line;
  const pastaLabel = search.pastaType === 'All' ? 'Semua Pasta' : search.pastaType;
  const plateLabel = search.plateType === 'All' ? 'Semua Plate' : search.plateType;

  const summaryRows: (string | number)[][] = [
    ['Laporan Kualitas Pasting - Rekapitulasi Per Monitoring Produk', '', DOCUMENT_NUMBER],
    [
      'Periode',
      `${formatIndonesianDate(search.startDate)} – ${formatIndonesianDate(search.endDate)}`,
      'Shift',
      shiftLabel,
    ],
    ['Line', lineLabel, 'Pasta / Plate', `${pastaLabel} / ${plateLabel}`],
    ['Operator', setup.operator, 'Group Leader', setup.groupLeader],
    [
      'Inspector',
      setup.inspector,
      'Umur Belt (Pcs)',
      setup.beltAgeDays,
      'Monitoring Produk Dipilih',
      selectedModules.length,
    ],
    [],
    ['No', 'Monitoring Produk', 'Frekuensi', 'Realisasi', 'OK', 'NG', 'Kepatuhan (%)'],
    ...selectedModules.map((mod) => {
      const modRecs = selectedRecords.filter((r) => r.moduleId === mod.id);
      const modOk = modRecs.filter((r) => r.result === 'OK').length;
      const modNg = modRecs.filter((r) => r.result === 'NG').length;
      const modRate =
        modRecs.length > 0 ? Number(((modOk / modRecs.length) * 100).toFixed(1)) : '-';
      return [mod.order, mod.name, mod.cadenceLabel, modRecs.length, modOk, modNg, modRate];
    }),
  ];

  const detailHeader = [
    'No',
    'Tanggal',
    'Jam Aktual',
    'Shift',
    'Line',
    'Type Pasta',
    'Type Plate',
    'Monitoring Produk',
    'Check / Menit ke-',
    'Aktual',
    'Spesifikasi',
    'Disposisi',
    'Status',
    'Operator',
    'Group Leader',
    'Inspector',
    'Keterangan',
  ];
  const detailRows: (string | number)[][] = [
    ['Laporan Kualitas Pasting - Detail Data Inspeksi', '', DOCUMENT_NUMBER],
    ['Operator', setup.operator, 'Group Leader', setup.groupLeader, 'Inspector', setup.inspector],
    [],
    detailHeader,
    ...selectedRecords.map((r, idx) => [
      idx + 1,
      r.date,
      r.time,
      r.shift,
      r.line,
      r.pastaType,
      r.plateType,
      r.parameter,
      r.checkKe ?? r.menitKe ?? '-',
      r.actualDisplay,
      r.specDisplay,
      r.result,
      r.processStatus,
      setup.operator,
      setup.groupLeader,
      r.inspector,
      r.notes,
    ]),
  ];
  const detailSheet = XLSX.utils.aoa_to_sheet(detailRows);
  detailSheet['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 26 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 12 },
    { wch: 24 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, detailSheet, 'Detail Data');

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 26 },
    { wch: 16 },
    { wch: 24 },
    { wch: 10 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Rekapitulasi');

  for (const mod of selectedModules) {
    const modRecs = selectedRecords.filter((r) => r.moduleId === mod.id);
    const modAoA = buildModuleDetailRows(mod, modRecs);
    const modWithDocHeader: (string | number)[][] = [
      [`${mod.order}. ${mod.name} (${mod.cadenceLabel})`, '', DOCUMENT_NUMBER],
      ['Operator', setup.operator, 'Group Leader', setup.groupLeader, 'Inspector', setup.inspector],
      [],
      ...modAoA,
    ];
    const modSheet = XLSX.utils.aoa_to_sheet(modWithDocHeader);
    modSheet['!cols'] = modAoA[0].map((headerCell, colIdx) => ({
      wch: Math.max(colIdx === 2 ? 26 : 14, String(headerCell).length + 3),
    }));
    XLSX.utils.book_append_sheet(wb, modSheet, getModuleSheetName(mod.id));
  }

  return wb;
}

export function createExcelWorkbookBuffer(input: ExcelExportInput): ArrayBuffer {
  const wb = buildQualityReportWorkbook(input);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}
