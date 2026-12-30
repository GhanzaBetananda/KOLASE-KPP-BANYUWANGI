/**
 * Editor / pratinjau kolase: tampilan utama, kontrol per-kotak, dan integrasi
 * pemrosesan unduhan.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Image as ImageIcon,
  Film,
  Play,
  Pause,
  Maximize,
  Trash2,
  Upload as UploadIcon,
  Download as DownloadIcon,
} from 'lucide-react';
import { renderPhotoCollage, drawTitleAndDateReady } from '../utils/canvasRenderer';
import { renderVideoCollage } from '../utils/videoRenderer';
import { loadImageWithExif } from '../utils/exif';
import { slugify, downloadBlob, downloadDataUrl } from '../utils/format';
import TitleInput, { formatTanggal } from './TitleInput';
import Uploader from './Uploader';
import MediaBoxEditor from './MediaBoxEditor';

const EMPTY_ITEM = {
  file: null,
  url: null,
  type: null,
  fit: 'cover',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  orientation: 1,
  image: null,
  video: null,
  duration: 0,
  videoWidth: 0,
  videoHeight: 0,
};

export default function Editor({
  template,
  title,
  onTitleChange,
  date,
  onDateChange,
  media,
  setMedia,
  activeBox,
  setActiveBox,
  isProcessing,
  progress,
  error,
  resultUrl,
  resultType,
  resultBlob,
  resultFileName,
  setResultUrl,
  setResultType,
  setResultBlob,
  setResultFileName,
  setIsProcessing,
  setProgress,
  setError,
  downloadFormat,
  setDownloadFormat,
  audioOption,
  setAudioOption,
  onBack,
}) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const videoRefs = useRef([]);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'processing' | 'success' | 'failed'>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);

  const accept =
    template.type === 'video' ? 'video/mp4,video/mov,video/webm,video/*' : 'image/*';

  const emptyItem = () => ({
    id: Date.now() + Math.random(),
    ...EMPTY_ITEM,
  });

  // ---------- Proses berkas ----------
  const processFile = useCallback(async (file) => {
    if (!template) return null;
    const isVideo = file.type.startsWith('video/');
    if (template.type === 'video' && !isVideo) {
      throw new Error('Kolase 2 hanya menerima video (MP4, MOV, WebM).');
    }
    if (template.type === 'photo' && isVideo) {
      throw new Error('Kolase foto hanya menerima gambar.');
    }

    const url = URL.createObjectURL(file);
    const base = {
      id: Date.now() + Math.random(),
      file,
      url,
      type: isVideo ? 'video' : 'image',
      fit: 'cover',
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      orientation: 1,
      image: null,
      video: null,
      duration: 0,
      videoWidth: 0,
      videoHeight: 0,
    };

    if (isVideo) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.src = url;
      v.playsInline = true;
      await new Promise((resolve) => {
        v.onloadedmetadata = resolve;
        v.onerror = resolve;
      });
      base.duration = v.duration || 0;
      base.video = v;
      base.videoWidth = v.videoWidth || 0;
      base.videoHeight = v.videoHeight || 0;
    } else {
      const { image, orientation } = await loadImageWithExif(file);
      base.image = image;
      base.orientation = orientation;
    }
    return base;
  }, [template]);

  const MAX_FILE_SIZE = 600 * 1024 * 1024; // 600 MB per berkas
  const MAX_TOTAL_SIZE = 1024 * 1024 * 1024; // 1 GB total

  const validateSize = useCallback((files) => {
    const total = files.reduce((a, f) => a + f.size, 0);
    if (total > MAX_TOTAL_SIZE) {
      setError('Total ukuran berkas terlalu besar (maksimum 1 GB).');
      return false;
    }
    if (files.some((f) => f.size > MAX_FILE_SIZE)) {
      setError('Satu berkas melebihi batas ukuran (maksimum 600 MB per berkas).');
      return false;
    }
    return true;
  }, [setError]);

  const processFiles = useCallback(
    async (files) => {
      if (!template) return;
      if (!validateSize(files)) return;
      if (files.length !== template.mediaCount) {
        setError(
          `Harus tepat ${template.mediaCount} berkas. Anda memilih ${files.length} berkas.`
        );
        return;
      }
      setError(null);
      const processed = await Promise.all(files.map(processFile));
      setMedia(processed);
    },
    [template, processFile, setMedia, setError, validateSize]
  );

  const replaceFile = useCallback(
    async (file, index) => {
      if (!template) return;
      if (!validateSize([file])) return;
      const isVideo = file.type.startsWith('video/');
      if (template.type === 'video' && !isVideo) {
        setError('Kolase 2 hanya menerima video.');
        return;
      }
      if (template.type === 'photo' && isVideo) {
        setError('Kolase foto hanya menerima gambar.');
        return;
      }
      setError(null);
      const item = await processFile(file);
      setMedia((prev) => {
        const next = [...prev];
        next[index] = item;
        return next;
      });
    },
    [template, processFile, setMedia, setError]
  );

  const removeItem = useCallback((index) => {
    setMedia((prev) => {
      const next = [...prev];
      next[index] = emptyItem();
      return next;
    });
  }, [setMedia]);

  const moveItem = useCallback((from, to) => {
    setMedia((prev) => {
      const next = [...prev];
      const [removed] = next.splice(from, 1);
      next.splice(to, 0, removed);
      return next;
    });
  }, [setMedia]);

  const updateItem = useCallback((index, patch) => {
    setMedia((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }, [setMedia]);

  // ---------- Pratinjau foto ----------
  useEffect(() => {
    if (!template || template.type !== 'photo') return;
    let cancelled = false;
    (async () => {
      try {
        const dataUrl = await renderPhotoCollage({
          template,
          items: media,
          title,
          date: formatTanggal(date),
          width: template.width,
          height: template.height,
          format: 'jpg',
          jpgQuality: 0.92,
        });
        if (!cancelled) setPreviewUrl(dataUrl);
      } catch (err) {
        console.error(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [template, title, date, media]);

  // ---------- Unduh foto ----------
  const downloadImage = useCallback(async () => {
    if (!template) return;
    setIsProcessing(true);
    setDownloadStatus('processing');
    setDownloadProgress(0);
    setError(null);
    try {
      const dataUrl = await renderPhotoCollage({
        template,
        items: media,
        title,
        date: formatTanggal(date),
        width: template.width,
        height: template.height,
        format: downloadFormat,
        jpgQuality: 0.92,
      });
      const today = new Date();
      const dateStr = today.toISOString().slice(0, 10);
      const ext = downloadFormat === 'png' ? 'png' : 'jpg';
      const fileName = `${slugify(title || 'kolase')}-${dateStr}.${ext}`;
      setResultUrl(dataUrl);
      setResultType('image');
      setResultBlob(null);
      setResultFileName(fileName);
      setIsProcessing(false);
      setDownloadStatus('success');
      // Trigger unduhan otomatis
      try {
        downloadDataUrl(dataUrl, fileName);
      } catch (dlErr) {
        setDownloadStatus('failed');
      }
    } catch (err) {
      setError('Gagal menghasilkan gambar: ' + err.message);
      setIsProcessing(false);
      setDownloadStatus('failed');
    }
  }, [template, media, title, date, downloadFormat, setIsProcessing, setProgress, setError, setResultUrl, setResultType, setResultBlob, setResultFileName]);

  // ---------- Unduh video ----------
  const downloadVideo = useCallback(async () => {
    if (!template) return;
    setIsProcessing(true);
    setDownloadStatus('processing');
    setDownloadProgress(0);
    setError(null);
    const abort = new AbortController();
    try {
      // Burn judul dan tanggal ke template via canvas (resolusi asli)
      const burnCanvas = document.createElement('canvas');
      burnCanvas.width = template.width;
      burnCanvas.height = template.height;
      const ctx = burnCanvas.getContext('2d');
      const bgImg = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = template.image;
      });
      ctx.drawImage(bgImg, 0, 0, template.width, template.height);

      // Untuk video (kolase 2), output 1080 x 1440, kalikan koordinat
      // dengan 1080/2448 agar teks sesuai pada canvas ukuran output.
      const scale = 1080 / template.width;
      const tb = {
        x: template.titleBox.x * scale,
        y: template.titleBox.y * scale,
        w: template.titleBox.w * scale,
        h: template.titleBox.h * scale,
      };

      await drawTitleAndDateReady(ctx, title, formatTanggal(date), tb);

      const templateUrl = burnCanvas.toDataURL('image/jpeg', 0.95);

      const videoInputs = media.map((m) => ({
        url: m.url,
        duration: m.duration || 0,
        loop: true,
        videoWidth: m.videoWidth || 0,
        videoHeight: m.videoHeight || 0,
      }));

      const { blob, url } = await renderVideoCollage({
        template,
        templateUrl,
        videoInputs,
        audioOption,
        onProgress: (r) => {
          setDownloadProgress(r);
          setProgress(r);
        },
        signal: abort.signal,
      });

      const today = new Date();
      const dateStr = today.toISOString().slice(0, 10);
      const fileName = `${slugify(title || 'kolase')}-${dateStr}.mp4`;
      setResultBlob(blob);
      setResultUrl(url);
      setResultType('video');
      setResultFileName(fileName);
      setIsProcessing(false);
      setDownloadStatus('success');
      // Trigger unduhan otomatis
      try {
        downloadBlob(blob, fileName);
      } catch (dlErr) {
        setDownloadStatus('failed');
      }
    } catch (err) {
      if (err.message === 'Dibatalkan') {
        setError('Pengunduhan dibatalkan.');
      } else {
        setError('Gagal menghasilkan video: ' + err.message);
      }
      setIsProcessing(false);
      setDownloadStatus('failed');
    }
    return () => abort.abort();
  }, [template, media, title, date, audioOption, setIsProcessing, setProgress, setError, setResultBlob, setResultUrl, setResultType, setResultFileName]);

  const handleCancel = () => {
    // abort handled via re-running; isProcessing reset by caller UI
    setIsProcessing(false);
    setError('Dibatalkan oleh pengguna.');
  };

  // ---------- Kontrol video pratinjau ----------
  const togglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    videoRefs.current.forEach((v) => {
      if (next) v.play().catch(() => {});
      else v.pause();
    });
  };

  // sinkir waktu putar antara video
  useEffect(() => {
    if (template.type !== 'video') return;
    videoRefs.current.forEach((v, i) => {
      v.onloadedmetadata = () => {
        v.currentTime = 0;
      };
    });
  }, [template, media]);

  // ---------- Render kotak ----------
  const renderBoxCard = (box, i) => {
    const m = media[i];
    const hasMedia = m && m.type && m.url;
    return (
      <div
        key={i}
        draggable={true}
        onDragStart={(e) => {
          setDraggedIndex(i);
          e.dataTransfer.setData('text/plain', String(i));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(e) => {
          e.preventDefault();
          const j = Number(e.dataTransfer.getData('text/plain'));
          if (!isNaN(j) && j !== i) moveItem(j, i);
          setDraggedIndex(null);
        }}
        className={`relative group rounded-xl border p-2 bg-white ${
          draggedIndex === i ? 'opacity-50 border-amber-500' : 'border-slate-200 hover:border-amber-300 hover:shadow-md'
        } transition`}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase">
            Kotak {i + 1}
          </span>
          {hasMedia && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveBox(i);
              }}
              className="p-1.5 rounded text-slate-400 hover:text-amber-600 hover:bg-slate-100"
              title="Edit posisi & zoom"
            >
              <Maximize className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="aspect-[4/5] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 relative">
          {hasMedia ? (
            m.type === 'image' ? (
              <img
                src={m.url}
                className="w-full h-full object-cover"
                alt={`Media kotak ${i + 1}`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-200">
                <Film className="w-8 h-8 text-slate-400" />
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                // input file tersedia di bawah, ditangani via ref
              }}
              className="w-full h-full flex flex-col items-center justify-center text-xs text-slate-400"
            >
              <UploadIcon className="w-5 h-5 mb-1" />
              <span>Upload</span>
            </button>
          )}
        </div>

        {hasMedia ? (
          <div className="mt-2 flex gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveBox(i);
              }}
              className="flex-1 py-1.5 rounded text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                // ganti via input tersembunyi
                replaceInputRef.current?.setAttribute('data-index', String(i));
                replaceInputRef.current?.click();
              }}
              className="px-2 py-1.5 rounded text-[11px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              Ganti
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeItem(i);
              }}
              className="px-2 py-1.5 rounded text-[11px] font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  const replaceInputRef = useRef(null);

  const handleReplaceInput = async (e) => {
    const index = Number(e.target.dataset.index);
    const file = e.target.files?.[0];
    if (file && index != null) await replaceFile(file, index);
    e.target.value = '';
    e.target.removeAttribute('data-index');
  };

  // ---------- Pratinjau utama ----------
  let preview;
  if (template.type === 'photo') {
    preview = (
      <div
        className="relative w-full max-w-[500px] mx-auto aspect-[auto] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        style={{ aspectRatio: `${template.width}/${template.height}` }}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            className="w-full h-full object-contain block"
            alt="Pratinjau kolase"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
            <ImageIcon className="w-12 h-12 mb-2" />
            <p className="text-sm">Menunggu foto diunggah...</p>
          </div>
        )}
      </div>
    );
  } else {
    preview = (
      <div
        className="relative w-full max-w-[500px] mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm"
        style={{ aspectRatio: `${template.width}/${template.height}` }}
      >
        <img
          src={template.image}
          className="w-full h-full object-cover block"
          alt="Template"
        />
        {media.map((m, i) => {
          if (!m || !m.video) return null;
          const box = template.boxes[i];
          const l = (box.x / template.width) * 100;
          const t = (box.y / template.height) * 100;
          const w = (box.w / template.width) * 100;
          const h = (box.h / template.height) * 100;
          return (
            <video
              key={m.id}
              ref={(el) => {
                videoRefs.current[i] = el;
              }}
              src={m.url}
              className="absolute w-full h-full object-cover"
              style={{
                left: `${l}%`,
                top: `${t}%`,
                width: `${w}%`,
                height: `${h}%`,
                objectFit: m.fit === 'contain' ? 'contain' : 'cover',
              }}
              playsInline
              loop
              muted
              onTimeUpdate={(ev) => {
                if (!isPlaying) return;
                const cur = ev.target.currentTime;
                videoRefs.current.forEach((v, j) => {
                  if (j !== i && v && v.duration && cur < v.duration) {
                    v.currentTime = cur;
                  }
                });
              }}
            />
          );
        })}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="px-3 py-1.5 rounded-lg bg-white/90 text-slate-900 text-sm font-semibold hover:bg-white transition"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    );
  }

  const missingCount = media.filter((m) => !m || !m.type || !m.url).length;
  const isComplete = missingCount === 0;

  return (
    <section className="px-4 py-6 max-w-xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Pilih template lain
        </button>
        <TitleInput
          value={title}
          onTitleChange={onTitleChange}
          date={date}
          onDateChange={onDateChange}
        />
        <div className="flex gap-2">
          {template.type === 'video' ? (
            <button
              type="button"
              onClick={downloadVideo}
              disabled={isProcessing || missingCount > 0}
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 min-w-[120px]"
            >
              <DownloadIcon className="w-4 h-4" />
              {downloadStatus === 'processing'
                ? `Memproses ${Math.round(downloadProgress * 100)}%`
                : downloadStatus === 'success'
                  ? 'Unduhan selesai'
                  : missingCount > 0
                    ? `Lengkapi ${missingCount} video lagi`
                    : 'Unduh Video'}
            </button>
          ) : (
            <button
              type="button"
              onClick={downloadImage}
              disabled={isProcessing || missingCount > 0}
              className="px-4 py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 min-w-[120px]"
            >
              <DownloadIcon className="w-4 h-4" />
              {downloadStatus === 'processing' ? 'Sedang memproses...' : missingCount > 0 ? `Lengkapi ${missingCount} foto lagi` : 'Unduh Foto'}
            </button>
          )}
          {downloadStatus === 'failed' && resultUrl && (
            <a
              href={resultUrl}
              download={resultFileName}
              className="text-xs text-amber-600 underline hover:text-amber-800"
            >
              Simpan hasil
            </a>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2">
            Pratinjau
          </h3>
          {preview}
        </div>

        {template.type === 'video' && (
          <div className="bg-slate-50 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700">Suara hasil</span>
              <div className="flex gap-1">
                <AudioOption value="top" label="Atas" active={audioOption === 'top'} onSelect={setAudioOption} />
                <AudioOption value="bottom" label="Bawah" active={audioOption === 'bottom'} onSelect={setAudioOption} />
                <AudioOption value="mixed" label="Gabungan" active={audioOption === 'mixed'} onSelect={setAudioOption} />
                <AudioOption value="none" label="Tanpa" active={audioOption === 'none'} onSelect={setAudioOption} />
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Durasi mengikuti video terpanjang; yang lebih pendek diulang.
              Output 1080 × 1440 (MP4 H.264/AAC) untuk WhatsApp.
            </p>
          </div>
        )}

        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2">
            Berkas per kotak
            <span className="text-xs text-slate-400 font-normal ml-2">
              ({media.filter((m) => m && m.type).length}/{template.mediaCount} terisi)
            </span>
          </h3>
          <Uploader accept={accept} onFiles={processFiles} disabled={isProcessing} />
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3">
            {template.boxes.map((box, i) => renderBoxCard(box, i))}
          </div>
          <input
            ref={replaceInputRef}
            type="file"
            accept={accept}
            className="hidden"
            onChange={handleReplaceInput}
          />
        </div>
      </div>

      {activeBox != null && media[activeBox] && (
        <MediaBoxEditor
          item={media[activeBox]}
          box={template.boxes[activeBox]}
          boxIndex={activeBox}
          onUpdate={(patch) => updateItem(activeBox, patch)}
          onReplace={(file) => replaceFile(file, activeBox)}
          onDelete={() => removeItem(activeBox)}
          onClose={() => setActiveBox(null)}
        />
      )}
    </section>
  );
}

function AudioOption({ value, label, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`px-2 py-1 rounded text-xs font-semibold border ${
        active
          ? 'bg-amber-100 border-amber-200 text-amber-700'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );
}
