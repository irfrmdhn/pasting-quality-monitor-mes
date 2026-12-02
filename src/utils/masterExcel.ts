import * as XLSX from 'xlsx';
import { EmployeeRecord, EmployeeRole, FdoSpec, LineType, PastaType, PlateSpec } from '../types/qc';

function normalizeHeaderKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/[°()%]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeRowKeys(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[normalizeHeaderKey(k)] = v;
  }
  return out;
}

function getCellValue(normRow: Record<string, unknown>, candidates: string[]): unknown {
  for (const key of candidates) {
    if (key in normRow) {
      return normRow[key];
    }
  }
  return undefined;
}

function isEmptyRow(normRow: Record<string, unknown>): boolean {
  return Object.values(normRow).every((v) => String(v ?? '').trim() === '');
}

function parseOptionalNumber(raw: unknown): { ok: boolean; value: number | null } {
  const str = String(raw ?? '').trim();
  if (str === '' || str === '-') {
    return { ok: true, value: null };
  }
  const num = Number(str.replace(',', '.'));
  if (!Number.isFinite(num)) {
    return { ok: false, value: null };
  }
  return { ok: true, value: num };
}

function parseRequiredNumber(raw: unknown): number | null {
  const str = String(raw ?? '').trim();
  if (str === '') return null;
  const num = Number(str.replace(',', '.'));
  return Number.isFinite(num) ? num : null;
}

function normalizeEmployeeRole(raw: unknown): EmployeeRole | null {
  const text = String(raw ?? '').trim().toLowerCase();
  if (text === 'operator') return 'Operator';
  if (text === 'qc inspector' || text === 'inspector') return 'QC Inspector';
  if (text === 'group leader' || text === 'gl') return 'Group Leader';
  return null;
}

function normalizeFdoLine(raw: unknown): LineType | null {
  const text = String(raw ?? '').trim().toLowerCase();
  if (text === '1' || text === 'line 1') return 'Line 1';
  if (text === '2' || text === 'line 2') return 'Line 2';
  if (text === '3' || text === 'line 3') return 'Line 3';
  if (text === '4' || text === 'line 4') return 'Line 4';
  return null;
}

function readFirstSheetRows(buffer: ArrayBuffer): {
  rows: Record<string, unknown>[];
  error?: string;
} {
  try {
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], error: 'File Excel tidak memiliki sheet.' };
    }
    const sheet = wb.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const nonEmpty = rawRows.map(normalizeRowKeys).filter((r) => !isEmptyRow(r));
    if (nonEmpty.length === 0) {
      return { rows: [], error: 'File Excel kosong atau tidak memiliki baris data.' };
    }
    return { rows: nonEmpty };
  } catch {
    return {
      rows: [],
      error: 'Gagal membaca file Excel. Pastikan format file adalah .xlsx atau .xls yang valid.',
    };
  }
}

export function createPlateMasterExcelBuffer(
  pastaType: PastaType,
  plateSpecs: PlateSpec[]
): ArrayBuffer {
  const filtered = plateSpecs.filter((s) => s.pastaType === pastaType);
  const aoa: (string | number)[][] = [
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
    ...filtered.map((s) => [
      s.plateType,
      s.weightLsl,
      s.weightTarget,
      s.weightUsl,
      s.thicknessLsl,
      s.thicknessTarget,
      s.thicknessUsl,
      s.moistureLossMin,
      s.moistureLossMax,
      s.moisturePastaMin,
      s.moisturePastaMax ?? '',
      s.penetrasiMin,
      s.penetrasiMax ?? '',
    ]),
  ];

  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = aoa[0].map((header) => ({
    wch: Math.max(14, String(header).length + 3),
  }));
  XLSX.utils.book_append_sheet(wb, sheet, `Master ${pastaType}`);
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

export function parsePlateMasterExcelBuffer(
  buffer: ArrayBuffer,
  pastaType: PastaType,
  existingAllSpecs: PlateSpec[]
): {
  specs: PlateSpec[];
  addedCount: number;
  updatedCount: number;
  errors: string[];
} {
  const { rows, error } = readFirstSheetRows(buffer);
  if (error) {
    return { specs: existingAllSpecs, addedCount: 0, updatedCount: 0, errors: [error] };
  }

  const errors: string[] = [];
  const nextSpecs = [...existingAllSpecs];
  let addedCount = 0;
  let updatedCount = 0;

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const rawPlate = getCellValue(row, ['type plate', 'plate type', 'plate']);
    const plateType = String(rawPlate ?? '').trim().toUpperCase();
    if (!plateType) {
      errors.push(`Baris ${rowNum}: Kolom Type Plate wajib diisi.`);
      return;
    }

    const weightLsl = parseRequiredNumber(getCellValue(row, ['berat lsl g', 'berat lsl', 'weight lsl g', 'weight lsl']));
    const weightTarget = parseRequiredNumber(getCellValue(row, ['berat target g', 'berat target', 'target g', 'weight target g', 'weight target']));
    const weightUsl = parseRequiredNumber(getCellValue(row, ['berat usl g', 'berat usl', 'weight usl g', 'weight usl']));

    const thicknessLsl = parseRequiredNumber(getCellValue(row, ['tebal lsl mm', 'tebal lsl', 'thickness lsl mm', 'thickness lsl']));
    const thicknessTarget = parseRequiredNumber(getCellValue(row, ['tebal target mm', 'tebal target', 'thickness target mm', 'thickness target']));
    const thicknessUsl = parseRequiredNumber(getCellValue(row, ['tebal usl mm', 'tebal usl', 'thickness usl mm', 'thickness usl']));

    const moistureLossMin = parseRequiredNumber(getCellValue(row, ['moisture loss min', 'ml min']));
    const moistureLossMax = parseRequiredNumber(getCellValue(row, ['moisture loss max', 'ml max']));
    const moisturePastaMin = parseRequiredNumber(getCellValue(row, ['moisture pasta min', 'mp min']));
    const moisturePastaMaxParsed = parseOptionalNumber(getCellValue(row, ['moisture pasta max', 'mp max']));
    const penetrasiMin = parseRequiredNumber(getCellValue(row, ['penetrasi min']));
    const penetrasiMaxParsed = parseOptionalNumber(getCellValue(row, ['penetrasi max']));

    if (
      weightLsl === null ||
      weightTarget === null ||
      weightUsl === null ||
      thicknessLsl === null ||
      thicknessTarget === null ||
      thicknessUsl === null ||
      moistureLossMin === null ||
      moistureLossMax === null ||
      moisturePastaMin === null ||
      !moisturePastaMaxParsed.ok ||
      penetrasiMin === null ||
      !penetrasiMaxParsed.ok
    ) {
      errors.push(`Baris ${rowNum} (${plateType}): Pastikan seluruh kolom angka spesifikasi terisi dengan benar.`);
      return;
    }

    if (weightLsl > weightTarget || weightTarget > weightUsl) {
      errors.push(`Baris ${rowNum} (${plateType}): Berat harus memenuhi LSL <= Target <= USL.`);
      return;
    }
    if (thicknessLsl > thicknessTarget || thicknessTarget > thicknessUsl) {
      errors.push(`Baris ${rowNum} (${plateType}): Tebal harus memenuhi LSL <= Target <= USL.`);
      return;
    }
    if (moistureLossMin > moistureLossMax) {
      errors.push(`Baris ${rowNum} (${plateType}): Moisture Loss Min tidak boleh melebihi Max.`);
      return;
    }
    if (moisturePastaMaxParsed.value !== null && moisturePastaMin > moisturePastaMaxParsed.value) {
      errors.push(`Baris ${rowNum} (${plateType}): Moisture Pasta Min tidak boleh melebihi Max.`);
      return;
    }
    if (penetrasiMaxParsed.value !== null && penetrasiMin > penetrasiMaxParsed.value) {
      errors.push(`Baris ${rowNum} (${plateType}): Penetrasi Min tidak boleh melebihi Max.`);
      return;
    }

    const existingIdx = nextSpecs.findIndex(
      (s) => s.pastaType === pastaType && s.plateType.toUpperCase() === plateType
    );

    const nextRecord: PlateSpec = {
      id:
        existingIdx >= 0
          ? nextSpecs[existingIdx].id
          : `${pastaType.toLowerCase()}-${plateType.toLowerCase()}-${Date.now()}-${idx}`,
      pastaType,
      plateType,
      weightLsl,
      weightTarget,
      weightUsl,
      thicknessLsl,
      thicknessTarget,
      thicknessUsl,
      selisihMax: existingIdx >= 0 ? nextSpecs[existingIdx].selisihMax : 3.0,
      moistureLossMin,
      moistureLossMax,
      moisturePastaMin,
      moisturePastaMax: moisturePastaMaxParsed.value,
      penetrasiMin,
      penetrasiMax: penetrasiMaxParsed.value,
    };

    if (existingIdx >= 0) {
      nextSpecs[existingIdx] = nextRecord;
      updatedCount += 1;
    } else {
      nextSpecs.push(nextRecord);
      addedCount += 1;
    }
  });

  if (errors.length > 0) {
    return { specs: existingAllSpecs, addedCount: 0, updatedCount: 0, errors };
  }

  return { specs: nextSpecs, addedCount, updatedCount, errors: [] };
}

export function createFdoMasterExcelBuffer(fdoSpecs: FdoSpec[]): ArrayBuffer {
  const aoa: (string | number)[][] = [
    ['Line', 'Temp Min (°C)', 'Temp Max (°C)'],
    ...fdoSpecs.map((f) => [f.line, f.tempMin, f.tempMax]),
  ];
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, sheet, 'Master Parameter FDO');
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

export function parseFdoMasterExcelBuffer(
  buffer: ArrayBuffer,
  existingFdoSpecs: FdoSpec[]
): {
  specs: FdoSpec[];
  updatedCount: number;
  errors: string[];
} {
  const { rows, error } = readFirstSheetRows(buffer);
  if (error) {
    return { specs: existingFdoSpecs, updatedCount: 0, errors: [error] };
  }

  const errors: string[] = [];
  const nextSpecs = [...existingFdoSpecs];
  let updatedCount = 0;

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const rawLine = getCellValue(row, ['line', 'line pasting']);
    const line = normalizeFdoLine(rawLine);
    if (!line) {
      errors.push(`Baris ${rowNum}: Kolom Line harus berupa Line 1 – Line 4 (atau 1 – 4).`);
      return;
    }

    const tempMin = parseRequiredNumber(getCellValue(row, ['temp min c', 'temp min', 'min']));
    const tempMax = parseRequiredNumber(getCellValue(row, ['temp max c', 'temp max', 'max']));

    if (tempMin === null || tempMax === null) {
      errors.push(`Baris ${rowNum} (${line}): Temp Min dan Temp Max wajib berupa angka.`);
      return;
    }
    if (tempMin > tempMax) {
      errors.push(`Baris ${rowNum} (${line}): Temp Min tidak boleh lebih besar dari Temp Max.`);
      return;
    }

    const existingIdx = nextSpecs.findIndex((f) => f.line === line);
    if (existingIdx >= 0) {
      nextSpecs[existingIdx] = { ...nextSpecs[existingIdx], tempMin, tempMax };
      updatedCount += 1;
    } else {
      nextSpecs.push({
        id: `fdo-${line.toLowerCase().replace(/\s+/g, '-')}`,
        line,
        tempMin,
        tempMax,
      });
      updatedCount += 1;
    }
  });

  if (errors.length > 0) {
    return { specs: existingFdoSpecs, updatedCount: 0, errors };
  }

  return { specs: nextSpecs, updatedCount, errors: [] };
}

export function createEmployeeMasterExcelBuffer(employees: EmployeeRecord[]): ArrayBuffer {
  const aoa: (string | number)[][] = [
    ['NPK', 'Nama Karyawan', 'Jabatan / Peran'],
    ...employees.map((e) => [e.npk, e.name, e.role]),
  ];
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, sheet, 'Master Nama Karyawan');
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

export function parseEmployeeMasterExcelBuffer(
  buffer: ArrayBuffer,
  existingEmployees: EmployeeRecord[]
): {
  employees: EmployeeRecord[];
  addedCount: number;
  updatedCount: number;
  errors: string[];
} {
  const { rows, error } = readFirstSheetRows(buffer);
  if (error) {
    return { employees: existingEmployees, addedCount: 0, updatedCount: 0, errors: [error] };
  }

  const errors: string[] = [];
  const nextEmployees = [...existingEmployees];
  let addedCount = 0;
  let updatedCount = 0;

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const npk = String(getCellValue(row, ['npk', 'npk karyawan']) ?? '')
      .trim()
      .toUpperCase();
    const name = String(getCellValue(row, ['nama karyawan', 'nama', 'name']) ?? '').trim();
    const role = normalizeEmployeeRole(
      getCellValue(row, ['jabatan peran', 'jabatan', 'peran', 'role'])
    );

    if (!npk) {
      errors.push(`Baris ${rowNum}: Kolom NPK wajib diisi.`);
      return;
    }
    if (!name) {
      errors.push(`Baris ${rowNum} (${npk}): Kolom Nama Karyawan wajib diisi.`);
      return;
    }
    if (!role) {
      errors.push(
        `Baris ${rowNum} (${npk}): Jabatan / Peran harus Operator, QC Inspector, atau Group Leader.`
      );
      return;
    }

    const existingIdx = nextEmployees.findIndex(
      (e) => e.npk.trim().toUpperCase() === npk
    );
    const conflictNameRole = nextEmployees.some(
      (e, idx2) =>
        idx2 !== existingIdx &&
        e.role === role &&
        e.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (conflictNameRole) {
      errors.push(
        `Baris ${rowNum} (${npk}): Nama "${name}" dengan jabatan ${role} sudah terdaftar pada NPK lain.`
      );
      return;
    }

    if (existingIdx >= 0) {
      nextEmployees[existingIdx] = {
        ...nextEmployees[existingIdx],
        npk,
        name,
        role,
      };
      updatedCount += 1;
    } else {
      nextEmployees.push({
        id: `emp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        npk,
        name,
        role,
      });
      addedCount += 1;
    }
  });

  if (errors.length > 0) {
    return { employees: existingEmployees, addedCount: 0, updatedCount: 0, errors };
  }

  return { employees: nextEmployees, addedCount, updatedCount, errors: [] };
}

export function triggerExcelArrayBufferDownload(buffer: ArrayBuffer, filename: string): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
