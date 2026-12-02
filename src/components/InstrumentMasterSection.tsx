import React, { useMemo, useRef, useState } from 'react';
import { QC_MODULES } from '../data/initialData';
import {
  InstrumentDevice,
  InstrumentId,
  PlateSpec,
  QCModuleId,
} from '../types/qc';
import {
  formatInstrumentReading,
  generateInstrumentSampleValue,
  getModulesForInstrument,
  isWebSerialSupported,
  parseInstrumentReading,
} from '../utils/instrumentHelpers';
import { formatRealtimeTime } from '../utils/qcHelpers';

interface InstrumentMasterSectionProps {
  instruments: InstrumentDevice[];
  activePlateSpec: PlateSpec;
  onUpdateInstrument: (updated: InstrumentDevice) => void;
  onToggleConnection: (instrumentId: InstrumentId) => void;
  onPushReading: (instrumentId: InstrumentId, value: number, sourceLabel?: string) => void;
  onGoToMonitoring?: (moduleId: QCModuleId) => void;
  onToast: (message: string) => void;
}

const BAUD_OPTIONS = [4800, 9600, 19200, 38400, 115200];

function getInstrumentIcon(id: InstrumentId): string {
  switch (id) {
    case 'caliper-digital':
      return 'straighten';
    case 'timbangan-digital':
      return 'scale';
    case 'moisture-analyzer':
      return 'water_drop';
  }
}

export const InstrumentMasterSection: React.FC<InstrumentMasterSectionProps> = ({
  instruments,
  activePlateSpec,
  onUpdateInstrument,
  onToggleConnection,
  onPushReading,
  onGoToMonitoring,
  onToast,
}) => {
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});
  const [editingPortId, setEditingPortId] = useState<InstrumentId | null>(null);
  const [portDraft, setPortDraft] = useState<string>('');
  const [baudDraft, setBaudDraft] = useState<number>(9600);
  const [serialError, setSerialError] = useState<string | null>(null);
  const [sampleCounter, setSampleCounter] = useState<number>(1);
  const serialCleanupRef = useRef<Record<string, () => void>>({});

  const connectedCount = useMemo(
    () => instruments.filter((d) => d.status === 'connected').length,
    [instruments]
  );
  const disconnectedCount = instruments.length - connectedCount;

  const webSerialAvailable = isWebSerialSupported();

  const handleOpenPortEdit = (inst: InstrumentDevice) => {
    setEditingPortId(inst.id);
    setPortDraft(inst.portLabel);
    setBaudDraft(inst.baudRate);
  };

  const handleSavePortEdit = (inst: InstrumentDevice) => {
    const cleaned = portDraft.trim() || inst.portLabel;
    onUpdateInstrument({
      ...inst,
      portLabel: cleaned,
      baudRate: baudDraft,
    });
    setEditingPortId(null);
    onToast(`Konfigurasi port ${inst.name} diperbarui (${cleaned} • ${baudDraft} bps).`);
  };

  const handleSimulateRead = (inst: InstrumentDevice) => {
    if (inst.status !== 'connected') {
      onToast(`${inst.name} sedang terputus. Hubungkan alat atau gunakan Input Manual.`);
      return;
    }
    const linkedMods = getModulesForInstrument(inst.id);
    const nextSeed = sampleCounter + 1;
    setSampleCounter(nextSeed);
    const val = generateInstrumentSampleValue({
      instrument: inst,
      moduleId: linkedMods[0],
      plateSpec: activePlateSpec,
      stepSeed: nextSeed,
    });
    onPushReading(inst.id, val, `Bacaan ${inst.name}`);
  };

  const handleZeroInstrument = (inst: InstrumentDevice) => {
    if (inst.status !== 'connected') return;
    onPushReading(inst.id, 0, `Zero/Tare ${inst.name}`);
  };

  const handleSubmitCustomReading = (e: React.FormEvent, inst: InstrumentDevice) => {
    e.preventDefault();
    const raw = customDrafts[inst.id] ?? '';
    const parsed = parseInstrumentReading(raw);
    if (parsed === null) {
      onToast(`Format nilai "${raw}" untuk ${inst.name} tidak valid.`);
      return;
    }
    if (inst.status !== 'connected') {
      onToast(`${inst.name} sedang terputus. Hubungkan koneksi alat terlebih dahulu.`);
      return;
    }
    onPushReading(
      inst.id,
      Number(parsed.toFixed(inst.decimals)),
      `Input frame ${inst.name}`
    );
    setCustomDrafts((prev) => ({ ...prev, [inst.id]: '' }));
  };

  const handleConnectWebSerial = async (inst: InstrumentDevice) => {
    setSerialError(null);
    if (!webSerialAvailable) {
      setSerialError(
        'Browser atau iframe saat ini tidak mengizinkan Web Serial API. Gunakan koneksi USB Bridge / Simulasi atau Input Manual.'
      );
      return;
    }

    try {
      const navSerial = (
        navigator as Navigator & {
          serial?: {
            requestPort: () => Promise<{
              open: (opts: { baudRate: number }) => Promise<void>;
              close: () => Promise<void>;
              readable?: ReadableStream<Uint8Array> | null;
            }>;
          };
        }
      ).serial;

      if (!navSerial) return;
      const port = await navSerial.requestPort();
      await port.open({ baudRate: inst.baudRate });

      if (serialCleanupRef.current[inst.id]) {
        serialCleanupRef.current[inst.id]();
      }

      onUpdateInstrument({
        ...inst,
        transport: 'Web Serial (USB/RS-232)',
        status: 'connected',
        disconnectNote: undefined,
      });
      onToast(`${inst.name} terhubung melalui Web Serial (${inst.baudRate} bps).`);

      const decoder = new TextDecoder();
      let buffer = '';
      let active = true;
      const reader = port.readable?.getReader();

      serialCleanupRef.current[inst.id] = () => {
        active = false;
        reader?.cancel().catch(() => {});
        port.close().catch(() => {});
      };

      if (reader) {
        (async () => {
          try {
            while (active) {
              const { value, done } = await reader.read();
              if (done) break;
              if (value) {
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() ?? '';
                for (const line of lines) {
                  const num = parseInstrumentReading(line);
                  if (num !== null) {
                    onPushReading(inst.id, Number(num.toFixed(inst.decimals)));
                  }
                }
              }
            }
          } catch {
            if (active) {
              onUpdateInstrument({
                ...inst,
                status: 'disconnected',
                disconnectNote: 'Koneksi serial terputus — otomatis beralih ke Input Manual',
              });
            }
          } finally {
            reader.releaseLock();
          }
        })();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membuka port serial perangkat.';
      if (!message.toLowerCase().includes('no port selected')) {
        setSerialError(`Web Serial ${inst.name}: ${message}`);
      }
    }
  };

  const handleToggleDevice = (inst: InstrumentDevice) => {
    if (inst.status === 'connected' && serialCleanupRef.current[inst.id]) {
      serialCleanupRef.current[inst.id]();
      delete serialCleanupRef.current[inst.id];
    }
    onToggleConnection(inst.id);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Connection Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded p-3.5 flex items-center justify-between">
          <div>
            <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
              Total Alat Pengukuran
            </div>
            <div className="font-mono text-[22px] font-semibold text-text-primary tabular-nums">
              {instruments.length}
            </div>
          </div>
          <span className="material-symbols-outlined text-[24px] text-accent">
            precision_manufacturing
          </span>
        </div>

        <div className="bg-surface border border-border rounded p-3.5 flex items-center justify-between">
          <div>
            <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
              Alat Terhubung (Auto Input)
            </div>
            <div className="font-mono text-[22px] font-semibold text-on-success-tint tabular-nums">
              {connectedCount}
            </div>
          </div>
          <span className="material-symbols-outlined text-[24px] text-on-success-tint">
            usb
          </span>
        </div>

        <div className="bg-surface border border-border rounded p-3.5 flex items-center justify-between">
          <div>
            <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
              Terputus (Fallback Manual)
            </div>
            <div
              className={`font-mono text-[22px] font-semibold tabular-nums ${
                disconnectedCount > 0 ? 'text-on-danger-tint' : 'text-text-secondary'
              }`}
            >
              {disconnectedCount}
            </div>
          </div>
          <span
            className={`material-symbols-outlined text-[24px] ${
              disconnectedCount > 0 ? 'text-on-danger-tint' : 'text-text-secondary'
            }`}
          >
            edit_note
          </span>
        </div>
      </section>

      {serialError && (
        <div
          role="alert"
          className="bg-warning-tint border border-border rounded px-4 py-2.5 flex items-center justify-between gap-3 text-on-warning-tint"
        >
          <div className="flex items-center gap-2 font-body text-[12px]">
            <span className="material-symbols-outlined text-[18px]">warning</span>
            <span>{serialError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSerialError(null)}
            className="font-label text-[11px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 3 Instrument Connection Cards */}
      <div className="grid grid-cols-1 gap-4">
        {instruments.map((inst, idx) => {
          const isConnected = inst.status === 'connected';
          const linkedModuleIds = getModulesForInstrument(inst.id);
          const linkedModules = linkedModuleIds
            .map((id) => QC_MODULES.find((m) => m.id === id))
            .filter((m): m is NonNullable<typeof m> => Boolean(m));
          const isEditingPort = editingPortId === inst.id;

          return (
            <article
              key={inst.id}
              className="bg-surface border border-border rounded overflow-hidden"
            >
              <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border bg-surface-subtle/50">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded flex items-center justify-center shrink-0 border ${
                      isConnected
                        ? 'bg-success-tint border-border text-on-success-tint'
                        : 'bg-danger-tint border-border text-on-danger-tint'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {getInstrumentIcon(inst.id)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-title text-[15px] font-semibold text-text-primary">
                        {idx + 1}. {inst.name}
                      </h2>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm bg-surface border border-border text-text-secondary">
                        {inst.modelCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-label text-[11px] font-semibold px-2 py-0.5 rounded-sm ${
                          isConnected
                            ? 'bg-success-tint text-on-success-tint'
                            : 'bg-danger-tint text-on-danger-tint'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isConnected ? 'bg-on-success-tint' : 'bg-on-danger-tint'
                          }`}
                        />
                        {isConnected ? 'Terhubung' : 'Terputus (Mode Manual)'}
                      </span>
                    </div>
                    <p className="font-body text-[12px] text-text-secondary mt-0.5">
                      {inst.scopeLabel}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="font-label text-[11px] text-text-secondary">
                        Input Monitoring:
                      </span>
                      {linkedModules.map((mod) =>
                        onGoToMonitoring ? (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => onGoToMonitoring(mod.id)}
                            className="font-label text-[11px] px-2 py-0.5 rounded-sm bg-accent-tint text-on-accent-tint hover:opacity-85 transition-opacity"
                            title={`Buka Input Data Monitoring — ${mod.name}`}
                          >
                            {mod.order}. {mod.name}
                          </button>
                        ) : (
                          <span
                            key={mod.id}
                            className="font-label text-[11px] px-2 py-0.5 rounded-sm bg-accent-tint text-on-accent-tint"
                          >
                            {mod.order}. {mod.name}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {webSerialAvailable && (
                    <button
                      type="button"
                      onClick={() => handleConnectWebSerial(inst)}
                      className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle font-label text-[12px] font-medium text-text-primary flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[15px]">cable</span>
                      <span>Pilih Port Serial</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleDevice(inst)}
                    aria-label={
                      isConnected
                        ? `Putuskan koneksi ${inst.name}`
                        : `Hubungkan koneksi ${inst.name}`
                    }
                    className={`px-3.5 py-1.5 rounded font-label text-[12px] font-semibold flex items-center gap-1.5 transition-colors ${
                      isConnected
                        ? 'border border-border bg-surface text-on-danger-tint hover:bg-danger-tint'
                        : 'bg-primary text-on-primary hover:bg-accent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {isConnected ? 'link_off' : 'link'}
                    </span>
                    <span>{isConnected ? 'Putuskan Koneksi' : 'Hubungkan Alat'}</span>
                  </button>
                </div>
              </div>

              {/* Instrument Telemetry + Controls */}
              <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                {/* Col 1: Live Value */}
                <div className="bg-surface-subtle border border-border rounded p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-label text-[11px] uppercase tracking-wider text-text-secondary">
                      Nilai Pengukuran Langsung
                    </div>
                    <div
                      className={`font-mono text-[24px] leading-[30px] font-semibold tabular-nums mt-0.5 ${
                        isConnected ? 'text-accent' : 'text-text-secondary'
                      }`}
                    >
                      {isConnected
                        ? formatInstrumentReading(inst.lastReading, inst.unit, inst.decimals)
                        : 'Terputus'}
                    </div>
                    <div className="font-mono text-[11px] text-text-secondary mt-0.5">
                      {isConnected
                        ? `Update: ${inst.lastReadingAt || formatRealtimeTime(new Date())}`
                        : inst.disconnectNote || 'Alat offline — gunakan Input Manual'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isConnected}
                      onClick={() => handleSimulateRead(inst)}
                      className="px-2.5 py-1 rounded bg-primary text-on-primary hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed font-label text-[11px] font-medium"
                    >
                      Baca Nilai
                    </button>
                    <button
                      type="button"
                      disabled={!isConnected}
                      onClick={() => handleZeroInstrument(inst)}
                      className="px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed font-label text-[11px] text-text-secondary"
                    >
                      Zero / Tare
                    </button>
                  </div>
                </div>

                {/* Col 2: Port & Auto-Stream Settings */}
                <div className="flex flex-col gap-2">
                  {isEditingPort ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Port ${inst.name}`}
                        value={portDraft}
                        onChange={(e) => setPortDraft(e.target.value)}
                        className="w-36 rounded border border-border bg-surface px-2 py-1 font-mono text-[12px] text-text-primary"
                      />
                      <select
                        aria-label={`Baud rate ${inst.name}`}
                        value={baudDraft}
                        onChange={(e) => setBaudDraft(Number(e.target.value))}
                        className="rounded border border-border bg-surface px-2 py-1 font-mono text-[12px] text-text-primary"
                      >
                        {BAUD_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b} bps
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSavePortEdit(inst)}
                        className="px-2.5 py-1 rounded bg-primary text-on-primary font-label text-[11px]"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPortId(null)}
                        className="px-2 py-1 rounded border border-border font-label text-[11px]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-label text-[11px] uppercase text-text-secondary">
                          Port & Parameter Komunikasi
                        </div>
                        <div className="font-mono text-[12px] text-text-primary">
                          {inst.portLabel} • {inst.baudRate} bps
                        </div>
                        <div className="font-body text-[11px] text-text-secondary">
                          Protokol: {inst.transport}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenPortEdit(inst)}
                        className="px-2.5 py-1 rounded border border-border hover:bg-surface-subtle font-label text-[11px] text-text-secondary"
                      >
                        Ubah Port
                      </button>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 pt-1 border-t border-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inst.autoStream}
                      onChange={(e) =>
                        onUpdateInstrument({
                          ...inst,
                          autoStream: e.target.checked,
                        })
                      }
                      className="rounded border-border text-accent focus:ring-accent"
                    />
                    <span className="font-body text-[12px] text-text-secondary">
                      Kirim nilai otomatis ke Input Data Monitoring saat alat aktif
                    </span>
                  </label>
                </div>

                {/* Col 3: Direct Reading Frame Injection / Test */}
                <form
                  onSubmit={(e) => handleSubmitCustomReading(e, inst)}
                  className="flex flex-col gap-1.5"
                >
                  <label
                    htmlFor={`inject-${inst.id}`}
                    className="font-label text-[11px] uppercase text-text-secondary"
                  >
                    Kirim Bacaan Alat ({inst.unit})
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`inject-${inst.id}`}
                      type="text"
                      disabled={!isConnected}
                      value={customDrafts[inst.id] ?? ''}
                      onChange={(e) =>
                        setCustomDrafts((prev) => ({ ...prev, [inst.id]: e.target.value }))
                      }
                      placeholder={
                        inst.id === 'caliper-digital'
                          ? 'Misal: 15.10'
                          : inst.id === 'timbangan-digital'
                          ? 'Misal: 1805.5'
                          : 'Misal: 11.4'
                      }
                      className="flex-1 min-w-0 rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[12px] text-text-primary disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                    <button
                      type="submit"
                      disabled={!isConnected}
                      className="px-3 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed font-label text-[12px] font-medium text-text-primary whitespace-nowrap"
                    >
                      Kirim
                    </button>
                  </div>
                  <span className="font-body text-[11px] text-text-secondary">
                    Mendukung angka langsung maupun string serial (misal: ST,GS,+ 500.4 g).
                  </span>
                </form>
              </div>
            </article>
          );
        })}
      </div>

      {/* Manual Fallback Policy Note */}
      <section className="bg-surface-subtle border border-border rounded p-3.5 flex items-start gap-2.5">
        <span className="material-symbols-outlined text-[18px] text-accent shrink-0 mt-0.5">
          info
        </span>
        <p className="font-body text-[12px] leading-[18px] text-text-secondary">
          <strong className="text-text-primary font-medium">Mekanisme Fallback Otomatis:</strong>{' '}
          Saat alat pengukuran berstatus <strong className="text-text-primary font-medium">Terhubung</strong>, nilai pengukuran dapat langsung masuk ke kolom tabel pada{' '}
          <strong className="text-text-primary font-medium">Input Data Monitoring</strong>. Jika terjadi diskoneksi pada alat, sistem otomatis mengalihkan kolom terkait ke mode{' '}
          <strong className="text-text-primary font-medium">Input Manual</strong> agar inspeksi tetap berjalan tanpa hambatan.
        </p>
      </section>
    </div>
  );
};
