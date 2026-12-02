import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_INSTRUMENTS, INITIAL_PLATE_SPECS } from '../data/initialData';
import {
  formatInstrumentReading,
  generateInstrumentSampleValue,
  getInstrumentForModule,
  getInstrumentTargetFields,
  getModulesForInstrument,
  parseInstrumentReading,
} from './instrumentHelpers';

test('getInstrumentForModule maps dimensions, weights, and moisture pasta to the 3 instruments', () => {
  assert.equal(getInstrumentForModule('tebal-produk'), 'caliper-digital');
  assert.equal(getInstrumentForModule('kerataan-tumpukan'), 'caliper-digital');

  assert.equal(getInstrumentForModule('berat-produk'), 'timbangan-digital');
  assert.equal(getInstrumentForModule('selisih-berat'), 'timbangan-digital');
  assert.equal(getInstrumentForModule('moisture-loss'), 'timbangan-digital');

  assert.equal(getInstrumentForModule('moisture-pasta'), 'moisture-analyzer');

  assert.equal(getInstrumentForModule('parameter-fdo'), null);
  assert.equal(getInstrumentForModule('penetrasi'), null);
});

test('getModulesForInstrument returns all linked monitoring modules', () => {
  assert.deepEqual(getModulesForInstrument('caliper-digital'), [
    'tebal-produk',
    'kerataan-tumpukan',
  ]);
  assert.deepEqual(getModulesForInstrument('timbangan-digital'), [
    'berat-produk',
    'selisih-berat',
    'moisture-loss',
  ]);
  assert.deepEqual(getModulesForInstrument('moisture-analyzer'), ['moisture-pasta']);
});

test('parseInstrumentReading parses serial frames from caliper, scale, and moisture analyzer', () => {
  assert.equal(parseInstrumentReading('ST,GS,+  500.4 g'), 500.4);
  assert.equal(parseInstrumentReading('+15.24 mm'), 15.24);
  assert.equal(parseInstrumentReading('MC: 11,45 %'), 11.45);
  assert.equal(parseInstrumentReading('-0.12'), -0.12);
  assert.equal(parseInstrumentReading('ERR: NO DATA'), null);
  assert.equal(parseInstrumentReading('   '), null);
});

test('getInstrumentTargetFields defines target input slots for all 6 instrument modules', () => {
  assert.equal(getInstrumentTargetFields('berat-produk').length, 2);
  assert.equal(getInstrumentTargetFields('tebal-produk').length, 4);
  assert.equal(getInstrumentTargetFields('kerataan-tumpukan').length, 1);
  assert.equal(getInstrumentTargetFields('selisih-berat').length, 4);
  assert.equal(getInstrumentTargetFields('moisture-loss').length, 3);
  assert.equal(getInstrumentTargetFields('moisture-pasta').length, 1);
  assert.equal(getInstrumentTargetFields('parameter-fdo').length, 0);
});

test('generateInstrumentSampleValue produces spec-aligned readings and formats cleanly', () => {
  const plateSpec = INITIAL_PLATE_SPECS[0];
  const caliper = INITIAL_INSTRUMENTS.find((d) => d.id === 'caliper-digital')!;
  const scale = INITIAL_INSTRUMENTS.find((d) => d.id === 'timbangan-digital')!;
  const moisture = INITIAL_INSTRUMENTS.find((d) => d.id === 'moisture-analyzer')!;

  const tebalSample = generateInstrumentSampleValue({
    instrument: caliper,
    moduleId: 'tebal-produk',
    targetKey: 'posA',
    plateSpec,
    stepSeed: 2,
  });
  assert.ok(tebalSample > 14 && tebalSample < 16);

  const afterFdoWeight = generateInstrumentSampleValue({
    instrument: scale,
    moduleId: 'berat-produk',
    targetKey: 'beratPlateAfterFdo',
    plateSpec,
    stepSeed: 2,
  });
  assert.ok(afterFdoWeight >= 1790 && afterFdoWeight <= 1810);

  const moistureSample = generateInstrumentSampleValue({
    instrument: moisture,
    moduleId: 'moisture-pasta',
    targetKey: 'moisturePasta',
    plateSpec,
    stepSeed: 2,
  });
  assert.ok(moistureSample >= 10 && moistureSample <= 13);

  assert.equal(formatInstrumentReading(15.2, 'mm', 2), '15.20 mm');
  assert.equal(formatInstrumentReading(null, 'g', 1), '—');
});
