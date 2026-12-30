/**
 * Editor per-kotak: ganti, hapus, atur fit (cover/contain), zoom, dan geser
 * posisi media dalam kotak.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  Maximize,
  Minimize,
  Trash2,
  Image as ImageIcon,
  Film,
  Upload as UploadIcon,
  Move,
} from 'lucide-react';
import { prepareOrientedImage } from '../utils/exif';
import { drawMediaCover } from '../utils/canvasRenderer';

export default function MediaBoxEditor({
  item,
  box,
  boxIndex,
  onUpdate,
  onReplace,
  onDelete,
  onClose,
}) {
  const [fit, setFit] = useState(item?.fit || 'cover');
  const [scale, setScale] = useState(item?.scale || 1);
  const [offsetX, setOffsetX] = useState(item?.offsetX || 0);
  const [offsetY, setOffsetY] = useState(item?.offsetY || 0);
  const [previewUrl, setPreviewUrl] = useState(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);

  const isVideo = item?.type === 'video';
  const isImage = item?.type === 'image';

  const commit = useCallback(
    (patch) => {
      onUpdate({ fit, scale, offsetX, offsetY, ...patch });
    },
    [fit, scale, offsetX, offsetY, onUpdate]
  );

  // Render pratinyau mini kotak ini (image & video melalui drawMediaCover,
  // sehingga pratinjau persis sama dengan hasil unduhan).
  const renderBox = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !box || !item) return;
    const ctx = canvas.getContext('2d');

    const miniW = 300;
    const s = miniW / box.w;
    const miniH = Math.max(1, box.h * s);
    canvas.width = miniW;
    canvas.height = miniH;
    ctx.clearRect(0, 0, miniW, miniH);

    const media = isImage
      ? prepareOrientedImage(item.image, item.orientation || 1)
      : item.video;

    if (!media) return;
    drawMediaCover(
      ctx,
      media,
      { x: 0, y: 0, w: miniW, h: miniH },
      { fit, scale, offsetX, offsetY }
    );
    setPreviewUrl(canvas.toDataURL());
  }, [item, box, fit, scale, offsetX, offsetY, isVideo, isImage]);

  useEffect(() => {
    renderBox();
  }, [renderBox]);

  // Loop kecil untuk pratinjau video (gambar ulang setiap frame)
  useEffect(() => {
    if (!isVideo || !item?.video) return;
    const v = item.video;
    const tick = () => {
      if (!v.ended) {
        renderBox();
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    v.play().catch(() => {});
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isVideo, item, renderBox]);

  const handleReplace = (e) => {
    const file = e.target.files?.[0];
    if (file) onReplace(file);
    e.target.value = '';
  };

  const handleDelete = () => {
    onDelete();
    onClose();
  };

  const handleClose = () => onClose();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 mx-4 md:mx-0 max-h-[90vh] flex flex-col"
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">
            Edit Kotak {boxIndex != null ? String(boxIndex + 1) : ''}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Pratinjau kotak */}
          <div className="relative flex items-center justify-center bg-slate-100 rounded-xl border border-slate-200 min-h-[200px] overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs">
              {!item ? 'Kosong' : item.type === 'video' ? 'Video' : 'Foto'}
            </div>
            {previewUrl && (
              <img
                ref={canvasRef}
                src={previewUrl}
                className="max-w-full max-h-[320px] object-cover"
                alt="Pratinjau kotak"
              />
            )}
          </div>

          {/* Kontrol */}
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold text-slate-700">Posisi isi kotak</span>
                <span className={fit === 'cover' ? 'text-amber-600' : 'text-slate-500'}>
                  {fit === 'cover' ? 'Isi penuh (cover)' : 'Tampilkan utuh (contain)'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFit('cover')}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${
                    fit === 'cover'
                      ? 'bg-amber-100 border-amber-200 text-amber-700 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Cover
                </button>
                <button
                  type="button"
                  onClick={() => setFit('contain')}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${
                    fit === 'contain'
                      ? 'bg-amber-100 border-amber-200 text-amber-700 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Utuh
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold text-slate-700">Zoom</span>
                <span className="text-slate-500">{Math.round(scale * 100)}%</span>
              </div>
              <input
                type="range"
                min="1"
                max="4"
                step="0.1"
                value={scale}
                onChange={(e) => setScale(parseFloat(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold text-slate-700">Geser horizontal</span>
                <span className="text-slate-500">{Math.round(offsetX * 100)}%</span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={offsetX}
                onChange={(e) => setOffsetX(parseFloat(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold text-slate-700">Geser vertikal</span>
                <span className="text-slate-500">{Math.round(offsetY * 100)}%</span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={offsetY}
                onChange={(e) => setOffsetY(parseFloat(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setScale(1);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                className="flex-1 py-1.5 rounded text-[11px] font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                Reset ke tengah
              </button>
            </div>
          </div>

          {isVideo && (
            <p className="text-xs text-slate-400 text-center">
              Geser posisi untuk video diterapkan pada hasil akhir (crop).
            </p>
          )}

          <div className="pt-4 border-t border-slate-100 flex gap-2">
            <button
              type="button"
              onClick={() => {
                commit({ fit, scale, offsetX, offsetY });
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition flex items-center justify-center gap-2"
            >
              <Maximize className="w-4 h-4" /> Simpan
            </button>
            <button
              type="button"
              onClick={handleReplace}
              className="px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition flex items-center justify-center gap-2"
            >
              <UploadIcon className="w-4 h-4" /> Ganti
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" /> Hapus
            </button>
          </div>

          <input
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleReplace}
          />
        </div>
      </div>
    </div>
  );
}


