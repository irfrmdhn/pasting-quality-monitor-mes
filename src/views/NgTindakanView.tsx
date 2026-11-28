import React, { useState } from 'react';
import { NgTicket } from '../types/qc';

interface NgTindakanViewProps {
  tickets: NgTicket[];
  onUpdateTicket: (
    ticketId: string,
    updates: Partial<NgTicket>,
    logRecheck?: boolean
  ) => void;
}

export const NgTindakanView: React.FC<NgTindakanViewProps> = ({
  tickets,
  onUpdateTicket,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'In Progress' | 'Closed'>('All');
  const [editingTicket, setEditingTicket] = useState<NgTicket | null>(null);
  const [rootCause, setRootCause] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [pic, setPic] = useState('');
  const [recheckValue, setRecheckValue] = useState('');

  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'In Progress').length;
  const closedCount = tickets.filter((t) => t.status === 'Closed').length;

  const filteredTickets = tickets.filter((t) =>
    statusFilter === 'All' ? true : t.status === statusFilter
  );

  const startEdit = (ticket: NgTicket) => {
    setEditingTicket(ticket);
    setRootCause(ticket.rootCause);
    setActionTaken(ticket.actionTaken);
    setPic(ticket.pic);
    setRecheckValue(ticket.recheckValue || '');
  };

  const handleSaveProgress = (closeTicket: boolean) => {
    if (!editingTicket) return;
    onUpdateTicket(
      editingTicket.id,
      {
        rootCause: rootCause.trim(),
        actionTaken: actionTaken.trim(),
        pic: pic.trim(),
        recheckValue: recheckValue.trim() || undefined,
        recheckResult: closeTicket ? 'OK' : editingTicket.recheckResult,
        status: closeTicket ? 'Closed' : 'In Progress',
        closedAt: closeTicket ? new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : undefined,
      },
      closeTicket && Boolean(recheckValue.trim())
    );
    setEditingTicket(null);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Summary */}
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            NG &amp; Tindakan Perbaikan (Adjustment &amp; Cek Ulang)
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Daftar temuan di luar spesifikasi, analisis penyebab, tindakan adjustment mesin, dan verifikasi cek ulang.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-surface-subtle p-1 rounded border border-border">
          {(['All', 'Open', 'In Progress', 'Closed'] as const).map((tab) => {
            const count =
              tab === 'All'
                ? tickets.length
                : tab === 'Open'
                ? openCount
                : tab === 'In Progress'
                ? inProgressCount
                : closedCount;
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab === 'All' ? 'Semua' : tab} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Tickets Table */}
      <section className="bg-surface border border-border rounded overflow-hidden">
        {filteredTickets.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[28px] text-success">
              verified
            </span>
            <p className="font-body text-[14px] text-text-primary">
              Tidak ada tiket NG pada filter status ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border">
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    ID / Jam
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    Line &amp; Plate
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    Parameter
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right">
                    Aktual / Spec
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    Tindakan Adjustment
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    Cek Ulang
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                    Status
                  </th>
                  <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-subtle transition-colors duration-100">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-[12px] font-medium text-text-primary">
                        {t.id}
                      </div>
                      <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                        {t.shift} • {t.time}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-body text-[13px] text-text-primary">{t.line}</div>
                      <div className="font-mono text-[11px] text-text-secondary">
                        {t.pastaType} / {t.plateType}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-body text-[13px] text-text-primary">
                      {t.parameter}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="font-mono text-[12px] font-medium text-on-danger-tint tabular-nums">
                        {t.actualDisplay}
                      </div>
                      <div className="font-mono text-[11px] text-text-secondary tabular-nums">
                        {t.specDisplay}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-body text-[13px] text-text-primary">
                        {t.actionTaken || 'Belum ada tindakan'}
                      </div>
                      <div className="font-body text-[11px] text-text-secondary">
                        Akar masalah: {t.rootCause || '—'} • PIC: {t.pic}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {t.recheckValue ? (
                        <span className="font-mono text-[12px] font-medium text-on-success-tint tabular-nums">
                          {t.recheckValue} ({t.recheckResult || 'OK'})
                        </span>
                      ) : (
                        <span className="font-body text-[12px] text-text-secondary">
                          Menunggu verifikasi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-label text-[12px] font-medium px-2 py-0.5 rounded-sm ${
                          t.status === 'Closed'
                            ? 'bg-success-tint text-on-success-tint'
                            : t.status === 'In Progress'
                            ? 'bg-warning-tint text-on-warning-tint'
                            : 'bg-danger-tint text-on-danger-tint'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="px-3 py-1 rounded border border-border bg-surface text-text-primary hover:bg-primary hover:text-on-primary transition-colors duration-100 font-label text-[12px] font-medium"
                      >
                        {t.status === 'Closed' ? 'Lihat' : 'Proses'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit / Resolve NG Modal */}
      {editingTicket && (
        <div
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingTicket(null)}
        >
          <div
            className="bg-surface border border-border rounded w-full max-w-lg p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-headline text-[16px] font-semibold text-text-primary">
                  Tindak Lanjut {editingTicket.id}
                </h3>
                <p className="font-mono text-[12px] text-text-secondary">
                  {editingTicket.parameter}: {editingTicket.actualDisplay} (Spec: {editingTicket.specDisplay})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="w-8 h-8 rounded border border-border flex items-center justify-center text-text-secondary hover:bg-surface-subtle"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </header>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  Penyebab Masalah (Root Cause)
                </span>
                <textarea
                  rows={2}
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  Tindakan Perbaikan (Adjustment)
                </span>
                <textarea
                  rows={2}
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className="rounded border border-border bg-surface px-3 py-2 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    PIC Tindakan
                  </span>
                  <input
                    type="text"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                    className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-text-secondary">
                    Nilai Cek Ulang (Contoh: 130.5 g)
                  </span>
                  <input
                    type="text"
                    value={recheckValue}
                    onChange={(e) => setRecheckValue(e.target.value)}
                    placeholder="Masukkan hasil ukur ulang"
                    className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </label>
              </div>
            </div>

            <footer className="flex flex-wrap justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="px-4 py-1.5 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle font-label text-[13px] font-medium"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleSaveProgress(false)}
                className="px-4 py-1.5 rounded border border-accent text-accent hover:bg-accent-tint font-label text-[13px] font-medium"
              >
                Simpan Progress
              </button>
              <button
                type="button"
                onClick={() => handleSaveProgress(true)}
                className="px-4 py-1.5 rounded bg-success text-on-success hover:opacity-90 font-label text-[13px] font-medium"
              >
                Verifikasi OK &amp; Tutup NG
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
