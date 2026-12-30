/**
 * Tampilan hasil dan unduhan.
 */
import { useCallback } from 'react';
import { Download as DownloadIcon, FileText, Image as ImageIcon, Film, AlertCircle } from 'lucide-react';
import { downloadBlob, downloadDataUrl } from '../utils/format';

export default function Download({
  type, // 'image' | 'video'
  url,
  blob,
  fileName,
  format, // 'jpg' | 'png' (untuk image)
  onFormatChange,
  isProcessing,
  progress,
  onDownload,
}) {
  const handleDownload = useCallback(() => {
    if (type === 'video') {
      if (blob) downloadBlob(blob, fileName);
    } else {
      if (url) downloadDataUrl(url, fileName);
    }
    if (onDownload) onDownload();
  }, [type, url, blob, fileName, onDownload]);

  return (
    <section className="px-4 py-8 max-w-md mx-auto space-y-6">
      <div className="text-center">
        <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-green-100 text-green-600 mx-auto mb-3">
          <DownloadIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Kolase Selesai</h2>
        <p className="text-slate-600 text-sm">
          Hasil siap diunduh. Nama berkas memakai judul dan tanggal.
        </p>
      </div>

      {isProcessing ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-3 text-amber-800 text-sm mb-2">
            <AlertCircle className="w-5 h-5" />
            <span>Mempersiapkan berkas unduhan...</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className="bg-amber-600 h-2 rounded-full transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="text-xs text-amber-600 mt-2">
            Harap tunggu, proses video memerlukan waktu tergantung perangkat.
          </p>
        </div>
      ) : null}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        {type === 'image' ? (
          <>
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-semibold text-slate-700">
                Format unduhan
              </label>
              <div className="flex gap-1">
                <FormatButton value="jpg" active={format === 'jpg'} onSelect={onFormatChange} />
                <FormatButton value="png" active={format === 'png'} onSelect={onFormatChange} />
              </div>
            </div>
            <img
              src={url}
              alt="Hasil kolase"
              className="w-full h-auto rounded-xl border border-slate-200 bg-slate-100 object-contain"
            />
          </>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              <Film className="w-4 h-4 text-slate-500" />
              <span className="text-sm font-semibold text-slate-700">
                Video MP4 (H.264/AAC) - 1080 x 1440
              </span>
            </div>
            <video
              src={url}
              className="w-full h-auto rounded-xl border border-slate-200 bg-slate-100 object-contain"
              controls
              playsInline
              poster=""
            ></video>
          </>
        )}
        <p className="text-xs text-slate-500 text-right mb-4">
          {fileName}
        </p>
        <button
          type="button"
          onClick={handleDownload}
          disabled={isProcessing}
          className="w-full py-4 rounded-xl bg-slate-900 text-white font-bold flex items-center justify-center gap-2 hover:bg-slate-800 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <DownloadIcon className="w-5 h-5" /> Unduh {type === 'image' ? 'Gambar' : 'Video'}
        </button>
        <p className="text-[10px] text-slate-400 text-center">
          Berkas tidak disimpan ke server. Unduh segera sebelum menutup halaman.
        </p>
      </div>
    </section>
  );
}

function FormatButton({ value, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
        active
          ? 'bg-amber-600 border-amber-600 text-white'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {value.toUpperCase()}
    </button>
  );
}
