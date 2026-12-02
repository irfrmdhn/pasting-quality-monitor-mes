import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_EMPLOYEES,
  INITIAL_FDO_SPECS,
  INITIAL_INSPECTIONS,
  INITIAL_PLATE_SPECS,
} from '../data/initialData';
import {
  SECONDARY_REPORT_MODULE_IDS,
  buildModuleReportChartSeries,
  buildReportChartSeries,
  calculateBeratPastaFromGrid,
  calculateKerataanHasil,
  calculateMoistureLoss,
  calculateSelisihBerat,
  calculateSelisihBeratSidePasta,
  calculateTebalRataRataPerPlate,
  computeSpcStats,
  evaluateModuleMeasurement,
  formatRealtimeDate,
  formatRealtimeTime,
  formatThousandsComma,
  generateThicknessSeriesForFilter,
  generateWeightSeriesForFilter,
  getDefaultStatusForModule,
  getEmployeeNamesByRole,
  getStatusOptionsForModule,
  parseThousandsInput,
  suggestNextEmployeeNpk,
  validateEmployeeDraft,
} from './qcHelpers';

const posF14Spec = INITIAL_PLATE_SPECS[0];

test('calculateBeratPastaFromGrid computes (B - A) / 10 and evaluates against LSL/USL', () => {
  const cOk = calculateBeratPastaFromGrid(500, 1800);
  assert.equal(cOk, 130);
  assert.equal(evaluateModuleMeasurement('berat-produk', cOk, posF14Spec).result, 'OK');

  const cLow = calculateBeratPastaFromGrid(500, 1730);
  assert.equal(cLow, 123);
  assert.equal(evaluateModuleMeasurement('berat-produk', cLow, posF14Spec).result, 'NG');

  const cHigh = calculateBeratPastaFromGrid(500, 1940);
  assert.equal(cHigh, 144);
  assert.equal(evaluateModuleMeasurement('berat-produk', cHigh, posF14Spec).result, 'NG');
});

test('formatThousandsComma and parseThousandsInput handle comma thousands separators', () => {
  assert.equal(formatThousandsComma(0), '0');
  assert.equal(formatThousandsComma(14), '14');
  assert.equal(formatThousandsComma(1250), '1,250');
  assert.equal(formatThousandsComma(1500000), '1,500,000');
  assert.equal(parseThousandsInput('12,500'), 12500);
  assert.equal(parseThousandsInput('abc1,234'), 1234);
  assert.equal(parseThousandsInput(''), 0);
});

test('computeSpcStats calculates min, max, average, stdev, cp, cpk, count accurately', () => {
  const stats = computeSpcStats([130, 132, 128, 134], 124, 143);
  assert.equal(stats.count, 4);
  assert.equal(stats.min, 128);
  assert.equal(stats.max, 134);
  assert.equal(stats.average, 131);
  assert.ok(Math.abs(stats.stdev - Math.sqrt(20 / 3)) < 1e-6);
  assert.ok(stats.cp !== null && stats.cp > 0);
  assert.ok(stats.cpk !== null && stats.cpk > 0);
});

test('computeSpcStats handles empty and single-sample arrays safely', () => {
  const emptyStats = computeSpcStats([], 1.35, 1.65);
  assert.equal(emptyStats.count, 0);
  assert.equal(emptyStats.cp, null);
  assert.equal(emptyStats.cpk, null);

  const singleStats = computeSpcStats([1.5], 1.35, 1.65);
  assert.equal(singleStats.count, 1);
  assert.equal(singleStats.min, 1.5);
  assert.equal(singleStats.max, 1.5);
  assert.equal(singleStats.stdev, 0);
  assert.equal(singleStats.cp, null);
});

test('generateWeightSeriesForFilter returns real matching points for baseline filter', () => {
  const points = generateWeightSeriesForFilter(
    INITIAL_INSPECTIONS,
    {
      date: '2026-11-28',
      shift: 'Shift 1',
      line: 'Line 1',
      pastaType: 'Positive',
      plateType: 'F1.4',
    },
    posF14Spec
  );
  assert.ok(points.length >= 2);
  assert.equal(points[0].record?.moduleId, 'berat-produk');
});

test('generateThicknessSeriesForFilter returns real matching points and deterministic fallback for other lines', () => {
  const baseline = generateThicknessSeriesForFilter(
    INITIAL_INSPECTIONS,
    {
      date: '2026-11-28',
      shift: 'Shift 1',
      line: 'Line 1',
      pastaType: 'Positive',
      plateType: 'F1.4',
    },
    posF14Spec
  );
  assert.equal(baseline.length, 2);
  assert.equal(baseline[0].value, 1.68);
  assert.equal(baseline[0].result, 'NG');
  assert.equal(baseline[1].value, 1.51);
  assert.equal(baseline[1].result, 'OK');

  const line2 = generateThicknessSeriesForFilter(
    INITIAL_INSPECTIONS,
    {
      date: '2026-11-28',
      shift: 'Shift 1',
      line: 'Line 2',
      pastaType: 'Positive',
      plateType: 'F1.4',
    },
    posF14Spec
  );
  assert.equal(line2.length, 8);
  assert.ok(line2.every((p) => p.value > 1.0 && p.value < 2.2));
});

test('evaluateModuleMeasurement evaluates tebal-produk against LSL/USL bounds', () => {
  const okEval = evaluateModuleMeasurement('tebal-produk', 1.5, posF14Spec);
  assert.equal(okEval.result, 'OK');
  assert.equal(okEval.actualDisplay, '1.50 mm');

  const ngEval = evaluateModuleMeasurement('tebal-produk', 1.68, posF14Spec);
  assert.equal(ngEval.result, 'NG');
});

test('calculateTebalRataRataPerPlate computes ((A+B+C+D)/4)/10 and evaluates against LSL/USL', () => {
  const avg = calculateTebalRataRataPerPlate([15.3, 15.2, 15.6, 15.7]);
  assert.equal(avg, 1.55);
  const evalOk = evaluateModuleMeasurement('tebal-produk', avg, posF14Spec);
  assert.equal(evalOk.result, 'OK');
  assert.equal(evalOk.actualDisplay, '1.55 mm');

  const highAvg = calculateTebalRataRataPerPlate([17.0, 17.0, 17.0, 17.0]);
  assert.equal(highAvg, 1.7);
  assert.equal(evaluateModuleMeasurement('tebal-produk', highAvg as number, posF14Spec).result, 'NG');
  assert.equal(calculateTebalRataRataPerPlate([]), null);
});

test('calculateKerataanHasil computes (kerataan - 10) and evaluates against Maksimal 10 mm spec', () => {
  const hasilOk = calculateKerataanHasil(14.0);
  assert.equal(hasilOk, 4.0);
  const okEval = evaluateModuleMeasurement('kerataan-tumpukan', hasilOk, posF14Spec);
  assert.equal(okEval.result, 'OK');
  assert.equal(okEval.specDisplay, 'Maksimal 10 mm');
  assert.equal(okEval.actualDisplay, '4.0 mm');

  const hasilBoundary = calculateKerataanHasil(20.0);
  assert.equal(hasilBoundary, 10.0);
  assert.equal(evaluateModuleMeasurement('kerataan-tumpukan', hasilBoundary, posF14Spec).result, 'OK');

  const hasilNg = calculateKerataanHasil(21.5);
  assert.equal(hasilNg, 11.5);
  const ngEval = evaluateModuleMeasurement('kerataan-tumpukan', hasilNg, posF14Spec);
  assert.equal(ngEval.result, 'NG');
  assert.equal(ngEval.actualDisplay, '11.5 mm');
});

test('calculateSelisihBeratSidePasta and calculateSelisihBerat evaluate against Maksimal 3 g spec', () => {
  const cKanan = calculateSelisihBeratSidePasta(50.0, 180.0);
  const cKiri = calculateSelisihBeratSidePasta(50.0, 178.0);
  assert.equal(cKanan, 130.0);
  assert.equal(cKiri, 128.0);

  const selisihOk = calculateSelisihBerat(cKanan, cKiri);
  assert.equal(selisihOk, 2.0);
  const okEval = evaluateModuleMeasurement('selisih-berat', selisihOk, posF14Spec);
  assert.equal(okEval.result, 'OK');
  assert.equal(okEval.specDisplay, 'Maksimal 3 g');
  assert.equal(okEval.actualDisplay, '2.0 g');

  const cKiriFlipped = calculateSelisihBeratSidePasta(50.0, 183.5);
  const selisihNg = calculateSelisihBerat(cKanan, cKiriFlipped);
  assert.equal(selisihNg, 3.5);
  const ngEval = evaluateModuleMeasurement('selisih-berat', selisihNg, posF14Spec);
  assert.equal(ngEval.result, 'NG');
  assert.equal(ngEval.actualDisplay, '3.5 g');
});

test('getStatusOptionsForModule returns Startup, After break, Adjustment for the 6 non-periodic modules', () => {
  const startupModules = [
    'kerataan-tumpukan',
    'selisih-berat',
    'moisture-loss',
    'moisture-pasta',
    'parameter-fdo',
    'penetrasi',
  ] as const;

  for (const mod of startupModules) {
    const opts = getStatusOptionsForModule(mod);
    assert.deepEqual(
      opts.map((o) => o.label),
      ['Startup', 'After break', 'Adjustment']
    );
    assert.equal(getDefaultStatusForModule(mod), 'Start up');
  }

  for (const mod of ['berat-produk', 'tebal-produk'] as const) {
    const opts = getStatusOptionsForModule(mod);
    assert.equal(opts.length, 6);
    assert.equal(getDefaultStatusForModule(mod), 'Normal');
  }
});

test('Positive and Negative plate specs enforce requested moisture loss, minimal 10% moisture pasta, and minimal 80% penetrasi', () => {
  const posSpecs = INITIAL_PLATE_SPECS.filter((s) => s.pastaType === 'Positive');
  const negSpecs = INITIAL_PLATE_SPECS.filter((s) => s.pastaType === 'Negative');
  assert.ok(posSpecs.length > 0 && negSpecs.length > 0);

  for (const s of posSpecs) {
    assert.equal(s.moistureLossMin, 1.0);
    assert.equal(s.moistureLossMax, 2.5);
    assert.equal(s.moisturePastaMin, 10);
    assert.equal(s.moisturePastaMax, null);
    assert.equal(s.penetrasiMin, 80);
    assert.equal(s.penetrasiMax, null);
  }

  for (const s of negSpecs) {
    assert.equal(s.moistureLossMin, 0.5);
    assert.equal(s.moistureLossMax, 2.5);
    assert.equal(s.moisturePastaMin, 10);
    assert.equal(s.moisturePastaMax, null);
    assert.equal(s.penetrasiMin, 80);
    assert.equal(s.penetrasiMax, null);
  }

  const pos = posSpecs[0];
  const neg = negSpecs[0];

  assert.equal(evaluateModuleMeasurement('moisture-loss', 0.8, pos).result, 'NG');
  assert.equal(evaluateModuleMeasurement('moisture-loss', 0.8, neg).result, 'OK');
  assert.equal(evaluateModuleMeasurement('moisture-loss', 1.0, pos).specDisplay, '1.0 – 2.5 %');
  assert.equal(evaluateModuleMeasurement('moisture-loss', 0.5, neg).specDisplay, '0.5 – 2.5 %');

  assert.equal(evaluateModuleMeasurement('moisture-pasta', 10, pos).result, 'OK');
  assert.equal(evaluateModuleMeasurement('moisture-pasta', 14.5, pos).result, 'OK');
  assert.equal(evaluateModuleMeasurement('moisture-pasta', 9.9, pos).result, 'NG');
  assert.equal(evaluateModuleMeasurement('moisture-pasta', 10, pos).specDisplay, 'Minimal 10 %');

  const penOk = evaluateModuleMeasurement('penetrasi', 80, neg);
  assert.equal(penOk.result, 'OK');
  assert.equal(penOk.unit, '%');
  assert.equal(penOk.actualDisplay, '80 %');
  assert.equal(penOk.specDisplay, 'Minimal 80 %');
  assert.equal(evaluateModuleMeasurement('penetrasi', 92, neg).result, 'OK');
  assert.equal(evaluateModuleMeasurement('penetrasi', 79, neg).result, 'NG');
});

test('Master Parameter FDO matches Line 1-4 temperature specs and evaluates Aktual accurately', () => {
  assert.deepEqual(
    INITIAL_FDO_SPECS.map((f) => ({ line: f.line, min: f.tempMin, max: f.tempMax })),
    [
      { line: 'Line 1', min: 190, max: 300 },
      { line: 'Line 2', min: 175, max: 200 },
      { line: 'Line 3', min: 175, max: 250 },
      { line: 'Line 4', min: 190, max: 300 },
    ]
  );

  const line1 = INITIAL_FDO_SPECS[0];
  const line2 = INITIAL_FDO_SPECS[1];

  const l1Ok = evaluateModuleMeasurement('parameter-fdo', 220, posF14Spec, line1);
  assert.equal(l1Ok.result, 'OK');
  assert.equal(l1Ok.actualDisplay, '220 °C');
  assert.equal(l1Ok.specDisplay, '190 – 300 °C');

  assert.equal(evaluateModuleMeasurement('parameter-fdo', 185, posF14Spec, line1).result, 'NG');
  assert.equal(evaluateModuleMeasurement('parameter-fdo', 185, posF14Spec, line2).result, 'OK');
  assert.equal(evaluateModuleMeasurement('parameter-fdo', 210, posF14Spec, line2).result, 'NG');
});

test('calculateMoistureLoss computes =(B-C) ÷ (B-A) x 100% and handles edge cases', () => {
  const lossOk = calculateMoistureLoss(50.0, 180.0, 177.6);
  assert.equal(lossOk, 1.85);
  const okEval = evaluateModuleMeasurement('moisture-loss', lossOk as number, posF14Spec);
  assert.equal(okEval.result, 'OK');
  assert.equal(okEval.actualDisplay, '1.85 %');
  assert.equal(okEval.specDisplay, '1.0 – 2.5 %');

  const lossNgHigh = calculateMoistureLoss(50.0, 180.0, 175.0);
  assert.equal(lossNgHigh, 3.85);
  assert.equal(
    evaluateModuleMeasurement('moisture-loss', lossNgHigh as number, posF14Spec).result,
    'NG'
  );

  const negF14Spec = INITIAL_PLATE_SPECS.find((s) => s.pastaType === 'Negative')!;
  const lossNegOk = calculateMoistureLoss(50.0, 150.0, 149.2);
  assert.equal(lossNegOk, 0.8);
  assert.equal(
    evaluateModuleMeasurement('moisture-loss', lossNegOk as number, negF14Spec).result,
    'OK'
  );
  assert.equal(
    evaluateModuleMeasurement('moisture-loss', lossNegOk as number, posF14Spec).result,
    'NG'
  );

  assert.equal(calculateMoistureLoss(50, 50, 49), null);
  assert.equal(calculateMoistureLoss(60, 50, 49), null);
});

test('buildReportChartSeries extracts chronological Berat and Tebal data strictly from search records', () => {
  const weightSeries = buildReportChartSeries(
    INITIAL_INSPECTIONS,
    'berat-produk',
    INITIAL_PLATE_SPECS,
    {
      startDate: '2026-11-28',
      endDate: '2026-11-28',
      pastaType: 'Positive',
      plateType: 'F1.4',
    },
    { pastaType: 'Positive', plateType: 'F1.4' }
  );

  assert.equal(weightSeries.points.length, 11);
  assert.equal(weightSeries.points[0].time, '07:40');
  assert.equal(weightSeries.points[weightSeries.points.length - 1].time, '09:10');
  assert.equal(weightSeries.target, 130);
  assert.equal(weightSeries.lsl, 124);
  assert.equal(weightSeries.usl, 143);

  const thicknessSeries = buildReportChartSeries(
    INITIAL_INSPECTIONS,
    'tebal-produk',
    INITIAL_PLATE_SPECS,
    {
      startDate: '2026-11-28',
      endDate: '2026-11-29',
      pastaType: 'All',
      plateType: 'All',
    },
    { pastaType: 'Positive', plateType: 'F1.4' }
  );

  assert.equal(thicknessSeries.points.length, 2);
  assert.equal(thicknessSeries.points[0].time, '11-28 08:02');
  assert.equal(thicknessSeries.points[0].result, 'NG');
  assert.equal(thicknessSeries.points[1].value, 1.51);

  const emptySeries = buildReportChartSeries(
    [],
    'berat-produk',
    INITIAL_PLATE_SPECS,
    {
      startDate: '2026-11-28',
      endDate: '2026-11-28',
      pastaType: 'Negative',
      plateType: 'LMX1.2',
    },
    { pastaType: 'Positive', plateType: 'F1.4' }
  );
  assert.equal(emptySeries.points.length, 0);
  assert.equal(emptySeries.pastaType, 'Negative');
  assert.equal(emptySeries.plateType, 'LMX1.2');
});

test('formatRealtimeDate and formatRealtimeTime format Indonesian real-time day, date, and HH:MM:SS clock', () => {
  const sample = new Date(2026, 10, 28, 15, 5, 9);
  assert.equal(formatRealtimeDate(sample), 'Sabtu, 28 Nov 2026');
  assert.equal(formatRealtimeTime(sample), '15:05:09');

  const monday = new Date(2026, 10, 30, 12, 33, 31);
  assert.equal(formatRealtimeDate(monday), 'Senin, 30 Nov 2026');
  assert.equal(formatRealtimeTime(monday), '12:33:31');

  const early = new Date(2026, 4, 5, 7, 30, 0);
  assert.equal(formatRealtimeDate(early), 'Selasa, 5 Mei 2026');
  assert.equal(formatRealtimeTime(early), '07:30:00');
});

test('Master Nama Karyawan helpers filter by role, suggest next NPK, and validate duplicates', () => {
  const operators = getEmployeeNamesByRole(INITIAL_EMPLOYEES, 'Operator');
  assert.ok(operators.includes('Si A'));
  assert.ok(!operators.includes('Budi Santoso'));

  const withFallback = getEmployeeNamesByRole(INITIAL_EMPLOYEES, 'Operator', 'Custom Legacy');
  assert.equal(withFallback[0], 'Custom Legacy');

  assert.equal(suggestNextEmployeeNpk(INITIAL_EMPLOYEES), 'EMP-016');

  const dupNpk = validateEmployeeDraft(
    { npk: 'emp-001', name: 'Baru', role: 'Operator' },
    INITIAL_EMPLOYEES
  );
  assert.ok(dupNpk.error?.includes('NPK EMP-001'));

  const dupNameRole = validateEmployeeDraft(
    { npk: 'EMP-099', name: 'si a', role: 'Operator' },
    INITIAL_EMPLOYEES
  );
  assert.ok(dupNameRole.error?.includes('sudah ada'));

  const valid = validateEmployeeDraft(
    { npk: ' emp-016 ', name: ' Bambang Wijaya ', role: 'Operator' },
    INITIAL_EMPLOYEES
  );
  assert.deepEqual(valid.cleaned, {
    npk: 'EMP-016',
    name: 'Bambang Wijaya',
    role: 'Operator',
  });
});

test('buildModuleReportChartSeries generates spec bounds and points for Monitoring Produk #3 to #8', () => {
  const results = SECONDARY_REPORT_MODULE_IDS.map((modId) =>
    buildModuleReportChartSeries(
      INITIAL_INSPECTIONS,
      modId,
      INITIAL_PLATE_SPECS,
      INITIAL_FDO_SPECS,
      {
        startDate: '2026-11-28',
        endDate: '2026-11-28',
        pastaType: 'Positive',
        plateType: 'F1.4',
        line: 'Line 1',
      },
      { pastaType: 'Positive', plateType: 'F1.4', line: 'Line 1' }
    )
  );

  assert.equal(results.length, 6);
  const byId = Object.fromEntries(results.map((r) => [r.moduleId, r]));

  assert.equal(byId['kerataan-tumpukan'].usl, 10);
  assert.equal(byId['kerataan-tumpukan'].lsl, null);
  assert.equal(byId['kerataan-tumpukan'].points[0].value, 4.0);

  assert.equal(byId['selisih-berat'].usl, 3);
  assert.equal(byId['selisih-berat'].lsl, null);
  assert.equal(byId['selisih-berat'].points[0].value, 2.0);

  assert.equal(byId['moisture-loss'].lsl, 1.0);
  assert.equal(byId['moisture-loss'].usl, 2.5);
  assert.equal(byId['moisture-loss'].points[0].value, 1.85);

  assert.equal(byId['moisture-pasta'].lsl, 10);
  assert.equal(byId['moisture-pasta'].usl, null);
  assert.equal(byId['moisture-pasta'].points[0].value, 11.3);

  assert.equal(byId['parameter-fdo'].lsl, 190);
  assert.equal(byId['parameter-fdo'].usl, 300);
  assert.equal(byId['parameter-fdo'].points[0].value, 220);

  assert.equal(byId['penetrasi'].lsl, 80);
  assert.equal(byId['penetrasi'].usl, null);
  assert.equal(byId['penetrasi'].points[0].value, 85);

  const line2Fdo = buildModuleReportChartSeries(
    [],
    'parameter-fdo',
    INITIAL_PLATE_SPECS,
    INITIAL_FDO_SPECS,
    {
      startDate: '2026-11-28',
      endDate: '2026-11-28',
      pastaType: 'Negative',
      plateType: 'All',
      line: 'Line 2',
    },
    { pastaType: 'Positive', plateType: 'F1.4', line: 'Line 1' }
  );
  assert.equal(line2Fdo.lsl, 175);
  assert.equal(line2Fdo.usl, 200);
  assert.equal(line2Fdo.points.length, 0);
});

