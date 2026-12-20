import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { resolveMediaUrl } from '../api/client';

export function BeforeAfterSlider({
  beforeUrl = null,
  afterUrl = null,
  diffUrl = null,
}) {
  const { t } = useTranslation();
  const [pos, setPos] = useState(52);
  const [showDiff, setShowDiff] = useState(false);

  if (!beforeUrl && !afterUrl) {
    return (
      <div className="w-full h-44 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-500 gap-2">
        <ImageOff className="w-7 h-7 text-slate-400" />
        <span className="text-xs font-semibold">{t('citizen.form.noPhoto')}</span>
      </div>
    );
  }

  if (beforeUrl && !afterUrl) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
            BEFORE · Citizen Evidence
          </span>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            AFTER · Awaiting Officer Repair Photo
          </span>
        </div>
        <div className="w-full h-60 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
          <img src={resolveMediaUrl(beforeUrl)} alt="Citizen submitted evidence" className="w-full h-full object-cover" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
          BEFORE · Citizen Report
        </span>
        {diffUrl && (
          <button
            type="button"
            onClick={() => setShowDiff((s) => !s)}
            className="px-3 py-1 rounded-full bg-[#10243A] text-[#12B8A6] hover:bg-[#17263B] transition"
          >
            {showDiff ? 'Show Repair Photo' : 'Overlay OpenCV Diff'}
          </button>
        )}
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          AFTER · Officer Evidence
        </span>
      </div>

      <div className="relative w-full h-64 sm:h-72 rounded-xl overflow-hidden border border-slate-200 select-none bg-slate-900">
        <img
          src={resolveMediaUrl(showDiff && diffUrl ? diffUrl : afterUrl)}
          alt="After repair evidence"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {beforeUrl ? (
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          >
            <img
              src={resolveMediaUrl(beforeUrl)}
              alt="Before complaint"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div
            className="absolute inset-0 bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-500"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          >
            {t('citizen.form.noPhoto')}
          </div>
        )}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-[#12B8A6] shadow-[0_0_8px_rgba(18,184,166,0.9)] pointer-events-none"
          style={{ left: `${pos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#10243A] border-2 border-[#12B8A6] flex items-center justify-center text-[10px] font-bold text-white shadow">
            ↔
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Before and after comparison slider"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
    </div>
  );
}
