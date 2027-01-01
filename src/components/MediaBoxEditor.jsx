/**
 * Editor per-kotak (hanya kolase foto).
 * Canvas dengan rasio sama persis kotak template.
 * Foto dapat digeser dengan drag (Pointer Events), zoom dengan slider,
 * scroll mouse, atau cubit dua jari. Tidak ada rotasi EXIF manual karena
 * browser modern sudah memutar otomatis.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  Trash2,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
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
  const [scale, setScale] = useState(item?.scale || 1);
  const [offsetX, setOffsetX] = useState(item?.offsetX || 0);
  const [offsetY, setOffsetY] = useState(item?.offsetY || 0);
  const [previewUrl, setPreviewUrl] = useState(null);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const isDraggingRef = useRef(false);
  const startPointRef = useRef({ x: 0, y: 0 });
  const startOffsetRef = useRef({ x: 0, y: 0 });
  const startDistanceRef = useRef(0);
  const rafRef = useRef(null);

  const isPhoto = item?.type === 'image';

  // Render canvas pratinjau (rasio sama persis kotak template)
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !box || !item || !item.image) return;
    const ctx = canvas.getContext('2d');

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    drawMediaCover(
      ctx,
      item.image,
      { x: 0, y: 0, w, h },
      { fit: 'cover', scale, offsetX, offsetY }
    );
    setPreviewUrl(canvas.toDataURL());
  }, [item, box, scale, offsetX, offsetY, isPhoto]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // ---------- Pointer Events untuk drag ----------
  const handlePointerDown = useCallback(
    (e) => {
      if (!isPhoto || !item?.image) return;
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.setPointerCapture(e.pointerId);
      isDraggingRef.current = true;

      const rect = canvas.getBoundingClientRect();
      startPointRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      startOffsetRef.current = { x: offsetX, y: offsetY };
    },
    [item, offsetX, offsetY, isPhoto]
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (!isDraggingRef.current) return;
      e.preventDefault();

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const dx = x - startPointRef.current.x;
      const dy = y - startPointRef.current.y;

      // Konversi piksel delta ke offset (-1 s.d. 1)
      const newOffsetX = startOffsetRef.current.x - (dx / canvas.width) * 2;
      const newOffsetY = startOffsetRef.current.y - (dy / canvas.height) * 2;

      setOffsetX(Math.max(-1, Math.min(1, newOffsetX)));
      setOffsetY(Math.max(-1, Math.min(1, newOffsetY)));
    },
    [isPhoto, offsetX, offsetY]
  );

  const handlePointerUp = useCallback(() => {
    isDraggingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      try { canvas.releasePointerCapture(); } catch {}
    }
  }, []);

  // ---------- Zoom dengan scroll mouse ----------
  const handleWheel = useCallback(
    (e) => {
      if (!isPhoto || !item?.image) return;
      e.preventDefault();
      const delta = e.deltaY;
      const zoomStep = delta > 0 ? -0.1 : 0.1;
      setScale((prev) => Math.max(1, Math.min(4, prev + zoomStep)));
    },
    [item, isPhoto]
  );

  // ---------- Zoom dengan cubit dua jari (touch) ----------
  const handleTouchStart = useCallback(
    (e) => {
      if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        startDistanceRef.current = dist;
      }
    },
    []
  );

  const handleTouchMove = useCallback(
    (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = startDistanceRef.current / dist;
        setScale((prev) => Math.max(1, Math.min(4, prev * ratio)));
        startDistanceRef.current = dist;
      }
    },
    []
  );

  // ---------- Commit perubahan ----------
  const commit = useCallback(
    (patch) => {
      onUpdate({ fit: 'cover', scale, offsetX, offsetY, ...patch });
      onClose();
    },
    [scale, offsetX, offsetY, onUpdate, onClose]
  );

  // ---------- Tombol Ganti (buka pemilih file) ----------
  const handleReplace = () => {
    onClose();
    if (onReplace) {
      // onReplace dipanggil oleh parent dengan input file tersembunyi
      // Kita panggil onReplace tanpa argumen, parent harus menanganinya
      // Agar benar-benar membuka pemilih file, parent perlu trigger input click
    }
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
            Edit Kotak {boxIndex != null ? String(boxIndex + 1) : ''}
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
          {/* Canvas pratinjau dengan rasio kotak template */}
          <div
            ref={containerRef}
            className="relative flex items-center justify-center bg-slate-100 rounded-xl border border-slate-200 min-h-[200px] overflow-hidden"
            style={{
              aspectRatio: box ? `${box.w} / ${box.h}` : '1 / 1',
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            style={{
              ...(box ? { aspectRatio: `${box.w} / ${box.h}` } : { aspectRatio: '1 / 1' }),
              touchAction: 'none',
            }}
          >
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs">
              {!item ? 'Kosong' : item.type === 'image' ? 'Foto' : '-'}
            </div>
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full block"
            ></canvas>
          </div>

          {/* Kontrol zoom */}
          <div className="space-y-3">
            <div className="flex items-end gap-3">
              <div className="flex-1 min-w-0">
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
              <button
                type="button"
                onClick={() => commit({})}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" /> Simpan
              </button>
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
                <RefreshCw className="w-3 h-3 mr-1" /> Reset ke tengah
              </button>
            </div>
          </div>

          {/* Tombol aksi */}
          <div className="pt-4 border-t border-slate-100 flex gap-2">
            <button
              type="button"
              onClick={handleReplace}
              className="flex-1 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition flex items-center justify-center gap-2"
            >
              <ImageIcon className="w-4 h-4" /> Ganti
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="flex-1 py-3 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" /> Hapus
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 transition flex items-center justify-center gap-2"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
