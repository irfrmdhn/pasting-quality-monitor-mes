import React from 'react';
import { InspectionRecord } from '../types/qc';
import { calculateSelisihBeratSidePasta } from '../utils/qcHelpers';

interface InspectionModalProps {
  record: InspectionRecord | null;
  onClose: () => void;
  onOpenNgTindakan?: () => void;
}

export const InspectionModal: React.FC<InspectionModalProps> = ({
  record,
  onClose,
  onOpenNgTindakan,
}) => {
  if (!record) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modalTitle"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded w-full max-w-md p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border pb-2">
          <h3 id="modalTitle" className="font-headline text-[16px] leading-[24px] font-semibold text-text-primary">
            Detail Pemeriksaan
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded border border-border flex items-center justify-center text-text-secondary hover:bg-surface-subtle transition-colors duration-100"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </header>

        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Jam
            </dt>
            <dd className="font-mono text-[14px] leading-[20px] font-medium text-text-primary tabular-nums">
              {record.time}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Parameter
            </dt>
            <dd className="font-body text-[14px] leading-[20px] text-text-primary">
              {record.parameter}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Nilai Aktual
            </dt>
            <dd
              className={`font-mono text-[14px] leading-[20px] font-medium tabular-nums ${
                record.result === 'NG' ? 'text-on-danger-tint' : 'text-text-primary'
              }`}
            >
              {record.actualDisplay}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Spesifikasi
            </dt>
            <dd className="font-mono text-[14px] leading-[20px] font-medium text-text-secondary tabular-nums">
              {record.specDisplay}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Hasil
            </dt>
            <dd className="mt-0.5">
              <span
                className={`font-label text-[12px] leading-[16px] font-medium px-2 py-0.5 rounded-sm ${
                  record.result === 'OK'
                    ? 'bg-success-tint text-on-success-tint'
                    : 'bg-danger-tint text-on-danger-tint'
                }`}
              >
                {record.result}
              </span>
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Status Proses
            </dt>
            <dd className="font-body text-[14px] leading-[20px] text-text-primary">
              {record.processStatus}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Line / Plate
            </dt>
            <dd className="font-mono text-[12px] leading-[16px] font-medium text-text-primary">
              {record.line} • {record.pastaType} / {record.plateType}
            </dd>
          </div>
          <div>
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Inspector
            </dt>
            <dd className="font-body text-[13px] leading-[18px] text-text-primary">
              {record.inspector}
            </dd>
          </div>

          {record.kerataanInput !== undefined && (
            <>
              <div>
                <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                  Kerataan (Input Manual)
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-text-primary tabular-nums">
                  {record.kerataanInput.toFixed(1)} mm
                </dd>
              </div>
              {record.checkKe !== undefined && (
                <div>
                  <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                    check ke-
                  </dt>
                  <dd className="font-mono text-[13px] leading-[18px] text-text-primary tabular-nums">
                    {record.checkKe}
                  </dd>
                </div>
              )}
            </>
          )}

          {record.selisihKananGrid !== undefined &&
            record.selisihKananAfterFdo !== undefined &&
            record.selisihKiriGrid !== undefined &&
            record.selisihKiriAfterFdo !== undefined && (
              <div className="col-span-2 pt-2 border-t border-border flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                    Rincian Selisih Berat Plate
                  </dt>
                  {record.checkKe !== undefined && (
                    <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                      Check ke-{record.checkKe}
                    </span>
                  )}
                </div>
                <dd className="grid grid-cols-2 gap-2">
                  <div className="bg-surface-subtle border border-border rounded-sm p-2">
                    <div className="font-label text-[11px] font-semibold text-text-primary mb-1">
                      Sisi kanan
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                      A (Grid): {record.selisihKananGrid.toFixed(1)} g
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                      B (After FDO): {record.selisihKananAfterFdo.toFixed(1)} g
                    </div>
                    <div className="font-mono text-[12px] font-semibold text-accent tabular-nums mt-0.5">
                      C (Pasta):{' '}
                      {calculateSelisihBeratSidePasta(
                        record.selisihKananGrid,
                        record.selisihKananAfterFdo
                      ).toFixed(1)}{' '}
                      g
                    </div>
                  </div>
                  <div className="bg-surface-subtle border border-border rounded-sm p-2">
                    <div className="font-label text-[11px] font-semibold text-text-primary mb-1">
                      sisi kiri
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                      A (Grid): {record.selisihKiriGrid.toFixed(1)} g
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                      B (After FDO): {record.selisihKiriAfterFdo.toFixed(1)} g
                    </div>
                    <div className="font-mono text-[12px] font-semibold text-accent tabular-nums mt-0.5">
                      C (Pasta):{' '}
                      {calculateSelisihBeratSidePasta(
                        record.selisihKiriGrid,
                        record.selisihKiriAfterFdo
                      ).toFixed(1)}{' '}
                      g
                    </div>
                  </div>
                </dd>
              </div>
            )}

          {record.moistureLossGrid !== undefined &&
            record.moistureLossBeforeFdo !== undefined &&
            record.moistureLossAfterFdo !== undefined && (
              <div className="col-span-2 pt-2 border-t border-border flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                    Rincian Moisture Loss
                  </dt>
                  {record.checkKe !== undefined && (
                    <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                      Check ke-{record.checkKe}
                    </span>
                  )}
                </div>
                <dd className="grid grid-cols-2 gap-2 bg-surface-subtle border border-border rounded-sm p-2.5">
                  <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                    A (Berat Grid): {record.moistureLossGrid.toFixed(1)} g
                  </div>
                  <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                    B (Before FDO): {record.moistureLossBeforeFdo.toFixed(1)} g
                  </div>
                  <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                    C (After FDO): {record.moistureLossAfterFdo.toFixed(1)} g
                  </div>
                  <div className="font-mono text-[12px] font-semibold text-accent tabular-nums">
                    D (Loss): {record.actualDisplay}
                  </div>
                </dd>
              </div>
            )}

          {(record.fdoSetting !== undefined || record.fdoAktual !== undefined) && (
            <div className="col-span-2 pt-2 border-t border-border flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                  Rincian Parameter FDO
                </dt>
                {record.checkKe !== undefined && (
                  <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                    Check ke-{record.checkKe}
                  </span>
                )}
              </div>
              <dd className="grid grid-cols-2 gap-2 bg-surface-subtle border border-border rounded-sm p-2.5">
                <div className="font-mono text-[12px] text-text-secondary tabular-nums">
                  Setting: {record.fdoSetting !== undefined ? `${record.fdoSetting} °C` : '—'}
                </div>
                <div className="font-mono text-[12px] font-semibold text-accent tabular-nums">
                  Aktual: {record.actualDisplay}
                </div>
              </dd>
            </div>
          )}

          {record.checkKe !== undefined &&
            record.kerataanInput === undefined &&
            record.selisihKananGrid === undefined &&
            record.moistureLossGrid === undefined &&
            record.fdoSetting === undefined &&
            record.fdoAktual === undefined && (
              <div>
                <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
                  Check ke-
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-text-primary tabular-nums">
                  {record.checkKe}
                </dd>
              </div>
            )}

          {record.samples && record.samples.length > 0 && (
            <div className="col-span-2 pt-2 border-t border-border">
              <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary mb-1.5">
                Data Sampling ({record.samples.length} Titik)
              </dt>
              <dd className="grid grid-cols-5 gap-1.5">
                {record.samples.map((val, idx) => (
                  <div
                    key={idx}
                    className="bg-surface-subtle border border-border rounded-sm px-2 py-1 text-center font-mono text-[12px] text-text-primary tabular-nums"
                  >
                    {val}
                  </div>
                ))}
              </dd>
            </div>
          )}

          <div className="col-span-2 pt-2 border-t border-border">
            <dt className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
              Keterangan
            </dt>
            <dd className="font-body text-[13px] leading-[18px] text-text-primary mt-1">
              {record.notes}
            </dd>
          </div>
        </dl>

        <footer className="flex justify-end gap-2 pt-3 border-t border-border">
          {record.result === 'NG' && onOpenNgTindakan && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNgTindakan();
              }}
              className="px-4 py-1.5 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[13px] font-medium"
            >
              Tindak Lanjuti NG
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[14px] font-medium"
          >
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
};
