import { Film, Image as ImageIcon } from 'lucide-react';
import { TEMPLATES } from '../templates';

const LOGO_FILES = ['1.png', '2.png', '3.png'];

export default function TemplatePicker({ onSelect }) {
  return (
    <section className="px-4 py-8 max-w-xl mx-auto space-y-6">
      {/* Logo atas */}
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center justify-center gap-6 flex-wrap">
          {LOGO_FILES.map((file, i) => (
            <img
              key={i}
              src={`/templates/${file}`}
              alt={`Logo ${i + 1}`}
              className="w-20 h-20 object-contain rounded-lg bg-white shadow-sm border border-slate-200"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          ))}
        </div>
        <p className="text-sm font-semibold text-slate-700 text-center">
          Kantor Pencarian dan Pertolongan Banyuwangi
        </p>
      </div>

      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Pembuat Kolase
        </h1>
        <p className="text-slate-600 mt-1">
          Buat kolase foto atau video langsung di browser, tanpa mengunggah ke
          server.
        </p>
      </div>

      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
        Pilih jenis kolase
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onSelect(tpl)}
            className="flex flex-col items-center gap-3 p-4 border border-slate-200 rounded-2xl bg-white shadow-sm hover:ring-2 hover:ring-amber-500 hover:border-amber-500 transition-all active:scale-95"
          >
            <div
              className="relative w-24 h-32 flex-shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
            >
              <img
                src={tpl.image}
                alt={tpl.label}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              {tpl.type === 'video' ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Film className="w-7 h-7 text-white" />
                </div>
              ) : (
                <ImageIcon className="absolute right-2 top-2 w-5 h-5 text-white drop-shadow" />
              )}
              <span className="absolute top-1 left-1 px-2 py-0.5 text-[10px] font-bold text-white bg-black/60 rounded">
                {tpl.mediaCount} Kotak
              </span>
            </div>
            <h3 className="font-bold text-slate-900 text-sm">{tpl.label}</h3>
            <p className="text-xs text-slate-500">{tpl.subtitle}</p>
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-400 text-center">
        Semua proses terjadi di browser Anda. File tidak keluar dari perangkat.
      </p>
    </section>
  );
}
