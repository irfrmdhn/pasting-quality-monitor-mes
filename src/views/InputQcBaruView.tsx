import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QC_MODULES } from '../data/initialData';
import {
  DashboardFilter,
  FdoSpec,
  InspectionRecord,
  InstrumentDevice,
  InstrumentId,
  PlateSpec,
  ProcessStatus,
  QCModuleId,
} from '../types/qc';
import {
  formatInstrumentReading,
  generateInstrumentSampleValue,
  getInstrumentForModule,
  getInstrumentTargetFields,
} from '../utils/instrumentHelpers';
import {
  calculateBeratPastaFromGrid,
  calculateKerataanHasil,
  calculateMoistureLoss,
  calculateSelisihBerat,
  calculateSelisihBeratSidePasta,
  calculateTebalRataRataPerPlate,
  evaluateModuleMeasurement,
  formatIndonesianDate,
  getCurrentTimeHHMM,
  getDefaultStatusForModule,
  getShiftHours,
  getStatusOptionsForModule,
  isStartupAfterBreakModule,
} from '../utils/qcHelpers';

interface InputQcBaruViewProps {
  filter: DashboardFilter;
  plateSpec: PlateSpec;
  fdoSpec?: FdoSpec;
  inspections: InspectionRecord[];
  inspectorName: string;
  instruments: InstrumentDevice[];
  initialModuleId?: QCModuleId;
  initialModuleNonce?: number;
  onSaveInspection: (record: Omit<InspectionRecord, 'id'>) => void;
  onSelectInspection: (record: InspectionRecord) => void;
  onToggleInstrumentConnection: (instrumentId: InstrumentId) => void;
  onPushInstrumentReading: (
    instrumentId: InstrumentId,
    value: number,
    sourceLabel?: string
  ) => void;
  onOpenKoneksi: () => void;
}

function getMenitStep(mod: QCModuleId): number {
  if (mod === 'berat-produk') return 10;
  return 60;
}

export const InputQcBaruView: React.FC<InputQcBaruViewProps> = ({
  filter,
  plateSpec,
  fdoSpec,
  inspections,
  inspectorName,
  instruments,
  initialModuleId,
  initialModuleNonce,
  onSaveInspection,
  onSelectInspection,
  onToggleInstrumentConnection,
  onPushInstrumentReading,
  onOpenKoneksi,
}) => {
  const [moduleId, setModuleId] = useState<QCModuleId>(initialModuleId ?? 'berat-produk');
  const [time, setTime] = useState<string>(getCurrentTimeHHMM());
  const [selectedStatus, setSelectedStatus] = useState<ProcessStatus>(() =>
    getDefaultStatusForModule(initialModuleId ?? 'berat-produk')
  );
  const [notes, setNotes] = useState<string>('');
  const [manualOverride, setManualOverride] = useState<boolean>(false);
  const [activeTargetKey, setActiveTargetKey] = useState<string>(
    () => getInstrumentTargetFields(initialModuleId ?? 'berat-produk')[0]?.key ?? ''
  );
  const [captureSeed, setCaptureSeed] = useState<number>(1);
  const [lastInputSource, setLastInputSource] = useState<'alat' | 'manual'>('alat');
  const lastSeenInstrumentStampRef = useRef<string | null>(null);

  const activeHistoryForFilter = useMemo(() => {
    return inspections
      .filter(
        (r) =>
          r.moduleId === moduleId &&
          r.date === filter.date &&
          r.shift === filter.shift &&
          r.line === filter.line &&
          r.pastaType === filter.pastaType &&
          r.plateType === filter.plateType
      )
      .reverse()
      .sort((a, b) => {
        if (isStartupAfterBreakModule(moduleId)) {
          const aCheck = a.checkKe ?? 0;
          const bCheck = b.checkKe ?? 0;
          if (aCheck !== bCheck) return aCheck - bCheck;
          return a.time.localeCompare(b.time);
        }
        if (a.menitKe !== undefined && b.menitKe !== undefined && a.menitKe !== b.menitKe) {
          return a.menitKe - b.menitKe;
        }
        if (a.menitKe === undefined && b.menitKe !== undefined) return -1;
        if (a.menitKe !== undefined && b.menitKe === undefined) return 1;
        return a.time.localeCompare(b.time);
      });
  }, [inspections, moduleId, filter]);

  const menitStep = getMenitStep(moduleId);

  const [menitKe, setMenitKe] = useState<string>(() =>
    String(activeHistoryForFilter.length * menitStep)
  );
  const [checkKe, setCheckKe] = useState<string>(() =>
    String(activeHistoryForFilter.length + 1)
  );
  const [beratGrid, setBeratGrid] = useState<string>('500.0');
  const [beratPlateAfterFdo, setBeratPlateAfterFdo] = useState<string>(() =>
    (500 + plateSpec.weightTarget * 10).toFixed(1)
  );
  const [selisihKananGrid, setSelisihKananGrid] = useState<string>('50.0');
  const [selisihKananAfterFdo, setSelisihKananAfterFdo] = useState<string>('180.0');
  const [selisihKiriGrid, setSelisihKiriGrid] = useState<string>('50.0');
  const [selisihKiriAfterFdo, setSelisihKiriAfterFdo] = useState<string>('178.0');
  const [mlGrid, setMlGrid] = useState<string>('50.0');
  const [mlBeforeFdo, setMlBeforeFdo] = useState<string>('180.0');
  const [mlAfterFdo, setMlAfterFdo] = useState<string>('177.6');

  // Other modules inputs
  const [points4, setPoints4] = useState<string[]>(() =>
    Array.from({ length: 4 }, () => (plateSpec.thicknessTarget * 10).toFixed(1))
  );
  const [singleValue, setSingleValue] = useState<string>(String(plateSpec.weightTarget));
  const [fdoSetting, setFdoSetting] = useState<string>(
    String(fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220)
  );
  const [fdoAktual, setFdoAktual] = useState<string>(
    String(fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220)
  );

  const getHistoryCountForModule = (mod: QCModuleId) =>
    inspections.filter(
      (r) =>
        r.moduleId === mod &&
        r.date === filter.date &&
        r.shift === filter.shift &&
        r.line === filter.line &&
        r.pastaType === filter.pastaType &&
        r.plateType === filter.plateType
    ).length;

  const clearInputsAfterSave = (savedMod: QCModuleId) => {
    setNotes('');
    setTime(getCurrentTimeHHMM());
    if (savedMod === 'berat-produk') {
      setBeratGrid('');
      setBeratPlateAfterFdo('');
    } else if (savedMod === 'tebal-produk') {
      setPoints4(['', '', '', '']);
    } else if (savedMod === 'selisih-berat') {
      setSelisihKananGrid('');
      setSelisihKananAfterFdo('');
      setSelisihKiriGrid('');
      setSelisihKiriAfterFdo('');
    } else if (savedMod === 'moisture-loss') {
      setMlGrid('');
      setMlBeforeFdo('');
      setMlAfterFdo('');
    } else if (savedMod === 'parameter-fdo') {
      setFdoSetting('');
      setFdoAktual('');
    } else {
      setSingleValue('');
    }
  };

  const resetInputsForModule = (nextMod: QCModuleId) => {
    setTime(getCurrentTimeHHMM());
    setNotes('');
    setSelectedStatus(getDefaultStatusForModule(nextMod));
    setMenitKe(String(getHistoryCountForModule(nextMod) * getMenitStep(nextMod)));
    setCheckKe(String(getHistoryCountForModule(nextMod) + 1));

    if (nextMod === 'berat-produk') {
      setBeratGrid('500.0');
      setBeratPlateAfterFdo((500 + plateSpec.weightTarget * 10).toFixed(1));
    } else if (nextMod === 'tebal-produk') {
      setPoints4(Array.from({ length: 4 }, () => (plateSpec.thicknessTarget * 10).toFixed(1)));
    } else if (nextMod === 'kerataan-tumpukan') {
      const caliper = instruments.find((d) => d.id === 'caliper-digital');
      if (
        caliper &&
        caliper.status === 'connected' &&
        caliper.autoStream &&
        caliper.lastReading !== null
      ) {
        setSingleValue(caliper.lastReading.toFixed(caliper.decimals));
      } else {
        setSingleValue('14.0');
      }
    } else if (nextMod === 'selisih-berat') {
      setSelisihKananGrid('50.0');
      setSelisihKananAfterFdo('180.0');
      setSelisihKiriGrid('50.0');
      setSelisihKiriAfterFdo('178.0');
    } else if (nextMod === 'moisture-loss') {
      setMlGrid('50.0');
      setMlBeforeFdo('180.0');
      setMlAfterFdo('177.6');
    } else if (nextMod === 'moisture-pasta') {
      const moistureDev = instruments.find((d) => d.id === 'moisture-analyzer');
      if (
        moistureDev &&
        moistureDev.status === 'connected' &&
        moistureDev.autoStream &&
        moistureDev.lastReading !== null
      ) {
        setSingleValue(moistureDev.lastReading.toFixed(moistureDev.decimals));
      } else {
        setSingleValue(
          plateSpec.moisturePastaMax != null
            ? ((plateSpec.moisturePastaMin + plateSpec.moisturePastaMax) / 2).toFixed(1)
            : (plateSpec.moisturePastaMin + 1).toFixed(1)
        );
      }
    } else if (nextMod === 'parameter-fdo') {
      const midTemp = fdoSpec ? Math.round((fdoSpec.tempMin + fdoSpec.tempMax) / 2) : 220;
      setFdoSetting(String(midTemp));
      setFdoAktual(String(midTemp));
    } else if (nextMod === 'penetrasi') {
      setSingleValue(
        plateSpec.penetrasiMax != null
          ? String(Math.round((plateSpec.penetrasiMin + plateSpec.penetrasiMax) / 2))
          : String(Math.min(100, plateSpec.penetrasiMin + 5))
      );
    }
  };

  useEffect(() => {
    resetInputsForModule(moduleId);
  }, [plateSpec, fdoSpec]);

  useEffect(() => {
    setMenitKe(String(activeHistoryForFilter.length * menitStep));
    setCheckKe(String(activeHistoryForFilter.length + 1));
  }, [activeHistoryForFilter.length, menitStep]);

  const handleModuleSelect = (nextMod: QCModuleId) => {
    setModuleId(nextMod);
    resetInputsForModule(nextMod);
    const nextFields = getInstrumentTargetFields(nextMod);
    setActiveTargetKey(nextFields[0]?.key ?? '');
    setManualOverride(false);
    const nextInstId = getInstrumentForModule(nextMod);
    const nextInst = instruments.find((d) => d.id === nextInstId);
    lastSeenInstrumentStampRef.current = nextInst
      ? `${nextInst.id}:${nextInst.lastReadingAt ?? ''}:${nextInst.lastReading ?? ''}`
      : null;
  };

  useEffect(() => {
    if (initialModuleNonce && initialModuleId) {
      handleModuleSelect(initialModuleId);
    }
  }, [initialModuleNonce]);

  const activeModule = QC_MODULES.find((m) => m.id === moduleId) || QC_MODULES[0];
  const isCheckKeModule = isStartupAfterBreakModule(moduleId);
  const activeStatusOptions = useMemo(() => getStatusOptionsForModule(moduleId), [moduleId]);
  const isProblemStatus = selectedStatus === 'Problem';

  const linkedInstrumentId = getInstrumentForModule(moduleId);
  const linkedInstrument = useMemo(
    () =>
      linkedInstrumentId
        ? instruments.find((d) => d.id === linkedInstrumentId) ?? null
        : null,
    [instruments, linkedInstrumentId]
  );
  const targetFields = useMemo(() => getInstrumentTargetFields(moduleId), [moduleId]);
  const isInstrumentConnected = linkedInstrument?.status === 'connected';
  const isManualMode = !linkedInstrument || !isInstrumentConnected || manualOverride;

  const applyValueToTargetField = (
    mod: QCModuleId,
    targetKey: string,
    numericVal: number,
    decimals: number
  ) => {
    const formatted = numericVal.toFixed(decimals);
    if (mod === 'berat-produk') {
      if (targetKey === 'beratPlateAfterFdo') {
        setBeratPlateAfterFdo(formatted);
      } else {
        setBeratGrid(formatted);
      }
    } else if (mod === 'tebal-produk') {
      const idxMap: Record<string, number> = {
        posA: 0,
        posB: 1,
        posC: 2,
        posD: 3,
      };
      const idx = idxMap[targetKey] ?? 0;
      setPoints4((prev) => {
        const next = [...prev];
        next[idx] = formatted;
        return next;
      });
    } else if (mod === 'kerataan-tumpukan') {
      setSingleValue(formatted);
    } else if (mod === 'selisih-berat') {
      if (targetKey === 'kananAfterFdo') setSelisihKananAfterFdo(formatted);
      else if (targetKey === 'kiriGrid') setSelisihKiriGrid(formatted);
      else if (targetKey === 'kiriAfterFdo') setSelisihKiriAfterFdo(formatted);
      else setSelisihKananGrid(formatted);
    } else if (mod === 'moisture-loss') {
      if (targetKey === 'mlBeforeFdo') setMlBeforeFdo(formatted);
      else if (targetKey === 'mlAfterFdo') setMlAfterFdo(formatted);
      else setMlGrid(formatted);
    } else if (mod === 'moisture-pasta') {
      setSingleValue(formatted);
    }
    setLastInputSource('alat');
  };

  const advanceActiveTarget = (currentKey: string) => {
    if (targetFields.length <= 1) return;
    const idx = targetFields.findIndex((f) => f.key === currentKey);
    const nextIdx = idx >= 0 ? (idx + 1) % targetFields.length : 0;
    setActiveTargetKey(targetFields[nextIdx].key);
  };

  // Sync incoming readings pushed from Master Alat or Web Serial when connected & autoStream enabled
  useEffect(() => {
    if (!linkedInstrument) {
      lastSeenInstrumentStampRef.current = null;
      return;
    }
    const stamp = `${linkedInstrument.id}:${linkedInstrument.lastReadingAt ?? ''}:${linkedInstrument.lastReading ?? ''}`;
    if (lastSeenInstrumentStampRef.current === null) {
      lastSeenInstrumentStampRef.current = stamp;
      return;
    }
    if (
      stamp !== lastSeenInstrumentStampRef.current &&
      linkedInstrument.status === 'connected' &&
      linkedInstrument.autoStream &&
      !manualOverride &&
      !isProblemStatus &&
      linkedInstrument.lastReading !== null
    ) {
      lastSeenInstrumentStampRef.current = stamp;
      const target = activeTargetKey || targetFields[0]?.key || '';
      if (target) {
        applyValueToTargetField(
          moduleId,
          target,
          linkedInstrument.lastReading,
          linkedInstrument.decimals
        );
        advanceActiveTarget(target);
      }
    } else {
      lastSeenInstrumentStampRef.current = stamp;
    }
  }, [
    linkedInstrument?.id,
    linkedInstrument?.lastReading,
    linkedInstrument?.lastReadingAt,
    linkedInstrument?.status,
    linkedInstrument?.autoStream,
    manualOverride,
    isProblemStatus,
    moduleId,
  ]);

  const handleCaptureFromInstrument = () => {
    if (!linkedInstrument || linkedInstrument.status !== 'connected' || isProblemStatus) return;
    const target = activeTargetKey || targetFields[0]?.key || '';
    const nextSeed = captureSeed + 1;
    setCaptureSeed(nextSeed);
    const reading = generateInstrumentSampleValue({
      instrument: linkedInstrument,
      moduleId,
      targetKey: target,
      plateSpec,
      stepSeed: nextSeed,
    });
    const nextStamp = `${linkedInstrument.id}:direct:${nextSeed}:${reading}`;
    lastSeenInstrumentStampRef.current = nextStamp;
    onPushInstrumentReading(linkedInstrument.id, reading);
    applyValueToTargetField(moduleId, target, reading, linkedInstrument.decimals);
    setManualOverride(false);
    advanceActiveTarget(target);
  };

  const handleUseExistingReading = () => {
    if (
      !linkedInstrument ||
      linkedInstrument.status !== 'connected' ||
      linkedInstrument.lastReading === null ||
      isProblemStatus
    ) {
      return;
    }
    const target = activeTargetKey || targetFields[0]?.key || '';
    applyValueToTargetField(
      moduleId,
      target,
      linkedInstrument.lastReading,
      linkedInstrument.decimals
    );
    setManualOverride(false);
    advanceActiveTarget(target);
  };

  const parsedBeratGrid = parseFloat(beratGrid);
  const parsedBeratAfterFdo = parseFloat(beratPlateAfterFdo);
  const parsedKananGrid = parseFloat(selisihKananGrid);
  const parsedKananAfterFdo = parseFloat(selisihKananAfterFdo);
  const parsedKiriGrid = parseFloat(selisihKiriGrid);
  const parsedKiriAfterFdo = parseFloat(selisihKiriAfterFdo);
  const parsedMlGrid = parseFloat(mlGrid);
  const parsedMlBeforeFdo = parseFloat(mlBeforeFdo);
  const parsedMlAfterFdo = parseFloat(mlAfterFdo);

  const computedBeratPasta = useMemo(() => {
    if (isProblemStatus) return null;
    if (Number.isNaN(parsedBeratGrid) || Number.isNaN(parsedBeratAfterFdo)) return null;
    return calculateBeratPastaFromGrid(parsedBeratGrid, parsedBeratAfterFdo);
  }, [isProblemStatus, parsedBeratGrid, parsedBeratAfterFdo]);

  const computedKananPasta = useMemo(() => {
    if (isProblemStatus) return null;
    if (Number.isNaN(parsedKananGrid) || Number.isNaN(parsedKananAfterFdo)) return null;
    return calculateSelisihBeratSidePasta(parsedKananGrid, parsedKananAfterFdo);
  }, [isProblemStatus, parsedKananGrid, parsedKananAfterFdo]);

  const computedKiriPasta = useMemo(() => {
    if (isProblemStatus) return null;
    if (Number.isNaN(parsedKiriGrid) || Number.isNaN(parsedKiriAfterFdo)) return null;
    return calculateSelisihBeratSidePasta(parsedKiriGrid, parsedKiriAfterFdo);
  }, [isProblemStatus, parsedKiriGrid, parsedKiriAfterFdo]);

  const computedSelisihBerat = useMemo(() => {
    if (computedKananPasta === null || computedKiriPasta === null) return null;
    return calculateSelisihBerat(computedKananPasta, computedKiriPasta);
  }, [computedKananPasta, computedKiriPasta]);

  const computedMoistureLoss = useMemo(() => {
    if (isProblemStatus) return null;
    if (
      Number.isNaN(parsedMlGrid) ||
      Number.isNaN(parsedMlBeforeFdo) ||
      Number.isNaN(parsedMlAfterFdo)
    ) {
      return null;
    }
    return calculateMoistureLoss(parsedMlGrid, parsedMlBeforeFdo, parsedMlAfterFdo);
  }, [isProblemStatus, parsedMlGrid, parsedMlBeforeFdo, parsedMlAfterFdo]);

  const computedPrimaryValue = useMemo(() => {
    if (isProblemStatus) return null;
    if (moduleId === 'berat-produk') {
      return computedBeratPasta;
    }
    if (moduleId === 'selisih-berat') {
      return computedSelisihBerat;
    }
    if (moduleId === 'moisture-loss') {
      return computedMoistureLoss;
    }
    if (moduleId === 'tebal-produk') {
      const nums = points4.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));
      if (nums.length < 4) return null;
      return calculateTebalRataRataPerPlate(nums);
    }
    if (moduleId === 'parameter-fdo') {
      const settingVal = parseFloat(fdoSetting);
      const aktualVal = parseFloat(fdoAktual);
      if (Number.isNaN(settingVal) || Number.isNaN(aktualVal)) return null;
      return aktualVal;
    }
    if (moduleId === 'kerataan-tumpukan') {
      const kerataan = parseFloat(singleValue);
      if (Number.isNaN(kerataan)) return null;
      return calculateKerataanHasil(kerataan);
    }
    const parsed = parseFloat(singleValue);
    return Number.isNaN(parsed) ? null : parsed;
  }, [
    isProblemStatus,
    moduleId,
    computedBeratPasta,
    computedSelisihBerat,
    computedMoistureLoss,
    points4,
    singleValue,
    fdoSetting,
    fdoAktual,
  ]);

  const moduleSpecDisplay = useMemo(() => {
    return evaluateModuleMeasurement(moduleId, 0, plateSpec, fdoSpec).specDisplay;
  }, [moduleId, plateSpec, fdoSpec]);

  const evaluation = useMemo(() => {
    if (computedPrimaryValue === null) return null;
    return evaluateModuleMeasurement(moduleId, computedPrimaryValue, plateSpec, fdoSpec);
  }, [moduleId, computedPrimaryValue, plateSpec, fdoSpec]);

  const handleSubmitSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMenit = parseInt(menitKe, 10);
    const menitValue = Number.isNaN(parsedMenit)
      ? activeHistoryForFilter.length * menitStep
      : parsedMenit;
    const parsedCheck = parseInt(checkKe, 10);
    const checkValue = Number.isNaN(parsedCheck)
      ? activeHistoryForFilter.length + 1
      : parsedCheck;

    if (isProblemStatus) {
      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId,
        parameter: activeModule.name,
        actualValue: null,
        actualDisplay: '—',
        unit: activeModule.unit,
        specDisplay: moduleSpecDisplay,
        result: 'OK',
        processStatus: 'Problem',
        notes: notes.trim() || 'Mesin sedang problem — tidak ada data input',
        inspector: inspectorName,
        menitKe: isCheckKeModule ? undefined : menitValue,
        checkKe: isCheckKeModule ? checkValue : undefined,
      });
      clearInputsAfterSave(moduleId);
      return;
    }

    if (computedPrimaryValue === null || !evaluation) return;

    if (moduleId === 'berat-produk') {
      const autoNotes =
        evaluation.result === 'OK'
          ? `A: ${parsedBeratGrid.toFixed(1)} g, B: ${parsedBeratAfterFdo.toFixed(1)} g → C: ${computedPrimaryValue.toFixed(1)} g (${selectedStatus})`
          : `C: ${computedPrimaryValue.toFixed(1)} g di luar range ${plateSpec.weightLsl}–${plateSpec.weightUsl} g (${selectedStatus})`;

      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId: 'berat-produk',
        parameter: 'Berat Produk',
        actualValue: Number(computedPrimaryValue.toFixed(1)),
        actualDisplay: evaluation.actualDisplay,
        unit: 'g',
        specDisplay: evaluation.specDisplay,
        result: evaluation.result,
        processStatus: selectedStatus,
        notes: notes.trim() || autoNotes,
        inspector: inspectorName,
        beratGrid: parsedBeratGrid,
        beratPlateAfterFdo: parsedBeratAfterFdo,
        menitKe: menitValue,
      });
      clearInputsAfterSave('berat-produk');
      return;
    }

    if (moduleId === 'kerataan-tumpukan') {
      const rawKerataan = parseFloat(singleValue);
      const autoNotes =
        evaluation.result === 'OK'
          ? `Kerataan: ${rawKerataan} mm → Hasil: ${evaluation.actualDisplay} (kurang dari/sama dengan spec maksimal 10 mm) (${selectedStatus})`
          : `Kerataan: ${rawKerataan} mm → Hasil: ${evaluation.actualDisplay} (melebihi spec maksimal 10 mm) (${selectedStatus})`;

      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId: 'kerataan-tumpukan',
        parameter: activeModule.name,
        actualValue: Number(computedPrimaryValue.toFixed(2)),
        actualDisplay: evaluation.actualDisplay,
        unit: 'mm',
        specDisplay: evaluation.specDisplay,
        result: evaluation.result,
        processStatus: selectedStatus,
        notes: notes.trim() || autoNotes,
        inspector: inspectorName,
        kerataanInput: Number(rawKerataan.toFixed(2)),
        checkKe: checkValue,
      });
      clearInputsAfterSave('kerataan-tumpukan');
      return;
    }

    if (
      moduleId === 'selisih-berat' &&
      computedKananPasta !== null &&
      computedKiriPasta !== null
    ) {
      const autoNotes =
        evaluation.result === 'OK'
          ? `Sisi kanan C: ${computedKananPasta.toFixed(1)} g, sisi kiri C: ${computedKiriPasta.toFixed(1)} g → Selisih: ${evaluation.actualDisplay} (kurang dari/sama dengan spec maksimal 3 g) (${selectedStatus})`
          : `Sisi kanan C: ${computedKananPasta.toFixed(1)} g, sisi kiri C: ${computedKiriPasta.toFixed(1)} g → Selisih: ${evaluation.actualDisplay} (melebihi spec maksimal 3 g) (${selectedStatus})`;

      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId: 'selisih-berat',
        parameter: activeModule.name,
        actualValue: Number(computedPrimaryValue.toFixed(2)),
        actualDisplay: evaluation.actualDisplay,
        unit: 'g',
        specDisplay: evaluation.specDisplay,
        result: evaluation.result,
        processStatus: selectedStatus,
        notes: notes.trim() || autoNotes,
        inspector: inspectorName,
        selisihKananGrid: Number(parsedKananGrid.toFixed(2)),
        selisihKananAfterFdo: Number(parsedKananAfterFdo.toFixed(2)),
        selisihKiriGrid: Number(parsedKiriGrid.toFixed(2)),
        selisihKiriAfterFdo: Number(parsedKiriAfterFdo.toFixed(2)),
        checkKe: checkValue,
      });
      clearInputsAfterSave('selisih-berat');
      return;
    }

    if (moduleId === 'moisture-loss' && computedMoistureLoss !== null) {
      const autoNotes =
        evaluation.result === 'OK'
          ? `A: ${parsedMlGrid.toFixed(1)} g, B: ${parsedMlBeforeFdo.toFixed(1)} g, C: ${parsedMlAfterFdo.toFixed(1)} g → Moisture Loss: ${evaluation.actualDisplay} (${selectedStatus})`
          : `A: ${parsedMlGrid.toFixed(1)} g, B: ${parsedMlBeforeFdo.toFixed(1)} g, C: ${parsedMlAfterFdo.toFixed(1)} g → Moisture Loss: ${evaluation.actualDisplay} di luar batas (${evaluation.specDisplay}) (${selectedStatus})`;

      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId: 'moisture-loss',
        parameter: activeModule.name,
        actualValue: Number(computedPrimaryValue.toFixed(2)),
        actualDisplay: evaluation.actualDisplay,
        unit: '%',
        specDisplay: evaluation.specDisplay,
        result: evaluation.result,
        processStatus: selectedStatus,
        notes: notes.trim() || autoNotes,
        inspector: inspectorName,
        moistureLossGrid: Number(parsedMlGrid.toFixed(2)),
        moistureLossBeforeFdo: Number(parsedMlBeforeFdo.toFixed(2)),
        moistureLossAfterFdo: Number(parsedMlAfterFdo.toFixed(2)),
        checkKe: checkValue,
      });
      clearInputsAfterSave('moisture-loss');
      return;
    }

    if (moduleId === 'parameter-fdo') {
      const parsedSetting = parseFloat(fdoSetting);
      const parsedAktual = parseFloat(fdoAktual);
      const autoNotes =
        evaluation.result === 'OK'
          ? `Setting: ${parsedSetting} °C, Aktual: ${parsedAktual} °C (${selectedStatus})`
          : `Setting: ${parsedSetting} °C, Aktual: ${parsedAktual} °C di luar batas (${evaluation.specDisplay}) (${selectedStatus})`;

      onSaveInspection({
        date: filter.date,
        shift: filter.shift,
        line: filter.line,
        pastaType: filter.pastaType,
        plateType: filter.plateType,
        time: time || getCurrentTimeHHMM(),
        moduleId: 'parameter-fdo',
        parameter: activeModule.name,
        actualValue: Number(parsedAktual.toFixed(2)),
        actualDisplay: evaluation.actualDisplay,
        unit: '°C',
        specDisplay: evaluation.specDisplay,
        result: evaluation.result,
        processStatus: selectedStatus,
        notes: notes.trim() || autoNotes,
        inspector: inspectorName,
        fdoSetting: Number(parsedSetting.toFixed(1)),
        fdoAktual: Number(parsedAktual.toFixed(1)),
        checkKe: checkValue,
      });
      clearInputsAfterSave('parameter-fdo');
      return;
    }

    const samples =
      moduleId === 'tebal-produk'
        ? points4.map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n))
        : undefined;

    const autoNotes =
      evaluation.result === 'OK'
        ? `Pemeriksaan ${activeModule.name} sesuai spesifikasi (${selectedStatus})`
        : `Di luar batas spesifikasi (${evaluation.specDisplay}) (${selectedStatus})`;

    onSaveInspection({
      date: filter.date,
      shift: filter.shift,
      line: filter.line,
      pastaType: filter.pastaType,
      plateType: filter.plateType,
      time: time || getCurrentTimeHHMM(),
      moduleId,
      parameter: activeModule.name,
      actualValue: Number(computedPrimaryValue.toFixed(2)),
      actualDisplay: evaluation.actualDisplay,
      unit: evaluation.unit,
      specDisplay: evaluation.specDisplay,
      result: evaluation.result,
      processStatus: selectedStatus,
      notes: notes.trim() || autoNotes,
      inspector: inspectorName,
      samples,
      menitKe: isCheckKeModule ? undefined : menitValue,
      checkKe: isCheckKeModule ? checkValue : undefined,
    });
    clearInputsAfterSave(moduleId);
  };

  const renderParameterSelector = () => (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="font-label text-[12px] font-medium text-text-secondary">
          Monitoring Produk
        </span>
        <span className="font-mono text-[11px] text-text-secondary">
          {activeModule.cadenceLabel}
        </span>
      </div>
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
              onClick={() => handleModuleSelect(m.id)}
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
  );

  const renderScheduleCard = () => (
    <section className="bg-surface border border-border rounded overflow-hidden">
      <header className="px-4 py-2.5 border-b border-border flex items-center justify-between">
        <div>
          <h2 className="font-title text-[14px] leading-[20px] font-semibold text-text-primary">
            Inspection Schedule
          </h2>
          <p className="font-body text-[11px] text-text-secondary">
            Klik modul untuk memilih parameter pada form input.
          </p>
        </div>
        <span className="font-label text-[12px] leading-[16px] font-medium text-text-secondary">
          8 Modul
        </span>
      </header>
      <div className="divide-y divide-border">
        {QC_MODULES.map((mod) => {
          const modRecords = inspections.filter(
            (r) =>
              r.moduleId === mod.id &&
              r.date === filter.date &&
              r.shift === filter.shift &&
              r.line === filter.line &&
              r.pastaType === filter.pastaType &&
              r.plateType === filter.plateType
          );
          const isDefaultBaseline =
            filter.date === '2026-11-28' &&
            filter.shift === 'Shift 1' &&
            filter.line === 'Line 1' &&
            filter.pastaType === 'Positive' &&
            filter.plateType === 'F1.4';
          const count =
            mod.id === 'berat-produk' && isDefaultBaseline
              ? Math.max(10, modRecords.length)
              : mod.id === 'tebal-produk' && isDefaultBaseline
              ? Math.max(2, modRecords.length)
              : Math.max(modRecords.length, isDefaultBaseline ? 1 : 0);

          const isPeriodic = mod.id === 'berat-produk' || mod.id === 'tebal-produk';
          const statusLabel =
            count >= mod.targetPerShift
              ? 'Selesai'
              : isPeriodic
              ? 'On Track'
              : 'After Break';
          const statusClass =
            count >= mod.targetPerShift || isPeriodic
              ? 'bg-success-tint text-on-success-tint'
              : 'bg-accent-tint text-on-accent-tint';
          const isSelected = moduleId === mod.id;

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleModuleSelect(mod.id)}
              className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors duration-100 ${
                isSelected ? 'bg-accent-tint/60' : 'hover:bg-surface-subtle'
              }`}
            >
              <div className="min-w-0">
                <div className="font-body text-[13px] leading-[18px] font-medium text-text-primary">
                  {mod.order}. {mod.name}
                </div>
                <div className="font-label text-[12px] leading-[16px] font-medium text-text-secondary truncate tabular-nums">
                  {isPeriodic
                    ? `${mod.cadenceLabel} • Berikutnya ${mod.defaultNextTime}`
                    : mod.cadenceLabel}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-[12px] leading-[16px] font-medium text-text-primary tabular-nums">
                  {count}/{mod.targetPerShift}
                </div>
                <span
                  className={`inline-block font-label text-[12px] leading-[16px] font-medium px-1.5 py-0.5 rounded-sm whitespace-nowrap ${statusClass}`}
                >
                  {statusLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );


  const renderInstrumentConnectionBar = () => {
    if (!linkedInstrument) return null;

    const currentTarget =
      targetFields.find((f) => f.key === activeTargetKey) ?? targetFields[0];

    return (
      <div
        className={`border rounded px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isInstrumentConnected
            ? 'bg-surface-subtle border-border'
            : 'bg-warning-tint/40 border-border'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded flex items-center justify-center shrink-0 border ${
              isInstrumentConnected
                ? 'bg-success-tint border-border text-on-success-tint'
                : 'bg-danger-tint border-border text-on-danger-tint'
            }`}
          >
            <span className="material-symbols-outlined text-[19px]">
              {linkedInstrument.id === 'caliper-digital'
                ? 'straighten'
                : linkedInstrument.id === 'timbangan-digital'
                ? 'scale'
                : 'water_drop'}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-[13px] font-semibold text-text-primary">
                {linkedInstrument.name}
              </span>
              <span className="font-mono text-[11px] text-text-secondary">
                {linkedInstrument.portLabel}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-label text-[11px] font-semibold px-2 py-0.5 rounded-sm ${
                  isInstrumentConnected
                    ? 'bg-success-tint text-on-success-tint'
                    : 'bg-danger-tint text-on-danger-tint'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isInstrumentConnected ? 'bg-on-success-tint' : 'bg-on-danger-tint'
                  }`}
                />
                {isInstrumentConnected
                  ? manualOverride
                    ? 'Terhubung (Input Manual Dipilih)'
                    : 'Terhubung — Input Langsung Alat'
                  : 'Terputus — Mode Input Manual Aktif'}
              </span>
            </div>

            {isInstrumentConnected ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                <span className="font-mono text-[12px] text-text-primary tabular-nums">
                  Nilai Alat:{' '}
                  <strong className="text-accent font-semibold">
                    {formatInstrumentReading(
                      linkedInstrument.lastReading,
                      linkedInstrument.unit,
                      linkedInstrument.decimals
                    )}
                  </strong>
                </span>
                {targetFields.length > 0 && !manualOverride && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-label text-[11px] text-text-secondary">
                      Kolom Target:
                    </span>
                    {targetFields.map((tf) => {
                      const active = (currentTarget?.key ?? '') === tf.key;
                      return (
                        <button
                          key={tf.key}
                          type="button"
                          onClick={() => setActiveTargetKey(tf.key)}
                          className={`px-2 py-0.5 rounded-sm font-label text-[11px] transition-colors ${
                            active
                              ? 'bg-primary text-on-primary font-medium'
                              : 'bg-surface border border-border text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {tf.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="font-body text-[12px] text-text-primary mt-0.5">
                Koneksi dengan {linkedInstrument.name} terputus. Silakan ketik angka pengukuran secara manual pada kolom tabel di bawah.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isInstrumentConnected ? (
            <>
              {linkedInstrument.lastReading !== null && (
                <button
                  type="button"
                  disabled={isProblemStatus}
                  onClick={handleUseExistingReading}
                  className="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed font-label text-[12px] font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]">input</span>
                  <span>
                    Pakai Nilai Alat (
                    {formatInstrumentReading(
                      linkedInstrument.lastReading,
                      linkedInstrument.unit,
                      linkedInstrument.decimals
                    )}
                    )
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={isProblemStatus}
                onClick={handleCaptureFromInstrument}
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle disabled:opacity-40 disabled:cursor-not-allowed font-label text-[12px] font-medium text-text-primary flex items-center gap-1.5 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]">sensors</span>
                <span>
                  Baca Sensor
                  {targetFields.length > 1 && currentTarget ? ` (${currentTarget.shortLabel})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualOverride((prev) => {
                    const next = !prev;
                    setLastInputSource(next ? 'manual' : 'alat');
                    return next;
                  });
                }}
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle font-label text-[12px] text-text-secondary whitespace-nowrap"
              >
                {manualOverride ? 'Gunakan Input Alat' : 'Input Manual'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLastInputSource('manual');
                  onToggleInstrumentConnection(linkedInstrument.id);
                }}
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-danger-tint font-label text-[12px] text-on-danger-tint whitespace-nowrap"
              >
                Putuskan
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onToggleInstrumentConnection(linkedInstrument.id)}
                className="px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-accent font-label text-[12px] font-medium flex items-center gap-1.5 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]">link</span>
                <span>Hubungkan Ulang</span>
              </button>
              <button
                type="button"
                onClick={onOpenKoneksi}
                className="px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-surface-subtle font-label text-[12px] text-text-primary whitespace-nowrap"
              >
                Koneksi
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Context Banner */}
      <section className="bg-surface border border-border rounded p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[20px] leading-[28px] font-semibold text-text-primary">
            Input Data Monitoring
          </h1>
          <p className="font-body text-[13px] text-text-secondary">
            Pilih Monitoring Produk dari bar di bawah untuk pencatatan pemeriksaan cepat dengan validasi spesifikasi otomatis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 bg-surface-subtle border border-border rounded px-4 py-2">
          <div>
            <div className="font-label text-[11px] uppercase text-text-secondary">Produksi Aktif</div>
            <div className="font-mono text-[13px] font-medium text-text-primary">
              {formatIndonesianDate(filter.date)} • {getShiftHours(filter.shift, filter.date)} • {filter.line}
            </div>
          </div>
          <div className="border-l border-border pl-4">
            <div className="font-label text-[11px] uppercase text-text-secondary">Pasta / Plate</div>
            <div className="font-mono text-[13px] font-medium text-text-primary">
              {filter.pastaType} / {filter.plateType}
            </div>
          </div>
          <div className="border-l border-border pl-4">
            <div className="font-label text-[11px] uppercase text-text-secondary">
              {moduleId === 'berat-produk' ? 'Range LSL – USL' : 'Standar Spesifikasi'}
            </div>
            <div className="font-mono text-[13px] font-medium text-accent tabular-nums">
              {moduleSpecDisplay}
            </div>
          </div>
        </div>
      </section>

      {/* Unified Spreadsheet-Style Entry Card for All 8 QC Parameters */}
      <div className="flex flex-col gap-6">
        <section className="bg-surface border border-border rounded p-5 flex flex-col gap-5">
          {renderParameterSelector()}
          {renderInstrumentConnectionBar()}

          <form onSubmit={handleSubmitSheet} className="flex flex-col gap-4">
            <div className="overflow-x-auto border border-border rounded">
              <table
                className={`w-full text-left border-collapse ${
                  moduleId === 'selisih-berat'
                    ? 'min-w-[850px]'
                    : moduleId === 'moisture-loss'
                    ? 'min-w-[800px]'
                    : 'min-w-[780px]'
                }`}
              >
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-text-primary">
                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-8'
                          : 'px-3 w-12'
                      } py-2 border-r border-border font-label text-[12px] font-semibold text-center`}
                    >
                      No
                    </th>
                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-[94px] min-w-[94px]'
                          : 'px-3 w-32'
                      } py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap`}
                    >
                      Jam Aktual
                    </th>
                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-[56px]'
                          : 'px-3 w-24'
                      } py-2 border-r border-border font-label text-[12px] font-semibold text-center leading-tight`}
                    >
                      {isCheckKeModule ? 'Check ke-' : 'Menit ke -'}
                    </th>

                    {moduleId === 'berat-produk' ? (
                      <>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          A
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          B
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          C
                        </th>
                      </>
                    ) : moduleId === 'tebal-produk' ? (
                      <>
                        <th className="px-2 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          A
                        </th>
                        <th className="px-2 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          B
                        </th>
                        <th className="px-2 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          C
                        </th>
                        <th className="px-2 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          D
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Rata-rata
                        </th>
                      </>
                    ) : moduleId === 'kerataan-tumpukan' ? (
                      <>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Kerataan
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          hasil
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Spec kerataan tumpukan
                        </th>
                      </>
                    ) : moduleId === 'selisih-berat' ? (
                      <>
                        <th
                          colSpan={3}
                          className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center"
                        >
                          Sisi kanan
                        </th>
                        <th
                          colSpan={3}
                          className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center"
                        >
                          sisi kiri
                        </th>
                        <th
                          rowSpan={3}
                          className="px-1 py-2 border-r border-border font-label text-[11px] font-semibold text-center w-[54px] whitespace-nowrap"
                        >
                          Selisih
                        </th>
                        <th
                          rowSpan={3}
                          className="px-1 py-2 border-r border-border font-label text-[11px] font-semibold text-center w-[70px] leading-tight"
                        >
                          Spec Selisih
                        </th>
                      </>
                    ) : moduleId === 'moisture-loss' ? (
                      <>
                        <th className="px-1.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          A
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          B
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          C
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          D
                        </th>
                        <th
                          rowSpan={3}
                          className="px-1.5 py-2 border-r border-border font-label text-[12px] font-semibold text-center w-[88px] leading-tight"
                        >
                          Spec Moisture Loss
                        </th>
                      </>
                    ) : moduleId === 'parameter-fdo' ? (
                      <>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Setting
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Aktual
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Spec temperature (°C)
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Hasil Pengukuran
                        </th>
                        <th className="px-3 py-1.5 border-r border-b border-border font-label text-[12px] font-semibold text-center">
                          Standar Spesifikasi
                        </th>
                      </>
                    )}

                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-[58px]'
                          : 'px-3 w-24'
                      } py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap`}
                    >
                      Disposisi
                    </th>
                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-[96px] min-w-[96px]'
                          : 'px-3 w-40 min-w-[132px]'
                      } py-2 border-r border-border font-label text-[12px] font-semibold text-center whitespace-nowrap`}
                    >
                      Status
                    </th>
                    <th
                      rowSpan={moduleId === 'selisih-berat' || moduleId === 'moisture-loss' ? 3 : 2}
                      className={`${
                        moduleId === 'selisih-berat' || moduleId === 'moisture-loss'
                          ? 'px-1 w-[62px]'
                          : 'px-3 w-28'
                      } py-2 font-label text-[12px] font-semibold text-center whitespace-nowrap`}
                    >
                      Aksi
                    </th>
                  </tr>

                  {moduleId === 'selisih-berat' ? (
                    <>
                      <tr className="bg-surface-subtle border-b border-border text-text-primary">
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          A
                        </th>
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          B
                        </th>
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          C
                        </th>
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          A
                        </th>
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          B
                        </th>
                        <th className="px-2 py-1 border-r border-border font-label text-[12px] font-semibold text-center">
                          C
                        </th>
                      </tr>
                      <tr className="bg-surface-subtle border-b border-border text-text-secondary">
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          Berat Grid
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          After FDO
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          Berat Pasta
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          Berat Grid
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          After FDO
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          Berat Pasta
                        </th>
                      </tr>
                    </>
                  ) : moduleId === 'moisture-loss' ? (
                    <>
                      <tr className="bg-surface-subtle border-b border-border text-text-primary">
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[12px] font-semibold text-center leading-tight">
                          Berat Grid
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[12px] font-semibold text-center leading-tight">
                          Before FDO
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[12px] font-semibold text-center leading-tight">
                          After FDO
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[12px] font-semibold text-center leading-tight">
                          Moisture Loss
                        </th>
                      </tr>
                      <tr className="bg-surface-subtle border-b border-border text-text-secondary">
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          =(Timbangan) (g)
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          =(Timbangan) (g)
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          =(Timbangan) (g)
                        </th>
                        <th className="px-1.5 py-1.5 border-r border-border font-label text-[11px] font-medium text-center leading-tight">
                          =(B-C) ÷ (B-A) x 100%
                        </th>
                      </tr>
                    </>
                  ) : (
                    <tr className="bg-surface-subtle border-b border-border text-text-secondary">
                      {moduleId === 'berat-produk' ? (
                        <>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Berat Grid (g)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Berat Plate After FDO (g)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Berat Pasta =(B - A) ÷ 10
                          </th>
                        </>
                      ) : moduleId === 'tebal-produk' ? (
                        <>
                          <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Posisi A (mm)
                          </th>
                          <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Posisi B (mm)
                          </th>
                          <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Posisi C (mm)
                          </th>
                          <th className="px-2 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Posisi D (mm)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            =((A + B + C + D) ÷ 4) ÷ 10
                          </th>
                        </>
                      ) : moduleId === 'kerataan-tumpukan' ? (
                        <>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            =(input manual) (mm)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            =data kerataan - 10
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            maksimal 10 mm
                          </th>
                        </>
                      ) : moduleId === 'parameter-fdo' ? (
                        <>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            =input manual (°C)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            =input manual (°C)
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Batas Spek ({fdoSpec?.line ?? filter.line})
                          </th>
                        </>
                      ) : (
                        <>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            {activeModule.name} ({activeModule.unit})
                          </th>
                          <th className="px-3 py-1.5 border-r border-border font-label text-[11px] font-medium text-center">
                            Batas Spek Setup
                          </th>
                        </>
                      )}
                    </tr>
                  )}
                </thead>

                <tbody className="divide-y divide-border">
                  {/* Active Input Row */}
                  <tr className="bg-accent-tint/25">
                    <td className="px-2 py-2.5 border-r border-border text-center font-mono text-[13px] font-semibold text-accent tabular-nums">
                      {activeHistoryForFilter.length + 1}
                    </td>
                    <td className="px-1.5 py-2 border-r border-border">
                      <input
                        type="time"
                        aria-label="Jam Aktual"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        required
                        className="w-full rounded border border-border bg-surface px-1.5 py-1.5 font-mono text-[11px] text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </td>
                    <td className="px-1.5 py-2 border-r border-border">
                      {isCheckKeModule ? (
                        <input
                          type="number"
                          aria-label="Check ke-"
                          min={1}
                          step={1}
                          value={checkKe}
                          onChange={(e) => setCheckKe(e.target.value)}
                          required
                          className="w-full rounded border border-border bg-surface px-1.5 py-1.5 font-mono text-[12px] text-center text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      ) : (
                        <input
                          type="number"
                          aria-label="Menit ke -"
                          min={0}
                          step={menitStep}
                          value={menitKe}
                          onChange={(e) => setMenitKe(e.target.value)}
                          required
                          className="w-full rounded border border-border bg-surface px-2 py-1.5 font-mono text-[12px] text-center text-text-primary tabular-nums focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      )}
                    </td>

                    {moduleId === 'berat-produk' ? (
                      <>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="A Berat Grid"
                            step="0.1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : beratGrid}
                            disabled={isProblemStatus}
                            onChange={(e) => setBeratGrid(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="B Berat Plate After FDO"
                            step="0.1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : beratPlateAfterFdo}
                            disabled={isProblemStatus}
                            onChange={(e) => setBeratPlateAfterFdo(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-3 py-2.5 border-r border-border text-right font-mono text-[13px] font-semibold tabular-nums">
                          {isProblemStatus || computedBeratPasta === null ? (
                            <span className="text-text-secondary">—</span>
                          ) : (
                            <span
                              className={
                                evaluation?.result === 'NG' ? 'text-on-danger-tint' : 'text-accent'
                              }
                            >
                              {computedBeratPasta.toFixed(1)} g
                            </span>
                          )}
                        </td>
                      </>
                    ) : moduleId === 'tebal-produk' ? (
                      <>
                        {(['A', 'B', 'C', 'D'] as const).map((pos, idx) => (
                          <td key={pos} className="px-1.5 py-2 border-r border-border">
                            <input
                              type="number"
                              aria-label={`Posisi ${pos}`}
                              step="0.01"
                              placeholder={isProblemStatus ? '—' : '0'}
                              value={isProblemStatus ? '' : points4[idx]}
                              disabled={isProblemStatus}
                              onChange={(e) => {
                                const next = [...points4];
                                next[idx] = e.target.value;
                                setPoints4(next);
                              }}
                              required={!isProblemStatus}
                              className="w-full rounded border border-border bg-surface px-2 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2.5 border-r border-border text-right font-mono text-[13px] font-semibold tabular-nums">
                          {isProblemStatus || computedPrimaryValue === null ? (
                            <span className="text-text-secondary">—</span>
                          ) : (
                            <span
                              className={
                                evaluation?.result === 'NG' ? 'text-on-danger-tint' : 'text-accent'
                              }
                            >
                              {computedPrimaryValue.toFixed(2)} mm
                            </span>
                          )}
                        </td>
                      </>
                    ) : moduleId === 'kerataan-tumpukan' ? (
                      <>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Kerataan"
                            step="0.01"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : singleValue}
                            disabled={isProblemStatus}
                            onChange={(e) => setSingleValue(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-3 py-2.5 border-r border-border text-right font-mono text-[13px] font-semibold tabular-nums">
                          {isProblemStatus || !evaluation ? (
                            <span className="text-text-secondary">—</span>
                          ) : (
                            <span
                              className={
                                evaluation.result === 'NG' ? 'text-on-danger-tint' : 'text-accent'
                              }
                            >
                              {evaluation.actualDisplay}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums">
                          maksimal 10 mm
                        </td>
                      </>
                    ) : moduleId === 'selisih-berat' ? (
                      <>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Sisi kanan A Berat Grid"
                            step="0.1"
                            placeholder={isProblemStatus ? '—' : '0'}
                            value={isProblemStatus ? '' : selisihKananGrid}
                            disabled={isProblemStatus}
                            onChange={(e) => setSelisihKananGrid(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[44px] rounded border border-border bg-surface px-1 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Sisi kanan B Berat plate after FDO"
                            step="0.1"
                            placeholder={isProblemStatus ? '—' : '0'}
                            value={isProblemStatus ? '' : selisihKananAfterFdo}
                            disabled={isProblemStatus}
                            onChange={(e) => setSelisihKananAfterFdo(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[46px] rounded border border-border bg-surface px-1 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td
                          className="px-1 py-2.5 border-r border-border text-right font-mono text-[12px] font-semibold text-accent tabular-nums whitespace-nowrap"
                          title="=(berat plate - berat grid)"
                        >
                          {isProblemStatus || computedKananPasta === null
                            ? '—'
                            : `${computedKananPasta.toFixed(1)} g`}
                        </td>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="sisi kiri A Berat Grid"
                            step="0.1"
                            placeholder={isProblemStatus ? '—' : '0'}
                            value={isProblemStatus ? '' : selisihKiriGrid}
                            disabled={isProblemStatus}
                            onChange={(e) => setSelisihKiriGrid(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[44px] rounded border border-border bg-surface px-1 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="sisi kiri B Berat plate after FDO"
                            step="0.1"
                            placeholder={isProblemStatus ? '—' : '0'}
                            value={isProblemStatus ? '' : selisihKiriAfterFdo}
                            disabled={isProblemStatus}
                            onChange={(e) => setSelisihKiriAfterFdo(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[46px] rounded border border-border bg-surface px-1 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td
                          className="px-1 py-2.5 border-r border-border text-right font-mono text-[12px] font-semibold text-accent tabular-nums whitespace-nowrap"
                          title="=(berat plate - berat grid)"
                        >
                          {isProblemStatus || computedKiriPasta === null
                            ? '—'
                            : `${computedKiriPasta.toFixed(1)} g`}
                        </td>
                        <td
                          className="px-1.5 py-2.5 border-r border-border text-right font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap"
                          title="=(abs) C sisi kanan - C sisi kiri"
                        >
                          {isProblemStatus || !evaluation ? (
                            <span className="text-text-secondary">—</span>
                          ) : (
                            <span
                              className={
                                evaluation.result === 'NG' ? 'text-on-danger-tint' : 'text-accent'
                              }
                            >
                              {evaluation.actualDisplay}
                            </span>
                          )}
                        </td>
                        <td className="px-1.5 py-2.5 border-r border-border text-center font-mono text-[11px] text-text-secondary tabular-nums whitespace-nowrap">
                          maksimal 3 g
                        </td>
                      </>
                    ) : moduleId === 'moisture-loss' ? (
                      <>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="A Berat Grid"
                            step="0.1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : mlGrid}
                            disabled={isProblemStatus}
                            onChange={(e) => setMlGrid(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[62px] rounded border border-border bg-surface px-1.5 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="B Berat Plate before FDO"
                            step="0.1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : mlBeforeFdo}
                            disabled={isProblemStatus}
                            onChange={(e) => setMlBeforeFdo(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[66px] rounded border border-border bg-surface px-1.5 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-1 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="C Berat Plate after FDO"
                            step="0.1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : mlAfterFdo}
                            disabled={isProblemStatus}
                            onChange={(e) => setMlAfterFdo(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full min-w-[66px] rounded border border-border bg-surface px-1.5 py-1.5 font-mono text-[12px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td
                          className="px-3 py-2.5 border-r border-border text-right font-mono text-[13px] font-semibold tabular-nums whitespace-nowrap"
                          title="=(B-C) ÷ (B-A) x 100%"
                        >
                          {isProblemStatus || !evaluation ? (
                            <span className="text-text-secondary">—</span>
                          ) : (
                            <span
                              className={
                                evaluation.result === 'NG' ? 'text-on-danger-tint' : 'text-accent'
                              }
                            >
                              {evaluation.actualDisplay}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                          {moduleSpecDisplay}
                        </td>
                      </>
                    ) : moduleId === 'parameter-fdo' ? (
                      <>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Setting"
                            step="1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : fdoSetting}
                            disabled={isProblemStatus}
                            onChange={(e) => setFdoSetting(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Aktual"
                            step="1"
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : fdoAktual}
                            disabled={isProblemStatus}
                            onChange={(e) => setFdoAktual(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-3 py-2.5 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                          {moduleSpecDisplay}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-2 py-2 border-r border-border">
                          <input
                            type="number"
                            aria-label="Nilai Aktual"
                            step={moduleId === 'penetrasi' ? '0.5' : '0.01'}
                            placeholder={isProblemStatus ? 'Tidak ada data' : '0'}
                            value={isProblemStatus ? '' : singleValue}
                            disabled={isProblemStatus}
                            onChange={(e) => setSingleValue(e.target.value)}
                            required={!isProblemStatus}
                            className="w-full rounded border border-border bg-surface px-2.5 py-1.5 font-mono text-[13px] text-right text-text-primary tabular-nums disabled:bg-surface-subtle disabled:text-text-secondary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        </td>
                        <td className="px-3 py-2.5 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums">
                          {moduleSpecDisplay}
                        </td>
                      </>
                    )}

                    <td className="px-3 py-2.5 border-r border-border text-center">
                      {isProblemStatus || !evaluation ? (
                        <span className="font-mono text-[12px] text-text-secondary">—</span>
                      ) : (
                        <span
                          className={`inline-block font-label text-[12px] font-semibold px-2.5 py-0.5 rounded-sm ${
                            evaluation.result === 'OK'
                              ? 'bg-success-tint text-on-success-tint'
                              : 'bg-danger-tint text-on-danger-tint'
                          }`}
                        >
                          {evaluation.result}
                        </span>
                      )}
                    </td>

                    <td className="px-2 py-2 border-r border-border">
                      <select
                        aria-label="Status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value as ProcessStatus)}
                        className="w-full rounded border border-border bg-surface px-2 py-1.5 font-body text-[12px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      >
                        {activeStatusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-2 py-2 text-center">
                      <button
                        type="submit"
                        className="w-full px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-accent transition-colors duration-100 font-label text-[12px] font-medium whitespace-nowrap"
                      >
                        Simpan
                      </button>
                    </td>
                  </tr>

                  {/* Chronological History Rows for Active Module */}
                  {activeHistoryForFilter.map((rec, idx) => {
                    const rowNo = idx + 1;
                    const rowMenit = rec.menitKe ?? idx * menitStep;
                    const isRowNoData = rec.actualValue === null;

                    return (
                      <tr
                        key={rec.id}
                        onClick={() => onSelectInspection(rec)}
                        className="hover:bg-surface-subtle cursor-pointer transition-colors duration-100"
                      >
                        <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums">
                          {rowNo}
                        </td>
                        <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-primary tabular-nums">
                          {rec.time}
                        </td>
                        <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-primary tabular-nums">
                          {isCheckKeModule ? rec.checkKe ?? rowNo : rowMenit}
                        </td>

                        {moduleId === 'berat-produk' ? (
                          <>
                            <td className="px-3 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums">
                              {rec.beratGrid !== undefined ? `${rec.beratGrid.toFixed(1)} g` : '—'}
                            </td>
                            <td className="px-3 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums">
                              {rec.beratPlateAfterFdo !== undefined
                                ? `${rec.beratPlateAfterFdo.toFixed(1)} g`
                                : '—'}
                            </td>
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : `${(rec.actualValue as number).toFixed(1)} g`}
                            </td>
                          </>
                        ) : moduleId === 'tebal-produk' ? (
                          <>
                            {[0, 1, 2, 3].map((pIdx) => (
                              <td
                                key={pIdx}
                                className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums"
                              >
                                {isRowNoData || !rec.samples || rec.samples[pIdx] === undefined
                                  ? '—'
                                  : `${rec.samples[pIdx].toFixed(2)} mm`}
                              </td>
                            ))}
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                          </>
                        ) : moduleId === 'kerataan-tumpukan' ? (
                          <>
                            <td className="px-3 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums">
                              {isRowNoData
                                ? '—'
                                : rec.kerataanInput !== undefined
                                ? `${rec.kerataanInput.toFixed(1)} mm`
                                : rec.actualValue !== null
                                ? `${(rec.actualValue + 10).toFixed(1)} mm`
                                : '—'}
                            </td>
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                            <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums">
                              {rec.specDisplay}
                            </td>
                          </>
                        ) : moduleId === 'selisih-berat' ? (
                          <>
                            <td className="px-1.5 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.selisihKananGrid === undefined
                                ? '—'
                                : `${rec.selisihKananGrid.toFixed(1)} g`}
                            </td>
                            <td className="px-1.5 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.selisihKananAfterFdo === undefined
                                ? '—'
                                : `${rec.selisihKananAfterFdo.toFixed(1)} g`}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-primary tabular-nums whitespace-nowrap">
                              {isRowNoData ||
                              rec.selisihKananGrid === undefined ||
                              rec.selisihKananAfterFdo === undefined
                                ? '—'
                                : `${calculateSelisihBeratSidePasta(
                                    rec.selisihKananGrid,
                                    rec.selisihKananAfterFdo
                                  ).toFixed(1)} g`}
                            </td>
                            <td className="px-1.5 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.selisihKiriGrid === undefined
                                ? '—'
                                : `${rec.selisihKiriGrid.toFixed(1)} g`}
                            </td>
                            <td className="px-1.5 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.selisihKiriAfterFdo === undefined
                                ? '—'
                                : `${rec.selisihKiriAfterFdo.toFixed(1)} g`}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-primary tabular-nums whitespace-nowrap">
                              {isRowNoData ||
                              rec.selisihKiriGrid === undefined ||
                              rec.selisihKiriAfterFdo === undefined
                                ? '—'
                                : `${calculateSelisihBeratSidePasta(
                                    rec.selisihKiriGrid,
                                    rec.selisihKiriAfterFdo
                                  ).toFixed(1)} g`}
                            </td>
                            <td
                              className={`px-2 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums whitespace-nowrap ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-center font-mono text-[11px] text-text-secondary tabular-nums whitespace-nowrap">
                              {rec.specDisplay}
                            </td>
                          </>
                        ) : moduleId === 'moisture-loss' ? (
                          <>
                            <td className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.moistureLossGrid === undefined
                                ? '—'
                                : `${rec.moistureLossGrid.toFixed(1)} g`}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.moistureLossBeforeFdo === undefined
                                ? '—'
                                : `${rec.moistureLossBeforeFdo.toFixed(1)} g`}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.moistureLossAfterFdo === undefined
                                ? '—'
                                : `${rec.moistureLossAfterFdo.toFixed(1)} g`}
                            </td>
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums whitespace-nowrap ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                            <td className="px-2 py-2 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {rec.specDisplay}
                            </td>
                          </>
                        ) : moduleId === 'parameter-fdo' ? (
                          <>
                            <td className="px-3 py-2 border-r border-border text-right font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {isRowNoData || rec.fdoSetting === undefined
                                ? '—'
                                : `${rec.fdoSetting} °C`}
                            </td>
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums whitespace-nowrap ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                            <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                              {rec.specDisplay}
                            </td>
                          </>
                        ) : (
                          <>
                            <td
                              className={`px-3 py-2 border-r border-border text-right font-mono text-[12px] font-medium tabular-nums ${
                                isRowNoData
                                  ? 'text-text-secondary'
                                  : rec.result === 'NG'
                                  ? 'text-on-danger-tint'
                                  : 'text-text-primary'
                              }`}
                            >
                              {isRowNoData ? '—' : rec.actualDisplay}
                            </td>
                            <td className="px-3 py-2 border-r border-border text-center font-mono text-[12px] text-text-secondary tabular-nums">
                              {rec.specDisplay}
                            </td>
                          </>
                        )}

                        <td className="px-3 py-2 border-r border-border text-center">
                          {isRowNoData ? (
                            <span className="font-mono text-[12px] text-text-secondary">—</span>
                          ) : (
                            <span
                              className={`inline-block font-label text-[11px] font-medium px-2 py-0.5 rounded-sm ${
                                rec.result === 'OK'
                                  ? 'bg-success-tint text-on-success-tint'
                                  : 'bg-danger-tint text-on-danger-tint'
                              }`}
                            >
                              {rec.result}
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2 border-r border-border text-center whitespace-nowrap">
                          <span
                            className={`inline-block font-label text-[11px] font-medium px-2 py-0.5 rounded-sm whitespace-nowrap ${
                              rec.processStatus === 'Problem'
                                ? 'bg-danger-tint text-on-danger-tint'
                                : rec.processStatus === 'Adjustment' ||
                                  rec.processStatus === 'Cek Ulang'
                                ? 'bg-warning-tint text-on-warning-tint'
                                : rec.processStatus === 'Trial' ||
                                  rec.processStatus === 'Start up'
                                ? 'bg-accent-tint text-on-accent-tint'
                                : 'bg-surface-subtle text-text-primary'
                            }`}
                          >
                            {rec.processStatus}
                          </span>
                        </td>

                        <td className="px-3 py-2 text-center font-label text-[11px] text-accent">
                          Detail
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <label className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-[12px] font-medium text-text-secondary">
                  Keterangan / Catatan Proses (Opsional)
                </span>
                <span className="font-mono text-[11px] text-text-secondary">
                  Sumber Data:{' '}
                  {isManualMode || !linkedInstrument
                    ? 'Input Manual'
                    : `${linkedInstrument.name} (${lastInputSource === 'alat' ? 'Otomatis Alat' : 'Input Manual'})`}
                </span>
              </div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Setting mesin / kondisi proses stabil"
                className="rounded border border-border bg-surface px-3 py-1.5 font-body text-[13px] text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </label>
          </form>

          {/* Penjelasan Disposisi & Status Reference Guide */}
          <div
            className={`grid grid-cols-1 ${
              moduleId === 'tebal-produk'
                ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]'
                : 'lg:grid-cols-2'
            } gap-4 bg-surface-subtle border border-border rounded p-4`}
          >
            <div className="flex flex-col gap-2">
              <h3 className="font-label text-[12px] font-semibold uppercase tracking-wide text-text-primary">
                Penjelasan Disposisi (Auto)
              </h3>
              <ul className="flex flex-col gap-1.5 font-body text-[12px] text-text-secondary">
                <li className="flex items-start gap-2">
                  <span className="font-label text-[11px] font-semibold px-1.5 py-0.5 rounded-sm bg-success-tint text-on-success-tint shrink-0">
                    OK
                  </span>
                  <span>
                    {moduleId === 'kerataan-tumpukan'
                      ? 'jika hasil kurang dari spec kerataan tumpukan (≤ 10 mm).'
                      : moduleId === 'selisih-berat'
                      ? 'jika selisih kurang dari spec selisih (≤ 3 g).'
                      : `Jika hasil pengukuran masuk dalam batas spesifikasi pada setup (${moduleSpecDisplay}).`}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-label text-[11px] font-semibold px-1.5 py-0.5 rounded-sm bg-danger-tint text-on-danger-tint shrink-0">
                    NG
                  </span>
                  <span>
                    {moduleId === 'kerataan-tumpukan'
                      ? 'jika hasil lebih dari spec kerataan tumpukan (> 10 mm).'
                      : moduleId === 'selisih-berat'
                      ? 'jika nilai selisih lebih dari spec selisih (> 3 g).'
                      : 'Jika hasil pengukuran tidak masuk dalam batas spesifikasi pada setup.'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="font-label text-[12px] font-semibold uppercase tracking-wide text-text-primary">
                Penjelasan Status (Dropdown)
              </h3>
              <ul
                className={
                  activeStatusOptions.length <= 3
                    ? 'flex flex-col gap-1.5 font-body text-[12px] text-text-secondary'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 font-body text-[12px] text-text-secondary'
                }
              >
                {activeStatusOptions.map((item) => (
                  <li key={item.value}>
                    <strong className="text-text-primary font-medium">{item.label}</strong> = {item.description}
                  </li>
                ))}
              </ul>
            </div>

            {moduleId === 'tebal-produk' && (
              <div className="flex flex-col gap-1.5 lg:border-l lg:border-border lg:pl-4 shrink-0">
                <h3 className="font-label text-[12px] font-semibold uppercase tracking-wide text-text-primary">
                  Sketsa Pengukuran
                </h3>
                <div className="bg-white border border-border rounded px-2 py-1 w-fit">
                  <img
                    src="/assets/aistudio/Screenshot_2026-11-30_at_8.29.01_AM_ff373cd9.png"
                    alt="Sketsa titik pengukuran tebal produk posisi A, B, C, dan D (± 1/4 bagian)"
                    className="h-[54px] sm:h-[60px] w-auto object-contain block"
                  />
                </div>
                <p className="font-body text-[11px] leading-[15px] text-text-secondary">
                  Titik <strong className="text-text-primary font-medium">A, B, C, D</strong> (± 1/4 bagian)
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Inspection Schedule below */}
        {renderScheduleCard()}
      </div>
    </div>
  );
};
