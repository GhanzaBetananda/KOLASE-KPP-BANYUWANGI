import { useRef } from 'react';

export default function MediaSlot({ index, accept, media, onPick, onRemove }) {
  const m = media[index];
  const hasMedia = !!m;
  const fileInputRef = useRef(null);

  const handleSlotClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className="relative flex flex-col items-center justify-center gap-2 min-h-[160px] rounded-2xl border-2 transition-all duration-200 cursor-pointer bg-white"
      style={{
        borderStyle: hasMedia ? 'solid' : 'dashed',
        borderColor: hasMedia ? '#6366f1' : '#cbd5e1',
        backgroundColor: hasMedia ? '#ffffff' : '#f8fafc',
      }}
      onClick={handleSlotClick}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onPick(e.target.files[0])}
      />

      {!hasMedia && (
        <div className="flex flex-col items-center gap-1">
          <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-xs font-medium text-slate-500">Slot {index + 1}</p>
          <p className="text-[10px] text-slate-400">Klik untuk pilih</p>
        </div>
      )}

      {hasMedia && (
        <>
          {m.type === 'image' ? (
            <img src={m.url} className="w-full h-full object-cover rounded-xl" alt="preview" />
          ) : (
            <video src={m.url} className="w-full h-full object-cover rounded-xl" muted playsInline />
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(index); }}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center hover:bg-red-600 transition"
          >
            ×
          </button>
        </>
      )}
    </div>
  );
}
