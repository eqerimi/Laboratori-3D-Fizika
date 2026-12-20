import { RotateCw, Microscope, Layers } from 'lucide-react';
import { FOCUS_MAX, FOCUS_MIN } from '../scene/VintageMicroscope3D';

interface MicroscopeSidebarProps {
  tiltDeg: number;
  setTiltDeg: (deg: number) => void;
  focusOffset: number;
  setFocusOffset: (val: number) => void;
  objectiveIndex: 0 | 1 | 2;
  setObjectiveIndex: (idx: 0 | 1 | 2) => void;
  autoRotate: boolean;
  setAutoRotate: (v: boolean) => void;
  explodeAmount: number;
  setExplodeAmount: (v: number) => void;
}

const OBJECTIVES: { index: 0 | 1 | 2; label: string; mag: string; color: string; desc: string }[] = [
  { index: 0, label: '4×', mag: '40× total (10× okular)', color: 'bg-red-600', desc: 'Skanim i fushës së gjerë' },
  { index: 1, label: '10×', mag: '100× total (10× okular)', color: 'bg-yellow-500', desc: 'Zmadhim mesatar' },
  { index: 2, label: '40×', mag: '400× total (10× okular)', color: 'bg-blue-600', desc: 'Detaje qelizore të larta' },
];

export function MicroscopeSidebar({
  tiltDeg,
  setTiltDeg,
  focusOffset,
  setFocusOffset,
  objectiveIndex,
  setObjectiveIndex,
  autoRotate,
  setAutoRotate,
  explodeAmount,
  setExplodeAmount,
}: MicroscopeSidebarProps) {
  const safeFocus = Math.min(FOCUS_MAX, Math.max(FOCUS_MIN, focusOffset));

  const handleObjectiveSelect = (idx: 0 | 1 | 2) => {
    setObjectiveIndex(idx);
  };

  const activeObj = OBJECTIVES[objectiveIndex];

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      <section className="mb-5">
        <div className="mb-1 flex items-center gap-2">
          <Microscope className="h-4.5 w-4.5 text-amber-700" />
          <h2 className="text-[15px] font-bold text-slate-900">Mikroskopi i Vjetër prej Bronzi</h2>
        </div>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Model 3D procedural i ndërtuar në Three.js / React Three Fiber me bazë hekuri të derdhur,
          krah C prej bronzi të lëmuar, fokusim të vrazhdë e të imët, revolver me 3 objektiva dhe
          pasqyrë ndriçuese.
        </p>
      </section>

      {/* Turret / Objectives */}
      <section className="mb-5">
        <h3 className="mb-2 text-[14px] font-bold text-slate-900">Revolveri i objektivave</h3>
        <div className="grid grid-cols-3 gap-2">
          {OBJECTIVES.map((obj) => {
            const active = objectiveIndex === obj.index;
            return (
              <button
                key={obj.index}
                type="button"
                onClick={() => handleObjectiveSelect(obj.index)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-[12px] font-semibold transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className={`h-2.5 w-8 rounded-full ${obj.color}`} />
                <span className="font-mono text-[14px] font-bold">{obj.label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] text-slate-700">
          <strong className="text-slate-900">{activeObj.mag}</strong> — {activeObj.desc}
        </div>
      </section>

      {/* Focus & Tilt Sliders */}
      <section className="mb-5 space-y-4">
        <h3 className="text-[14px] font-bold text-slate-900">Rregullimet mekanike</h3>

        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Fokusimi (tubi optik)</span>
            <span className="font-mono font-semibold text-indigo-700">
              {safeFocus >= 0 ? `+${safeFocus.toFixed(2)}` : safeFocus.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={FOCUS_MIN}
            max={FOCUS_MAX}
            step={0.01}
            value={safeFocus}
            onChange={(e) => setFocusOffset(Number(e.target.value))}
            className="lab-slider"
            aria-label="Fokusimi (tubi optik)"
          />
          <p className="mt-1 text-[10.5px] text-slate-500">
            Kufiri universal i sigurisë:{' '}
            <span className="font-mono">
              [+{FOCUS_MIN.toFixed(2)} .. +{FOCUS_MAX.toFixed(2)}]
            </span>{' '}
            (asnjë objektiv nuk prek xhamin ose tavolinën).
          </p>
          <div className="mt-1.5 flex gap-1.5">
            {[
              { label: 'Afër (kufiri)', val: FOCUS_MIN },
              { label: 'Qendër', val: 0.14 },
              { label: 'Lart', val: FOCUS_MAX },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => setFocusOffset(b.val)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Pjerrësia e krahut (Tilt)</span>
            <span className="font-mono font-semibold text-indigo-700">{tiltDeg}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={28}
            step={1}
            value={tiltDeg}
            onChange={(e) => setTiltDeg(Number(e.target.value))}
            className="lab-slider"
            aria-label="Pjerrësia e krahut"
          />
          <div className="mt-1.5 flex gap-1.5">
            {[0, 12, 22].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setTiltDeg(deg)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-indigo-950">
              <Layers className="h-4 w-4 text-indigo-600" />
              <span>Pamje e shpërthyer (Explode)</span>
            </span>
            <span className="font-mono text-[12px] font-bold text-indigo-700">
              {Math.round(explodeAmount * 100)} %
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explodeAmount}
            onChange={(e) => setExplodeAmount(Number(e.target.value))}
            className="lab-slider"
            aria-label="Pamje e shpërthyer (Explode)"
          />
          <div className="flex gap-1.5">
            {[
              { label: 'I montuar', val: 0 },
              { label: '50%', val: 0.5 },
              { label: 'Shpërthe 100%', val: 1 },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => setExplodeAmount(b.val)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  Math.abs(explodeAmount - b.val) < 0.02
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-800">
          <span className="inline-flex items-center gap-2">
            <RotateCw className="h-4 w-4 text-indigo-600" />
            <span>Rrotullim automatik (Showcase)</span>
          </span>
          <input
            type="checkbox"
            checked={autoRotate}
            onChange={(e) => setAutoRotate(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
        </label>
      </section>

      {/* Parts Legend */}
      <section className="border-t border-slate-100 pt-4">
        <h3 className="mb-2 text-[14px] font-bold text-slate-900">Pjesët e modeluara në 3D</h3>
        <ul className="space-y-1.5 text-[12px] text-slate-600">
          <li>• <strong>Baza patkua:</strong> hekur i derdhur me 3 jastëkë gome</li>
          <li>• <strong>Krahu C &amp; shtylla:</strong> bronz i lëmuar me nyje pjerrësie</li>
          <li>• <strong>Rrotat e fokusimit:</strong> rrota fokusimi me shënues rrotullimi</li>
          <li>• <strong>Tubi optik &amp; okulari:</strong> thjerrëz e veshur me refleks blu</li>
          <li>• <strong>Tavolina e mostrës:</strong> ebonit i zi, kapëse bronzi &amp; xham preparati</li>
          <li>• <strong>Kondensatori Abbe &amp; pasqyra:</strong> reflektim i lëvizshëm drite</li>
        </ul>
      </section>
    </aside>
  );
}
