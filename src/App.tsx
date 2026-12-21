import { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Atom,
  Magnet,
  Sparkles,
  Scale,
  Droplets,
  Activity,
  Microscope,
  Monitor,
  Eye,
  Radio,
  Cpu,
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { LabBenchScene } from './scene/LabBenchScene';
import { ElectromagnetScene } from './scene/ElectromagnetScene';
import { LeverScene } from './scene/LeverScene';
import { ArchimedesScene } from './scene/ArchimedesScene';
import { HookeScene } from './scene/HookeScene';
import { MicroscopeShowcaseScene } from './scene/MicroscopeShowcaseScene';
import { DigitalMicroscopeScene } from './scene/DigitalMicroscopeScene';
import { AnalogMicroscopeScene } from './scene/AnalogMicroscopeScene';
import { InfraredRemoteScene } from './scene/InfraredRemoteScene';
import { LogicGatesScene } from './scene/LogicGatesScene';
import { LithiumBatteryScene } from './scene/LithiumBatteryScene';
import { Sidebar } from './components/Sidebar';
import { ElectromagnetSidebar } from './components/ElectromagnetSidebar';
import { LeverSidebar } from './components/LeverSidebar';
import { ArchimedesSidebar } from './components/ArchimedesSidebar';
import { HookeSidebar } from './components/HookeSidebar';
import { MicroscopeSidebar } from './components/MicroscopeSidebar';
import { DigitalMicroscopeSidebar } from './components/DigitalMicroscopeSidebar';
import { AnalogMicroscopeSidebar } from './components/AnalogMicroscopeSidebar';
import { InfraredRemoteSidebar } from './components/InfraredRemoteSidebar';
import { LogicGatesSidebar } from './components/LogicGatesSidebar';
import { LithiumBatterySidebar } from './components/LithiumBatterySidebar';
import { useLabStore, type CameraPreset } from './store/useLabStore';
import { useElectromagnetStore, type EmCameraPreset } from './store/useElectromagnetStore';
import { useLeverStore, type LeverCameraPreset } from './store/useLeverStore';
import {
  useArchimedesStore,
  type ArchimedesCameraPreset,
} from './store/useArchimedesStore';
import { useHookeStore, type HookeCameraPreset } from './store/useHookeStore';
import {
  useDigitalMicroscopeStore,
  type DigitalScopeCameraPreset,
} from './store/useDigitalMicroscopeStore';
import {
  useAnalogMicroscopeStore,
  type AnalogScopeCameraPreset,
} from './store/useAnalogMicroscopeStore';
import {
  useInfraredRemoteStore,
  type IrCameraPreset,
} from './store/useInfraredRemoteStore';
import {
  useLogicGatesStore,
  type LogicCameraPreset,
} from './store/useLogicGatesStore';
import {
  useLithiumBatteryStore,
  type BatteryCameraPreset,
} from './store/useLithiumBatteryStore';
import { computePhotoelectric, formatDecimalSq } from './physics/photoelectric';
import { computeElectromagnet } from './physics/electromagnet';
import { computeLever } from './physics/lever';
import { computeArchimedes } from './physics/archimedes';
import { computeHooke } from './physics/hooke';
import { computeDigitalMicroscope } from './physics/digitalMicroscope';
import { computeAnalogMicroscope } from './physics/analogMicroscope';
import { computeInfraredRemote } from './physics/infraredRemote';
import { computeAdder4 } from './physics/logicGates';
import { computeBatteryTelemetry } from './physics/lithiumBattery';

type ActiveLab =
  | 'lithium_battery'
  | 'logic_gates'
  | 'infrared_remote'
  | 'analog_microscope'
  | 'digital_microscope'
  | 'microscope'
  | 'hooke'
  | 'archimedes'
  | 'lever'
  | 'electromagnet'
  | 'photoelectric';

const BATTERY_PRESETS: { id: BatteryCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'pcb', label: 'TP4056 PCB' },
  { id: 'cell', label: 'Qeliza 18650' },
  { id: 'top', label: 'Nga lart' },
];

const LOGIC_PRESETS: { id: LogicCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'close', label: 'Afër' },
  { id: 'top', label: 'Nga lart' },
  { id: 'side', label: 'Anash' },
];

const IR_PRESETS: { id: IrCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'remote', label: 'Telekomanda' },
  { id: 'receiver', label: 'Marrësi IR' },
  { id: 'top', label: 'Nga lart' },
];

const ANALOG_SCOPE_PRESETS: { id: AnalogScopeCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'eyepiece', label: 'Okulari' },
  { id: 'condenser', label: 'Kondensori' },
  { id: 'top', label: 'Nga lart' },
];

const DIGITAL_SCOPE_PRESETS: { id: DigitalScopeCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'screen', label: 'Ekrani Live' },
  { id: 'stage', label: 'Tavolina X-Y' },
  { id: 'top', label: 'Nga lart' },
];

const PHOTO_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'tube', label: 'Afër tubit' },
  { id: 'instruments', label: 'Aparatet' },
  { id: 'top', label: 'Nga lart' },
];

const EM_PRESETS: { id: EmCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'coil', label: 'Afër bobinës' },
  { id: 'compass', label: 'Busulla' },
  { id: 'instruments', label: 'Aparatet' },
  { id: 'top', label: 'Nga lart' },
];

const LEVER_PRESETS: { id: LeverCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'fulcrum', label: 'Pikëmbështetja' },
  { id: 'weights', label: 'Peshat & krahët' },
  { id: 'top', label: 'Nga lart' },
];

const ARCHIMEDES_PRESETS: { id: ArchimedesCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'dynamometer', label: 'Dinamometri' },
  { id: 'overflow', label: 'Ena & Peshorja' },
  { id: 'top', label: 'Nga lart' },
];

const HOOKE_PRESETS: { id: HookeCameraPreset; label: string }[] = [
  { id: 'overview', label: 'Pamja e plotë' },
  { id: 'scale', label: 'Shkalla & Kursori' },
  { id: 'spring', label: 'Afër sustës' },
  { id: 'top', label: 'Nga lart' },
];

export default function App() {
  const [activeLab, setActiveLab] = useState<ActiveLab>('infrared_remote');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState(false);

  // Microscope showcase state
  const [scopeTiltDeg, setScopeTiltDeg] = useState(12);
  const [scopeFocusOffset, setScopeFocusOffset] = useState(0.1);
  const [scopeObjectiveIndex, setScopeObjectiveIndex] = useState<0 | 1 | 2>(0);
  const [scopeAutoRotate, setScopeAutoRotate] = useState(true);
  const [scopeExplodeAmount, setScopeExplodeAmount] = useState(0);

  useEffect(() => {
    document.title =
      activeLab === 'lithium_battery'
        ? 'Bateria litium dhe karikuesi (3D) | Laboratori 3D Fizika'
        : activeLab === 'logic_gates'
        ? 'Portat logjike dhe mbledhësi binar | Laboratori 3D Fizika'
        : activeLab === 'infrared_remote'
        ? 'Rrezatimi IR & Telekomanda (3D) | Laboratori 3D Fizika'
        : activeLab === 'analog_microscope'
        ? 'Mikroskopi Analog (3D) | Laboratori 3D Fizika'
        : activeLab === 'digital_microscope'
          ? 'Mikroskopi Digjital (3D) | Laboratori 3D Fizika'
        : activeLab === 'microscope'
          ? 'Mikroskopi prej bronzi (3D) | Laboratori 3D Fizika'
        : activeLab === 'hooke'
          ? 'Ligji i Hukut dhe Susta (Klasa 6) | Laboratori 3D Fizika'
          : activeLab === 'archimedes'
            ? 'Ligji i Arkimedit dhe Pluskimi (Klasa 6) | Laboratori 3D Fizika'
            : activeLab === 'lever'
              ? 'Lozi dhe Ekuilibri (Klasa 6) | Laboratori 3D Fizika'
              : activeLab === 'electromagnet'
                ? 'Elektromagneti (Klasa 6) | Laboratori 3D Fizika'
                : 'Efekti fotoelektrik | Laboratori 3D Fizika';
  }, [activeLab]);

  // Photoelectric store
  const materialId = useLabStore((s) => s.materialId);
  const wavelengthNm = useLabStore((s) => s.wavelengthNm);
  const intensityPct = useLabStore((s) => s.intensityPct);
  const anodeVoltageV = useLabStore((s) => s.anodeVoltageV);
  const photoShowLabels = useLabStore((s) => s.showLabels);
  const photoPreset = useLabStore((s) => s.cameraPreset);
  const setPhotoShowLabels = useLabStore((s) => s.setShowLabels);
  const setPhotoPreset = useLabStore((s) => s.setCameraPreset);

  // Electromagnet store
  const coreId = useElectromagnetStore((s) => s.coreId);
  const turns = useElectromagnetStore((s) => s.turns);
  const currentA = useElectromagnetStore((s) => s.currentA);
  const polarity = useElectromagnetStore((s) => s.polarity);
  const emShowLabels = useElectromagnetStore((s) => s.showLabels);
  const showFieldLines = useElectromagnetStore((s) => s.showFieldLines);
  const emPreset = useElectromagnetStore((s) => s.cameraPreset);
  const setEmShowLabels = useElectromagnetStore((s) => s.setShowLabels);
  const setShowFieldLines = useElectromagnetStore((s) => s.setShowFieldLines);
  const setEmPreset = useElectromagnetStore((s) => s.setCameraPreset);

  // Lever store
  const leftMassG = useLeverStore((s) => s.leftMassG);
  const useMysteryMass = useLeverStore((s) => s.useMysteryMass);
  const leftArmCm = useLeverStore((s) => s.leftArmCm);
  const rightMassG = useLeverStore((s) => s.rightMassG);
  const rightArmCm = useLeverStore((s) => s.rightArmCm);
  const isLocked = useLeverStore((s) => s.isLocked);
  const leverShowLabels = useLeverStore((s) => s.showLabels);
  const showVectors = useLeverStore((s) => s.showVectors);
  const leverPreset = useLeverStore((s) => s.cameraPreset);
  const setLeverShowLabels = useLeverStore((s) => s.setShowLabels);
  const setShowVectors = useLeverStore((s) => s.setShowVectors);
  const setLeverPreset = useLeverStore((s) => s.setCameraPreset);

  // Archimedes store
  const archBodyId = useArchimedesStore((s) => s.bodyId);
  const archLiquidId = useArchimedesStore((s) => s.liquidId);
  const archVolumeCm3 = useArchimedesStore((s) => s.volumeCm3);
  const archLoweringPct = useArchimedesStore((s) => s.loweringPct);
  const archIsReleased = useArchimedesStore((s) => s.isReleased);
  const archShowLabels = useArchimedesStore((s) => s.showLabels);
  const archShowVectors = useArchimedesStore((s) => s.showVectors);
  const archPreset = useArchimedesStore((s) => s.cameraPreset);
  const setArchShowLabels = useArchimedesStore((s) => s.setShowLabels);
  const setArchShowVectors = useArchimedesStore((s) => s.setShowVectors);
  const setArchPreset = useArchimedesStore((s) => s.setCameraPreset);

  // Hooke store
  const hookeSpringId = useHookeStore((s) => s.springId);
  const hookeMassG = useHookeStore((s) => s.massG);
  const hookeShowLabels = useHookeStore((s) => s.showLabels);
  const hookeShowVectors = useHookeStore((s) => s.showVectors);
  const hookePreset = useHookeStore((s) => s.cameraPreset);
  const setHookeShowLabels = useHookeStore((s) => s.setShowLabels);
  const setHookeShowVectors = useHookeStore((s) => s.setShowVectors);
  const setHookePreset = useHookeStore((s) => s.setCameraPreset);

  // Digital Microscope store
  const dsSpecimenId = useDigitalMicroscopeStore((s) => s.specimenId);
  const dsObjectiveIndex = useDigitalMicroscopeStore((s) => s.objectiveIndex);
  const dsFocusMm = useDigitalMicroscopeStore((s) => s.focusMm);
  const dsLedPct = useDigitalMicroscopeStore((s) => s.ledPct);
  const dsShowReticle = useDigitalMicroscopeStore((s) => s.showReticle);
  const dsShowLabels = useDigitalMicroscopeStore((s) => s.showLabels);
  const dsPreset = useDigitalMicroscopeStore((s) => s.cameraPreset);
  const setDsShowReticle = useDigitalMicroscopeStore((s) => s.setShowReticle);
  const setDsShowLabels = useDigitalMicroscopeStore((s) => s.setShowLabels);
  const setDsPreset = useDigitalMicroscopeStore((s) => s.setCameraPreset);

  // Analog Microscope store
  const asSpecimenId = useAnalogMicroscopeStore((s) => s.specimenId);
  const asObjectiveIndex = useAnalogMicroscopeStore((s) => s.objectiveIndex);
  const asEyepieceIndex = useAnalogMicroscopeStore((s) => s.eyepieceIndex);
  const asFocusMm = useAnalogMicroscopeStore((s) => s.focusMm);
  const asIrisPct = useAnalogMicroscopeStore((s) => s.irisPct);
  const asLightPct = useAnalogMicroscopeStore((s) => s.lightPct);
  const asShowMicrometer = useAnalogMicroscopeStore((s) => s.showMicrometer);
  const asShowLabels = useAnalogMicroscopeStore((s) => s.showLabels);
  const asPreset = useAnalogMicroscopeStore((s) => s.cameraPreset);
  const setAsShowMicrometer = useAnalogMicroscopeStore((s) => s.setShowMicrometer);
  const setAsShowLabels = useAnalogMicroscopeStore((s) => s.setShowLabels);
  const setAsPreset = useAnalogMicroscopeStore((s) => s.setCameraPreset);

  // Infrared Remote store
  const irWavelengthId = useInfraredRemoteStore((s) => s.wavelengthId);
  const irBarrierId = useInfraredRemoteStore((s) => s.barrierId);
  const irCommandId = useInfraredRemoteStore((s) => s.commandId);
  const irDistanceCm = useInfraredRemoteStore((s) => s.distanceCm);
  const irAngleDeg = useInfraredRemoteStore((s) => s.angleDeg);
  const irPowerPct = useInfraredRemoteStore((s) => s.powerPct);
  const irShowLabels = useInfraredRemoteStore((s) => s.showLabels);
  const irShowBeam = useInfraredRemoteStore((s) => s.showBeam);
  const irPreset = useInfraredRemoteStore((s) => s.cameraPreset);
  const setIrShowLabels = useInfraredRemoteStore((s) => s.setShowLabels);
  const setIrShowBeam = useInfraredRemoteStore((s) => s.setShowBeam);
  const setIrPreset = useInfraredRemoteStore((s) => s.setCameraPreset);

  // Logic Gates store
  const lgMode = useLogicGatesStore((s) => s.mode);
  const lgNodes = useLogicGatesStore((s) => s.nodes);
  const lgWires = useLogicGatesStore((s) => s.wires);
  const lgAdderA = useLogicGatesStore((s) => s.adderA);
  const lgAdderB = useLogicGatesStore((s) => s.adderB);
  const lgAdderCin = useLogicGatesStore((s) => s.adderCin);
  const lgShowLabels = useLogicGatesStore((s) => s.showLabels);
  const lgPreset = useLogicGatesStore((s) => s.cameraPreset);
  const setLgShowLabels = useLogicGatesStore((s) => s.setShowLabels);
  const setLgPreset = useLogicGatesStore((s) => s.setCameraPreset);
  const lgAdder = computeAdder4(lgAdderA, lgAdderB, lgAdderCin);

  // Lithium Battery store
  const batMode = useLithiumBatteryStore((s) => s.mode);
  const batChargeMa = useLithiumBatteryStore((s) => s.chargeMa);
  const batLoadKind = useLithiumBatteryStore((s) => s.loadKind);
  const batProtection = useLithiumBatteryStore((s) => s.protectionEnabled);
  const batSoc = useLithiumBatteryStore((s) => s.soc);
  const batTempC = useLithiumBatteryStore((s) => s.tempC);
  const batSimHours = useLithiumBatteryStore((s) => s.simHours);
  const batTripped = useLithiumBatteryStore((s) => s.protectionTripped);
  const batShowLabels = useLithiumBatteryStore((s) => s.showLabels);
  const batPreset = useLithiumBatteryStore((s) => s.cameraPreset);
  const setBatShowLabels = useLithiumBatteryStore((s) => s.setShowLabels);
  const setBatPreset = useLithiumBatteryStore((s) => s.setCameraPreset);
  const batTel = computeBatteryTelemetry(
    batMode,
    batChargeMa,
    batLoadKind,
    batProtection,
    { soc: batSoc, tempC: batTempC, simHours: batSimHours, protectionTripped: batTripped }
  );

  const photoPhys = computePhotoelectric(materialId, wavelengthNm, intensityPct, anodeVoltageV);
  const emPhys = computeElectromagnet(coreId, turns, currentA, polarity);
  const leverPhys = computeLever(
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked
  );
  const archPhys = computeArchimedes(
    archBodyId,
    archLiquidId,
    archVolumeCm3,
    archLoweringPct,
    archIsReleased
  );
  const hookePhys = computeHooke(hookeSpringId, hookeMassG);
  const dsPhys = computeDigitalMicroscope(dsSpecimenId, dsObjectiveIndex, dsFocusMm, dsLedPct);
  const asPhys = computeAnalogMicroscope(
    asSpecimenId,
    asObjectiveIndex,
    asEyepieceIndex,
    asFocusMm,
    asIrisPct,
    asLightPct
  );
  const irPhys = computeInfraredRemote(
    irWavelengthId,
    irBarrierId,
    irCommandId,
    irDistanceCm,
    irAngleDeg,
    irPowerPct
  );

  const statusBadge =
    activeLab === 'lithium_battery'
      ? {
          text: `${batTel.terminalV.toFixed(2)} V · ${batTel.absCurrentA.toFixed(2)} A · ${(batSoc * 100).toFixed(0)}% · ${batTempC.toFixed(0)} °C`,
          classes:
            batTel.phase === 'thermal_warning' || batTel.phase === 'ocp_trip'
              ? 'border-rose-200 bg-rose-50/95 text-rose-800'
              : batTel.ledBlueOn
                ? 'border-sky-200 bg-sky-50/95 text-sky-800'
                : 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
        }
      : activeLab === 'logic_gates'
      ? lgMode === 'adder4'
        ? {
            text: `${lgAdder.binaryA} + ${lgAdder.binaryB}${lgAdder.cin ? ' + 1' : ''} = ${lgAdder.binarySum} (${lgAdder.total})`,
            classes:
              lgAdder.cout === 1
                ? 'border-amber-200 bg-amber-50/95 text-amber-800'
                : 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
          }
        : {
            text: `Tabela e montimit · ${lgNodes.length} komponentë, ${lgWires.length} tela`,
            classes: 'border-indigo-200 bg-indigo-50/95 text-indigo-800',
          }
      : activeLab === 'infrared_remote'
      ? irPhys.tvDecoded
        ? {
            text: `Sinjal IR OK (${irPhys.command.label}) · E = ${irPhys.measuredIrradianceMwM2.toFixed(1)} mW/m²`,
            classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
          }
        : irPhys.receiverTriggered
          ? {
              text: `Dritë e dukshme (${irPhys.wavelength.shortLabel}) · Marrësi TV e bllokon`,
              classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
            }
          : {
              text: `Pa sinjal (E = ${irPhys.measuredIrradianceMwM2.toFixed(1)} mW/m² < 45)`,
              classes: 'border-slate-200 bg-white/95 text-slate-600',
            }
      : activeLab === 'analog_microscope'
      ? asPhys.sharpnessPct >= 92
        ? {
            text: `Fokus i mprehtë (${asPhys.sharpnessPct}%) · M_tot = ${asPhys.totalMag}× · Iris ${asIrisPct}%`,
            classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
          }
        : {
            text: `Mprehtësia ${asPhys.sharpnessPct}% · Rregullo fokusin Z (M_tot = ${asPhys.totalMag}×)`,
            classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
          }
      : activeLab === 'digital_microscope'
      ? dsPhys.sharpnessPct >= 92
        ? {
            text: `Fokus i mprehtë (${dsPhys.sharpnessPct}%) · M = ${dsPhys.totalMag}× · FOV = ${dsPhys.fovUm} μm`,
            classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
          }
        : {
            text: `Mprehtësia ${dsPhys.sharpnessPct}% · Rregullo fokusin Z (M = ${dsPhys.totalMag}×)`,
            classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
          }
      : activeLab === 'hooke'
      ? hookeMassG === 0
        ? {
            text: 'Susta pa ngarkesë (L₀ = 12,0 cm · Δx = 0 cm)',
            classes: 'border-slate-200 bg-white/95 text-slate-600',
          }
        : {
            text: `Ekuilibër elastik · Δx = ${formatDecimalSq(hookePhys.extensionCm, 2)} cm (F = ${formatDecimalSq(hookePhys.forceN, 2)} N)`,
            classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
          }
      : activeLab === 'archimedes'
        ? archPhys.behavior === 'floating_free' || archPhys.behavior === 'floating_slack'
          ? {
              text: `Trupi pluskon në sipërfaqe (F_A = G₀ = ${formatDecimalSq(archPhys.buoyantForceN, 2)} N)`,
              classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
            }
          : archPhys.behavior === 'sunk_free'
            ? {
                text: `Trupi u fundos në fund (G₀ > F_A = ${formatDecimalSq(archPhys.buoyantForceN, 2)} N)`,
                classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
              }
            : archPhys.displacedVolumeCm3 > 0
              ? {
                  text: `Shtytja e Arkimedit F_A = ${formatDecimalSq(archPhys.buoyantForceN, 2)} N`,
                  classes: 'border-sky-200 bg-sky-50/95 text-sky-800',
                }
              : {
                  text: 'Trupi në ajër mbi lëng (F_A = 0 N)',
                  classes: 'border-slate-200 bg-white/95 text-slate-600',
                }
        : activeLab === 'lever'
          ? isLocked
            ? {
                text: 'Shufra e bllokuar · Liroje për të testuar ekuilibrin',
                classes: 'border-sky-200 bg-sky-50/95 text-sky-800',
              }
            : leverPhys.isBalanced
              ? {
                  text: 'Lozi në ekuilibër horizontal (M₁ = M₂)',
                  classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
                }
              : {
                  text:
                    leverPhys.leftMomentNcm > leverPhys.rightMomentNcm
                      ? 'Anuar majtas (M₁ > M₂)'
                      : 'Anuar djathtas (M₂ > M₁)',
                  classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
                }
          : activeLab === 'photoelectric'
            ? !photoPhys.emitsElectrons
              ? {
                  text: intensityPct === 0 ? 'Llamba është e fikur' : 'Nuk ka emetim (E < φ)',
                  classes: 'border-slate-200 bg-white/95 text-slate-600',
                }
              : photoPhys.electronsReachAnode
                ? {
                    text: 'Elektronet dalin nga katoda',
                    classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
                  }
                : {
                    text: 'Elektronet ndalen nga tensioni',
                    classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
                  }
            : currentA <= 0.01
              ? {
                  text: 'Qarku pa rrymë (I = 0 A)',
                  classes: 'border-slate-200 bg-white/95 text-slate-600',
                }
              : emPhys.clipsLifted > 0
                ? {
                    text: `Elektromagneti aktiv · ${emPhys.clipsLifted} kapëse të ngritura`,
                    classes: 'border-emerald-200 bg-emerald-50/95 text-emerald-800',
                  }
                : {
                    text: 'Fushë e dobët · asnjë kapëse e ngritur',
                    classes: 'border-amber-200 bg-amber-50/95 text-amber-800',
                  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document.exitFullscreen?.()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  };

  const labelsChecked =
    activeLab === 'lithium_battery'
      ? batShowLabels
      : activeLab === 'logic_gates'
      ? lgShowLabels
      : activeLab === 'infrared_remote'
      ? irShowLabels
      : activeLab === 'analog_microscope'
      ? asShowLabels
      : activeLab === 'digital_microscope'
        ? dsShowLabels
        : activeLab === 'hooke'
          ? hookeShowLabels
          : activeLab === 'archimedes'
            ? archShowLabels
            : activeLab === 'lever'
              ? leverShowLabels
              : activeLab === 'electromagnet'
                ? emShowLabels
                : photoShowLabels;

  const handleToggleLabels = (checked: boolean) => {
    if (activeLab === 'lithium_battery') setBatShowLabels(checked);
    else if (activeLab === 'logic_gates') setLgShowLabels(checked);
    else if (activeLab === 'infrared_remote') setIrShowLabels(checked);
    else if (activeLab === 'analog_microscope') setAsShowLabels(checked);
    else if (activeLab === 'digital_microscope') setDsShowLabels(checked);
    else if (activeLab === 'hooke') setHookeShowLabels(checked);
    else if (activeLab === 'archimedes') setArchShowLabels(checked);
    else if (activeLab === 'lever') setLeverShowLabels(checked);
    else if (activeLab === 'electromagnet') setEmShowLabels(checked);
    else setPhotoShowLabels(checked);
  };

  const navItems: {
    id: ActiveLab;
    label: string;
    icon: typeof Atom;
    badge?: string;
  }[] = [
    { id: 'lithium_battery', label: 'Bateria litium', icon: BatteryCharging, badge: '3D' },
    { id: 'logic_gates', label: 'Portat logjike', icon: Cpu, badge: '3D' },
    { id: 'infrared_remote', label: 'Telekomanda IR', icon: Radio, badge: '3D' },
    { id: 'analog_microscope', label: 'Mikroskopi Analog', icon: Eye },
    { id: 'digital_microscope', label: 'Mikroskopi Digjital', icon: Monitor },
    { id: 'microscope', label: 'Mikroskopi', icon: Microscope },
    { id: 'hooke', label: 'Susta', icon: Activity, badge: 'KL. 6' },
    { id: 'archimedes', label: 'Arkimedi', icon: Droplets, badge: 'KL. 6' },
    { id: 'lever', label: 'Lozi', icon: Scale, badge: 'KL. 6' },
    { id: 'electromagnet', label: 'Elektromagneti', icon: Magnet, badge: 'KL. 6' },
    { id: 'photoelectric', label: 'Efekti fotoelektrik', icon: Sparkles },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#eceef6]">
      {/* Left Indigo Lab Navigation Sidebar */}
      <aside
        className={`relative z-20 flex shrink-0 flex-col bg-gradient-to-b from-[#3b37a8] via-[#4c46cf] to-[#3f3aa8] text-white shadow-md transition-all duration-200 ${
          navCollapsed ? 'w-[60px]' : 'w-[228px]'
        }`}
      >
        {/* Single Vertical-Center Collapse/Expand Chevron */}
        <button
          type="button"
          onClick={() => setNavCollapsed((v) => !v)}
          title={navCollapsed ? 'Hap menynë' : 'Mbyll menynë'}
          aria-label={navCollapsed ? 'Hap menynë' : 'Mbyll menynë'}
          className="absolute top-1/2 -right-3.5 z-30 flex h-12 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-indigo-200/80 bg-white text-indigo-700 shadow-md transition hover:scale-105 hover:bg-indigo-50"
        >
          {navCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        {/* Brand Header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-white/15 ${
            navCollapsed ? 'justify-center px-2' : 'px-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Atom className="h-4.5 w-4.5 text-white" />
            </div>
            {!navCollapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13.5px] font-bold tracking-tight">
                  LABORATORI 3D
                </div>
                <div className="truncate text-[10px] text-indigo-200">
                  Fizikë &amp; Optikë
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Vertical Experiment List */}
        <nav
          className="flex-1 space-y-1 overflow-y-auto px-2 py-3"
          aria-label="Zgjedh eksperimentin"
        >
          {!navCollapsed && (
            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-indigo-200/80">
              Eksperimentet
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeLab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => setActiveLab(item.id)}
                className={`flex w-full items-center rounded-xl text-left text-[12.5px] font-semibold transition ${
                  navCollapsed
                    ? 'justify-center px-0 py-2.5'
                    : 'justify-between gap-2 px-3 py-2.5'
                } ${
                  active
                    ? 'bg-white text-indigo-800 shadow-xs'
                    : 'text-white/90 hover:bg-white/15'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!navCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!navCollapsed && item.badge && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                      active
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-white/15 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Fullscreen Toggle */}
        <div className="shrink-0 border-t border-white/15 p-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Dil nga ekrani i plotë' : 'Ekran i plotë'}
            className={`flex w-full items-center rounded-xl bg-white/12 text-[12px] font-semibold text-white transition hover:bg-white/22 ${
              navCollapsed ? 'justify-center px-0 py-2.5' : 'justify-center gap-2 px-3 py-2'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            )}
            {!navCollapsed && (
              <span className="truncate">
                {isFullscreen ? 'Dil nga ekrani i plotë' : 'Ekran i plotë'}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Split */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        {/* 3D Viewport */}
        <main className="relative min-h-[340px] min-w-0 h-[52vh] flex-1 lg:h-full">
          {activeLab === 'lithium_battery' ? (
            <LithiumBatteryScene />
          ) : activeLab === 'logic_gates' ? (
            <LogicGatesScene />
          ) : activeLab === 'infrared_remote' ? (
            <InfraredRemoteScene />
          ) : activeLab === 'analog_microscope' ? (
            <AnalogMicroscopeScene />
          ) : activeLab === 'digital_microscope' ? (
            <DigitalMicroscopeScene />
          ) : activeLab === 'microscope' ? (
            <MicroscopeShowcaseScene
              tiltDeg={scopeTiltDeg}
              focusOffset={scopeFocusOffset}
              objectiveIndex={scopeObjectiveIndex}
              autoRotate={scopeAutoRotate}
              explodeAmount={scopeExplodeAmount}
            />
          ) : activeLab === 'hooke' ? (
            <HookeScene />
          ) : activeLab === 'archimedes' ? (
            <ArchimedesScene />
          ) : activeLab === 'lever' ? (
            <LeverScene />
          ) : activeLab === 'electromagnet' ? (
            <ElectromagnetScene />
          ) : (
            <LabBenchScene />
          )}

          {/* Top-left Camera Presets */}
          {activeLab !== 'microscope' && (
          <div className="pointer-events-auto absolute top-3.5 left-3.5 z-10 flex flex-wrap gap-1.5">
            {activeLab === 'lithium_battery'
              ? BATTERY_PRESETS.map((btn) => {
                  const active = batPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setBatPreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'logic_gates'
              ? LOGIC_PRESETS.map((btn) => {
                  const active = lgPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setLgPreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'infrared_remote'
              ? IR_PRESETS.map((btn) => {
                  const active = irPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setIrPreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'analog_microscope'
              ? ANALOG_SCOPE_PRESETS.map((btn) => {
                  const active = asPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setAsPreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'digital_microscope'
              ? DIGITAL_SCOPE_PRESETS.map((btn) => {
                  const active = dsPreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setDsPreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'hooke'
              ? HOOKE_PRESETS.map((btn) => {
                  const active = hookePreset === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setHookePreset(btn.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })
              : activeLab === 'archimedes'
                ? ARCHIMEDES_PRESETS.map((btn) => {
                    const active = archPreset === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setArchPreset(btn.id)}
                        className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })
                : activeLab === 'lever'
                  ? LEVER_PRESETS.map((btn) => {
                      const active = leverPreset === btn.id;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => setLeverPreset(btn.id)}
                          className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-600 text-white'
                              : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                          }`}
                        >
                          {btn.label}
                        </button>
                      );
                    })
                  : activeLab === 'electromagnet'
                    ? EM_PRESETS.map((btn) => {
                        const active = emPreset === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => setEmPreset(btn.id)}
                            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                              active
                                ? 'border-indigo-500 bg-indigo-600 text-white'
                                : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })
                    : PHOTO_PRESETS.map((btn) => {
                        const active = photoPreset === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => setPhotoPreset(btn.id)}
                            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm transition ${
                              active
                                ? 'border-indigo-500 bg-indigo-600 text-white'
                                : 'border-slate-200/90 bg-white/92 text-slate-700 hover:bg-white'
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
          </div>
          )}

          {/* Bottom-left Status & View Toggles */}
          {activeLab !== 'microscope' && (
          <div className="pointer-events-auto absolute bottom-3.5 left-3.5 z-10 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm ${statusBadge.classes}`}
            >
              {statusBadge.text}
            </span>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
              <input
                type="checkbox"
                checked={labelsChecked}
                onChange={(e) => handleToggleLabels(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Emrat</span>
            </label>

            {activeLab === 'infrared_remote' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={irShowBeam}
                  onChange={(e) => setIrShowBeam(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Rrezja IR</span>
              </label>
            )}

            {activeLab === 'analog_microscope' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={asShowMicrometer}
                  onChange={(e) => setAsShowMicrometer(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Mikrometri</span>
              </label>
            )}

            {activeLab === 'digital_microscope' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={dsShowReticle}
                  onChange={(e) => setDsShowReticle(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Rrjeta &amp; shkalla</span>
              </label>
            )}

            {activeLab === 'electromagnet' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={showFieldLines}
                  onChange={(e) => setShowFieldLines(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Vijat e fushës</span>
              </label>
            )}

            {activeLab === 'lever' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={showVectors}
                  onChange={(e) => setShowVectors(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Vektorët F &amp; d</span>
              </label>
            )}

            {activeLab === 'archimedes' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={archShowVectors}
                  onChange={(e) => setArchShowVectors(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Vektorët G₀ &amp; F_A</span>
              </label>
            )}

            {activeLab === 'hooke' && (
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
                <input
                  type="checkbox"
                  checked={hookeShowVectors}
                  onChange={(e) => setHookeShowVectors(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Vektorët G &amp; F_el</span>
              </label>
            )}

            <span className="hidden rounded-full border border-slate-200/80 bg-white/88 px-3.5 py-1.5 text-[11.5px] text-slate-600 shadow-xs backdrop-blur-sm xl:inline-block">
              Tërhiq për ta rrotulluar, rrota ose dy gishta për zmadhim
            </span>
          </div>
          )}
        </main>

        {/* Right Controls & Measurements Sidebar */}
        {activeLab === 'lithium_battery' ? (
          <LithiumBatterySidebar />
        ) : activeLab === 'logic_gates' ? (
          <LogicGatesSidebar />
        ) : activeLab === 'infrared_remote' ? (
          <InfraredRemoteSidebar />
        ) : activeLab === 'analog_microscope' ? (
          <AnalogMicroscopeSidebar />
        ) : activeLab === 'digital_microscope' ? (
          <DigitalMicroscopeSidebar />
        ) : activeLab === 'microscope' ? (
          <MicroscopeSidebar
            tiltDeg={scopeTiltDeg}
            setTiltDeg={setScopeTiltDeg}
            focusOffset={scopeFocusOffset}
            setFocusOffset={setScopeFocusOffset}
            objectiveIndex={scopeObjectiveIndex}
            setObjectiveIndex={setScopeObjectiveIndex}
            autoRotate={scopeAutoRotate}
            setAutoRotate={setScopeAutoRotate}
            explodeAmount={scopeExplodeAmount}
            setExplodeAmount={setScopeExplodeAmount}
          />
        ) : activeLab === 'hooke' ? (
          <HookeSidebar />
        ) : activeLab === 'archimedes' ? (
          <ArchimedesSidebar />
        ) : activeLab === 'lever' ? (
          <LeverSidebar />
        ) : activeLab === 'electromagnet' ? (
          <ElectromagnetSidebar />
        ) : (
          <Sidebar />
        )}
      </div>
    </div>
  );
}
