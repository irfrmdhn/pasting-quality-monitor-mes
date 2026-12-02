import React from 'react';
import { SpcChart } from '../components/SpcChart';
import {
  InspectionRecord,
  PlateSpec,
  ProductionSetup,
} from '../types/qc';
import {
  computeSpcStats,
  formatIndonesianDate,
  generateThicknessSeriesForFilter,
  generateWeightSeriesForFilter,
  getIndonesianDayName,
  getShiftHours,
  SpcStats,
} from '../utils/qcHelpers';

interface DashboardViewProps {
  setup: ProductionSetup;
  plateSpecs: PlateSpec[];
  inspections: InspectionRecord[];
  onSelectInspection: (record: InspectionRecord) => void;
}

interface SpcStatsGridProps {
  ariaLabel: string;
  stats: SpcStats;
  lsl: number;
  usl: number;
  target: number;
  unit: string;
  minMaxDecimals: number;
}

const SpcStatsGrid: React.FC<SpcStatsGridProps> = ({
  ariaLabel,
  stats,
  lsl,
  usl,
  target,
  unit,
  minMaxDecimals,
}) => {
  const avgDecimals = Math.max(2, minMaxDecimals);

  return (
    <div aria-label={ariaLabel} className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <article className="bg-surface border border-border rounded px-2 xl:px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[9.5px] xl:text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              <span className="min-[1380px]:hidden">Min</span>
              <span className="hidden min-[1380px]:inline">Minimal</span>
            </span>
            <span className="font-mono text-[9.5px] xl:text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              LSL {lsl.toFixed(minMaxDecimals)}
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`font-display text-[17px] xl:text-[18px] leading-[22px] font-semibold tracking-[-0.2px] tabular-nums ${
                stats.count > 0 && stats.min < lsl ? 'text-on-danger-tint' : 'text-text-primary'
              }`}
            >
              {stats.count > 0 ? stats.min.toFixed(minMaxDecimals) : '—'}
            </span>
            <span className="font-mono text-[11px] text-text-secondary">{unit}</span>
          </div>
        </article>

        <article className="bg-surface border border-border rounded px-2 xl:px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[9.5px] xl:text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              <span className="min-[1380px]:hidden">Max</span>
              <span className="hidden min-[1380px]:inline">Maksimal</span>
            </span>
            <span className="font-mono text-[9.5px] xl:text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              USL {usl.toFixed(minMaxDecimals)}
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`font-display text-[17px] xl:text-[18px] leading-[22px] font-semibold tracking-[-0.2px] tabular-nums ${
                stats.count > 0 && stats.max > usl ? 'text-on-danger-tint' : 'text-text-primary'
              }`}
            >
              {stats.count > 0 ? stats.max.toFixed(minMaxDecimals) : '—'}
            </span>
            <span className="font-mono text-[11px] text-text-secondary">{unit}</span>
          </div>
        </article>

        <article className="bg-surface border border-border rounded px-2 xl:px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[9.5px] xl:text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              <span className="min-[1380px]:hidden">Avg</span>
              <span className="hidden min-[1380px]:inline">Average</span>
            </span>
            <span className="font-mono text-[9.5px] xl:text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              Tgt {target.toFixed(minMaxDecimals)}
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-display text-[17px] xl:text-[18px] leading-[22px] font-semibold tracking-[-0.2px] text-accent tabular-nums">
              {stats.count > 0 ? stats.average.toFixed(avgDecimals) : '—'}
            </span>
            <span className="font-mono text-[11px] text-text-secondary">{unit}</span>
          </div>
        </article>

        <article className="bg-surface border border-border rounded px-2 xl:px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[9.5px] xl:text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              Stdev
            </span>
            <span className="font-mono text-[9px] xl:text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              σ (s)
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-display text-[17px] xl:text-[18px] leading-[22px] font-semibold tracking-[-0.2px] text-text-primary tabular-nums">
              {stats.count > 1 ? stats.stdev.toFixed(avgDecimals) : '—'}
            </span>
            <span className="font-mono text-[11px] text-text-secondary">{unit}</span>
          </div>
        </article>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <article className="bg-surface border border-border rounded px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              Cp
            </span>
            <span className="font-mono text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              ≥ 1.33
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`font-display text-[18px] leading-[22px] font-semibold tracking-[-0.2px] tabular-nums ${
                stats.cp === null
                  ? 'text-text-secondary'
                  : stats.cp >= 1.33
                  ? 'text-success'
                  : stats.cp >= 1.0
                  ? 'text-on-warning-tint'
                  : 'text-on-danger-tint'
              }`}
            >
              {stats.cp !== null ? stats.cp.toFixed(2) : '—'}
            </span>
            <span
              className={`font-label text-[11px] font-medium px-1.5 py-0.5 rounded-sm whitespace-nowrap ${
                stats.cp === null
                  ? 'bg-surface-subtle text-text-secondary'
                  : stats.cp >= 1.33
                  ? 'bg-success-tint text-on-success-tint'
                  : stats.cp >= 1.0
                  ? 'bg-warning-tint text-on-warning-tint'
                  : 'bg-danger-tint text-on-danger-tint'
              }`}
            >
              {stats.cp === null
                ? 'N/A'
                : stats.cp >= 1.33
                ? 'Capable'
                : stats.cp >= 1.0
                ? 'Margin'
                : 'Low'}
            </span>
          </div>
        </article>

        <article className="bg-surface border border-border rounded px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              Cpk
            </span>
            <span className="font-mono text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              ≥ 1.33
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span
              className={`font-display text-[18px] leading-[22px] font-semibold tracking-[-0.2px] tabular-nums ${
                stats.cpk === null
                  ? 'text-text-secondary'
                  : stats.cpk >= 1.33
                  ? 'text-success'
                  : stats.cpk >= 1.0
                  ? 'text-on-warning-tint'
                  : 'text-on-danger-tint'
              }`}
            >
              {stats.cpk !== null ? stats.cpk.toFixed(2) : '—'}
            </span>
            <span
              className={`font-label text-[11px] font-medium px-1.5 py-0.5 rounded-sm whitespace-nowrap ${
                stats.cpk === null
                  ? 'bg-surface-subtle text-text-secondary'
                  : stats.cpk >= 1.33
                  ? 'bg-success-tint text-on-success-tint'
                  : stats.cpk >= 1.0
                  ? 'bg-warning-tint text-on-warning-tint'
                  : 'bg-danger-tint text-on-danger-tint'
              }`}
            >
              {stats.cpk === null
                ? 'N/A'
                : stats.cpk >= 1.33
                ? 'Capable'
                : stats.cpk >= 1.0
                ? 'Margin'
                : 'Low'}
            </span>
          </div>
        </article>

        <article className="bg-surface border border-border rounded px-2.5 py-1.5 flex flex-col gap-0.5 min-w-0">
          <header className="flex items-center justify-between gap-1">
            <span className="font-label text-[10px] leading-[14px] font-semibold text-text-secondary uppercase whitespace-nowrap">
              Count
            </span>
            <span className="font-mono text-[10px] leading-[14px] text-text-secondary whitespace-nowrap">
              n
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-display text-[18px] leading-[22px] font-semibold tracking-[-0.2px] text-text-primary tabular-nums">
              {stats.count}
            </span>
            <span className="font-body text-[11px] text-text-secondary whitespace-nowrap">
              Sampel
            </span>
          </div>
        </article>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  setup,
  plateSpecs,
  inspections,
  onSelectInspection,
}) => {
  const activeSpec =
    plateSpecs.find(
      (s) => s.pastaType === setup.pastaType && s.plateType === setup.plateType
    ) ||
    plateSpecs.find((s) => s.pastaType === setup.pastaType) ||
    plateSpecs[0];

  const setupFilter = {
    date: setup.date,
    shift: setup.shift,
    line: setup.line,
    pastaType: setup.pastaType,
    plateType: setup.plateType,
  };

  const weightPoints = generateWeightSeriesForFilter(inspections, setupFilter, activeSpec);
  const weightStats = computeSpcStats(
    weightPoints.map((p) => p.value),
    activeSpec.weightLsl,
    activeSpec.weightUsl
  );

  const thicknessPoints = generateThicknessSeriesForFilter(inspections, setupFilter, activeSpec);
  const thicknessStats = computeSpcStats(
    thicknessPoints.map((p) => p.value),
    activeSpec.thicknessLsl,
    activeSpec.thicknessUsl
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Informasi Produksi Aktif (mengikuti Setup Produksi) */}
      <section
        aria-label="Informasi Setup Produksi"
        className="bg-surface border border-border rounded px-4 py-2"
      >
        <dl className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-[10.5px] leading-[14px] font-semibold uppercase tracking-wide text-text-secondary">
              Tanggal
            </dt>
            <dd className="font-mono text-[13px] leading-[18px] font-medium text-text-primary tabular-nums">
              {getIndonesianDayName(setup.date)}, {formatIndonesianDate(setup.date)}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-[10.5px] leading-[14px] font-semibold uppercase tracking-wide text-text-secondary">
              Shift
            </dt>
            <dd className="font-body text-[13px] leading-[18px] font-medium text-text-primary tabular-nums">
              {getShiftHours(setup.shift, setup.date)}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-[10.5px] leading-[14px] font-semibold uppercase tracking-wide text-text-secondary">
              Line Pasting
            </dt>
            <dd className="font-body text-[13px] leading-[18px] font-medium text-text-primary">
              {setup.line}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-[10.5px] leading-[14px] font-semibold uppercase tracking-wide text-text-secondary">
              Type Pasta
            </dt>
            <dd className="font-body text-[13px] leading-[18px] font-medium text-text-primary">
              {setup.pastaType}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-[10.5px] leading-[14px] font-semibold uppercase tracking-wide text-text-secondary">
              Type Plate
            </dt>
            <dd className="font-mono text-[13px] leading-[18px] font-semibold text-accent">
              {setup.plateType}
            </dd>
          </div>
        </dl>
      </section>

      {/* Berat & Tebal Plate berdampingan proporsional agar terlihat semua tanpa scroll */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        {/* Section 1: Data & Grafik Berat Plate */}
        <section aria-label="Monitoring Berat Plate" className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-[15px] leading-[20px] font-semibold text-text-primary">
              Monitoring Berat Plate (g)
            </h2>
            <span className="font-mono text-[11.5px] leading-[16px] text-text-secondary tabular-nums">
              Target {activeSpec.weightTarget.toFixed(1)} g • Batas {activeSpec.weightLsl.toFixed(1)} – {activeSpec.weightUsl.toFixed(1)} g
            </span>
          </div>

          <SpcStatsGrid
            ariaLabel="Statistik Proses Berat Plate"
            stats={weightStats}
            lsl={activeSpec.weightLsl}
            usl={activeSpec.weightUsl}
            target={activeSpec.weightTarget}
            unit="g"
            minMaxDecimals={1}
          />

          <div className="flex-1 flex flex-col">
            <SpcChart
              variant="standard"
              title="Grafik Berat Plate (SPC Control Chart)"
              unit="g"
              decimals={1}
              pastaType={setup.pastaType}
              plateType={setup.plateType}
              target={activeSpec.weightTarget}
              lsl={activeSpec.weightLsl}
              usl={activeSpec.weightUsl}
              points={weightPoints}
              onSelectPoint={(pt) => {
                if (pt.record) {
                  onSelectInspection(pt.record);
                } else {
                  onSelectInspection({
                    id: pt.id,
                    date: setup.date,
                    shift: setup.shift,
                    line: setup.line,
                    pastaType: setup.pastaType,
                    plateType: setup.plateType,
                    time: pt.time,
                    moduleId: 'berat-produk',
                    parameter: 'Berat Produk',
                    actualValue: pt.value,
                    actualDisplay: `${pt.value.toFixed(1)} g`,
                    unit: 'g',
                    specDisplay: `${activeSpec.weightLsl} – ${activeSpec.weightUsl} g`,
                    result: pt.result,
                    processStatus: pt.result === 'NG' ? 'Problem' : 'Normal',
                    notes:
                      pt.result === 'NG'
                        ? 'Nilai di luar batas spesifikasi USL/LSL'
                        : '10 panel stabil sesuai target',
                    inspector: setup.inspector,
                  });
                }
              }}
            />
          </div>
        </section>

        {/* Section 2: Data & Grafik Tebal Plate */}
        <section aria-label="Monitoring Tebal Plate" className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-[15px] leading-[20px] font-semibold text-text-primary">
              Monitoring Tebal Plate (mm)
            </h2>
            <span className="font-mono text-[11.5px] leading-[16px] text-text-secondary tabular-nums">
              Target {activeSpec.thicknessTarget.toFixed(2)} mm • Batas {activeSpec.thicknessLsl.toFixed(2)} – {activeSpec.thicknessUsl.toFixed(2)} mm
            </span>
          </div>

          <SpcStatsGrid
            ariaLabel="Statistik Proses Tebal Plate"
            stats={thicknessStats}
            lsl={activeSpec.thicknessLsl}
            usl={activeSpec.thicknessUsl}
            target={activeSpec.thicknessTarget}
            unit="mm"
            minMaxDecimals={2}
          />

          <div className="flex-1 flex flex-col">
            <SpcChart
              variant="standard"
              title="Grafik Tebal Plate (SPC Control Chart)"
              unit="mm"
              decimals={2}
              pastaType={setup.pastaType}
              plateType={setup.plateType}
              target={activeSpec.thicknessTarget}
              lsl={activeSpec.thicknessLsl}
              usl={activeSpec.thicknessUsl}
              points={thicknessPoints}
              onSelectPoint={(pt) => {
                if (pt.record) {
                  onSelectInspection(pt.record);
                } else {
                  onSelectInspection({
                    id: pt.id,
                    date: setup.date,
                    shift: setup.shift,
                    line: setup.line,
                    pastaType: setup.pastaType,
                    plateType: setup.plateType,
                    time: pt.time,
                    moduleId: 'tebal-produk',
                    parameter: 'Tebal Produk',
                    actualValue: pt.value,
                    actualDisplay: `${pt.value.toFixed(2)} mm`,
                    unit: 'mm',
                    specDisplay: `${activeSpec.thicknessLsl.toFixed(2)} – ${activeSpec.thicknessUsl.toFixed(2)} mm`,
                    result: pt.result,
                    processStatus: pt.result === 'NG' ? 'Problem' : 'Normal',
                    notes:
                      pt.result === 'NG'
                        ? 'Ketebalan di luar batas USL/LSL — cek gap roller'
                        : 'Posisi A/B/C/D merata sesuai standar',
                    inspector: setup.inspector,
                  });
                }
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
