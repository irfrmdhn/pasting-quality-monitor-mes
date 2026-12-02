import React, { useEffect, useMemo, useState } from 'react';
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
  evaluateModuleMeasurement,
  getCurrentTimeHHMM,
} from '../utils/qcHelpers';

interface QuickInputModalProps {
  isOpen: boolean;
  initialModuleId?: QCModuleId;
  filter: DashboardFilter;
  plateSpec: PlateSpec;
  fdoSpec?: FdoSpec;
  inspectorName: string;
  onClose: () => void;
  onSave: (record: Omit<InspectionRecord, 'id'>) => void;
}

const PROCESS_STATUS_OPTIONS: ProcessStatus[] = [
  'Normal',
  'Start up',
  'After break',
  'Cek Ulang',
  'Problem',
];

export const QuickInputModal: React.FC<QuickInputModalProps> = ({
  isOpen,
  initialModuleId = 'berat-produk',
  filter,
  plateSpec,
  fdoSpec,
  inspectorName,
  onClose,
  onSave,
}) => {
  const [moduleId, setModuleId] = useState<QCModuleId>(initialModuleId);
  const [time, setTime] = useState<string>(getCurrentTimeHHMM());
  const [valueInput, setValueInput] = useState<string>(String(plateSpec.weightTarget));
  const [fdoSettingInput, setFdoSettingInput] = useState<string>(
    String(fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220)
  );
  const [processStatus, setProcessStatus] = useState<ProcessStatus>('Normal');
  const [notes, setNotes] = useState<string>('');

  const getDefaultValueForModule = (targetMod: QCModuleId): string => {
    switch (targetMod) {
      case 'berat-produk':
        return String(plateSpec.weightTarget);
      case 'tebal-produk':
        return String(plateSpec.thicknessTarget);
      case 'kerataan-tumpukan':
        return '14.0';
      case 'selisih-berat':
        return '2.0';
      case 'moisture-loss':
        return ((plateSpec.moistureLossMin + plateSpec.moistureLossMax) / 2).toFixed(2);
      case 'moisture-pasta':
        return plateSpec.moisturePastaMax != null
          ? ((plateSpec.moisturePastaMin + plateSpec.moisturePastaMax) / 2).toFixed(1)
          : (plateSpec.moisturePastaMin + 1).toFixed(1);
      case 'parameter-fdo':
        return String(fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220);
      case 'penetrasi':
        return plateSpec.penetrasiMax != null
          ? String(Math.round((plateSpec.penetrasiMin + plateSpec.penetrasiMax) / 2))
          : String(Math.min(100, plateSpec.penetrasiMin + 5));
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTime(getCurrentTimeHHMM());
      setValueInput(getDefaultValueForModule(moduleId));
    }
  }, [isOpen, plateSpec]);

  const handleModuleChange = (nextMod: QCModuleId) => {
    setModuleId(nextMod);
    setValueInput(getDefaultValueForModule(nextMod));
  };

  const activeModule = QC_MODULES.find((m) => m.id === moduleId) || QC_MODULES[0];

  const evaluation = useMemo(() => {
    const num = parseFloat(valueInput);
    if (Number.isNaN(num)) {
      return null;
    }
    const evalValue =
      moduleId === 'kerataan-tumpukan' ? calculateKerataanHasil(num) : num;
    return evaluateModuleMeasurement(moduleId, evalValue, plateSpec, fdoSpec);
  }, [moduleId, valueInput, plateSpec, fdoSpec]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(valueInput);
    if (Number.isNaN(num) || !evaluation) return;

    const effectiveStatus: ProcessStatus =
      evaluation.result === 'NG' && processStatus === 'Normal' ? 'Problem' : processStatus;
    const savedValue =
      moduleId === 'kerataan-tumpukan' ? calculateKerataanHasil(num) : num;

    const defaultNote =
      moduleId === 'parameter-fdo'
        ? `Setting: ${fdoSettingInput} °C, Aktual: ${num} °C`
        : moduleId === 'kerataan-tumpukan'
        ? `Kerataan: ${num} mm → Hasil: ${evaluation.actualDisplay}`
        : evaluation.result === 'OK'
        ? `Pemeriksaan ${activeModule.name} sesuai spesifikasi`
        : `Di luar batas spesifikasi (${evaluation.specDisplay}) — eskalasi tindakan`;

    onSave({
      date: filter.date,
      shift: filter.shift,
      line: filter.line,
      pastaType: filter.pastaType,
      plateType: filter.plateType,
      time: time || getCurrentTimeHHMM(),
      moduleId,
      parameter: activeModule.name,
      actualValue: savedValue,
      actualDisplay: evaluation.actualDisplay,
      unit: evaluation.unit,
      specDisplay: evaluation.specDisplay,
      result: evaluation.result,
      processStatus: effectiveStatus,
      notes: notes.trim() || defaultNote,
      inspector: inspectorName,
      kerataanInput: moduleId === 'kerataan-tumpukan' ? Number(num.toFixed(2)) : undefined,
      fdoSetting: moduleId === 'parameter-fdo' ? Number(parseFloat(fdoSettingInput).toFixed(1)) : undefined,
      fdoAktual: moduleId === 'parameter-fdo' ? Number(num.toFixed(1)) : undefined,
    });
    setNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickInputTitle"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded w-full max-w-2xl p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 id="quickInputTitle" className="font-headline text-[16px] leading-[24px] font-semibold text-text-primary">
              Input Pemeriksaan QC Baru
            </h3>
            <p className="font-mono text-[12px] text-text-secondary">
              {filter.line} • {filter.shift} • {filter.pastaType} / {filter.plateType}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded border border-border flex items-center justify-center text-text-secondary hover:bg-surface-subtle"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Monitoring Produk Bar */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Monitoring Produk
            </span>
            <div
              role="radiogroup"
              aria-label="Pilih Monitoring Produk"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-surface-subtle p-1.5 rounded border border-border"
            >
              {QC_MODULES.map((m) => {
                const isActive = moduleId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => handleModuleChange(m.id)}
                    className={`px-2.5 py-2 rounded-sm text-left font-label text-[12px] leading-[16px] font-medium transition-colors duration-100 whitespace-nowrap truncate ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface text-text-secondary border border-border hover:text-text-primary hover:border-accent/50'
                    }`}
                    title={`${m.order}. ${m.name}`}
                  >
                    {m.order}. {m.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Jam & Nilai Aktual */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                {moduleId === 'parameter-fdo'
                  ? 'Aktual Temperatur (°C)'
                  : moduleId === 'kerataan-tumpukan'
                  ? 'Kerataan — Input Manual (mm)'
                  : `Nilai Aktual (${activeModule.unit})`}
              </span>
              <input
                type="number"
                step="0.01"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                required
                className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[14px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Jam Pengukuran
              </span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>

          {/* Status Proses Bar */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Status Proses
            </span>
            <div
              role="radiogroup"
              aria-label="Pilih Status Proses"
              className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-surface-subtle p-1.5 rounded border border-border"
            >
              {PROCESS_STATUS_OPTIONS.map((statusOption) => {
                const isActive = processStatus === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setProcessStatus(statusOption)}
                    className={`px-2 py-1.5 rounded-sm text-center font-label text-[12px] leading-[16px] font-medium transition-colors duration-100 whitespace-nowrap ${
                      isActive
                        ? 'bg-accent text-on-accent'
                        : 'bg-surface text-text-secondary border border-border hover:text-text-primary'
                    }`}
                  >
                    {statusOption}
                  </button>
                );
              })}
            </div>
          </div>

          {moduleId === 'parameter-fdo' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-text-secondary">
                Setting Temperatur (°C)
              </span>
              <input
                type="number"
                step="1"
                value={fdoSettingInput}
                onChange={(e) => setFdoSettingInput(e.target.value)}
                required
                className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[14px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>
          )}

          {evaluation && (
            <div className="bg-surface-subtle border border-border rounded px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-label text-[12px] text-text-secondary">
                  Batas Spesifikasi
                </span>
                <span className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                  {evaluation.specDisplay}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-label text-[12px] text-text-secondary">Evaluasi:</span>
                <span
                  className={`font-label text-[12px] font-medium px-2.5 py-0.5 rounded-sm ${
                    evaluation.result === 'OK'
                      ? 'bg-success-tint text-on-success-tint'
                      : 'bg-danger-tint text-on-danger-tint'
                  }`}
                >
                  {evaluation.result}
                </span>
              </div>
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Keterangan / Catatan Proses
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: 10 panel stabil sesuai target / hasil adjustment hopper"
              className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </label>

          <footer className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle font-label text-[14px] font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[14px] font-medium"
            >
              Simpan Pengukuran
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};
