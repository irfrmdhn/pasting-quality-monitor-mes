import React, { useEffect, useRef, useState } from 'react';
import { EmployeeMasterSection } from '../components/EmployeeMasterSection';
import { EmployeeRecord, FdoSpec, PastaType, PlateSpec } from '../types/qc';
import {
  createFdoMasterExcelBuffer,
  createPlateMasterExcelBuffer,
  parseFdoMasterExcelBuffer,
  parsePlateMasterExcelBuffer,
  triggerExcelArrayBufferDownload,
} from '../utils/masterExcel';
import {
  formatMoistureLossSpec,
  formatMoisturePastaSpec,
  formatPenetrasiSpec,
} from '../utils/qcHelpers';

interface MasterDataViewProps {
  mode: 'positive' | 'negative' | 'fdo' | 'karyawan';
  plateSpecs: PlateSpec[];
  fdoSpecs: FdoSpec[];
  employees: EmployeeRecord[];
  onUpdatePlateSpec: (spec: PlateSpec) => void;
  onAddPlateSpec: (spec: PlateSpec) => void;
  onImportPlateSpecs: (specs: PlateSpec[], message: string) => void;
  onUpdateFdoSpec: (spec: FdoSpec) => void;
  onImportFdoSpecs: (specs: FdoSpec[], message: string) => void;
  onAddEmployee: (employee: EmployeeRecord) => void;
  onUpdateEmployee: (employee: EmployeeRecord) => void;
  onDeleteEmployee: (employeeId: string) => void;
  onImportEmployees: (employees: EmployeeRecord[], message: string) => void;
  onMasterToast: (message: string) => void;
}

interface PlateSpecDraft {
  weightLsl: string;
  weightTarget: string;
  weightUsl: string;
  thicknessLsl: string;
  thicknessTarget: string;
  thicknessUsl: string;
  moistureLossMin: string;
  moistureLossMax: string;
  moisturePastaMin: string;
  moisturePastaMax: string;
  penetrasiMin: string;
  penetrasiMax: string;
}

function getDefaultPlateDraft(pastaType: PastaType): PlateSpecDraft {
  if (pastaType === 'Negative') {
    return {
      weightLsl: '139',
      weightTarget: '146',
      weightUsl: '155',
      thicknessLsl: '1.28',
      thicknessTarget: '1.4',
      thicknessUsl: '1.52',
      moistureLossMin: '0.5',
      moistureLossMax: '2.5',
      moisturePastaMin: '10',
      moisturePastaMax: '',
      penetrasiMin: '80',
      penetrasiMax: '',
    };
  }
  return {
    weightLsl: '133',
    weightTarget: '140',
    weightUsl: '149',
    thicknessLsl: '1.35',
    thicknessTarget: '1.5',
    thicknessUsl: '1.65',
    moistureLossMin: '1.0',
    moistureLossMax: '2.5',
    moisturePastaMin: '10',
    moisturePastaMax: '',
    penetrasiMin: '80',
    penetrasiMax: '',
  };
}

function specToDraft(spec: PlateSpec): PlateSpecDraft {
  return {
    weightLsl: String(spec.weightLsl),
    weightTarget: String(spec.weightTarget),
    weightUsl: String(spec.weightUsl),
    thicknessLsl: String(spec.thicknessLsl),
    thicknessTarget: String(spec.thicknessTarget),
    thicknessUsl: String(spec.thicknessUsl),
    moistureLossMin: String(spec.moistureLossMin),
    moistureLossMax: String(spec.moistureLossMax),
    moisturePastaMin: String(spec.moisturePastaMin),
    moisturePastaMax:
      spec.moisturePastaMax !== null && spec.moisturePastaMax !== undefined
        ? String(spec.moisturePastaMax)
        : '',
    penetrasiMin: String(spec.penetrasiMin),
    penetrasiMax:
      spec.penetrasiMax !== null && spec.penetrasiMax !== undefined
        ? String(spec.penetrasiMax)
        : '',
  };
}

function parseDraftSpecs(draft: PlateSpecDraft): {
  error?: string;
  values?: Omit<PlateSpec, 'id' | 'pastaType' | 'plateType' | 'selisihMax'>;
} {
  const weightLsl = Number(draft.weightLsl);
  const weightTarget = Number(draft.weightTarget);
  const weightUsl = Number(draft.weightUsl);
  const thicknessLsl = Number(draft.thicknessLsl);
  const thicknessTarget = Number(draft.thicknessTarget);
  const thicknessUsl = Number(draft.thicknessUsl);
  const moistureLossMin = Number(draft.moistureLossMin);
  const moistureLossMax = Number(draft.moistureLossMax);
  const moisturePastaMin = Number(draft.moisturePastaMin);
  const moisturePastaMax =
    draft.moisturePastaMax.trim() === '' ? null : Number(draft.moisturePastaMax);
  const penetrasiMin = Number(draft.penetrasiMin);
  const penetrasiMax = draft.penetrasiMax.trim() === '' ? null : Number(draft.penetrasiMax);

  const requiredNums = [
    weightLsl,
    weightTarget,
    weightUsl,
    thicknessLsl,
    thicknessTarget,
    thicknessUsl,
    moistureLossMin,
    moistureLossMax,
    moisturePastaMin,
    penetrasiMin,
  ];
  if (
    requiredNums.some((n) => !Number.isFinite(n)) ||
    (moisturePastaMax !== null && !Number.isFinite(moisturePastaMax)) ||
    (penetrasiMax !== null && !Number.isFinite(penetrasiMax))
  ) {
    return { error: 'Semua nilai spesifikasi harus berupa angka yang valid.' };
  }
  if (weightLsl > weightTarget || weightTarget > weightUsl) {
    return { error: 'Batas berat harus memenuhi Weight LSL <= Target <= Weight USL.' };
  }
  if (thicknessLsl > thicknessTarget || thicknessTarget > thicknessUsl) {
    return { error: 'Batas tebal harus memenuhi Tebal LSL <= Tebal Target <= Tebal USL.' };
  }
  if (moistureLossMin > moistureLossMax) {
    return { error: 'Moisture Loss Min tidak boleh lebih besar dari Moisture Loss Max.' };
  }
  if (moisturePastaMax !== null && moisturePastaMin > moisturePastaMax) {
    return { error: 'Moisture Pasta Min tidak boleh lebih besar dari Moisture Pasta Max.' };
  }
  if (penetrasiMax !== null && penetrasiMin > penetrasiMax) {
    return { error: 'Penetrasi Min tidak boleh lebih besar dari Penetrasi Max.' };
  }

  return {
    values: {
      weightLsl,
      weightTarget,
      weightUsl,
      thicknessLsl,
      thicknessTarget,
      thicknessUsl,
      moistureLossMin,
      moistureLossMax,
      moisturePastaMin,
      moisturePastaMax,
      penetrasiMin,
      penetrasiMax,
    },
  };
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  mode,
  plateSpecs,
  fdoSpecs,
  employees,
  onUpdatePlateSpec,
  onAddPlateSpec,
  onImportPlateSpecs,
  onUpdateFdoSpec,
  onImportFdoSpecs,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onImportEmployees,
  onMasterToast,
}) => {
  const [editingSpec, setEditingSpec] = useState<PlateSpec | null>(null);
  const [editDraft, setEditDraft] = useState<PlateSpecDraft | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const [editingFdo, setEditingFdo] = useState<FdoSpec | null>(null);

  const [addingPlate, setAddingPlate] = useState<boolean>(false);
  const [newPlateName, setNewPlateName] = useState<string>('');
  const [addDraft, setAddDraft] = useState<PlateSpecDraft>(() => getDefaultPlateDraft('Positive'));
  const [addError, setAddError] = useState<string | null>(null);

  const [importError, setImportError] = useState<string | null>(null);
  const plateFileInputRef = useRef<HTMLInputElement>(null);
  const fdoFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setImportError(null);
  }, [mode]);

  const pastaFilter: PastaType = mode === 'negative' ? 'Negative' : 'Positive';
  const filteredPlates = plateSpecs.filter((s) => s.pastaType === pastaFilter);

  const handleExportPlates = () => {
    const buffer = createPlateMasterExcelBuffer(pastaFilter, plateSpecs);
    triggerExcelArrayBufferDownload(buffer, `Master-Plate-${pastaFilter}.xlsx`);
    onMasterToast(`Master Plate ${pastaFilter} (${filteredPlates.length} tipe) berhasil diunduh.`);
  };

  const handleImportPlates = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parsePlateMasterExcelBuffer(buffer, pastaFilter, plateSpecs);
      if (parsed.errors.length > 0) {
        setImportError(parsed.errors.slice(0, 3).join(' '));
        return;
      }
      setImportError(null);
      onImportPlateSpecs(
        parsed.specs,
        `Import Master ${pastaFilter} berhasil: ${parsed.addedCount} ditambah, ${parsed.updatedCount} diperbarui.`
      );
    } catch {
      setImportError(`Gagal membaca file Excel Master ${pastaFilter}.`);
    }
  };

  const handleExportFdo = () => {
    const buffer = createFdoMasterExcelBuffer(fdoSpecs);
    triggerExcelArrayBufferDownload(buffer, 'Master-Parameter-FDO.xlsx');
    onMasterToast(`Master Parameter FDO (${fdoSpecs.length} line) berhasil diunduh.`);
  };

  const handleImportFdo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseFdoMasterExcelBuffer(buffer, fdoSpecs);
      if (parsed.errors.length > 0) {
        setImportError(parsed.errors.slice(0, 3).join(' '));
        return;
      }
      setImportError(null);
      onImportFdoSpecs(
        parsed.specs,
        `Import Master Parameter FDO berhasil: ${parsed.updatedCount} line diperbarui.`
      );
    } catch {
      setImportError('Gagal membaca file Excel Master Parameter FDO.');
    }
  };

  const openEditPlateModal = (spec: PlateSpec) => {
    setEditingSpec({ ...spec });
    setEditDraft(specToDraft(spec));
    setEditError(null);
  };

  const closeEditPlateModal = () => {
    setEditingSpec(null);
    setEditDraft(null);
    setEditError(null);
  };

  const openAddPlateModal = () => {
    setNewPlateName('');
    setAddDraft(getDefaultPlateDraft(pastaFilter));
    setAddError(null);
    setAddingPlate(true);
  };

  const handleSaveEditPlate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpec || !editDraft) return;
    const parsed = parseDraftSpecs(editDraft);
    if (parsed.error || !parsed.values) {
      setEditError(parsed.error ?? 'Input tidak valid.');
      return;
    }
    onUpdatePlateSpec({
      ...editingSpec,
      ...parsed.values,
    });
    closeEditPlateModal();
  };

  const handleAddPlate = (e: React.FormEvent) => {
    e.preventDefault();
    const plateType = newPlateName.trim().toUpperCase();
    if (!plateType) {
      setAddError('Nama Type Plate wajib diisi.');
      return;
    }
    const parsed = parseDraftSpecs(addDraft);
    if (parsed.error || !parsed.values) {
      setAddError(parsed.error ?? 'Input tidak valid.');
      return;
    }
    onAddPlateSpec({
      id: `${pastaFilter.toLowerCase()}-${plateType.toLowerCase()}-${Date.now()}`,
      pastaType: pastaFilter,
      plateType,
      selisihMax: 3.0,
      ...parsed.values,
    });
    setNewPlateName('');
    setAddError(null);
    setAddingPlate(false);
  };

  if (mode === 'karyawan') {
    return (
      <EmployeeMasterSection
        employees={employees}
        onAddEmployee={onAddEmployee}
        onUpdateEmployee={onUpdateEmployee}
        onDeleteEmployee={onDeleteEmployee}
        onImportEmployees={onImportEmployees}
        onToast={onMasterToast}
      />
    );
  }

  if (mode === 'fdo') {
    return (
      <div className="flex flex-col gap-6">
        <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
              Master Parameter FDO (Flash Drying Oven)
            </h1>
            <p className="font-body text-[13px] text-text-secondary">
              Standar temperatur (°C) minimum dan maksimum per line produksi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fdoFileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportFdo}
              className="hidden"
              aria-label="Pilih file Excel Master Parameter FDO"
            />
            <button
              type="button"
              onClick={handleExportFdo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => fdoFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">upload_file</span>
              Import Excel
            </button>
          </div>
        </section>

        {importError && (
          <div
            role="alert"
            className="bg-danger-bg border border-danger rounded px-4 py-2.5 flex items-center justify-between gap-3 text-danger font-body text-[13px]"
          >
            <span>{importError}</span>
            <button
              type="button"
              onClick={() => setImportError(null)}
              className="font-label text-[12px] underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        <section className="bg-surface border border-border rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border">
                  <th
                    rowSpan={2}
                    className="px-4 py-2.5 border-r border-border font-label text-[12px] font-semibold text-text-primary text-center w-28"
                  >
                    Line
                  </th>
                  <th
                    colSpan={2}
                    className="px-4 py-2 border-r border-b border-border font-label text-[12px] font-semibold text-text-primary text-center"
                  >
                    Spec temperature (°C)
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-2.5 font-label text-[12px] font-semibold text-text-primary text-right w-36"
                  >
                    Aksi
                  </th>
                </tr>
                <tr className="bg-surface-subtle border-b border-border">
                  <th className="px-4 py-2 border-r border-border font-label text-[12px] font-medium text-text-secondary text-center">
                    min
                  </th>
                  <th className="px-4 py-2 border-r border-border font-label text-[12px] font-medium text-text-secondary text-center">
                    max
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {fdoSpecs.map((f) => {
                  const lineNumber = f.line.replace('Line ', '');
                  return (
                    <tr key={f.id} className="hover:bg-surface-subtle transition-colors duration-100">
                      <td className="px-4 py-2.5 border-r border-border font-mono text-[13px] font-semibold text-text-primary text-center tabular-nums">
                        {lineNumber}
                      </td>
                      <td className="px-4 py-2.5 border-r border-border font-mono text-[13px] text-center tabular-nums text-text-primary">
                        {f.tempMin}
                      </td>
                      <td className="px-4 py-2.5 border-r border-border font-mono text-[13px] text-center tabular-nums text-text-primary">
                        {f.tempMax}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingFdo({ ...f })}
                          aria-label={`Ubah Spec ${f.line}`}
                          className="px-3 py-1 rounded border border-border bg-surface text-text-primary hover:bg-primary hover:text-on-primary transition-colors duration-100 font-label text-[12px] font-medium"
                        >
                          Ubah Spec
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {editingFdo && (
          <div
            className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setEditingFdo(null)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingFdo.tempMin > editingFdo.tempMax) return;
                onUpdateFdoSpec(editingFdo);
                setEditingFdo(null);
              }}
              className="bg-surface border border-border rounded w-full max-w-md p-6 flex flex-col gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-headline text-[16px] font-semibold text-text-primary border-b border-border pb-2">
                Edit Spec FDO — {editingFdo.line}
              </h3>
              {editingFdo.tempMin > editingFdo.tempMax && (
                <div className="px-3 py-2 rounded border border-danger bg-danger-bg text-danger font-body text-[12px]">
                  Temperatur min tidak boleh lebih besar dari temperatur max.
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Temp Min (°C)</span>
                  <input
                    type="number"
                    required
                    value={editingFdo.tempMin}
                    onChange={(e) => setEditingFdo({ ...editingFdo, tempMin: Number(e.target.value) })}
                    className="rounded border border-border px-3 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Temp Max (°C)</span>
                  <input
                    type="number"
                    required
                    value={editingFdo.tempMax}
                    onChange={(e) => setEditingFdo({ ...editingFdo, tempMax: Number(e.target.value) })}
                    className="rounded border border-border px-3 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>
              <footer className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setEditingFdo(null)}
                  className="px-4 py-1.5 rounded border border-border font-label text-[13px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-primary text-on-primary font-label text-[13px]"
                >
                  Simpan Perubahan
                </button>
              </footer>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            Master Data — Plate {pastaFilter}
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Batas spesifikasi standar (LSL, Target, USL) untuk berat, ketebalan, kadar air, dan penetrasi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={plateFileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportPlates}
            className="hidden"
            aria-label={`Pilih file Excel Master Plate ${pastaFilter}`}
          />
          <button
            type="button"
            onClick={handleExportPlates}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => plateFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            Import Excel
          </button>
          <button
            type="button"
            onClick={openAddPlateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Tambah Plate {pastaFilter}
          </button>
        </div>
      </section>

      {importError && (
        <div
          role="alert"
          className="bg-danger-bg border border-danger rounded px-4 py-2.5 flex items-center justify-between gap-3 text-danger font-body text-[13px]"
        >
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="font-label text-[12px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      <section className="bg-surface border border-border rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-border">
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                  Type Plate
                </th>
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right">
                  Berat Target (g)
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  LSL – USL Berat
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  Tebal (mm)
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  Moisture Loss
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  Moisture Pasta
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  Penetrasi
                </th>
                <th className="px-3 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredPlates.map((s) => (
                <tr key={s.id} className="hover:bg-surface-subtle transition-colors duration-100">
                  <td className="px-3 py-2.5 font-mono text-[13px] font-semibold text-text-primary whitespace-nowrap">
                    {s.plateType}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-success font-medium whitespace-nowrap">
                    {s.weightTarget} g
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-text-primary whitespace-nowrap">
                    {s.weightLsl} – {s.weightUsl} g
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-text-primary whitespace-nowrap">
                    {s.thicknessLsl} – {s.thicknessUsl} mm
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-text-secondary whitespace-nowrap">
                    {formatMoistureLossSpec(s)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-text-secondary whitespace-nowrap">
                    {formatMoisturePastaSpec(s)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-right tabular-nums text-text-secondary whitespace-nowrap">
                    {formatPenetrasiSpec(s)}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditPlateModal(s)}
                      aria-label={`Ubah Spec ${s.plateType}`}
                      className="px-3 py-1 rounded border border-border bg-surface text-text-primary hover:bg-primary hover:text-on-primary transition-colors duration-100 font-label text-[12px] font-medium whitespace-nowrap"
                    >
                      Ubah Spec
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit Plate Modal */}
      {editingSpec && editDraft && (
        <div
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeEditPlateModal}
        >
          <form
            onSubmit={handleSaveEditPlate}
            className="bg-surface border border-border rounded w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-headline text-[16px] font-semibold text-text-primary border-b border-border pb-2">
              Edit Master {editingSpec.pastaType} — {editingSpec.plateType}
            </h3>

            {editError && (
              <div className="px-3 py-2 rounded border border-danger bg-danger-bg text-danger font-body text-[12px]">
                {editError}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Weight LSL (g)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={editDraft.weightLsl}
                    onChange={(e) => setEditDraft({ ...editDraft, weightLsl: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Target (g)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={editDraft.weightTarget}
                    onChange={(e) => setEditDraft({ ...editDraft, weightTarget: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Weight USL (g)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={editDraft.weightUsl}
                    onChange={(e) => setEditDraft({ ...editDraft, weightUsl: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Tebal LSL (mm)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editDraft.thicknessLsl}
                    onChange={(e) => setEditDraft({ ...editDraft, thicknessLsl: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Tebal Target (mm)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editDraft.thicknessTarget}
                    onChange={(e) => setEditDraft({ ...editDraft, thicknessTarget: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Tebal USL (mm)</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editDraft.thicknessUsl}
                    onChange={(e) => setEditDraft({ ...editDraft, thicknessUsl: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Moisture Loss Min (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editDraft.moistureLossMin}
                    onChange={(e) => setEditDraft({ ...editDraft, moistureLossMin: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Moisture Loss Max (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editDraft.moistureLossMax}
                    onChange={(e) => setEditDraft({ ...editDraft, moistureLossMax: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Moisture Pasta Min (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editDraft.moisturePastaMin}
                    onChange={(e) => setEditDraft({ ...editDraft, moisturePastaMin: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Moisture Pasta Max (%) (Opsional)</span>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Tanpa batas atas"
                    value={editDraft.moisturePastaMax}
                    onChange={(e) => setEditDraft({ ...editDraft, moisturePastaMax: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Penetrasi Min (%)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={editDraft.penetrasiMin}
                    onChange={(e) => setEditDraft({ ...editDraft, penetrasiMin: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] text-text-secondary">Penetrasi Max (%) (Opsional)</span>
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Tanpa batas atas"
                    value={editDraft.penetrasiMax}
                    onChange={(e) => setEditDraft({ ...editDraft, penetrasiMax: e.target.value })}
                    className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                  />
                </label>
              </div>
            </div>

            <footer className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={closeEditPlateModal}
                className="px-4 py-1.5 rounded border border-border font-label text-[13px]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-primary text-on-primary font-label text-[13px]"
              >
                Simpan Spec
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Add Plate Modal */}
      {addingPlate && (
        <div
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddingPlate(false)}
        >
          <form
            onSubmit={handleAddPlate}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4"
          >
            <h3 className="font-headline text-[16px] font-semibold text-text-primary border-b border-border pb-2">
              Tambah Type Plate {pastaFilter}
            </h3>

            {addError && (
              <div className="px-3 py-2 rounded border border-danger bg-danger-bg text-danger font-body text-[12px]">
                {addError}
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-text-secondary">Nama Type Plate</span>
              <input
                type="text"
                value={newPlateName}
                onChange={(e) => setNewPlateName(e.target.value)}
                placeholder="Contoh: LX1.5"
                required
                className="rounded border border-border px-3 py-1.5 font-mono text-[13px]"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Weight LSL (g)</span>
                <input
                  type="number"
                  step="0.5"
                  value={addDraft.weightLsl}
                  onChange={(e) => setAddDraft({ ...addDraft, weightLsl: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Target (g)</span>
                <input
                  type="number"
                  step="0.5"
                  value={addDraft.weightTarget}
                  onChange={(e) => setAddDraft({ ...addDraft, weightTarget: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Weight USL (g)</span>
                <input
                  type="number"
                  step="0.5"
                  value={addDraft.weightUsl}
                  onChange={(e) => setAddDraft({ ...addDraft, weightUsl: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Tebal LSL (mm)</span>
                <input
                  type="number"
                  step="0.01"
                  value={addDraft.thicknessLsl}
                  onChange={(e) => setAddDraft({ ...addDraft, thicknessLsl: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Tebal Target (mm)</span>
                <input
                  type="number"
                  step="0.01"
                  value={addDraft.thicknessTarget}
                  onChange={(e) => setAddDraft({ ...addDraft, thicknessTarget: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Tebal USL (mm)</span>
                <input
                  type="number"
                  step="0.01"
                  value={addDraft.thicknessUsl}
                  onChange={(e) => setAddDraft({ ...addDraft, thicknessUsl: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Moisture Loss Min (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={addDraft.moistureLossMin}
                  onChange={(e) => setAddDraft({ ...addDraft, moistureLossMin: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Moisture Loss Max (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={addDraft.moistureLossMax}
                  onChange={(e) => setAddDraft({ ...addDraft, moistureLossMax: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Moisture Pasta Min (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={addDraft.moisturePastaMin}
                  onChange={(e) => setAddDraft({ ...addDraft, moisturePastaMin: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Moisture Pasta Max (%) (Opsional)</span>
                <input
                  type="number"
                  step="0.1"
                  placeholder="Tanpa batas atas"
                  value={addDraft.moisturePastaMax}
                  onChange={(e) => setAddDraft({ ...addDraft, moisturePastaMax: e.target.value })}
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Penetrasi Min (%)</span>
                <input
                  type="number"
                  step="0.5"
                  value={addDraft.penetrasiMin}
                  onChange={(e) => setAddDraft({ ...addDraft, penetrasiMin: e.target.value })}
                  required
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Penetrasi Max (%) (Opsional)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Tanpa batas atas"
                  value={addDraft.penetrasiMax}
                  onChange={(e) => setAddDraft({ ...addDraft, penetrasiMax: e.target.value })}
                  className="rounded border border-border px-2.5 py-1.5 font-mono text-[13px]"
                />
              </label>
            </div>

            <footer className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setAddingPlate(false)}
                className="px-4 py-1.5 rounded border border-border font-label text-[13px]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-primary text-on-primary font-label text-[13px]"
              >
                Simpan Plate Baru
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
};
