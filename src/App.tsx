import { useEffect, useMemo, useState } from 'react';
import { InspectionModal } from './components/InspectionModal';
import { QuickInputModal } from './components/QuickInputModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  INITIAL_EMPLOYEES,
  INITIAL_FDO_SPECS,
  INITIAL_INSPECTIONS,
  INITIAL_INSTRUMENTS,
  INITIAL_NG_TICKETS,
  INITIAL_PLATE_SPECS,
  INITIAL_SETUP,
  QC_MODULES,
} from './data/initialData';
import {
  DashboardFilter,
  EmployeeRecord,
  FdoSpec,
  InspectionRecord,
  InstrumentDevice,
  InstrumentId,
  NavRoute,
  NgTicket,
  PlateSpec,
  ProductionSetup,
  QCModuleId,
} from './types/qc';
import { formatRealtimeTime, getCurrentTimeHHMM } from './utils/qcHelpers';
import { DashboardView } from './views/DashboardView';
import { InputQcBaruView } from './views/InputQcBaruView';
import { KoneksiView } from './views/KoneksiView';
import { LaporanView } from './views/LaporanView';
import { MasterDataView } from './views/MasterDataView';
import { NgTindakanView } from './views/NgTindakanView';
import { QcModuleView } from './views/QcModuleView';
import { SetupProduksiView } from './views/SetupProduksiView';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [setup, setSetup] = useState<ProductionSetup>(() =>
    loadStored('pqm_setup_v1', INITIAL_SETUP)
  );
  const [plateSpecs, setPlateSpecs] = useState<PlateSpec[]>(() =>
    loadStored('pqm_specs_v2', INITIAL_PLATE_SPECS)
  );
  const [fdoSpecs, setFdoSpecs] = useState<FdoSpec[]>(() =>
    loadStored('pqm_fdo_v2', INITIAL_FDO_SPECS)
  );
  const [employees, setEmployees] = useState<EmployeeRecord[]>(() => {
    const stored = loadStored<Array<Partial<EmployeeRecord> & { nik?: string }>>(
      'pqm_employees_v1',
      INITIAL_EMPLOYEES
    );
    return stored.map((emp, idx) => ({
      id: emp.id || `emp-legacy-${idx}`,
      npk: String(emp.npk ?? emp.nik ?? ''),
      name: String(emp.name ?? ''),
      role: emp.role ?? 'Operator',
    }));
  });
  const [inspections, setInspections] = useState<InspectionRecord[]>(() =>
    loadStored('pqm_inspections_v5', INITIAL_INSPECTIONS)
  );
  const [ngTickets, setNgTickets] = useState<NgTicket[]>(() =>
    loadStored('pqm_ng_v1', INITIAL_NG_TICKETS)
  );
  const [instruments, setInstruments] = useState<InstrumentDevice[]>(() =>
    loadStored('pqm_instruments_v1', INITIAL_INSTRUMENTS)
  );
  const [selectedMonitoringModule, setSelectedMonitoringModule] =
    useState<QCModuleId>('berat-produk');
  const [monitoringJumpNonce, setMonitoringJumpNonce] = useState<number>(0);

  const [filter, setFilter] = useState<DashboardFilter>({
    date: setup.date,
    shift: setup.shift,
    line: setup.line,
    pastaType: setup.pastaType,
    plateType: setup.plateType,
  });

  const [selectedInspection, setSelectedInspection] = useState<InspectionRecord | null>(null);
  const [quickInputOpen, setQuickInputOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('pqm_setup_v1', JSON.stringify(setup));
      localStorage.setItem('pqm_specs_v2', JSON.stringify(plateSpecs));
      localStorage.setItem('pqm_fdo_v2', JSON.stringify(fdoSpecs));
      localStorage.setItem('pqm_employees_v1', JSON.stringify(employees));
      localStorage.setItem('pqm_inspections_v5', JSON.stringify(inspections));
      localStorage.setItem('pqm_ng_v1', JSON.stringify(ngTickets));
      localStorage.setItem('pqm_instruments_v1', JSON.stringify(instruments));
    } catch {
      // ignore storage quota errors
    }
  }, [setup, plateSpecs, fdoSpecs, employees, inspections, ngTickets, instruments]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const activePlateSpec = useMemo(
    () =>
      plateSpecs.find(
        (s) => s.pastaType === filter.pastaType && s.plateType === filter.plateType
      ) ||
      plateSpecs.find((s) => s.pastaType === filter.pastaType) ||
      plateSpecs[0],
    [plateSpecs, filter]
  );

  const activeFdoSpec = useMemo(
    () => fdoSpecs.find((f) => f.line === filter.line) || fdoSpecs[0],
    [fdoSpecs, filter.line]
  );

  const handleSaveInspection = (recordInput: Omit<InspectionRecord, 'id'>) => {
    const newId = `insp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRecord: InspectionRecord = { id: newId, ...recordInput };
    setInspections((prev) => [newRecord, ...prev]);

    if (newRecord.result === 'NG') {
      const nextNum = String(ngTickets.length + 1).padStart(2, '0');
      const newTicket: NgTicket = {
        id: `NG-261128-${nextNum}`,
        recordId: newId,
        date: newRecord.date,
        shift: newRecord.shift,
        line: newRecord.line,
        pastaType: newRecord.pastaType,
        plateType: newRecord.plateType,
        time: newRecord.time,
        parameter: newRecord.parameter,
        moduleId: newRecord.moduleId,
        actualDisplay: newRecord.actualDisplay,
        specDisplay: newRecord.specDisplay,
        rootCause: 'Menunggu investigasi line',
        actionTaken: 'Adjustment & Cek Ulang diperlukan',
        pic: `${setup.operator} (Operator)`,
        status: 'Open',
      };
      setNgTickets((prev) => [newTicket, ...prev]);
      showToast(`Pengukuran ${newRecord.parameter} NG (${newRecord.actualDisplay}) — Tiket ${newTicket.id} dibuat.`);
    } else {
      showToast(`Pengukuran ${newRecord.parameter} (${newRecord.actualDisplay}) tersimpan OK.`);
    }
  };

  const handleUpdateNgTicket = (
    ticketId: string,
    updates: Partial<NgTicket>,
    logRecheck?: boolean
  ) => {
    const targetTicket = ngTickets.find((t) => t.id === ticketId);
    setNgTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, ...updates } : t))
    );

    if (logRecheck && targetTicket && updates.recheckValue) {
      const numericVal = parseFloat(updates.recheckValue);
      const recheckRecord: InspectionRecord = {
        id: `recheck-${Date.now()}`,
        date: targetTicket.date,
        shift: targetTicket.shift,
        line: targetTicket.line,
        pastaType: targetTicket.pastaType,
        plateType: targetTicket.plateType,
        time: getCurrentTimeHHMM(),
        moduleId: targetTicket.moduleId,
        parameter: targetTicket.parameter,
        actualValue: Number.isNaN(numericVal) ? null : numericVal,
        actualDisplay: updates.recheckValue,
        unit: '',
        specDisplay: targetTicket.specDisplay,
        result: 'OK',
        processStatus: 'Cek Ulang',
        notes: `Verifikasi cek ulang pasca ${updates.actionTaken || 'adjustment'} (${ticketId})`,
        inspector: setup.inspector,
      };
      setInspections((prev) => [recheckRecord, ...prev]);
      showToast(`Tiket ${ticketId} ditutup & verifikasi Cek Ulang dicatat.`);
    } else {
      showToast(`Progres tiket ${ticketId} berhasil diperbarui.`);
    }
  };

  const handleSaveSetup = (nextSetup: ProductionSetup) => {
    setSetup(nextSetup);
    setFilter({
      date: nextSetup.date,
      shift: nextSetup.shift,
      line: nextSetup.line,
      pastaType: nextSetup.pastaType,
      plateType: nextSetup.plateType,
    });
    showToast(`Setup produksi ${nextSetup.line} (${nextSetup.pastaType} / ${nextSetup.plateType}) disimpan.`);
    setActiveRoute('dashboard');
  };

  const handleUpdateInstrument = (updated: InstrumentDevice) => {
    setInstruments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  const handleToggleInstrumentConnection = (instrumentId: InstrumentId) => {
    const target = instruments.find((d) => d.id === instrumentId);
    if (!target) return;
    const nextStatus = target.status === 'connected' ? 'disconnected' : 'connected';
    setInstruments((prev) =>
      prev.map((d) =>
        d.id === instrumentId
          ? {
              ...d,
              status: nextStatus,
              disconnectNote:
                nextStatus === 'disconnected'
                  ? 'Koneksi terputus — gunakan Input Manual pada Input Data Monitoring'
                  : undefined,
            }
          : d
      )
    );
    showToast(
      nextStatus === 'disconnected'
        ? `${target.name} terputus — Input Data Monitoring otomatis beralih ke Input Manual.`
        : `${target.name} terhubung kembali.`
    );
  };

  const handlePushInstrumentReading = (
    instrumentId: InstrumentId,
    value: number,
    sourceLabel?: string
  ) => {
    const target = instruments.find((d) => d.id === instrumentId);
    if (!target) return;
    const nowTime = formatRealtimeTime(new Date());
    setInstruments((prev) =>
      prev.map((d) =>
        d.id === instrumentId
          ? {
              ...d,
              lastReading: value,
              lastReadingAt: nowTime,
            }
          : d
      )
    );
    if (sourceLabel) {
      showToast(`${sourceLabel}: ${value.toFixed(target.decimals)} ${target.unit} diterima.`);
    }
  };

  const handleResetDemo = () => {
    setSetup(INITIAL_SETUP);
    setPlateSpecs(INITIAL_PLATE_SPECS);
    setFdoSpecs(INITIAL_FDO_SPECS);
    setEmployees(INITIAL_EMPLOYEES);
    setInspections(INITIAL_INSPECTIONS);
    setNgTickets(INITIAL_NG_TICKETS);
    setInstruments(INITIAL_INSTRUMENTS);
    setFilter({
      date: INITIAL_SETUP.date,
      shift: INITIAL_SETUP.shift,
      line: INITIAL_SETUP.line,
      pastaType: INITIAL_SETUP.pastaType,
      plateType: INITIAL_SETUP.plateType,
    });
    showToast('Data demo awal berhasil dipulihkan.');
  };

  const getPageTitle = (): string => {
    switch (activeRoute) {
      case 'dashboard':
        return 'Dashboard Monitoring';
      case 'setup':
        return 'Setup Produksi';
      case 'input-qc-baru':
        return 'Input Data Monitoring';
      case 'ng-tindakan':
        return 'NG & Tindakan';
      case 'laporan':
        return 'Laporan Kualitas';
      case 'master-positive':
        return 'Master Positive';
      case 'master-negative':
        return 'Master Negative';
      case 'master-fdo':
        return 'Master Parameter FDO';
      case 'master-karyawan':
        return 'Master Nama Karyawan';
      case 'koneksi':
        return 'Koneksi';
      default: {
        const mod = QC_MODULES.find((m) => m.route === activeRoute);
        return mod ? `Input Data — ${mod.name}` : 'Dashboard Monitoring';
      }
    }
  };

  const activeQcModule = QC_MODULES.find((m) => m.route === activeRoute);

  return (
    <div className="min-h-screen flex bg-background text-text-primary font-body">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        inspectorName={setup.inspector}
        activeShift={filter.shift}
        activeDate={filter.date}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          pageTitle={getPageTitle()}
          inspectorName={setup.inspector}
          onNavigate={setActiveRoute}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main
          className={
            activeRoute === 'dashboard'
              ? 'p-4 lg:px-6 lg:py-4 flex-1'
              : 'p-4 lg:p-6 pb-20 flex-1'
          }
        >
          {activeRoute === 'dashboard' && (
            <DashboardView
              setup={setup}
              plateSpecs={plateSpecs}
              inspections={inspections}
              onSelectInspection={setSelectedInspection}
            />
          )}

          {activeRoute === 'setup' && (
            <SetupProduksiView
              setup={setup}
              plateSpecs={plateSpecs}
              employees={employees}
              onSaveSetup={handleSaveSetup}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeRoute === 'input-qc-baru' && (
            <InputQcBaruView
              filter={filter}
              plateSpec={activePlateSpec}
              fdoSpec={activeFdoSpec}
              inspections={inspections}
              inspectorName={setup.inspector}
              instruments={instruments}
              initialModuleId={selectedMonitoringModule}
              initialModuleNonce={monitoringJumpNonce}
              onSaveInspection={handleSaveInspection}
              onSelectInspection={setSelectedInspection}
              onToggleInstrumentConnection={handleToggleInstrumentConnection}
              onPushInstrumentReading={handlePushInstrumentReading}
              onOpenKoneksi={() => setActiveRoute('koneksi')}
            />
          )}

          {activeQcModule && (
            <QcModuleView
              moduleId={activeQcModule.id as QCModuleId}
              filter={filter}
              plateSpec={activePlateSpec}
              fdoSpec={activeFdoSpec}
              inspections={inspections}
              inspectorName={setup.inspector}
              onSaveInspection={handleSaveInspection}
              onSelectInspection={setSelectedInspection}
            />
          )}

          {activeRoute === 'ng-tindakan' && (
            <NgTindakanView
              tickets={ngTickets}
              onUpdateTicket={handleUpdateNgTicket}
            />
          )}

          {activeRoute === 'laporan' && (
            <LaporanView
              filter={filter}
              plateSpecs={plateSpecs}
              fdoSpecs={fdoSpecs}
              inspections={inspections}
              setup={setup}
              onSelectInspection={setSelectedInspection}
              onExportToast={showToast}
            />
          )}

          {activeRoute === 'koneksi' && (
            <KoneksiView
              instruments={instruments}
              activePlateSpec={activePlateSpec}
              onUpdateInstrument={handleUpdateInstrument}
              onToggleConnection={handleToggleInstrumentConnection}
              onPushReading={handlePushInstrumentReading}
              onGoToMonitoring={(modId) => {
                setSelectedMonitoringModule(modId);
                setMonitoringJumpNonce((n) => n + 1);
                setActiveRoute('input-qc-baru');
              }}
              onToast={showToast}
            />
          )}

          {(activeRoute === 'master-positive' ||
            activeRoute === 'master-negative' ||
            activeRoute === 'master-fdo' ||
            activeRoute === 'master-karyawan') && (
            <MasterDataView
              mode={
                activeRoute === 'master-positive'
                  ? 'positive'
                  : activeRoute === 'master-negative'
                  ? 'negative'
                  : activeRoute === 'master-fdo'
                  ? 'fdo'
                  : 'karyawan'
              }
              plateSpecs={plateSpecs}
              fdoSpecs={fdoSpecs}
              employees={employees}
              onUpdatePlateSpec={(updated) => {
                setPlateSpecs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                showToast(`Spesifikasi ${updated.pastaType} ${updated.plateType} diperbarui.`);
              }}
              onAddPlateSpec={(added) => {
                setPlateSpecs((prev) => [...prev, added]);
                showToast(`Plate baru ${added.plateType} ditambahkan ke Master ${added.pastaType}.`);
              }}
              onImportPlateSpecs={(nextAllSpecs, message) => {
                setPlateSpecs(nextAllSpecs);
                showToast(message);
              }}
              onUpdateFdoSpec={(updated) => {
                setFdoSpecs((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
                showToast(`Standar FDO ${updated.line} diperbarui.`);
              }}
              onImportFdoSpecs={(nextFdoSpecs, message) => {
                setFdoSpecs(nextFdoSpecs);
                showToast(message);
              }}
              onAddEmployee={(added) => {
                setEmployees((prev) => [...prev, added]);
                showToast(`Karyawan ${added.name} (${added.role}) ditambahkan.`);
              }}
              onUpdateEmployee={(updated) => {
                setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
                showToast(`Data karyawan ${updated.name} diperbarui.`);
              }}
              onDeleteEmployee={(empId) => {
                const target = employees.find((e) => e.id === empId);
                setEmployees((prev) => prev.filter((e) => e.id !== empId));
                if (target) {
                  showToast(`Karyawan ${target.name} dihapus dari Master Nama Karyawan.`);
                }
              }}
              onImportEmployees={(nextEmployees, message) => {
                setEmployees(nextEmployees);
                showToast(message);
              }}
              onMasterToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Inspection Detail Modal */}
      <InspectionModal
        record={selectedInspection}
        onClose={() => setSelectedInspection(null)}
      />

      {/* Quick Input QC Modal */}
      <QuickInputModal
        isOpen={quickInputOpen}
        filter={filter}
        plateSpec={activePlateSpec}
        fdoSpec={activeFdoSpec}
        inspectorName={setup.inspector}
        onClose={() => setQuickInputOpen(false)}
        onSave={handleSaveInspection}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-primary text-on-primary px-4 py-2.5 rounded border border-accent flex items-center gap-2 shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]">info</span>
          <span className="font-body text-[13px] leading-[18px]">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
