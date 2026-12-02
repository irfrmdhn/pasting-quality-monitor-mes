import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SpcChart } from '../components/SpcChart';
import { QC_MODULES } from '../data/initialData';
import {
  DashboardFilter,
  FdoSpec,
  InspectionRecord,
  LineType,
  PastaType,
  PlateSpec,
  ProductionSetup,
  QCModuleId,
  ShiftType,
} from '../types/qc';
import {
  buildExcelFilename,
  createExcelWorkbookBuffer,
  filterRecordsBySelectedModules,
} from '../utils/excelExport';
import {
  SECONDARY_REPORT_MODULE_IDS,
  buildModuleReportChartSeries,
  buildReportChartSeries,
  formatIndonesianDate,
  formatThousandsComma,
} from '../utils/qcHelpers';

interface LaporanViewProps {
  filter: DashboardFilter;
  plateSpecs: PlateSpec[];
  fdoSpecs: FdoSpec[];
  inspections: InspectionRecord[];
  setup: ProductionSetup;
  onSelectInspection: (record: InspectionRecord) => void;
  onExportToast: (message: string) => void;
}

interface ReportSearchState {
  startDate: string;
  endDate: string;
  pastaType: 'All' | PastaType;
  plateType: 'All' | string;
  line: 'All' | LineType;
  shift: 'All' | ShiftType;
}

export const LaporanView: React.FC<LaporanViewProps> = ({
  filter,
  plateSpecs,
  fdoSpecs,
  inspections,
  setup,
  onSelectInspection,
  onExportToast,
}) => {
  const [search, setSearch] = useState<ReportSearchState>({
    startDate: filter.date,
    endDate: filter.date,
    pastaType: filter.pastaType,
    plateType: filter.plateType,
    line: filter.line,
    shift: filter.shift,
  });

  const [selectedModuleIds, setSelectedModuleIds] = useState<QCModuleId[]>(() =>
    QC_MODULES.map((m) => m.id)
  );
  const selectAllRef = useRef<HTMLInputElement>(null);

  const availablePlates = useMemo(() => {
    const filtered =
      search.pastaType === 'All'
        ? plateSpecs
        : plateSpecs.filter((s) => s.pastaType === search.pastaType);
    return Array.from(new Set(filtered.map((s) => s.plateType)));
  }, [plateSpecs, search.pastaType]);

  const handlePastaChange = (nextPasta: 'All' | PastaType) => {
    const platesForPasta =
      nextPasta === 'All'
        ? Array.from(new Set(plateSpecs.map((s) => s.plateType)))
        : plateSpecs.filter((s) => s.pastaType === nextPasta).map((s) => s.plateType);
    const nextPlate =
      search.plateType === 'All' || platesForPasta.includes(search.plateType)
        ? search.plateType
        : 'All';
    setSearch((prev) => ({
      ...prev,
      pastaType: nextPasta,
      plateType: nextPlate,
    }));
  };

  const handleResetSearch = () => {
    setSearch({
      startDate: filter.date,
      endDate: filter.date,
      pastaType: 'All',
      plateType: 'All',
      line: 'All',
      shift: 'All',
    });
  };

  const filteredRecords = useMemo(() => {
    return inspections.filter((r) => {
      if (search.startDate && r.date < search.startDate) return false;
      if (search.endDate && r.date > search.endDate) return false;
      if (search.pastaType !== 'All' && r.pastaType !== search.pastaType) return false;
      if (search.plateType !== 'All' && r.plateType !== search.plateType) return false;
      if (search.line !== 'All' && r.line !== search.line) return false;
      if (search.shift !== 'All' && r.shift !== search.shift) return false;
      return true;
    });
  }, [inspections, search]);

  const weightChart = useMemo(
    () => buildReportChartSeries(filteredRecords, 'berat-produk', plateSpecs, search, filter),
    [filteredRecords, plateSpecs, search, filter]
  );

  const thicknessChart = useMemo(
    () => buildReportChartSeries(filteredRecords, 'tebal-produk', plateSpecs, search, filter),
    [filteredRecords, plateSpecs, search, filter]
  );

  const secondaryCharts = useMemo(
    () =>
      SECONDARY_REPORT_MODULE_IDS.map((modId) =>
        buildModuleReportChartSeries(filteredRecords, modId, plateSpecs, fdoSpecs, search, filter)
      ),
    [filteredRecords, plateSpecs, fdoSpecs, search, filter]
  );

  const allModulesSelected = selectedModuleIds.length === QC_MODULES.length;
  const partiallySelected =
    selectedModuleIds.length > 0 && selectedModuleIds.length < QC_MODULES.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = partiallySelected;
    }
  }, [partiallySelected]);

  const handleToggleAllModules = () => {
    if (allModulesSelected) {
      setSelectedModuleIds([]);
    } else {
      setSelectedModuleIds(QC_MODULES.map((m) => m.id));
    }
  };

  const handleToggleModule = (moduleId: QCModuleId) => {
    setSelectedModuleIds((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    );
  };

  const selectedRecordsForExport = useMemo(
    () => filterRecordsBySelectedModules(filteredRecords, selectedModuleIds),
    [filteredRecords, selectedModuleIds]
  );

  const handleDownloadExcel = () => {
    if (selectedModuleIds.length === 0) return;

    const buffer = createExcelWorkbookBuffer({
      modules: QC_MODULES,
      selectedModuleIds,
      records: filteredRecords,
      setup,
      search,
    });

    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildExcelFilename(search);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onExportToast(
      `File Excel (${selectedModuleIds.length} Monitoring Produk, ${selectedRecordsForExport.length} data) berhasil diunduh.`
    );
  };

  const shiftLabel = search.shift === 'All' ? 'All Shift' : search.shift;
  const lineLabel = search.line === 'All' ? 'Semua Line' : search.line;
  const pastaLabel = search.pastaType === 'All' ? 'Semua Pasta' : search.pastaType;
  const plateLabel = search.plateType === 'All' ? 'Semua Plate' : search.plateType;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            Laporan Kualitas Pasting
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Periode {formatIndonesianDate(search.startDate)} – {formatIndonesianDate(search.endDate)} • {shiftLabel} • {lineLabel} • {pastaLabel} / {plateLabel}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
            {selectedModuleIds.length}/{QC_MODULES.length} Monitoring Produk • {selectedRecordsForExport.length} Data
          </span>
          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={selectedModuleIds.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Unduh Excel
          </button>
        </div>
      </section>

      {/* Kolom Pencarian Laporan */}
      <section
        aria-label="Pencarian Laporan Kualitas"
        className="bg-surface border border-border rounded p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-accent">search</span>
            <h2 className="font-title text-[14px] font-semibold text-text-primary">
              Pencarian Data Laporan
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetSearch}
            className="font-label text-[12px] font-medium text-accent hover:underline"
          >
            Tampilkan Semua Shift &amp; Line
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Tanggal Awal
            </span>
            <input
              type="date"
              value={search.startDate}
              onChange={(e) => setSearch((prev) => ({ ...prev, startDate: e.target.value }))}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[12px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Tanggal Akhir
            </span>
            <input
              type="date"
              value={search.endDate}
              onChange={(e) => setSearch((prev) => ({ ...prev, endDate: e.target.value }))}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[12px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Type Pasta
            </span>
            <select
              value={search.pastaType}
              onChange={(e) => handlePastaChange(e.target.value as 'All' | PastaType)}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="All">Semua Pasta</option>
              <option value="Positive">Positive</option>
              <option value="Negative">Negative</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Type Plate
            </span>
            <select
              value={search.plateType}
              onChange={(e) => setSearch((prev) => ({ ...prev, plateType: e.target.value }))}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="All">Semua Plate</option>
              {availablePlates.map((plate) => (
                <option key={plate} value={plate}>
                  {plate}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Line Pasting
            </span>
            <select
              value={search.line}
              onChange={(e) => setSearch((prev) => ({ ...prev, line: e.target.value as 'All' | LineType }))}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="All">Semua Line</option>
              <option value="Line 1">Line 1</option>
              <option value="Line 2">Line 2</option>
              <option value="Line 3">Line 3</option>
              <option value="Line 4">Line 4</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-medium text-text-secondary">
              Shift
            </span>
            <select
              value={search.shift}
              onChange={(e) => setSearch((prev) => ({ ...prev, shift: e.target.value as 'All' | ShiftType }))}
              className="rounded border border-border bg-surface px-2.5 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="All">All Shift</option>
              <option value="Shift 1">Shift 1</option>
              <option value="Shift 2">Shift 2</option>
              <option value="Shift 3">Shift 3</option>
            </select>
          </label>
        </div>
      </section>

      {/* Grafik Berat & Tebal Plate dari Data Pencarian */}
      <section aria-label="Grafik Berat dan Tebal Plate Hasil Pencarian" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-text-primary">
              Grafik Berat &amp; Tebal Plate
            </h2>
            <p className="font-body text-[12px] text-text-secondary">
              Berdasarkan hasil pencarian laporan ({weightChart.points.length} sampel berat, {thicknessChart.points.length} sampel tebal). Klik titik grafik untuk melihat detail.
            </p>
          </div>
          {(weightChart.hasMultiplePlateTypes || thicknessChart.hasMultiplePlateTypes) && (
            <span className="font-mono text-[11px] text-text-secondary">
              Batas spec acuan: {weightChart.pastaType} / {weightChart.plateType}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {weightChart.points.length > 0 ? (
            <SpcChart
              title="Grafik Berat Plate"
              unit="g"
              decimals={1}
              pastaType={weightChart.pastaType}
              plateType={weightChart.plateType}
              target={weightChart.target}
              lsl={weightChart.lsl}
              usl={weightChart.usl}
              points={weightChart.points}
              onSelectPoint={(pt) => pt.record && onSelectInspection(pt.record)}
            />
          ) : (
            <section className="bg-surface border border-border rounded p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[240px]">
              <span className="material-symbols-outlined text-[28px] text-text-secondary">
                show_chart
              </span>
              <h3 className="font-headline text-[15px] font-semibold text-text-primary">
                Grafik Berat Plate
              </h3>
              <p className="font-body text-[13px] text-text-secondary max-w-sm">
                Belum ada data Berat Produk yang cocok dengan filter pencarian laporan.
              </p>
            </section>
          )}

          {thicknessChart.points.length > 0 ? (
            <SpcChart
              title="Grafik Tebal Plate"
              unit="mm"
              decimals={2}
              pastaType={thicknessChart.pastaType}
              plateType={thicknessChart.plateType}
              target={thicknessChart.target}
              lsl={thicknessChart.lsl}
              usl={thicknessChart.usl}
              points={thicknessChart.points}
              onSelectPoint={(pt) => pt.record && onSelectInspection(pt.record)}
            />
          ) : (
            <section className="bg-surface border border-border rounded p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[240px]">
              <span className="material-symbols-outlined text-[28px] text-text-secondary">
                show_chart
              </span>
              <h3 className="font-headline text-[15px] font-semibold text-text-primary">
                Grafik Tebal Plate
              </h3>
              <p className="font-body text-[13px] text-text-secondary max-w-sm">
                Belum ada data Tebal Produk yang cocok dengan filter pencarian laporan.
              </p>
            </section>
          )}
        </div>
      </section>

      {/* Grafik Monitoring Produk 3 sampai 8 (lebih kecil & proporsional) */}
      <section aria-label="Grafik Monitoring Produk 3 sampai 8" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[15px] font-semibold text-text-primary">
              Grafik Monitoring Produk (No. 3 – 8)
            </h2>
            <p className="font-body text-[12px] text-text-secondary">
              Tren Kerataan Tumpukan, Selisih Berat, Moisture Loss, Moisture Pasta, Parameter FDO, dan Penetrasi berdasarkan pencarian laporan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {secondaryCharts.map((chart) =>
            chart.points.length > 0 ? (
              <SpcChart
                key={chart.moduleId}
                title={chart.title}
                unit={chart.unit}
                decimals={chart.decimals}
                subtitle={chart.subtitle}
                target={chart.target}
                lsl={chart.lsl}
                usl={chart.usl}
                points={chart.points}
                variant="compact"
                onSelectPoint={(pt) => pt.record && onSelectInspection(pt.record)}
              />
            ) : (
              <section
                key={chart.moduleId}
                className="bg-surface border border-border rounded p-3 flex flex-col justify-between gap-2 min-h-[186px]"
              >
                <header className="border-b border-border pb-1.5">
                  <h3 className="font-headline text-[13px] leading-[18px] font-semibold text-text-primary">
                    {chart.title}
                  </h3>
                  <p className="font-body text-[11px] leading-[15px] text-text-secondary tabular-nums">
                    {chart.subtitle}
                  </p>
                </header>
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-1 py-4">
                  <span className="material-symbols-outlined text-[22px] text-text-secondary">
                    show_chart
                  </span>
                  <p className="font-body text-[12px] text-text-secondary">
                    Belum ada data yang cocok dengan filter laporan.
                  </p>
                </div>
              </section>
            )
          )}
        </div>
      </section>

      {/* Per-Parameter Breakdown with Export Checklist */}
      <section className="bg-surface border border-border rounded overflow-hidden">
        <header className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[15px] font-semibold text-text-primary">
              Rekapitulasi Per Monitoring Produk
            </h2>
            <p className="font-body text-[12px] text-text-secondary">
              Centang Monitoring Produk untuk filter Detail Data dan unduh Excel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[12px] text-text-secondary">
              Operator: {setup.operator} • Inspector: {setup.inspector} • GL: {setup.groupLeader} • Umur Belt: {formatThousandsComma(setup.beltAgeDays)} Pcs
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-label text-[12px] font-medium text-accent hover:underline whitespace-nowrap shrink-0">
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allModulesSelected}
                onChange={handleToggleAllModules}
                aria-label="Pilih semua Monitoring Produk"
                className="h-3.5 w-3.5 rounded border-border text-primary accent-primary cursor-pointer"
              />
              <span>{allModulesSelected ? 'Hapus Semua Pilihan' : 'Pilih Semua'}</span>
            </label>
          </div>
        </header>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-border">
          {QC_MODULES.map((mod) => {
            const isSelected = selectedModuleIds.includes(mod.id);
            const checkboxId = `export-param-${mod.id}`;
            return (
              <label
                key={mod.id}
                htmlFor={checkboxId}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer select-none transition-colors duration-100 ${
                  isSelected
                    ? 'bg-surface hover:bg-surface-subtle text-text-primary'
                    : 'bg-surface-subtle/60 hover:bg-surface-subtle text-text-secondary'
                }`}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleToggleModule(mod.id)}
                  aria-label={`Pilih ${mod.name}`}
                  className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer shrink-0"
                />
                <span className="font-body text-[13px] leading-[18px] truncate">
                  {mod.order}. {mod.name}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Detail Data Hasil Pencarian */}
      <section className="bg-surface border border-border rounded overflow-hidden">
        <header className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-text-primary">
              Detail Data Hasil Pencarian
            </h2>
            <p className="font-body text-[12px] text-text-secondary">
              Menampilkan data sesuai pencarian &amp; Monitoring Produk terpilih (menjadi sumber unduh Excel). Klik baris untuk detail.
            </p>
          </div>
          <span className="font-mono text-[12px] text-text-secondary tabular-nums">
            {selectedRecordsForExport.length} Baris
          </span>
        </header>

        {selectedRecordsForExport.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[28px] text-text-secondary">
              search_off
            </span>
            <p className="font-body text-[14px] text-text-primary">
              {selectedModuleIds.length === 0
                ? 'Belum ada Monitoring Produk yang dicentang pada Rekapitulasi Per Monitoring Produk.'
                : 'Tidak ada data inspeksi yang cocok dengan kriteria pencarian dan Monitoring Produk terpilih.'}
            </p>
            <button
              type="button"
              onClick={selectedModuleIds.length === 0 ? handleToggleAllModules : handleResetSearch}
              className="mt-1 px-3 py-1.5 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle font-label text-[12px] font-medium"
            >
              {selectedModuleIds.length === 0 ? 'Pilih Semua Monitoring Produk' : 'Reset Filter Pencarian'}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border">
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Tanggal / Jam
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Shift / Line
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Pasta / Plate
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Monitoring Produk
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                    Aktual
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase text-right whitespace-nowrap">
                    Spec
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Hasil
                  </th>
                  <th className="px-4 py-2 font-label text-[12px] font-medium text-text-primary uppercase whitespace-nowrap">
                    Proses
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {selectedRecordsForExport.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => onSelectInspection(rec)}
                    className="hover:bg-surface-subtle cursor-pointer transition-colors duration-100"
                  >
                    <td className="px-4 py-2.5 font-mono text-[12px] text-text-primary tabular-nums whitespace-nowrap">
                      {formatIndonesianDate(rec.date)} • {rec.time}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[12px] text-text-primary whitespace-nowrap">
                      {rec.shift} • {rec.line}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-text-secondary whitespace-nowrap">
                      {rec.pastaType} / {rec.plateType}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] text-text-primary whitespace-nowrap">
                      {rec.parameter}
                    </td>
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
                    <td className="px-4 py-2.5 font-body text-[12px] text-text-primary whitespace-nowrap">
                      {rec.processStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
