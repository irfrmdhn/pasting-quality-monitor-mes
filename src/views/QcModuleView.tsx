import React, { useEffect, useMemo, useState } from 'react';
import { SpcChart } from '../components/SpcChart';
import { QC_MODULES } from '../data/initialData';
import {
  DashboardFilter,
  FdoSpec,
  InspectionRecord,
  PlateSpec,
  ProcessStatus,
  QCModuleId,
} from '../types/qc';
import {
  calculateKerataanHasil,
  calculateSelisihBerat,
  calculateSelisihBeratSidePasta,
  calculateTebalRataRataPerPlate,
  evaluateModuleMeasurement,
  generateWeightSeriesForFilter,
  getCurrentTimeHHMM,
  getStatusOptionsForModule,
  isStartupAfterBreakModule,
} from '../utils/qcHelpers';

interface QcModuleViewProps {
  moduleId: QCModuleId;
  filter: DashboardFilter;
  plateSpec: PlateSpec;
  fdoSpec?: FdoSpec;
  inspections: InspectionRecord[];
  inspectorName: string;
  onSaveInspection: (record: Omit<InspectionRecord, 'id'>) => void;
  onSelectInspection: (record: InspectionRecord) => void;
}

export const QcModuleView: React.FC<QcModuleViewProps> = ({
  moduleId,
  filter,
  plateSpec,
  fdoSpec,
  inspections,
  inspectorName,
  onSaveInspection,
  onSelectInspection,
}) => {
  const modDef = QC_MODULES.find((m) => m.id === moduleId) || QC_MODULES[0];

  const [time, setTime] = useState<string>(getCurrentTimeHHMM());
  const [processStatus, setProcessStatus] = useState<ProcessStatus>('Normal');
  const [notes, setNotes] = useState<string>('');

  // 10-panel weight inputs
  const [panels10, setPanels10] = useState<string[]>(() =>
    Array.from({ length: 10 }, () => String(plateSpec.weightTarget))
  );

  // 4-point thickness inputs
  const [points4, setPoints4] = useState<string[]>(() =>
    Array.from({ length: 4 }, () => (plateSpec.thicknessTarget * 10).toFixed(1))
  );

  // Single numeric input for other modules
  const [singleValue, setSingleValue] = useState<string>('14.0');
  const [checkKe, setCheckKe] = useState<string>('1');
  const [selisihKananGrid, setSelisihKananGrid] = useState<string>('50.0');
  const [selisihKananAfterFdo, setSelisihKananAfterFdo] = useState<string>('180.0');
  const [selisihKiriGrid, setSelisihKiriGrid] = useState<string>('50.0');
  const [selisihKiriAfterFdo, setSelisihKiriAfterFdo] = useState<string>('178.0');
  const [fdoSetting, setFdoSetting] = useState<string>('220');

  useEffect(() => {
    setTime(getCurrentTimeHHMM());
    setNotes('');
    if (moduleId === 'berat-produk') {
      setPanels10(Array.from({ length: 10 }, () => String(plateSpec.weightTarget)));
      setProcessStatus('Normal');
    } else if (moduleId === 'tebal-produk') {
      setPoints4(Array.from({ length: 4 }, () => (plateSpec.thicknessTarget * 10).toFixed(1)));
      setProcessStatus('Normal');
    } else if (moduleId === 'kerataan-tumpukan') {
      setSingleValue('14.0');
      setProcessStatus('After break');
    } else if (moduleId === 'selisih-berat') {
      setSelisihKananGrid('50.0');
      setSelisihKananAfterFdo('180.0');
      setSelisihKiriGrid('50.0');
      setSelisihKiriAfterFdo('178.0');
      setProcessStatus('After break');
    } else if (moduleId === 'moisture-loss') {
      setSingleValue(((plateSpec.moistureLossMin + plateSpec.moistureLossMax) / 2).toFixed(2));
      setProcessStatus('After break');
    } else if (moduleId === 'moisture-pasta') {
      setSingleValue(
        plateSpec.moisturePastaMax != null
          ? ((plateSpec.moisturePastaMin + plateSpec.moisturePastaMax) / 2).toFixed(1)
          : (plateSpec.moisturePastaMin + 1).toFixed(1)
      );
      setProcessStatus('After break');
    } else if (moduleId === 'parameter-fdo') {
      const midTemp = fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220;
      setSingleValue(String(midTemp));
      setFdoSetting(String(midTemp));
      setProcessStatus('After break');
    } else if (moduleId === 'penetrasi') {
      setSingleValue(
        plateSpec.penetrasiMax != null
          ? String(Math.round((plateSpec.penetrasiMin + plateSpec.penetrasiMax) / 2))
          : String(Math.min(100, plateSpec.penetrasiMin + 5))
      );
      setProcessStatus('After break');
    }
  }, [moduleId, plateSpec, fdoSpec]);

  const parsedKananGrid = parseFloat(selisihKananGrid);
  const parsedKananAfterFdo = parseFloat(selisihKananAfterFdo);
  const parsedKiriGrid = parseFloat(selisihKiriGrid);
  const parsedKiriAfterFdo = parseFloat(selisihKiriAfterFdo);

  const computedKananPasta = useMemo(() => {
    if (Number.isNaN(parsedKananGrid) || Number.isNaN(parsedKananAfterFdo)) return null;
    return calculateSelisihBeratSidePasta(parsedKananGrid, parsedKananAfterFdo);
  }, [parsedKananGrid, parsedKananAfterFdo]);

  const computedKiriPasta = useMemo(() => {
    if (Number.isNaN(parsedKiriGrid) || Number.isNaN(parsedKiriAfterFdo)) return null;
    return calculateSelisihBeratSidePasta(parsedKiriGrid, parsedKiriAfterFdo);
  }, [parsedKiriGrid, parsedKiriAfterFdo]);

  const computedSelisihBerat = useMemo(() => {
    if (computedKananPasta === null || computedKiriPasta === null) return null;
    return calculateSelisihBerat(computedKananPasta, computedKiriPasta);
  }, [computedKananPasta, computedKiriPasta]);

  const computedPrimaryValue = useMemo(() => {
    if (moduleId === 'berat-produk') {
      const nums = panels10.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return null;
      return nums.reduce((a, b) => a + b, 0) / nums.length;
    }
    if (moduleId === 'tebal-produk') {
      const nums = points4.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
      if (nums.length === 0) return null;
      return calculateTebalRataRataPerPlate(nums);
    }
    if (moduleId === 'kerataan-tumpukan') {
      const parsed = parseFloat(singleValue);
      return Number.isNaN(parsed) ? null : calculateKerataanHasil(parsed);
    }
    if (moduleId === 'selisih-berat') {
      return computedSelisihBerat;
    }
    const parsed = parseFloat(singleValue);
    return Number.isNaN(parsed) ? null : parsed;
  }, [moduleId, panels10, points4, singleValue, computedSelisihBerat]);

  const evaluation = useMemo(() => {
    if (computedPrimaryValue === null) return null;
    return evaluateModuleMeasurement(moduleId, computedPrimaryValue, plateSpec, fdoSpec);
  }, [moduleId, computedPrimaryValue, plateSpec, fdoSpec]);

  const moduleHistory = useMemo(() => {
    const filtered = inspections.filter(
      (r) =>
        r.moduleId === moduleId &&
        r.date === filter.date &&
        r.shift === filter.shift &&
        r.line === filter.line
    );
    if (isStartupAfterBreakModule(moduleId)) {
      return [...filtered].reverse().sort((a, b) => {
        const aCheck = a.checkKe ?? 0;
        const bCheck = b.checkKe ?? 0;
        if (aCheck !== bCheck) return aCheck - bCheck;
        return a.time.localeCompare(b.time);
      });
    }
    return filtered;
  }, [inspections, moduleId, filter]);

  useEffect(() => {
    setCheckKe(String(moduleHistory.length + 1));
  }, [moduleHistory.length, moduleId]);

  const weightPoints = useMemo(() => {
    if (moduleId !== 'berat-produk') return [];
    return generateWeightSeriesForFilter(inspections, filter, plateSpec);
  }, [moduleId, inspections, filter, plateSpec]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (computedPrimaryValue === null || !evaluation) return;

    const samples =
      moduleId === 'berat-produk'
        ? panels10.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n))
        : moduleId === 'tebal-produk'
        ? points4.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n))
        : undefined;

    const effectiveStatus: ProcessStatus =
      evaluation.result === 'NG' && processStatus === 'Normal' ? 'Problem' : processStatus;

    const rawKerataan =
      moduleId === 'kerataan-tumpukan' ? parseFloat(singleValue) : undefined;
    const isCheckKeModule = isStartupAfterBreakModule(moduleId);
    const checkValue = isCheckKeModule
      ? parseInt(checkKe, 10) || moduleHistory.length + 1
      : undefined;

    const autoNotes =
      moduleId === 'parameter-fdo'
        ? `Setting: ${fdoSetting} °C, Aktual: ${computedPrimaryValue} °C`
        : moduleId === 'kerataan-tumpukan'
        ? evaluation.result === 'OK'
          ? `Kerataan: ${rawKerataan} mm → Hasil: ${evaluation.actualDisplay} (kurang dari/sama dengan spec maksimal 10 mm)`
          : `Kerataan: ${rawKerataan} mm → Hasil: ${evaluation.actualDisplay} (melebihi spec maksimal 10 mm)`
        : moduleId === 'selisih-berat' &&
          computedKananPasta !== null &&
          computedKiriPasta !== null
        ? evaluation.result === 'OK'
          ? `Sisi kanan C: ${computedKananPasta.toFixed(1)} g, sisi kiri C: ${computedKiriPasta.toFixed(1)} g → Selisih: ${evaluation.actualDisplay} (kurang dari/sama dengan spec maksimal 3 g)`
          : `Sisi kanan C: ${computedKananPasta.toFixed(1)} g, sisi kiri C: ${computedKiriPasta.toFixed(1)} g → Selisih: ${evaluation.actualDisplay} (melebihi spec maksimal 3 g)`
        : moduleId === 'berat-produk'
        ? evaluation.result === 'OK'
          ? '10 panel stabil sesuai target'
          : `Rata-rata 10 panel di luar batas (${evaluation.specDisplay}) — eskalasi Adjustment`
        : moduleId === 'tebal-produk'
        ? evaluation.result === 'OK'
          ? 'Posisi A/B/C/D merata'
          : `Ketebalan di luar batas (${evaluation.specDisplay}) — cek gap roller`
        : evaluation.result === 'OK'
        ? `${modDef.name} sesuai standar`
        : `${modDef.name} di luar spesifikasi (${evaluation.specDisplay})`;

    onSaveInspection({
      date: filter.date,
      shift: filter.shift,
      line: filter.line,
      pastaType: filter.pastaType,
      plateType: filter.plateType,
      time: time || getCurrentTimeHHMM(),
      moduleId,
      parameter: modDef.name,
      actualValue: computedPrimaryValue,
      actualDisplay: evaluation.actualDisplay,
      unit: evaluation.unit,
      specDisplay: evaluation.specDisplay,
      result: evaluation.result,
      processStatus: effectiveStatus,
      notes: notes.trim() || autoNotes,
      inspector: inspectorName,
      samples,
      kerataanInput:
        rawKerataan !== undefined && !Number.isNaN(rawKerataan)
          ? Number(rawKerataan.toFixed(2))
          : undefined,
      selisihKananGrid:
        moduleId === 'selisih-berat' && !Number.isNaN(parsedKananGrid)
          ? Number(parsedKananGrid.toFixed(2))
          : undefined,
      selisihKananAfterFdo:
        moduleId === 'selisih-berat' && !Number.isNaN(parsedKananAfterFdo)
          ? Number(parsedKananAfterFdo.toFixed(2))
          : undefined,
      selisihKiriGrid:
        moduleId === 'selisih-berat' && !Number.isNaN(parsedKiriGrid)
          ? Number(parsedKiriGrid.toFixed(2))
          : undefined,
      selisihKiriAfterFdo:
        moduleId === 'selisih-berat' && !Number.isNaN(parsedKiriAfterFdo)
          ? Number(parsedKiriAfterFdo.toFixed(2))
          : undefined,
      checkKe: checkValue,
    });
    setNotes('');
    setTime(getCurrentTimeHHMM());
    if (moduleId === 'berat-produk') {
      setPanels10(Array.from({ length: 10 }, () => ''));
    } else if (moduleId === 'tebal-produk') {
      setPoints4(['', '', '', '']);
    } else if (moduleId === 'selisih-berat') {
      setSelisihKananGrid('');
      setSelisihKananAfterFdo('');
      setSelisihKiriGrid('');
      setSelisihKiriAfterFdo('');
    } else if (moduleId === 'parameter-fdo') {
      setFdoSetting('');
      setSingleValue('');
    } else {
      setSingleValue('');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Module Overview Header */}
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
              {modDef.order}. Input Data — {modDef.name}
            </h1>
            <span className="font-mono text-[12px] px-2 py-0.5 rounded-sm bg-accent-tint text-on-accent-tint">
              {modDef.cadenceLabel}
            </span>
          </div>
          <p className="font-body text-[13px] text-text-secondary">{modDef.description}</p>
        </div>
        <div className="flex items-center gap-4 bg-surface-subtle border border-border rounded px-4 py-2">
          <div>
            <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
              Line / Plate Aktif
            </div>
            <div className="font-mono text-[13px] font-medium text-text-primary">
              {filter.line} • {filter.pastaType} / {filter.plateType}
            </div>
          </div>
          {evaluation && (
            <div className="border-l border-border pl-4">
              <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
                Standar Spec
              </div>
              <div className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                {evaluation.specDisplay}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SPC Chart if Berat Produk */}
      {moduleId === 'berat-produk' && (
        <SpcChart
          pastaType={filter.pastaType}
          plateType={filter.plateType}
          target={plateSpec.weightTarget}
          lsl={plateSpec.weightLsl}
          usl={plateSpec.weightUsl}
          points={weightPoints}
          onSelectPoint={(pt) => {
            if (pt.record) onSelectInspection(pt.record);
          }}
        />
      )}

      {/* Grid: Form Entry + History Table */}
      <div className="grid grid-cols-12 gap-6 items-start">
        <section
          className={`col-span-12 ${
            moduleId === 'selisih-berat'
              ? ''
              : moduleId === 'kerataan-tumpukan'
              ? 'lg:col-span-4'
              : 'lg:col-span-5'
          } bg-surface border border-border rounded p-4 flex flex-col gap-4`}
        >
          <header className="border-b border-border pb-2">
            <h2 className="font-headline text-[16px] font-semibold text-text-primary">
              Input Pengukuran {modDef.name}
            </h2>
            <p className="font-body text-[12px] text-text-secondary">
              Hasil otomatis divalidasi terhadap Master {filter.pastaType}. Data NG otomatis membuat tiket tindakan.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div
              className={`grid gap-3 ${
                isStartupAfterBreakModule(moduleId) ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  {isStartupAfterBreakModule(moduleId) ? 'Jam Aktual' : 'Jam'}
                </span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </label>

              {isStartupAfterBreakModule(moduleId) && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Check ke-
                  </span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={checkKe}
                    onChange={(e) => setCheckKe(e.target.value)}
                    required
                    className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[13px] text-center text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  Status Proses
                </span>
                <select
                  value={processStatus}
                  onChange={(e) => setProcessStatus(e.target.value as ProcessStatus)}
                  className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  {getStatusOptionsForModule(moduleId).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {moduleId === 'berat-produk' && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Berat 10 Panel Sampling (g)
                  </span>
                  <span className="font-mono text-[12px] text-accent tabular-nums">
                    Rata-rata: {computedPrimaryValue !== null ? `${computedPrimaryValue.toFixed(1)} g` : '—'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {panels10.map((val, idx) => (
                    <label key={idx} className="flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] text-text-secondary">P{idx + 1}</span>
                      <input
                        type="number"
                        step="0.1"
                        value={val}
                        onChange={(e) => {
                          const next = [...panels10];
                          next[idx] = e.target.value;
                          setPanels10(next);
                        }}
                        required
                        className="rounded border border-border bg-surface px-2 py-1 font-mono text-[12px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {moduleId === 'tebal-produk' && (
              <div className="flex flex-col gap-3">
                <div className="bg-surface-subtle border border-border rounded p-3 flex flex-col items-center gap-2">
                  <div className="w-full flex items-center justify-between">
                    <span className="font-label text-[12px] font-medium text-text-primary">
                      Sketsa Titik Pengukuran (± 1/4 bagian)
                    </span>
                    <span className="font-mono text-[11px] text-text-secondary">Posisi A, B, C, D</span>
                  </div>
                  <div className="bg-white border border-border rounded px-2.5 py-1.5 w-full flex justify-center">
                    <img
                      src="/assets/aistudio/Screenshot_2026-11-30_at_8.29.01_AM_ff373cd9.png"
                      alt="Sketsa titik pengukuran tebal produk posisi A, B, C, dan D (± 1/4 bagian)"
                      className="h-[92px] w-auto max-w-full object-contain block"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Ketebalan Posisi A / B / C / D (mm)
                  </span>
                  <span className="font-mono text-[12px] text-accent tabular-nums">
                    Rata-rata: {computedPrimaryValue !== null ? `${computedPrimaryValue.toFixed(2)} mm` : '—'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {['A', 'B', 'C', 'D'].map((pos, idx) => (
                    <label key={pos} className="flex flex-col gap-0.5">
                      <span className="font-mono text-[11px] text-text-secondary">Posisi {pos}</span>
                      <input
                        type="number"
                        step="0.01"
                        value={points4[idx]}
                        onChange={(e) => {
                          const next = [...points4];
                          next[idx] = e.target.value;
                          setPoints4(next);
                        }}
                        required
                        className="rounded border border-border bg-surface px-2 py-1.5 font-mono text-[13px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {moduleId === 'parameter-fdo' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Setting (°C)
                  </span>
                  <input
                    type="number"
                    step="1"
                    value={fdoSetting}
                    onChange={(e) => setFdoSetting(e.target.value)}
                    required
                    className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Aktual (°C)
                  </span>
                  <input
                    type="number"
                    step="1"
                    value={singleValue}
                    onChange={(e) => setSingleValue(e.target.value)}
                    required
                    className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>
              </div>
            )}

            {moduleId === 'kerataan-tumpukan' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] font-medium text-text-secondary">
                      Kerataan — =(input manual) (mm)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={singleValue}
                      onChange={(e) => setSingleValue(e.target.value)}
                      required
                      className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[14px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-[12px] font-medium text-text-secondary">
                      hasil (=data kerataan - 10)
                    </span>
                    <div className="rounded border border-border bg-surface-subtle px-3 py-1.5 font-mono text-[14px] font-semibold text-accent tabular-nums">
                      {evaluation ? evaluation.actualDisplay : '—'}
                    </div>
                  </div>
                </div>

                <div className="bg-surface-subtle border border-border rounded px-3 py-2 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[12px] text-text-secondary">
                      Spec kerataan tumpukan: <strong className="font-mono text-text-primary">maksimal 10 mm</strong>
                    </span>
                    {evaluation && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-label text-[12px] text-text-secondary">Disposisi:</span>
                        <span
                          className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                            evaluation.result === 'OK'
                              ? 'bg-success-tint text-on-success-tint'
                              : 'bg-danger-tint text-on-danger-tint'
                          }`}
                        >
                          {evaluation.result}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-border pt-1.5 flex flex-col gap-0.5 font-body text-[11px] text-text-secondary">
                    <div>
                      <strong className="text-on-success-tint">OK</strong> = jika hasil kurang dari spec kerataan tumpukan
                    </div>
                    <div>
                      <strong className="text-on-danger-tint">NG</strong> = jika hasil lebih dari spec kerataan tumpukan
                    </div>
                  </div>
                </div>
              </div>
            )}

            {moduleId === 'selisih-berat' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-surface-subtle border border-border rounded p-3 flex flex-col gap-2">
                    <div className="font-label text-[12px] font-semibold text-text-primary border-b border-border pb-1">
                      Sisi kanan
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          A — Berat Grid
                        </span>
                        <input
                          type="number"
                          aria-label="Sisi kanan A Berat Grid"
                          step="0.1"
                          value={selisihKananGrid}
                          onChange={(e) => setSelisihKananGrid(e.target.value)}
                          required
                          className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          B — Berat plate after FDO
                        </span>
                        <input
                          type="number"
                          aria-label="Sisi kanan B Berat plate after FDO"
                          step="0.1"
                          value={selisihKananAfterFdo}
                          onChange={(e) => setSelisihKananAfterFdo(e.target.value)}
                          required
                          className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </label>
                      <div className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          C — Berat pasta
                        </span>
                        <div className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] font-semibold text-right text-accent tabular-nums">
                          {computedKananPasta !== null ? `${computedKananPasta.toFixed(1)} g` : '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface-subtle border border-border rounded p-3 flex flex-col gap-2">
                    <div className="font-label text-[12px] font-semibold text-text-primary border-b border-border pb-1">
                      sisi kiri
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          A — Berat Grid
                        </span>
                        <input
                          type="number"
                          aria-label="sisi kiri A Berat Grid"
                          step="0.1"
                          value={selisihKiriGrid}
                          onChange={(e) => setSelisihKiriGrid(e.target.value)}
                          required
                          className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          B — Berat plate after FDO
                        </span>
                        <input
                          type="number"
                          aria-label="sisi kiri B Berat plate after FDO"
                          step="0.1"
                          value={selisihKiriAfterFdo}
                          onChange={(e) => setSelisihKiriAfterFdo(e.target.value)}
                          required
                          className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </label>
                      <div className="flex flex-col gap-1">
                        <span className="font-label text-[11px] font-medium text-text-secondary">
                          C — Berat pasta
                        </span>
                        <div className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] font-semibold text-right text-accent tabular-nums">
                          {computedKiriPasta !== null ? `${computedKiriPasta.toFixed(1)} g` : '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-surface-subtle border border-border rounded px-3 py-2 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <span className="font-label text-[12px] text-text-secondary">
                        Selisih (|C kanan - C kiri|):{' '}
                        <strong className="font-mono text-[13px] text-accent tabular-nums">
                          {evaluation ? evaluation.actualDisplay : '—'}
                        </strong>
                      </span>
                      <span className="font-label text-[12px] text-text-secondary">
                        spec selisih: <strong className="font-mono text-text-primary">maksimal 3 g</strong>
                      </span>
                    </div>
                    {evaluation && (
                      <div className="flex items-center gap-1.5">
                        <span className="font-label text-[12px] text-text-secondary">Disposisi:</span>
                        <span
                          className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                            evaluation.result === 'OK'
                              ? 'bg-success-tint text-on-success-tint'
                              : 'bg-danger-tint text-on-danger-tint'
                          }`}
                        >
                          {evaluation.result}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-border pt-1.5 flex flex-wrap gap-x-6 gap-y-0.5 font-body text-[11px] text-text-secondary">
                    <div>
                      <strong className="text-on-success-tint">OK</strong> = jika selisih kurang dari spec selisih
                    </div>
                    <div>
                      <strong className="text-on-danger-tint">NG</strong> = jika nilai selisih lebih dari spec selisih
                    </div>
                  </div>
                </div>
              </div>
            )}

            {moduleId !== 'berat-produk' &&
              moduleId !== 'tebal-produk' &&
              moduleId !== 'parameter-fdo' &&
              moduleId !== 'kerataan-tumpukan' &&
              moduleId !== 'selisih-berat' && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Nilai Pengukuran ({modDef.unit})
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    value={singleValue}
                    onChange={(e) => setSingleValue(e.target.value)}
                    required
                    className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[14px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>
              )}

            {evaluation && moduleId !== 'kerataan-tumpukan' && moduleId !== 'selisih-berat' && (
              <div className="bg-surface-subtle border border-border rounded px-3 py-2 flex items-center justify-between">
                <span className="font-label text-[12px] text-text-secondary">
                  Evaluasi Otomatis: <strong className="font-mono text-text-primary">{evaluation.actualDisplay}</strong>
                </span>
                <span
                  className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                    evaluation.result === 'OK'
                      ? 'bg-success-tint text-on-success-tint'
                      : 'bg-danger-tint text-on-danger-tint'
                  }`}
                >
                  {evaluation.result}
                </span>
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Keterangan
              </span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan kondisi mesin / sampel..."
                className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>

            <button
              type="submit"
              className="w-full py-2 px-4 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[14px] font-medium"
            >
              Simpan Data {modDef.name}
            </button>
          </form>
        </section>

        {/* History Table for this Module */}
        <section
          className={`col-span-12 ${
            moduleId === 'selisih-berat'
              ? ''
              : moduleId === 'kerataan-tumpukan'
              ? 'lg:col-span-8'
              : 'lg:col-span-7'
          } bg-surface border border-border rounded overflow-hidden`}
        >
          <header className="px-4 py-3 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="font-headline text-[16px] font-semibold text-text-primary">
                Riwayat Pemeriksaan {modDef.name}
              </h2>
              <p className="font-body text-[12px] text-text-secondary">
                {filter.shift} • {filter.line} • Klik baris untuk detail lengkap
              </p>
            </div>
            <span className="font-mono text-[12px] font-medium text-text-secondary tabular-nums">
              {moduleHistory.length} Catatan
            </span>
          </header>

          {moduleHistory.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[28px] text-text-secondary">
                assignment
              </span>
              <p className="font-body text-[14px] text-text-primary">
                Belum ada catatan {modDef.name} untuk {filter.line} pada {filter.shift}.
              </p>
              <p className="font-body text-[12px] text-text-secondary">
                Gunakan formulir di sebelah kiri untuk mencatat pengukuran pertama.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {moduleId === 'kerataan-tumpukan' ? (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border">
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-center whitespace-nowrap">
                        No
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary whitespace-nowrap">
                        Jam Aktual
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-center whitespace-nowrap">
                        check ke-
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-right whitespace-nowrap">
                        Kerataan
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-right whitespace-nowrap">
                        hasil
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-center">
                        Spec kerataan tumpukan
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary text-center whitespace-nowrap">
                        Disposisi
                      </th>
                      <th className="px-2.5 py-2 font-label text-[12px] font-medium text-text-primary min-w-[180px]">
                        penjelasan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {moduleHistory.map((rec, idx) => {
                      const rowNo = idx + 1;
                      const rawKerataanDisplay =
                        rec.kerataanInput !== undefined
                          ? `${rec.kerataanInput.toFixed(1)} mm`
                          : rec.actualValue !== null
                          ? `${(rec.actualValue + 10).toFixed(1)} mm`
                          : '—';
                      return (
                        <tr
                          key={rec.id}
                          onClick={() => onSelectInspection(rec)}
                          className="hover:bg-surface-subtle cursor-pointer transition-colors duration-100"
                        >
                          <td className="px-2.5 py-2.5 font-mono text-[12px] text-center text-text-secondary tabular-nums whitespace-nowrap">
                            {rowNo}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[12px] text-text-primary tabular-nums whitespace-nowrap">
                            {rec.time}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[12px] text-center text-text-primary tabular-nums whitespace-nowrap">
                            {rec.checkKe ?? rowNo}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                            {rawKerataanDisplay}
                          </td>
                          <td
                            className={`px-2.5 py-2.5 font-mono text-[12px] text-right font-medium tabular-nums whitespace-nowrap ${
                              rec.result === 'NG' ? 'text-on-danger-tint' : 'text-text-primary'
                            }`}
                          >
                            {rec.actualDisplay}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono text-[12px] text-center text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.specDisplay}
                          </td>
                          <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                            <span
                              className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                                rec.result === 'OK'
                                  ? 'bg-success-tint text-on-success-tint'
                                  : 'bg-danger-tint text-on-danger-tint'
                              }`}
                            >
                              {rec.result}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5 font-body text-[12px] text-text-secondary leading-[17px]">
                            {rec.notes}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : moduleId === 'selisih-berat' ? (
                <table className="w-full text-left border-collapse min-w-[1040px]">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border text-text-primary">
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        No
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        Jam Aktual
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        Check ke-
                      </th>
                      <th
                        colSpan={3}
                        className="px-2.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center"
                      >
                        Sisi kanan
                      </th>
                      <th
                        colSpan={3}
                        className="px-2.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center"
                      >
                        sisi kiri
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        Selisih
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        spec selisih
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap"
                      >
                        Disposisi
                      </th>
                      <th
                        rowSpan={3}
                        className="px-2.5 py-2 font-label text-[12px] font-semibold text-left min-w-[190px]"
                      >
                        Penjelasan
                      </th>
                    </tr>
                    <tr className="bg-surface-subtle border-b border-border text-text-primary">
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        A
                      </th>
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        B
                      </th>
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        C
                      </th>
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        A
                      </th>
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        B
                      </th>
                      <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                        C
                      </th>
                    </tr>
                    <tr className="bg-surface-subtle border-b border-border text-text-secondary">
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat Grid
                      </th>
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat plate after FDO
                      </th>
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat pasta
                      </th>
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat Grid
                      </th>
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat plate after FDO
                      </th>
                      <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                        Berat pasta
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {moduleHistory.map((rec, idx) => {
                      const rowNo = idx + 1;
                      const kananPasta =
                        rec.selisihKananGrid !== undefined &&
                        rec.selisihKananAfterFdo !== undefined
                          ? calculateSelisihBeratSidePasta(
                              rec.selisihKananGrid,
                              rec.selisihKananAfterFdo
                            )
                          : null;
                      const kiriPasta =
                        rec.selisihKiriGrid !== undefined &&
                        rec.selisihKiriAfterFdo !== undefined
                          ? calculateSelisihBeratSidePasta(
                              rec.selisihKiriGrid,
                              rec.selisihKiriAfterFdo
                            )
                          : null;
                      return (
                        <tr
                          key={rec.id}
                          onClick={() => onSelectInspection(rec)}
                          className="hover:bg-surface-subtle cursor-pointer transition-colors duration-100"
                        >
                          <td className="px-2.5 py-2.5 border-r border-border font-mono text-[12px] text-center text-text-secondary tabular-nums whitespace-nowrap">
                            {rowNo}
                          </td>
                          <td className="px-2.5 py-2.5 border-r border-border font-mono text-[12px] text-center text-text-primary tabular-nums whitespace-nowrap">
                            {rec.time}
                          </td>
                          <td className="px-2.5 py-2.5 border-r border-border font-mono text-[12px] text-center text-text-primary tabular-nums whitespace-nowrap">
                            {rec.checkKe ?? rowNo}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.selisihKananGrid !== undefined
                              ? `${rec.selisihKananGrid.toFixed(1)} g`
                              : '—'}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.selisihKananAfterFdo !== undefined
                              ? `${rec.selisihKananAfterFdo.toFixed(1)} g`
                              : '—'}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-primary tabular-nums whitespace-nowrap">
                            {kananPasta !== null ? `${kananPasta.toFixed(1)} g` : '—'}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.selisihKiriGrid !== undefined
                              ? `${rec.selisihKiriGrid.toFixed(1)} g`
                              : '—'}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.selisihKiriAfterFdo !== undefined
                              ? `${rec.selisihKiriAfterFdo.toFixed(1)} g`
                              : '—'}
                          </td>
                          <td className="px-2 py-2.5 border-r border-border font-mono text-[12px] text-right text-text-primary tabular-nums whitespace-nowrap">
                            {kiriPasta !== null ? `${kiriPasta.toFixed(1)} g` : '—'}
                          </td>
                          <td
                            className={`px-2.5 py-2.5 border-r border-border font-mono text-[12px] text-right font-medium tabular-nums whitespace-nowrap ${
                              rec.result === 'NG' ? 'text-on-danger-tint' : 'text-text-primary'
                            }`}
                          >
                            {rec.actualDisplay}
                          </td>
                          <td className="px-2.5 py-2.5 border-r border-border font-mono text-[12px] text-center text-text-secondary tabular-nums whitespace-nowrap">
                            {rec.specDisplay}
                          </td>
                          <td className="px-2.5 py-2.5 border-r border-border text-center whitespace-nowrap">
                            <span
                              className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                                rec.result === 'OK'
                                  ? 'bg-success-tint text-on-success-tint'
                                  : 'bg-danger-tint text-on-danger-tint'
                              }`}
                            >
                              {rec.result}
                            </span>
                          </td>
                          <td className="px-2.5 py-2.5 font-body text-[12px] text-text-secondary leading-[17px]">
                            {rec.notes}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border">
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase">
                        Jam
                      </th>
                      {isStartupAfterBreakModule(moduleId) && (
                        <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary text-center whitespace-nowrap">
                          Check ke-
                        </th>
                      )}
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase text-right">
                        Aktual
                      </th>
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase text-right">
                        Spec
                      </th>
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase">
                        Hasil
                      </th>
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase">
                        Proses
                      </th>
                      <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase">
                        Keterangan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {moduleHistory.map((rec, idx) => (
                      <tr
                        key={rec.id}
                        onClick={() => onSelectInspection(rec)}
                        className="hover:bg-surface-subtle cursor-pointer transition-colors duration-100"
                      >
                        <td className="px-4 py-2.5 font-mono text-[12px] text-text-primary tabular-nums whitespace-nowrap">
                          {rec.time}
                        </td>
                        {isStartupAfterBreakModule(moduleId) && (
                          <td className="px-4 py-2.5 font-mono text-[12px] text-center text-text-primary tabular-nums whitespace-nowrap">
                            {rec.checkKe ?? idx + 1}
                          </td>
                        )}
                        <td
                          className={`px-4 py-2.5 font-mono text-[12px] text-right tabular-nums whitespace-nowrap ${
                            rec.result === 'NG' ? 'text-on-danger-tint font-medium' : 'text-text-primary'
                          }`}
                        >
                          {rec.actualDisplay}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[12px] text-right text-text-secondary tabular-nums whitespace-nowrap">
                          {rec.specDisplay}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                              rec.result === 'OK'
                                ? 'bg-success-tint text-on-success-tint'
                                : 'bg-danger-tint text-on-danger-tint'
                            }`}
                          >
                            {rec.result}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-body text-[13px] text-text-primary whitespace-nowrap">
                          {rec.processStatus}
                        </td>
                        <td className="px-4 py-2.5 font-body text-[13px] text-text-secondary">
                          {rec.notes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
