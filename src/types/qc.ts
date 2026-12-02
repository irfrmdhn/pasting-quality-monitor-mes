export type PastaType = 'Positive' | 'Negative';

export type ShiftType = 'Shift 1' | 'Shift 2' | 'Shift 3';

export type LineType = 'Line 1' | 'Line 2' | 'Line 3' | 'Line 4';

export type ProcessStatus =
  | 'Start up'
  | 'Normal'
  | 'Problem'
  | 'Adjustment'
  | 'Cek Ulang'
  | 'Trial'
  | 'After break';

export type InspectionResult = 'OK' | 'NG';

export type QCModuleId =
  | 'berat-produk'
  | 'tebal-produk'
  | 'kerataan-tumpukan'
  | 'selisih-berat'
  | 'moisture-loss'
  | 'moisture-pasta'
  | 'parameter-fdo'
  | 'penetrasi';

export type NavRoute =
  | 'dashboard'
  | 'setup'
  | 'input-qc-baru'
  | 'qc-berat-produk'
  | 'qc-tebal-produk'
  | 'qc-kerataan-tumpukan'
  | 'qc-selisih-berat'
  | 'qc-moisture-loss'
  | 'qc-moisture-pasta'
  | 'qc-parameter-fdo'
  | 'qc-penetrasi'
  | 'ng-tindakan'
  | 'laporan'
  | 'master-positive'
  | 'master-negative'
  | 'master-fdo'
  | 'master-karyawan'
  | 'koneksi';

export interface PlateSpec {
  id: string;
  pastaType: PastaType;
  plateType: string;
  weightTarget: number;
  weightLsl: number;
  weightUsl: number;
  thicknessTarget: number;
  thicknessLsl: number;
  thicknessUsl: number;
  selisihMax: number;
  moistureLossMin: number;
  moistureLossMax: number;
  moisturePastaMin: number;
  moisturePastaMax?: number | null;
  penetrasiMin: number;
  penetrasiMax?: number | null;
}

export interface FdoSpec {
  id: string;
  line: LineType;
  tempMin: number;
  tempMax: number;
}

export type EmployeeRole = 'Operator' | 'QC Inspector' | 'Group Leader';

export interface EmployeeRecord {
  id: string;
  npk: string;
  name: string;
  role: EmployeeRole;
}

export type InstrumentId = 'caliper-digital' | 'timbangan-digital' | 'moisture-analyzer';

export type InstrumentConnectionStatus = 'connected' | 'disconnected';

export type InstrumentTransport = 'Web Serial (USB/RS-232)' | 'USB Bridge / Simulasi';

export interface InstrumentDevice {
  id: InstrumentId;
  name: string;
  modelCode: string;
  scopeLabel: string;
  unit: 'mm' | 'g' | '%';
  decimals: number;
  portLabel: string;
  baudRate: number;
  transport: InstrumentTransport;
  status: InstrumentConnectionStatus;
  autoStream: boolean;
  lastReading: number | null;
  lastReadingAt: string | null;
  disconnectNote?: string;
}

export interface QCModuleDefinition {
  id: QCModuleId;
  route: NavRoute;
  order: number;
  name: string;
  cadenceLabel: string;
  shortBadge?: string;
  defaultNextTime: string;
  targetPerShift: number;
  unit: string;
  description: string;
}

export interface InspectionRecord {
  id: string;
  date: string;
  shift: ShiftType;
  line: LineType;
  pastaType: PastaType;
  plateType: string;
  time: string;
  moduleId: QCModuleId;
  parameter: string;
  actualValue: number | null;
  actualDisplay: string;
  unit: string;
  specDisplay: string;
  result: InspectionResult;
  processStatus: ProcessStatus;
  notes: string;
  inspector: string;
  samples?: number[];
  beratGrid?: number;
  beratPlateAfterFdo?: number;
  menitKe?: number;
  kerataanInput?: number;
  checkKe?: number;
  selisihKananGrid?: number;
  selisihKananAfterFdo?: number;
  selisihKiriGrid?: number;
  selisihKiriAfterFdo?: number;
  moistureLossGrid?: number;
  moistureLossBeforeFdo?: number;
  moistureLossAfterFdo?: number;
  fdoSetting?: number;
  fdoAktual?: number;
}

export interface NgTicket {
  id: string;
  recordId: string;
  date: string;
  shift: ShiftType;
  line: LineType;
  pastaType: PastaType;
  plateType: string;
  time: string;
  parameter: string;
  moduleId: QCModuleId;
  actualDisplay: string;
  specDisplay: string;
  rootCause: string;
  actionTaken: string;
  recheckValue?: string;
  recheckResult?: InspectionResult;
  pic: string;
  status: 'Open' | 'In Progress' | 'Closed';
  closedAt?: string;
}

export interface ProductionSetup {
  date: string;
  shift: ShiftType;
  line: LineType;
  pastaType: PastaType;
  plateType: string;
  operator: string;
  inspector: string;
  groupLeader: string;
  beltAgeDays: number;
  batchCode: string;
}

export interface DashboardFilter {
  date: string;
  shift: ShiftType;
  line: LineType;
  pastaType: PastaType;
  plateType: string;
}
