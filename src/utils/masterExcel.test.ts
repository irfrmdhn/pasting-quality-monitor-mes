import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  INITIAL_EMPLOYEES,
  INITIAL_FDO_SPECS,
  INITIAL_PLATE_SPECS,
} from '../data/initialData';
import {
  createEmployeeMasterExcelBuffer,
  createFdoMasterExcelBuffer,
  createPlateMasterExcelBuffer,
  parseEmployeeMasterExcelBuffer,
  parseFdoMasterExcelBuffer,
  parsePlateMasterExcelBuffer,
} from './masterExcel';

function makeWorkbookBuffer(sheetName: string, aoa: (string | number)[][]): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, sheet, sheetName);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

test('Plate Positive and Negative Excel export/import round-trips, upserts, and validates bounds', () => {
  const posBuf = createPlateMasterExcelBuffer('Positive', INITIAL_PLATE_SPECS);
  const posWorkbook = XLSX.read(new Uint8Array(posBuf), { type: 'array' });
  assert.deepEqual(posWorkbook.SheetNames, ['Master Positive']);

  const roundTrip = parsePlateMasterExcelBuffer(posBuf, 'Positive', INITIAL_PLATE_SPECS);
  assert.equal(roundTrip.errors.length, 0);
  assert.equal(roundTrip.addedCount, 0);
  assert.equal(
    roundTrip.updatedCount,
    INITIAL_PLATE_SPECS.filter((s) => s.pastaType === 'Positive').length
  );

  // Add a new Negative plate + update an existing Negative plate
  const negImportBuf = makeWorkbookBuffer('Master Negative', [
    [
      'Type Plate',
      'Berat LSL (g)',
      'Berat Target (g)',
      'Berat USL (g)',
      'Tebal LSL (mm)',
      'Tebal Target (mm)',
      'Tebal USL (mm)',
      'Moisture Loss Min (%)',
      'Moisture Loss Max (%)',
      'Moisture Pasta Min (%)',
      'Moisture Pasta Max (%)',
      'Penetrasi Min (%)',
      'Penetrasi Max (%)',
    ],
    ['F1.4', 140, 148, 156, 1.3, 1.42, 1.54, 0.5, 2.5, 10, '', 80, ''],
    ['NEG-NEW', 150, 158, 165, 1.35, 1.45, 1.55, 0.5, 2.5, 10, 16, 80, 95],
  ]);

  const negResult = parsePlateMasterExcelBuffer(negImportBuf, 'Negative', INITIAL_PLATE_SPECS);
  assert.equal(negResult.errors.length, 0);
  assert.equal(negResult.updatedCount, 1);
  assert.equal(negResult.addedCount, 1);
  const updatedF14 = negResult.specs.find(
    (s) => s.pastaType === 'Negative' && s.plateType === 'F1.4'
  );
  assert.equal(updatedF14?.weightTarget, 148);
  const addedNeg = negResult.specs.find(
    (s) => s.pastaType === 'Negative' && s.plateType === 'NEG-NEW'
  );
  assert.equal(addedNeg?.moisturePastaMax, 16);
  assert.equal(addedNeg?.penetrasiMax, 95);

  // Reject invalid LSL > Target
  const invalidBuf = makeWorkbookBuffer('Master Positive', [
    [
      'Type Plate',
      'Berat LSL (g)',
      'Berat Target (g)',
      'Berat USL (g)',
      'Tebal LSL (mm)',
      'Tebal Target (mm)',
      'Tebal USL (mm)',
      'Moisture Loss Min (%)',
      'Moisture Loss Max (%)',
      'Moisture Pasta Min (%)',
      'Moisture Pasta Max (%)',
      'Penetrasi Min (%)',
      'Penetrasi Max (%)',
    ],
    ['BAD-1', 150, 140, 160, 1.35, 1.5, 1.65, 1.0, 2.5, 10, '', 80, ''],
  ]);
  const badResult = parsePlateMasterExcelBuffer(invalidBuf, 'Positive', INITIAL_PLATE_SPECS);
  assert.ok(badResult.errors.length > 0);
  assert.equal(badResult.specs.length, INITIAL_PLATE_SPECS.length);
});

test('Master Parameter FDO Excel export/import updates lines and rejects min > max', () => {
  const fdoBuf = createFdoMasterExcelBuffer(INITIAL_FDO_SPECS);
  const wb = XLSX.read(new Uint8Array(fdoBuf), { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['Master Parameter FDO']);

  const importBuf = makeWorkbookBuffer('FDO', [
    ['Line', 'Temp Min (°C)', 'Temp Max (°C)'],
    ['1', 195, 295],
    ['Line 2', 180, 210],
  ]);
  const res = parseFdoMasterExcelBuffer(importBuf, INITIAL_FDO_SPECS);
  assert.equal(res.errors.length, 0);
  assert.equal(res.updatedCount, 2);
  assert.equal(res.specs.find((f) => f.line === 'Line 1')?.tempMin, 195);
  assert.equal(res.specs.find((f) => f.line === 'Line 2')?.tempMax, 210);

  const badBuf = makeWorkbookBuffer('FDO', [
    ['Line', 'Temp Min (°C)', 'Temp Max (°C)'],
    ['Line 3', 260, 200],
  ]);
  const badRes = parseFdoMasterExcelBuffer(badBuf, INITIAL_FDO_SPECS);
  assert.ok(badRes.errors[0].includes('Temp Min'));
});

test('Master Nama Karyawan Excel export/import uses NPK, upserts records, and rejects invalid roles', () => {
  const empBuf = createEmployeeMasterExcelBuffer(INITIAL_EMPLOYEES);
  const wb = XLSX.read(new Uint8Array(empBuf), { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['Master Nama Karyawan']);

  const rows = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets['Master Nama Karyawan'], {
    header: 1,
  });
  assert.deepEqual(rows[0], ['NPK', 'Nama Karyawan', 'Jabatan / Peran']);

  const importBuf = makeWorkbookBuffer('Karyawan', [
    ['NPK', 'Nama Karyawan', 'Jabatan / Peran'],
    ['emp-002', 'Andi Pratama Updated', 'Operator'],
    ['EMP-016', 'Slamet Riyadi', 'qc inspector'],
  ]);
  const res = parseEmployeeMasterExcelBuffer(importBuf, INITIAL_EMPLOYEES);
  assert.equal(res.errors.length, 0);
  assert.equal(res.updatedCount, 1);
  assert.equal(res.addedCount, 1);
  assert.equal(res.employees.find((e) => e.npk === 'EMP-002')?.name, 'Andi Pratama Updated');
  const added = res.employees.find((e) => e.npk === 'EMP-016');
  assert.equal(added?.name, 'Slamet Riyadi');
  assert.equal(added?.role, 'QC Inspector');

  const badRoleBuf = makeWorkbookBuffer('Karyawan', [
    ['NPK', 'Nama Karyawan', 'Jabatan / Peran'],
    ['EMP-099', 'Budi', 'Supervisor'],
  ]);
  const badRes = parseEmployeeMasterExcelBuffer(badRoleBuf, INITIAL_EMPLOYEES);
  assert.ok(badRes.errors[0].includes('Jabatan / Peran'));
});
