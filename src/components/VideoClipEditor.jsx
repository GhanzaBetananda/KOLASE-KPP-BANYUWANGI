/**
 * Editor klip video untuk satu kotak (kolase 2).
 * Menampilkan daftar klip dengan thumbnail, durasi, dan kontrol trim (awal/akhir).
 * Klip bisa dihapus, diurutkan ulang, dan diatur posisinya di dalam kotak.
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import {
  X,
  Trash2,
  Film,
  ArrowUpDown,
  RefreshCw,
  Maximize,
} from 'lucide-react';
import { drawMediaCover } from '../utils/canvasRenderer';

export default function VideoClipEditor({
  box,
  boxIndex,
  boxTemplate,
  onUpdateClip,
  onRemoveClip,
  onReorderClips,
  onAddClip,
  onClose,
}) {
  const clips = box.clips || [];
  const [activeClipIndex, setActiveClipIndex] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);

  const boxW = boxTemplate?.w || 2159;
  const boxH = boxTemplate?.h || 940;

  // Render pratinyau klip aktif di canvas
  useEffect(() => {
    if (!canvasRef.current || activeClipIndex === null) return;
    const clip = clips[activeClipIndex];
    if (!clip || !clip.url) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const v = clip.video;
    if (v) {
      // Hitung frame waktu saat ini dalam rentang trim
      const clipDuration = clip.end - clip.start;
      const currentTime = clip.start + (v.currentTime % clipDuration);
      v.currentTime = currentTime;

      drawMediaCover(
        ctx,
        v,
        { x: 0, y: 0, w, h },
        {
          fit: 'cover',
          scale: clip.scale || 1,
          offsetX: clip.offsetX || 0,
          offsetY: clip.offsetY || 0,
        }
      );
      setPreviewUrl(canvas.toDataURL());
    }
  }, [activeClipIndex, clips, boxW, boxH]);

  const handleTrimStart = useCallback((clipIndex, value) => {
    onUpdateClip(clipIndex, { start: value });
  }, [onUpdateClip]);

  const handleTrimEnd = useCallback((clipIndex, value) => {
    onUpdateClip(clipIndex, { end: value });
  }, [onUpdateClip]);

  const handleClipPosition = useCallback((clipIndex, patch) => {
    onUpdateClip(clipIndex, patch);
  }, [onUpdateClip]);

  const formatTime = (seconds) => {
    if (!seconds && seconds !== 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 mx-4 md:mx-0 max-h-[90vh] flex flex-col"
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">
            Edit Klip - Kotak {boxIndex + 1}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Daftar klip */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Klip dalam kotak</span>
              <span className="text-xs text-slate-500">
                {clips.length} klip • {Math.round(
                  clips.reduce((s, c) => s + (c.duration || 0), 0)
                )} detik
              </span>
            </div>

            {clips.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-slate-400 border border-dashed rounded-lg">
                <Film className="w-8 h-8 mb-2" />
                <p className="text-sm">Belum ada klip. Klik "Tambah Klip" untuk menambah.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {clips.map((clip, idx) => (
                  <div
                    key={clip.id}
                    className="border border-slate-200 rounded-lg overflow-hidden bg-white"
                  >
                    <div className="flex items-center justify-between p-2 bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600">
                          Klip {idx + 1}
                        </span>
                        {activeClipIndex === idx ? (
                          <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">
                            Aktif
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveClip(idx);
                        }}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Hapus klip"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Thumbnail klip */}
                    <div className="relative h-24 bg-slate-100 overflow-hidden">
                      {clip.url ? (
                        <img
                          src={clip.url}
                          className="w-full h-full object-cover"
                          alt={`Klip ${idx + 1}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <Film className="w-5 h-5" />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1">
                        {formatTime(clip.start || 0)} – {formatTime(
                          clip.end || clip.duration || 0
                        )}
                      </div>
                    </div>

                    {/* Kontrol trim */}
                    <div className="p-3 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-semibold text-slate-500">
                            Awal (detik)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={clip.duration || 0}
                            step="0.1"
                            value={clip.start || 0}
                            onChange={(e) => {
                              const v = Math.max(
                                0,
                                Math.min(clip.duration || 0, parseFloat(e.target.value) || 0)
                              );
                              handleTrimStart(idx, v);
                            }}
                            className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-amber-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-slate-500">
                            Akhir (detik)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={clip.duration || 0}
                            step="0.1"
                            value={clip.end || clip.duration || 0}
                            onChange={(e) => {
                              const v = Math.max(
                                0,
                                Math.min(clip.duration || 0, parseFloat(e.target.value) || 0)
                              );
                              handleTrimEnd(idx, v);
                            }}
                            className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md focus:ring-2 focus:ring-amber-500 outline-none"
                          />
                        </div>
                      </div>

                      {/* Slider trim visual */}
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                          Rentang klip
                        </label>
                        <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="absolute bg-amber-600 h-full"
                            style={{
                              left: `${((clip.start || 0) / (clip.duration || 1)) * 100}%`,
                              width: `${Math.max(
                                0,
                                ((clip.end || clip.duration || 0) - (clip.start || 0)) /
                                  (clip.duration || 1)
                              ) * 100}%`,
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                          <span>{formatTime(clip.start || 0)}</span>
                          <span>{formatTime(clip.end || clip.duration || 0)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Kontrol posisi & zoom klip */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500">
                          Geser X
                        </label>
                        <input
                          type="range"
                          min="-1"
                          max="1"
                          step="0.05"
                          value={clip.offsetX || 0}
                          onChange={(e) =>
                            handleClipPosition(idx, {
                              offsetX: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500">
                          Geser Y
                        </label>
                        <input
                          type="range"
                          min="-1"
                          max="1"
                          step="0.05"
                          value={clip.offsetY || 0}
                          onChange={(e) =>
                            handleClipPosition(idx, {
                              offsetY: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-500">
                          Zoom
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="4"
                          step="0.1"
                          value={clip.scale || 1}
                          onChange={(e) =>
                            handleClipPosition(idx, {
                              scale: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={onAddClip}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition flex items-center justify-center gap-2"
              >
                <ArrowUpDown className="w-4 h-4" /> Tambah Klip
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition flex items-center justify-center gap-2"
              >
                <Maximize className="w-4 h-4" /> Selesai
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
