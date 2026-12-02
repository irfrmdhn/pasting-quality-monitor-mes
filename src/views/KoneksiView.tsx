import React from 'react';
import { InstrumentMasterSection } from '../components/InstrumentMasterSection';
import { InstrumentDevice, InstrumentId, PlateSpec, QCModuleId } from '../types/qc';

interface KoneksiViewProps {
  instruments: InstrumentDevice[];
  activePlateSpec: PlateSpec;
  onUpdateInstrument: (updated: InstrumentDevice) => void;
  onToggleConnection: (instrumentId: InstrumentId) => void;
  onPushReading: (instrumentId: InstrumentId, value: number, sourceLabel?: string) => void;
  onGoToMonitoring: (moduleId: QCModuleId) => void;
  onToast: (message: string) => void;
}

export const KoneksiView: React.FC<KoneksiViewProps> = ({
  instruments,
  activePlateSpec,
  onUpdateInstrument,
  onToggleConnection,
  onPushReading,
  onGoToMonitoring,
  onToast,
}) => {
  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            Koneksi Alat Pengukuran
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Status koneksi perangkat Caliper Digital, Timbangan Digital, dan Moisture Analyzer yang terhubung langsung ke Input Data Monitoring.
          </p>
        </div>
      </section>

      <InstrumentMasterSection
        instruments={instruments}
        activePlateSpec={activePlateSpec}
        onUpdateInstrument={onUpdateInstrument}
        onToggleConnection={onToggleConnection}
        onPushReading={onPushReading}
        onGoToMonitoring={onGoToMonitoring}
        onToast={onToast}
      />
    </div>
  );
};
