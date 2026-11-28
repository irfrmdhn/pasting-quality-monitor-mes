import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { INITIAL_INSPECTIONS, INITIAL_SETUP, QC_MODULES } from '../data/initialData';
import {
  buildExcelFilename,
  buildQualityReportWorkbook,
  createExcelWorkbookBuffer,
  filterRecordsBySelectedModules,
  getModuleSheetName,
} from './excelExport';

const defaultSearch = {
  startDate: '2026-11-28',
  endDate: '2026-11-28',
  pastaType: 'All' as const,
  plateType: 'All',
  line: 'All' as const,
  shift: 'All' as const,
};

test('filterRecordsBySelectedModules only keeps records matching checked QC parameter IDs', () => {
  const filtered = filterRecordsBySelectedModules(INITIAL_INSPECTIONS, [
    'parameter-fdo',
    'penetrasi',
  ]);
  assert.ok(filtered.length >= 2);
  assert.ok(
    filtered.every((r) => r.moduleId === 'parameter-fdo' || r.moduleId === 'penetrasi')
  );
  assert.equal(filterRecordsBySelectedModules(INITIAL_INSPECTIONS, []).length, 0);
});

test('buildQualityReportWorkbook generates Rekapitulasi, Detail Data, and selected parameter sheets only', () => {
  const selectedIds = ['kerataan-tumpukan', 'parameter-fdo'] as const;
  const wb = buildQualityReportWorkbook({
    modules: QC_MODULES,
    selectedModuleIds: [...selectedIds],
    records: INITIAL_INSPECTIONS,
    setup: INITIAL_SETUP,
    search: defaultSearch,
  });

  assert.deepEqual(wb.SheetNames, [
    'Detail Data',
    'Rekapitulasi',
    getModuleSheetName('kerataan-tumpukan'),
    getModuleSheetName('parameter-fdo'),
  ]);

  const recapRows = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets['Rekapitulasi'], {
    header: 1,
  });
  const paramNames = recapRows.slice(7).map((row) => row[1]);
  assert.deepEqual(paramNames, ['Kerataan Tumpukan Plate', 'Parameter FDO']);

  const fdoRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    wb.Sheets[getModuleSheetName('parameter-fdo')],
    { header: 1 }
  );
  assert.equal(fdoRows[0][7], 'Setting (°C)');
  assert.equal(fdoRows[0][8], 'Aktual (°C)');
  assert.equal(fdoRows[1][7], 220);
  assert.equal(fdoRows[1][8], 220);
});

test('createExcelWorkbookBuffer produces a valid readable .xlsx workbook for all 8 parameters', () => {
  const allIds = QC_MODULES.map((m) => m.id);
  const buffer = createExcelWorkbookBuffer({
    modules: QC_MODULES,
    selectedModuleIds: allIds,
    records: INITIAL_INSPECTIONS,
    setup: INITIAL_SETUP,
    search: defaultSearch,
  });

  const bytes = new Uint8Array(buffer);
  // Standard ZIP/XLSX magic header PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.ok(bytes.byteLength > 2000);

  const parsed = XLSX.read(bytes, { type: 'array' });
  assert.equal(parsed.SheetNames.length, 2 + QC_MODULES.length);
  assert.equal(
    buildExcelFilename(defaultSearch),
    'Laporan-QC-2026-11-28_sd_2026-11-28-AllShift-AllLine.xlsx'
  );
});
