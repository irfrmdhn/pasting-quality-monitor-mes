import React, { useMemo, useRef, useState } from 'react';
import { EmployeeRecord, EmployeeRole } from '../types/qc';
import {
  createEmployeeMasterExcelBuffer,
  parseEmployeeMasterExcelBuffer,
  triggerExcelArrayBufferDownload,
} from '../utils/masterExcel';
import { suggestNextEmployeeNpk, validateEmployeeDraft } from '../utils/qcHelpers';

interface EmployeeMasterSectionProps {
  employees: EmployeeRecord[];
  onAddEmployee: (employee: EmployeeRecord) => void;
  onUpdateEmployee: (employee: EmployeeRecord) => void;
  onDeleteEmployee: (employeeId: string) => void;
  onImportEmployees: (employees: EmployeeRecord[], message: string) => void;
  onToast: (message: string) => void;
}

const ROLE_OPTIONS: EmployeeRole[] = ['Operator', 'QC Inspector', 'Group Leader'];

function getRoleBadgeStyle(role: EmployeeRole): string {
  switch (role) {
    case 'Operator':
      return 'bg-accent-tint text-on-accent-tint';
    case 'QC Inspector':
      return 'bg-success-tint text-on-success-tint';
    case 'Group Leader':
      return 'bg-warning-tint text-on-warning-tint';
  }
}

export const EmployeeMasterSection: React.FC<EmployeeMasterSectionProps> = ({
  employees,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onImportEmployees,
  onToast,
}) => {
  const [roleFilter, setRoleFilter] = useState<'All' | EmployeeRole>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);
  const [draftNpk, setDraftNpk] = useState<string>('');
  const [draftName, setDraftName] = useState<string>('');
  const [draftRole, setDraftRole] = useState<EmployeeRole>('Operator');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (roleFilter !== 'All' && emp.role !== roleFilter) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.npk.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q)
      );
    });
  }, [employees, roleFilter, searchQuery]);

  const roleCounts = useMemo(() => {
    return {
      All: employees.length,
      Operator: employees.filter((e) => e.role === 'Operator').length,
      'QC Inspector': employees.filter((e) => e.role === 'QC Inspector').length,
      'Group Leader': employees.filter((e) => e.role === 'Group Leader').length,
    };
  }, [employees]);

  const openAddModal = () => {
    setEditingEmployee(null);
    setDraftNpk(suggestNextEmployeeNpk(employees));
    setDraftName('');
    setDraftRole(roleFilter === 'All' ? 'Operator' : roleFilter);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (emp: EmployeeRecord) => {
    setEditingEmployee(emp);
    setDraftNpk(emp.npk);
    setDraftName(emp.name);
    setDraftRole(emp.role);
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingEmployee(null);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateEmployeeDraft(
      { npk: draftNpk, name: draftName, role: draftRole },
      employees,
      editingEmployee?.id
    );
    if (validation.error || !validation.cleaned) {
      setFormError(validation.error ?? 'Data karyawan tidak valid.');
      return;
    }

    if (editingEmployee) {
      onUpdateEmployee({
        id: editingEmployee.id,
        ...validation.cleaned,
      });
    } else {
      onAddEmployee({
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...validation.cleaned,
      });
    }
    closeModal();
  };

  const handleExportExcel = () => {
    const buffer = createEmployeeMasterExcelBuffer(employees);
    triggerExcelArrayBufferDownload(buffer, 'Master-Nama-Karyawan.xlsx');
    onToast(`Data Master Nama Karyawan (${employees.length} baris) berhasil diunduh.`);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseEmployeeMasterExcelBuffer(buffer, employees);
      if (parsed.errors.length > 0) {
        setImportError(parsed.errors.slice(0, 3).join(' '));
        return;
      }
      setImportError(null);
      onImportEmployees(
        parsed.employees,
        `Import Master Nama Karyawan berhasil: ${parsed.addedCount} ditambah, ${parsed.updatedCount} diperbarui.`
      );
    } catch {
      setImportError('Gagal membaca file Excel Master Nama Karyawan.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            Master Nama Karyawan
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Daftar personel line produksi untuk pilihan Operator, QC Inspector, dan Group Leader pada Setup Produksi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportFileChange}
            className="hidden"
            aria-label="Pilih file Excel Master Nama Karyawan"
          />
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border bg-surface text-text-primary hover:bg-surface-subtle transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            Import Excel
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[13px] font-medium whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            Tambah Karyawan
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

      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter Jabatan Karyawan"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded bg-surface-subtle border border-border"
        >
          {(['All', ...ROLE_OPTIONS] as const).map((role) => {
            const active = roleFilter === role;
            const label = role === 'All' ? 'Semua' : role;
            return (
              <button
                key={role}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRoleFilter(role)}
                className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'bg-surface text-text-primary border border-border'
                    : 'text-text-secondary hover:text-text-primary border border-transparent'
                }`}
              >
                {label} ({roleCounts[role]})
              </button>
            );
          })}
        </div>

        <label className="relative flex items-center min-w-[260px] flex-1 sm:flex-initial">
          <span className="material-symbols-outlined text-[18px] text-text-secondary absolute left-2.5 pointer-events-none">
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari NPK atau nama karyawan..."
            aria-label="Cari NPK atau nama karyawan"
            className="w-full rounded border border-border bg-surface pl-8 pr-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </label>
      </section>

      <section className="bg-surface border border-border rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-border">
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase w-16">
                  No
                </th>
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase w-36">
                  NPK
                </th>
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase">
                  Nama Karyawan
                </th>
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase w-44">
                  Jabatan / Peran
                </th>
                <th className="px-4 py-2.5 font-label text-[12px] font-medium text-text-primary uppercase text-right w-48">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center font-body text-[13px] text-text-secondary">
                    Tidak ada karyawan yang sesuai dengan filter atau pencarian.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp, index) => (
                  <tr key={emp.id} className="hover:bg-surface-subtle transition-colors duration-100">
                    <td className="px-4 py-2.5 font-mono text-[13px] text-text-secondary tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[13px] font-medium text-text-primary whitespace-nowrap">
                      {emp.npk}
                    </td>
                    <td className="px-4 py-2.5 font-body text-[13px] font-medium text-text-primary">
                      {emp.name}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block font-label text-[11px] font-medium px-2 py-0.5 rounded-sm ${getRoleBadgeStyle(
                          emp.role
                        )}`}
                      >
                        {emp.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          aria-label={`Ubah ${emp.name}`}
                          className="px-3 py-1 rounded border border-border bg-surface text-text-primary hover:bg-primary hover:text-on-primary transition-colors duration-100 font-label text-[12px] font-medium whitespace-nowrap"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp.id)}
                          aria-label={`Hapus ${emp.name}`}
                          className="px-3 py-1 rounded border border-border bg-surface text-on-danger-tint hover:bg-danger-tint transition-colors duration-100 font-label text-[12px] font-medium whitespace-nowrap"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-primary/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded w-full max-w-md p-6 flex flex-col gap-4"
          >
            <h3 className="font-headline text-[16px] font-semibold text-text-primary border-b border-border pb-2">
              {editingEmployee ? `Edit Karyawan — ${editingEmployee.name}` : 'Tambah Karyawan Baru'}
            </h3>

            {formError && (
              <div className="px-3 py-2 rounded border border-danger bg-danger-bg text-danger font-body text-[12px]">
                {formError}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">NPK Karyawan</span>
                <input
                  type="text"
                  value={draftNpk}
                  onChange={(e) => setDraftNpk(e.target.value)}
                  placeholder="Contoh: EMP-016"
                  required
                  className="rounded border border-border bg-surface px-3 py-1.5 font-mono text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Nama Karyawan</span>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  required
                  className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-text-secondary">Jabatan / Peran</span>
                <select
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value as EmployeeRole)}
                  className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <footer className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-1.5 rounded border border-border font-label text-[13px] text-text-primary hover:bg-surface-subtle transition-colors duration-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-primary text-on-primary hover:bg-accent font-label text-[13px] transition-colors duration-100"
              >
                {editingEmployee ? 'Simpan Perubahan' : 'Simpan Karyawan'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
};
