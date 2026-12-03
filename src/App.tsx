import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Atom, Magnet, Sparkles } from 'lucide-react';
import { LabBenchScene } from './scene/LabBenchScene';
import { ElectromagnetScene } from './scene/ElectromagnetScene';
import { Sidebar } from './components/Sidebar';
import { ElectromagnetSidebar } from './components/ElectromagnetSidebar';
import { useLabStore, type CameraPreset } from './store/useLabStore';
import { useElectromagnetStore, type EmCameraPreset } from './store/useElectromagnetStore';
import { computePhotoelectric } from './physics/photoelectric';
import { computeElectromagnet } from './physics/electromagnet';

type ActiveLab = 'electromagnet' | 'photoelectric';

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

export default function App() {
  const [activeLab, setActiveLab] = useState<ActiveLab>('electromagnet');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    document.title =
      activeLab === 'electromagnet'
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

  const photoPhys = computePhotoelectric(materialId, wavelengthNm, intensityPct, anodeVoltageV);
  const emPhys = computeElectromagnet(coreId, turns, currentA, polarity);

  const statusBadge =
    activeLab === 'photoelectric'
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

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#eceef6]">
      {/* Top Indigo Header with Lab Switcher */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-[#3b37a8] via-[#4c46cf] to-[#5952db] px-4 text-white shadow-sm">
        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="flex shrink-0 items-center gap-2 font-bold tracking-tight">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
              <Atom className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="text-[15px]">LABORATORI 3D</span>
          </div>

          <span className="hidden h-5 w-px bg-white/25 sm:inline-block" />

          {/* Lab Switcher Pills */}
          <nav className="flex items-center gap-1.5" aria-label="Zgjedh eksperimentin">
            <button
              type="button"
              onClick={() => setActiveLab('electromagnet')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${
                activeLab === 'electromagnet'
                  ? 'bg-white text-indigo-800 shadow-xs'
                  : 'bg-white/12 text-white/90 hover:bg-white/22'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
              <span>Elektromagneti</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  activeLab === 'electromagnet'
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-white/15 text-white'
                }`}
              >
                KL. 6
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveLab('photoelectric')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${
                activeLab === 'photoelectric'
                  ? 'bg-white text-indigo-800 shadow-xs'
                  : 'bg-white/12 text-white/90 hover:bg-white/22'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Efekti fotoelektrik</span>
            </button>
          </nav>
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/25"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">
            {isFullscreen ? 'Dil nga ekrani i plotë' : 'Ekran i plotë'}
          </span>
        </button>
      </header>

      {/* Main Content Split */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* 3D Viewport */}
        <main className="relative min-h-[340px] h-[52vh] flex-1 lg:h-full">
          {activeLab === 'electromagnet' ? <ElectromagnetScene /> : <LabBenchScene />}

          {/* Top-left Camera Presets */}
          <div className="pointer-events-auto absolute top-3.5 left-3.5 z-10 flex flex-wrap gap-1.5">
            {activeLab === 'electromagnet'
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

          {/* Bottom-left Status & View Toggles */}
          <div className="pointer-events-auto absolute bottom-3.5 left-3.5 z-10 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold shadow-xs backdrop-blur-sm ${statusBadge.classes}`}
            >
              {statusBadge.text}
            </span>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs backdrop-blur-sm">
              <input
                type="checkbox"
                checked={activeLab === 'electromagnet' ? emShowLabels : photoShowLabels}
                onChange={(e) =>
                  activeLab === 'electromagnet'
                    ? setEmShowLabels(e.target.checked)
                    : setPhotoShowLabels(e.target.checked)
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Emrat</span>
            </label>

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

            <span className="hidden rounded-full border border-slate-200/80 bg-white/88 px-3.5 py-1.5 text-[11.5px] text-slate-600 shadow-xs backdrop-blur-sm xl:inline-block">
              Tërhiq për ta rrotulluar, rrota ose dy gishta për zmadhim
            </span>
          </div>
        </main>

        {/* Right Controls & Measurements Sidebar */}
        {activeLab === 'electromagnet' ? <ElectromagnetSidebar /> : <Sidebar />}
      </div>
    </div>
  );
}
