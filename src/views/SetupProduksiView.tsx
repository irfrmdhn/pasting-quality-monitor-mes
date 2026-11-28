import React, { useEffect, useState } from 'react';
import { LineType, PastaType, PlateSpec, ProductionSetup, ShiftType } from '../types/qc';
import {
  formatThousandsComma,
  getIndonesianDayName,
  getShiftDayLabel,
  getShiftHours,
  parseThousandsInput,
} from '../utils/qcHelpers';

const OPERATOR_OPTIONS = [
  'Si A',
  'Andi Pratama',
  'Dedi Kurniawan',
  'Rizky Ramadhan',
  'Wahyu Hidayat',
];

const INSPECTOR_OPTIONS = [
  'Budi Santoso',
  'Siti Rahma',
  'Dewi Lestari',
  'Hendro Wijaya',
  'Rina Kartika',
];

const GROUP_LEADER_OPTIONS = [
  'Si C',
  'Agus Salim',
  'Bambang Hermawan',
  'Taufik Hidayat',
  'Yudi Prasetyo',
];

interface SetupProduksiViewProps {
  setup: ProductionSetup;
  plateSpecs: PlateSpec[];
  onSaveSetup: (nextSetup: ProductionSetup) => void;
  onResetDemo: () => void;
}

export const SetupProduksiView: React.FC<SetupProduksiViewProps> = ({
  setup,
  plateSpecs,
  onSaveSetup,
  onResetDemo,
}) => {
  const [form, setForm] = useState<ProductionSetup>(setup);
  const [beltAgeText, setBeltAgeText] = useState<string>(() =>
    formatThousandsComma(setup.beltAgeDays)
  );

  useEffect(() => {
    setForm(setup);
    setBeltAgeText(formatThousandsComma(setup.beltAgeDays));
  }, [setup]);

  const operatorChoices = OPERATOR_OPTIONS.includes(form.operator)
    ? OPERATOR_OPTIONS
    : [form.operator, ...OPERATOR_OPTIONS];
  const inspectorChoices = INSPECTOR_OPTIONS.includes(form.inspector)
    ? INSPECTOR_OPTIONS
    : [form.inspector, ...INSPECTOR_OPTIONS];
  const groupLeaderChoices = GROUP_LEADER_OPTIONS.includes(form.groupLeader)
    ? GROUP_LEADER_OPTIONS
    : [form.groupLeader, ...GROUP_LEADER_OPTIONS];

  const availablePlates = plateSpecs
    .filter((s) => s.pastaType === form.pastaType)
    .map((s) => s.plateType);

  const handlePastaChange = (pastaType: PastaType) => {
    const plates = plateSpecs
      .filter((s) => s.pastaType === pastaType)
      .map((s) => s.plateType);
    setForm({
      ...form,
      pastaType,
      plateType: plates.includes(form.plateType) ? form.plateType : plates[0] || 'F1.4',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSetup(form);
  };

  const selectedSpec = plateSpecs.find(
    (s) => s.pastaType === form.pastaType && s.plateType === form.plateType
  );

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <section className="bg-surface border border-border rounded p-6 flex flex-col gap-5">
        <header className="border-b border-border pb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
              Setup Produksi Line Pasting
            </h1>
            <p className="font-body text-[13px] text-text-secondary">
              Konfigurasi shift berjalan, personel line, umur belt, serta target Type Pasta dan Type Plate.
            </p>
          </div>
          <span className="font-mono text-[12px] px-2.5 py-1 rounded-sm bg-accent-tint text-on-accent-tint">
            {form.batchCode}
          </span>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  Tanggal Produksi
                </span>
                <span className="font-mono text-[11px] font-medium text-accent">
                  {getIndonesianDayName(form.date)}
                </span>
              </div>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
                className="rounded border border-border bg-surface px-3 py-2 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-[12px] font-medium text-text-secondary">Shift</span>
                <span className="font-mono text-[11px] text-text-secondary">
                  {getShiftDayLabel(form.shift, form.date)}
                </span>
              </div>
              <select
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value as ShiftType })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="Shift 1">{getShiftHours('Shift 1', form.date)}</option>
                <option value="Shift 2">{getShiftHours('Shift 2', form.date)}</option>
                <option value="Shift 3">{getShiftHours('Shift 3', form.date)}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Line Pasting
              </span>
              <select
                value={form.line}
                onChange={(e) => setForm({ ...form, line: e.target.value as LineType })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="Line 1">Line 1</option>
                <option value="Line 2">Line 2</option>
                <option value="Line 3">Line 3</option>
                <option value="Line 4">Line 4</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Type Pasta
              </span>
              <select
                value={form.pastaType}
                onChange={(e) => handlePastaChange(e.target.value as PastaType)}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="Positive">Positive</option>
                <option value="Negative">Negative</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Type Plate
              </span>
              <select
                value={form.plateType}
                onChange={(e) => setForm({ ...form, plateType: e.target.value })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {availablePlates.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Kode Batch / Lot
              </span>
              <input
                type="text"
                value={form.batchCode}
                onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
                required
                className="rounded border border-border bg-surface px-3 py-2 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-border">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Operator
              </span>
              <select
                value={form.operator}
                onChange={(e) => setForm({ ...form, operator: e.target.value })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {operatorChoices.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                QC Inspector
              </span>
              <select
                value={form.inspector}
                onChange={(e) => setForm({ ...form, inspector: e.target.value })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {inspectorChoices.map((insp) => (
                  <option key={insp} value={insp}>
                    {insp}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Group Leader
              </span>
              <select
                value={form.groupLeader}
                onChange={(e) => setForm({ ...form, groupLeader: e.target.value })}
                className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {groupLeaderChoices.map((gl) => (
                  <option key={gl} value={gl}>
                    {gl}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Umur Belt (Pcs)
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={beltAgeText}
                onChange={(e) => {
                  const rawDigits = e.target.value.replace(/\D/g, '');
                  if (!rawDigits) {
                    setBeltAgeText('');
                    setForm({ ...form, beltAgeDays: 0 });
                    return;
                  }
                  const numericVal = parseThousandsInput(rawDigits);
                  setBeltAgeText(formatThousandsComma(numericVal));
                  setForm({ ...form, beltAgeDays: numericVal });
                }}
                onBlur={() => {
                  if (beltAgeText === '') {
                    setBeltAgeText(formatThousandsComma(form.beltAgeDays));
                  }
                }}
                required
                className="rounded border border-border bg-surface px-3 py-2 font-mono text-[13px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>

          {selectedSpec && (
            <div className="bg-surface-subtle border border-border rounded p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <div className="font-label text-[11px] uppercase text-text-secondary">
                  Berat Target
                </div>
                <div className="font-mono text-[14px] font-medium text-text-primary tabular-nums">
                  {selectedSpec.weightTarget} g ({selectedSpec.weightLsl}–{selectedSpec.weightUsl})
                </div>
              </div>
              <div>
                <div className="font-label text-[11px] uppercase text-text-secondary">
                  Tebal Target
                </div>
                <div className="font-mono text-[14px] font-medium text-text-primary tabular-nums">
                  {selectedSpec.thicknessTarget} mm ({selectedSpec.thicknessLsl}–{selectedSpec.thicknessUsl})
                </div>
              </div>
              <div>
                <div className="font-label text-[11px] uppercase text-text-secondary">
                  Moisture Loss
                </div>
                <div className="font-mono text-[14px] font-medium text-text-primary tabular-nums">
                  {selectedSpec.moistureLossMin}–{selectedSpec.moistureLossMax} %
                </div>
              </div>
              <div>
                <div className="font-label text-[11px] uppercase text-text-secondary">
                  Moisture Pasta
                </div>
                <div className="font-mono text-[14px] font-medium text-text-primary tabular-nums">
                  {selectedSpec.moisturePastaMin}–{selectedSpec.moisturePastaMax} %
                </div>
              </div>
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onResetDemo}
              className="px-4 py-2 rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-text-primary font-label text-[13px] font-medium transition-colors duration-100"
            >
              Reset Data Demo Awal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[14px] font-medium"
            >
              Simpan &amp; Terapkan Setup
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
};
