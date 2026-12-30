import { LAYOUTS } from '../data/layouts.jsx';

export default function LayoutCard({ layout, isSelected, onSelect }) {
  const info = LAYOUTS[layout];

  return (
    <button
      onClick={() => onSelect(layout)}
      className={`w-full cursor-pointer rounded-2xl p-4 border transition-all duration-200 flex flex-col items-center gap-3 ${
        isSelected
          ? 'border-indigo-500 bg-indigo-50 shadow-lg ring-1 ring-indigo-500'
          : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md'
      }`}
    >
      <div
        className="w-full aspect-square rounded-xl border border-slate-100 overflow-hidden bg-slate-50 flex flex-col items-center justify-center"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${info.cols}, 1fr)`,
          gridTemplateRows: `repeat(${info.rows}, 1fr)`,
          gap: '4px',
        }}
      >
        {[...Array(info.count)].map((_, i) => (
          <div key={i} className="bg-slate-200 rounded-lg" />
        ))}
      </div>
      <h3 className="font-semibold text-slate-800 text-sm">{info.label}</h3>
      <p className="text-[11px] text-slate-500">
        {info.count} slot · {info.accept === 'video/*' ? 'Video' : 'Foto'}
      </p>
    </button>
  );
}
