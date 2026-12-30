import { useRef, useState } from 'react';
import { Upload as UploadIcon } from 'lucide-react';

export default function Uploader({ accept, onFiles, disabled = false }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) onFiles(files);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length) onFiles(files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragging(false);
  };

  const browse = () => inputRef.current?.click();

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`rounded-2xl p-6 text-center transition-all ${
        dragging
          ? 'border-2 border-amber-500 bg-amber-50/60'
          : 'border-2 border-dashed border-slate-300 bg-white/60 hover:border-slate-400'
      } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={handleSelect}
        disabled={disabled}
      />
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
          <UploadIcon className="w-5 h-5" />
        </div>
        {!disabled ? (
          <button
            type="button"
            onClick={browse}
            className="text-sm font-semibold text-amber-600 hover:underline"
          >
            Pilih berkas
          </button>
        ) : (
          <span className="text-sm text-slate-500">Pilih berkas</span>
        )}
        <p className="text-xs text-slate-500">
          Seret atau klik untuk memilih berkas
        </p>
      </div>
    </div>
  );
}
