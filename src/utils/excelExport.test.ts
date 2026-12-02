import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { INITIAL_INSPECTIONS, INITIAL_SETUP, QC_MODULES } from '../data/initialData';
import { DOCUMENT_NUMBER } from './qcHelpers';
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

test('buildQualityReportWorkbook generates Rekapitulasi, Detail Data, and selected parameter sheets with DOC. NO, Operator, Group Leader, and Monitoring Produk', () => {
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
  assert.equal(recapRows[0][0], 'Laporan Kualitas Pasting - Rekapitulasi Per Monitoring Produk');
  assert.equal(recapRows[0][2], DOCUMENT_NUMBER);
  assert.equal(recapRows[3][0], 'Operator');
  assert.equal(recapRows[3][1], INITIAL_SETUP.operator);
  assert.equal(recapRows[3][2], 'Group Leader');
  assert.equal(recapRows[3][3], INITIAL_SETUP.groupLeader);
  assert.equal(recapRows[6][1], 'Monitoring Produk');
  const paramNames = recapRows.slice(7).map((row) => row[1]);
  assert.deepEqual(paramNames, ['Kerataan Tumpukan Plate', 'Parameter FDO']);

  const detailRows = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets['Detail Data'], {
    header: 1,
  });
  assert.equal(detailRows[0][2], DOCUMENT_NUMBER);
  assert.equal(detailRows[1][0], 'Operator');
  assert.equal(detailRows[1][1], INITIAL_SETUP.operator);
  assert.equal(detailRows[1][2], 'Group Leader');
  assert.equal(detailRows[1][3], INITIAL_SETUP.groupLeader);
  assert.equal(detailRows[3][0], 'No');
  assert.equal(detailRows[3][7], 'Monitoring Produk');
  assert.equal(detailRows[3][13], 'Operator');
  assert.equal(detailRows[3][14], 'Group Leader');
  assert.equal(detailRows[4][13], INITIAL_SETUP.operator);
  assert.equal(detailRows[4][14], INITIAL_SETUP.groupLeader);

  const fdoRows = XLSX.utils.sheet_to_json<(string | number)[]>(
    wb.Sheets[getModuleSheetName('parameter-fdo')],
    { header: 1 }
  );
  assert.equal(fdoRows[0][2], DOCUMENT_NUMBER);
  assert.equal(fdoRows[1][0], 'Operator');
  assert.equal(fdoRows[1][1], INITIAL_SETUP.operator);
  assert.equal(fdoRows[1][2], 'Group Leader');
  assert.equal(fdoRows[1][3], INITIAL_SETUP.groupLeader);
  assert.equal(fdoRows[3][7], 'Setting (°C)');
  assert.equal(fdoRows[3][8], 'Aktual (°C)');
  assert.equal(fdoRows[4][7], 220);
  assert.equal(fdoRows[4][8], 220);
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
